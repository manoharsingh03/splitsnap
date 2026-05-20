const express = require('express');
const { pool } = require('../db/connection');
const { authenticate } = require('../middleware/auth');
const { buildPaymentLinks, generatePaymentToken, generateShareUrl } = require('../services/paymentService');
const { emitPaymentUpdate } = require('../services/socketService');

const router = express.Router();

// Generate payment requests for a split
router.post('/generate/:splitId', authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: participants } = await client.query(
      `SELECT sp.*, u.name, u.upi_id FROM split_participants sp
       LEFT JOIN users u ON sp.user_id = u.id
       WHERE sp.split_id=$1 AND sp.user_id != $2`,
      [req.params.splitId, req.user.id]
    );

    const { rows: [payee] } = await client.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    const { rows: [split] } = await client.query('SELECT * FROM splits WHERE id=$1', [req.params.splitId]);
    const { rows: [bill] } = await client.query('SELECT * FROM bills WHERE id=$1', [split.bill_id]);

    const results = [];
    for (const participant of participants) {
      const note = `${bill.merchant_name || bill.title || 'Bill'} split via SplitSnap`;
      const links = await buildPaymentLinks({
        payeeUpiId: payee.upi_id,
        payeeName: payee.name,
        amount: participant.amount,
        note,
        referenceId: participant.payment_token,
      });

      const shareUrl = generateShareUrl(participant.payment_token);

      // Upsert payment request
      const { rows: [pr] } = await client.query(
        `INSERT INTO payment_requests
           (split_participant_id, payer_id, payee_id, amount, upi_id, upi_deep_link, gpay_link, phonepe_link, paytm_link, bhim_link, qr_code_url, share_url, note, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, NOW() + INTERVAL '7 days')
         ON CONFLICT (split_participant_id) DO UPDATE SET
           upi_deep_link=EXCLUDED.upi_deep_link, gpay_link=EXCLUDED.gpay_link,
           phonepe_link=EXCLUDED.phonepe_link, paytm_link=EXCLUDED.paytm_link,
           bhim_link=EXCLUDED.bhim_link, qr_code_url=EXCLUDED.qr_code_url,
           share_url=EXCLUDED.share_url, amount=EXCLUDED.amount
         RETURNING *`,
        [participant.id, participant.user_id, payee.id, participant.amount, payee.upi_id,
         links?.upi_deep_link, links?.gpay_link, links?.phonepe_link, links?.paytm_link,
         links?.bhim_link, links?.qr_code_url, shareUrl, note]
      );

      results.push({
        participant_id: participant.id,
        participant_name: participant.name || participant.guest_name,
        amount: participant.amount,
        payment_request: pr,
        share_url: shareUrl,
      });
    }

    await client.query('COMMIT');
    res.json({ payment_requests: results });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Guest payment page - get payment details by token
router.get('/token/:token', async (req, res) => {
  try {
    const { rows: [sp] } = await pool.query(
      `SELECT sp.*, pr.*, u.name as payee_name, u.upi_id as payee_upi,
              b.title as bill_title, b.merchant_name, b.total as bill_total
       FROM split_participants sp
       JOIN payment_requests pr ON pr.split_participant_id = sp.id
       JOIN splits s ON sp.split_id = s.id
       JOIN bills b ON s.bill_id = b.id
       JOIN users u ON pr.payee_id = u.id
       WHERE sp.payment_token=$1`,
      [req.params.token]
    );
    if (!sp) return res.status(404).json({ error: 'Payment not found or expired' });
    res.json({ payment: sp });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update payment status (webhook / manual confirm)
router.post('/status/:paymentRequestId', authenticate, async (req, res) => {
  const { status, metadata } = req.body;
  const validStatuses = ['paid', 'pending', 'failed', 'cancelled'];
  if (!validStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [pr] } = await client.query(
      `UPDATE payment_requests SET status=$1, paid_at=CASE WHEN $1='paid' THEN NOW() ELSE paid_at END
       WHERE id=$2 RETURNING *`,
      [status, req.params.paymentRequestId]
    );
    if (!pr) throw new Error('Payment request not found');

    await client.query(
      `UPDATE split_participants SET status=$1 WHERE id=$2`,
      [status, pr.split_participant_id]
    );

    await client.query(
      'INSERT INTO payment_events (payment_request_id, event_type, metadata) VALUES ($1,$2,$3)',
      [pr.id, status, metadata ? JSON.stringify(metadata) : null]
    );

    // Get split_id for socket emit
    const { rows: [sp] } = await client.query(
      'SELECT split_id FROM split_participants WHERE id=$1',
      [pr.split_participant_id]
    );

    await client.query('COMMIT');

    const io = req.app.get('io');
    if (io && sp) {
      emitPaymentUpdate(io, { splitId: sp.split_id, paymentRequestId: pr.id, status, userId: pr.payer_id });
    }

    // Check if all paid → settle split
    if (status === 'paid' && sp) {
      const { rows: [counts] } = await pool.query(
        `SELECT COUNT(*) FILTER (WHERE status='paid') as paid, COUNT(*) as total
         FROM split_participants WHERE split_id=$1`,
        [sp.split_id]
      );
      if (counts.paid === counts.total) {
        await pool.query('UPDATE splits SET status=$1, settled_at=NOW() WHERE id=$2', ['settled', sp.split_id]);
      }
    }

    res.json({ payment_request: pr });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Get payment status for split
router.get('/split/:splitId', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT sp.id, sp.amount, sp.status, sp.user_id, sp.guest_name, sp.guest_phone,
              u.name, u.avatar_url, u.phone,
              pr.id as pr_id, pr.upi_deep_link, pr.gpay_link, pr.phonepe_link,
              pr.paytm_link, pr.bhim_link, pr.qr_code_url, pr.share_url, pr.paid_at
       FROM split_participants sp
       LEFT JOIN users u ON sp.user_id = u.id
       LEFT JOIN payment_requests pr ON pr.split_participant_id = sp.id
       WHERE sp.split_id=$1
       ORDER BY sp.created_at`,
      [req.params.splitId]
    );
    res.json({ participants: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send payment reminder
router.post('/remind/:participantId', authenticate, async (req, res) => {
  try {
    const { rows: [sp] } = await pool.query(
      'SELECT sp.*, u.phone, u.name FROM split_participants sp LEFT JOIN users u ON sp.user_id=u.id WHERE sp.id=$1',
      [req.params.participantId]
    );
    if (!sp) return res.status(404).json({ error: 'Participant not found' });

    await pool.query(
      'INSERT INTO payment_events (payment_request_id, event_type) SELECT id, $1 FROM payment_requests WHERE split_participant_id=$2',
      ['reminder_sent', sp.id]
    );

    res.json({ success: true, message: `Reminder sent to ${sp.name || sp.guest_name}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
