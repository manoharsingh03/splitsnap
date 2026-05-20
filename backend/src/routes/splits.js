const express = require('express');
const { pool } = require('../db/connection');
const { authenticate } = require('../middleware/auth');
const { calculateEqualSplit, distributeProportionally, generatePaymentToken, generateShareUrl } = require('../services/paymentService');

const router = express.Router();

// Create equal split
router.post('/equal', authenticate, async (req, res) => {
  const { bill_id, participants, notes } = req.body;
  // participants: [{user_id?, guest_name?, guest_phone?, upi_id?}]
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [bill] } = await client.query('SELECT * FROM bills WHERE id=$1', [bill_id]);
    if (!bill) throw new Error('Bill not found');

    const count = participants.length + 1; // +1 for creator
    const amounts = calculateEqualSplit(parseFloat(bill.total), count);
    const taxShares = distributeProportionally(parseFloat(bill.tax), amounts);
    const scShares = distributeProportionally(parseFloat(bill.service_charge), amounts);
    const discShares = distributeProportionally(parseFloat(bill.discount), amounts);

    const { rows: [split] } = await client.query(
      'INSERT INTO splits (bill_id, split_type, created_by, notes) VALUES ($1,$2,$3,$4) RETURNING *',
      [bill_id, 'equal', req.user.id, notes]
    );

    const splitParticipants = [];
    for (let i = 0; i < participants.length; i++) {
      const p = participants[i];
      const token = generatePaymentToken();
      const { rows: [sp] } = await client.query(
        `INSERT INTO split_participants (split_id, user_id, guest_name, guest_phone, amount, tax_share, service_charge_share, discount_share, payment_token)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [split.id, p.user_id || null, p.guest_name || null, p.guest_phone || null, amounts[i], taxShares[i], scShares[i], discShares[i], token]
      );
      splitParticipants.push({ ...sp, share_url: generateShareUrl(token) });
    }

    await client.query('UPDATE bills SET split_type=$1, status=$2 WHERE id=$3', ['equal', 'split', bill_id]);
    await client.query('COMMIT');

    res.status(201).json({ split, participants: splitParticipants, creator_amount: amounts[participants.length] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Create item-wise split
router.post('/itemwise', authenticate, async (req, res) => {
  // assignments: [{bill_item_id, consumers: [{user_id?, guest_name?, guest_phone?}]}]
  const { bill_id, assignments, participants, notes } = req.body;
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [bill] } = await client.query('SELECT * FROM bills WHERE id=$1', [bill_id]);
    if (!bill) throw new Error('Bill not found');

    const { rows: split_arr } = await client.query(
      'INSERT INTO splits (bill_id, split_type, created_by, notes) VALUES ($1,$2,$3,$4) RETURNING *',
      [bill_id, 'itemwise', req.user.id, notes]
    );
    const split = split_arr[0];

    // Create participant map
    const participantMap = new Map();
    const spRows = [];

    for (const p of participants) {
      const key = p.user_id || p.guest_phone || p.guest_name;
      const token = generatePaymentToken();
      const { rows: [sp] } = await client.query(
        'INSERT INTO split_participants (split_id, user_id, guest_name, guest_phone, amount, payment_token) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
        [split.id, p.user_id || null, p.guest_name || null, p.guest_phone || null, 0, token]
      );
      participantMap.set(key, sp.id);
      spRows.push({ ...sp, key });
    }

    // Assign items
    const participantTotals = new Map();
    for (const assignment of assignments) {
      const { rows: [item] } = await client.query('SELECT * FROM bill_items WHERE id=$1', [assignment.bill_item_id]);
      if (!item) continue;
      
      const consumers = assignment.consumers;
      const shareAmount = parseFloat((item.total_price / consumers.length).toFixed(2));
      
      for (const consumer of consumers) {
        const key = consumer.user_id || consumer.guest_phone || consumer.guest_name;
        const spId = participantMap.get(key);
        if (!spId) continue;
        
        await client.query(
          'INSERT INTO item_assignments (bill_item_id, split_participant_id, share_count, total_shares, amount) VALUES ($1,$2,$3,$4,$5)',
          [item.id, spId, 1, consumers.length, shareAmount]
        );
        
        participantTotals.set(spId, (participantTotals.get(spId) || 0) + shareAmount);
      }
    }

    // Distribute tax/service proportionally by item amounts
    const amounts = Array.from(participantTotals.values());
    const taxShares = distributeProportionally(parseFloat(bill.tax), amounts);
    const scShares = distributeProportionally(parseFloat(bill.service_charge), amounts);
    const discShares = distributeProportionally(parseFloat(bill.discount), amounts);

    const updatedParticipants = [];
    let i = 0;
    for (const [spId, baseAmount] of participantTotals.entries()) {
      const finalAmount = parseFloat((baseAmount + taxShares[i] + scShares[i] - discShares[i]).toFixed(2));
      const { rows: [sp] } = await client.query(
        'UPDATE split_participants SET amount=$1, tax_share=$2, service_charge_share=$3, discount_share=$4 WHERE id=$5 RETURNING *',
        [finalAmount, taxShares[i], scShares[i], discShares[i], spId]
      );
      updatedParticipants.push({ ...sp, share_url: generateShareUrl(sp.payment_token) });
      i++;
    }

    await client.query('UPDATE bills SET split_type=$1, status=$2 WHERE id=$3', ['itemwise', 'split', bill_id]);
    await client.query('COMMIT');

    res.status(201).json({ split, participants: updatedParticipants });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Get split details
router.get('/:splitId', authenticate, async (req, res) => {
  try {
    const { rows: [split] } = await pool.query('SELECT * FROM splits WHERE id=$1', [req.params.splitId]);
    if (!split) return res.status(404).json({ error: 'Split not found' });

    const { rows: participants } = await pool.query(
      `SELECT sp.*, u.name, u.phone, u.avatar_url, u.upi_id,
              pr.status as payment_status, pr.id as payment_request_id,
              pr.gpay_link, pr.phonepe_link, pr.paytm_link, pr.upi_deep_link, pr.qr_code_url
       FROM split_participants sp
       LEFT JOIN users u ON sp.user_id = u.id
       LEFT JOIN payment_requests pr ON pr.split_participant_id = sp.id
       WHERE sp.split_id = $1`,
      [split.id]
    );

    const { rows: [bill] } = await pool.query('SELECT * FROM bills WHERE id=$1', [split.bill_id]);
    const { rows: items } = await pool.query('SELECT * FROM bill_items WHERE bill_id=$1', [split.bill_id]);

    res.json({ split, participants, bill: { ...bill, items } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user's split history
router.get('/', authenticate, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);
  try {
    const { rows } = await pool.query(
      `SELECT s.*, b.title, b.total, b.merchant_name, b.image_url,
              COUNT(sp.id) FILTER (WHERE sp.status='paid') as paid_count,
              COUNT(sp.id) as total_count
       FROM splits s
       JOIN bills b ON s.bill_id = b.id
       LEFT JOIN split_participants sp ON sp.split_id = s.id
       WHERE s.created_by=$1
       GROUP BY s.id, b.id
       ORDER BY s.created_at DESC LIMIT $2`,
      [req.user.id, limit]
    );
    res.json({ splits: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
