'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT id, username, email, full_name, role, status, created_at FROM users ORDER BY id').all());
});

router.post('/', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.username || !b.password) return res.status(400).json({ error: 'Username and password required' });
  const exists = db.prepare('SELECT id FROM users WHERE username=?').get(b.username);
  if (exists) return res.status(409).json({ error: 'Username already exists' });
  const info = db.prepare(
    'INSERT INTO users (username, email, full_name, password_hash, role, status) VALUES (?,?,?,?,?,?)'
  ).run(b.username, b.email || '', b.full_name || '', bcrypt.hashSync(b.password, 10),
        b.role === 'admin' ? 'admin' : 'member', b.status || 'active');
  res.status(201).json(db.prepare('SELECT id, username, email, full_name, role, status FROM users WHERE id=?').get(info.lastInsertRowid));
});

router.put('/:id', requireAdmin, (req, res) => {
  const e = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Not found' });
  const b = req.body || {};
  db.prepare('UPDATE users SET email=?, full_name=?, role=?, status=? WHERE id=?')
    .run(b.email ?? e.email, b.full_name ?? e.full_name, b.role || e.role, b.status || e.status, e.id);
  if (b.password) db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(b.password, 10), e.id);
  res.json(db.prepare('SELECT id, username, email, full_name, role, status FROM users WHERE id=?').get(e.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account' });
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
