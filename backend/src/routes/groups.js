const express = require('express');
const { pool } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT g.*, COUNT(DISTINCT gm.user_id) as member_count,
              (SELECT COUNT(*) FROM bills WHERE group_id=g.id) as bill_count
       FROM groups g JOIN group_members gm ON gm.group_id=g.id
       WHERE gm.user_id=$1 GROUP BY g.id ORDER BY g.created_at DESC`,
      [req.user.id]
    );
    res.json({ groups: rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authenticate, async (req, res) => {
  const { name, description, member_ids } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [group] } = await client.query(
      'INSERT INTO groups (name,description,created_by) VALUES($1,$2,$3) RETURNING *',
      [name, description, req.user.id]
    );
    await client.query('INSERT INTO group_members (group_id,user_id,role) VALUES($1,$2,$3)', [group.id, req.user.id, 'admin']);
    for (const mid of member_ids || []) {
      await client.query('INSERT INTO group_members (group_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [group.id, mid]);
    }
    await client.query('COMMIT');
    res.status(201).json({ group });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally { client.release(); }
});

router.get('/:groupId', authenticate, async (req, res) => {
  try {
    const { rows: [group] } = await pool.query('SELECT * FROM groups WHERE id=$1', [req.params.groupId]);
    if (!group) return res.status(404).json({ error: 'Not found' });
    const { rows: members } = await pool.query(
      'SELECT u.id,u.name,u.phone,u.avatar_url,u.upi_id,gm.role FROM group_members gm JOIN users u ON gm.user_id=u.id WHERE gm.group_id=$1',
      [req.params.groupId]
    );
    res.json({ group: { ...group, members } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:groupId/members', authenticate, async (req, res) => {
  const { user_ids } = req.body;
  try {
    for (const uid of user_ids || []) {
      await pool.query('INSERT INTO group_members (group_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [req.params.groupId, uid]);
    }
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:groupId/members/:userId', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM group_members WHERE group_id=$1 AND user_id=$2', [req.params.groupId, req.params.userId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
