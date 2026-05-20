const express = require('express');
const { pool } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Create bill after OCR
router.post('/', authenticate, async (req, res) => {
  const { title, merchant_name, bill_date, subtotal, tax, service_charge, discount, total, image_url, ocr_raw, ocr_confidence, items } = req.body;
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [bill] } = await client.query(
      `INSERT INTO bills (created_by, title, merchant_name, bill_date, subtotal, tax, service_charge, discount, total, image_url, ocr_raw, ocr_confidence)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [req.user.id, title || merchant_name || 'Bill', merchant_name, bill_date || new Date(), subtotal || 0, tax || 0, service_charge || 0, discount || 0, total, image_url, ocr_raw ? JSON.stringify(ocr_raw) : null, ocr_confidence || 0]
    );

    const billItems = [];
    if (items?.length) {
      for (const item of items) {
        const { rows: [bi] } = await client.query(
          `INSERT INTO bill_items (bill_id, name, quantity, unit_price, total_price)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [bill.id, item.name, item.quantity || 1, item.unit_price, item.total_price]
        );
        billItems.push(bi);
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ bill: { ...bill, items: billItems } });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Update bill items (manual correction)
router.put('/:billId/items', authenticate, async (req, res) => {
  const { items } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM bill_items WHERE bill_id=$1', [req.params.billId]);
    
    const billItems = [];
    for (const item of items) {
      const { rows: [bi] } = await client.query(
        'INSERT INTO bill_items (bill_id, name, quantity, unit_price, total_price) VALUES ($1,$2,$3,$4,$5) RETURNING *',
        [req.params.billId, item.name, item.quantity || 1, item.unit_price, item.total_price]
      );
      billItems.push(bi);
    }

    // Recalculate subtotal
    const subtotal = items.reduce((s, i) => s + parseFloat(i.total_price), 0);
    await client.query('UPDATE bills SET subtotal=$1, updated_at=NOW() WHERE id=$2', [subtotal, req.params.billId]);
    
    await client.query('COMMIT');
    res.json({ items: billItems });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Get bill with items
router.get('/:billId', authenticate, async (req, res) => {
  try {
    const { rows: [bill] } = await pool.query('SELECT * FROM bills WHERE id=$1 AND created_by=$2', [req.params.billId, req.user.id]);
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    
    const { rows: items } = await pool.query('SELECT * FROM bill_items WHERE bill_id=$1 ORDER BY created_at', [bill.id]);
    res.json({ bill: { ...bill, items } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get recent bills
router.get('/', authenticate, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);
  const offset = parseInt(req.query.offset) || 0;
  try {
    const { rows } = await pool.query(
      'SELECT b.*, (SELECT COUNT(*) FROM split_participants sp JOIN splits s ON sp.split_id=s.id WHERE s.bill_id=b.id) as participant_count FROM bills b WHERE b.created_by=$1 ORDER BY b.created_at DESC LIMIT $2 OFFSET $3',
      [req.user.id, limit, offset]
    );
    res.json({ bills: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete bill
router.delete('/:billId', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM bills WHERE id=$1 AND created_by=$2', [req.params.billId, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
