const express = require('express');
const jwt = require('jsonwebtoken');
const admin = require('firebase-admin');
const { pool } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

// Verify Firebase OTP token and create/login user
router.post('/verify-otp', async (req, res) => {
  const { idToken, phone, name } = req.body;
  if (!idToken) return res.status(400).json({ error: 'idToken required' });

  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    const firebaseUid = decoded.uid;
    const phoneNumber = phone || decoded.phone_number;

    let { rows } = await pool.query('SELECT * FROM users WHERE firebase_uid=$1 OR phone=$2', [firebaseUid, phoneNumber]);
    
    let user;
    if (rows.length) {
      user = rows[0];
      await pool.query('UPDATE users SET firebase_uid=$1, updated_at=NOW() WHERE id=$2', [firebaseUid, user.id]);
    } else {
      const result = await pool.query(
        'INSERT INTO users (phone, name, firebase_uid) VALUES ($1,$2,$3) RETURNING *',
        [phoneNumber, name || phoneNumber, firebaseUid]
      );
      user = result.rows[0];
    }

    const token = signToken(user.id);
    res.json({ token, user: { id: user.id, phone: user.phone, name: user.name, upi_id: user.upi_id, avatar_url: user.avatar_url } });
  } catch (err) {
    console.error('OTP verify error:', err.message);
    res.status(401).json({ error: 'Invalid OTP token' });
  }
});

// Update profile
router.put('/profile', authenticate, async (req, res) => {
  const { name, upi_id, avatar_url } = req.body;
  try {
    const { rows } = await pool.query(
      'UPDATE users SET name=COALESCE($1,name), upi_id=COALESCE($2,upi_id), avatar_url=COALESCE($3,avatar_url), updated_at=NOW() WHERE id=$4 RETURNING *',
      [name, upi_id, avatar_url, req.user.id]
    );
    res.json({ user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get profile
router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

// Search users by phone
router.get('/search', authenticate, async (req, res) => {
  const { phone } = req.query;
  if (!phone) return res.status(400).json({ error: 'phone required' });
  try {
    const { rows } = await pool.query(
      'SELECT id, phone, name, avatar_url, upi_id FROM users WHERE phone ILIKE $1 AND id != $2 LIMIT 10',
      [`%${phone}%`, req.user.id]
    );
    res.json({ users: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
