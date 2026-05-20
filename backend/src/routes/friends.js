const express = require('express');
const { pool } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.phone, u.avatar_url, u.upi_id, f.nickname, f.created_at,
              (SELECT COUNT(*) FROM split_participants sp JOIN splits s ON sp.split_id=s.id
               WHERE sp.user_id=u.id AND s.created_by=$1) as split_count
       FROM friends f JOIN users u ON f.friend_id=u.id WHERE f.user_id=$1 ORDER BY split_count DESC, f.created_at DESC`,
      [req.user.id]
    );
    res.json({ friends: rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/frequent', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.phone, u.avatar_url, u.upi_id, COUNT(*) as split_count
       FROM split_participants sp JOIN splits s ON sp.split_id=s.id JOIN users u ON sp.user_id=u.id
       WHERE s.created_by=$1 AND sp.user_id!=$1 GROUP BY u.id ORDER BY split_count DESC LIMIT 8`,
      [req.user.id]
    );
    res.json({ friends: rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authenticate, async (req, res) => {
  const { friend_id, nickname } = req.body;
  if (!friend_id) return res.status(400).json({ error: 'friend_id required' });
  try {
    await pool.query(
      'INSERT INTO friends (user_id,friend_id,nickname) VALUES($1,$2,$3) ON CONFLICT(user_id,friend_id) DO UPDATE SET nickname=EXCLUDED.nickname',
      [req.user.id, friend_id, nickname]
    );
    await pool.query(
      'INSERT INTO friends (user_id,friend_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
      [friend_id, req.user.id]
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:friendId', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM friends WHERE user_id=$1 AND friend_id=$2', [req.user.id, req.params.friendId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
