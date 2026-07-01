'use strict';

const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

function genPassword() {
  // readable temporary password, e.g. "vasea-7K3Q8M"
  const part = crypto.randomBytes(4).toString('hex').toUpperCase().replace(/[O0I1]/g, 'X');
  return 'vasea-' + part;
}

// Public membership-interest submission
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.full_name || !b.email) return res.status(400).json({ error: 'Name and email are required' });
  db.prepare(
    'INSERT INTO registrations (full_name, email, phone, profession, interest, message) VALUES (?,?,?,?,?,?)'
  ).run(b.full_name, b.email, b.phone || '', b.profession || '', b.interest || '', b.message || '');
  res.status(201).json({ ok: true });
});

// Admin list — flags whether a login account already exists for this email
router.get('/', requireAdmin, (_req, res) => {
  res.json(db.prepare(
    `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.email = r.email) AS has_account
     FROM registrations r ORDER BY r.id DESC`
  ).all());
});

// Approve a registration: create a member login account + temporary password
router.post('/:id/approve', requireAdmin, (req, res) => {
  const r = db.prepare('SELECT * FROM registrations WHERE id=?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Registration not found' });

  let user = db.prepare('SELECT * FROM users WHERE email=? OR username=?').get(r.email, r.email);
  let tempPassword = null;

  if (!user) {
    tempPassword = (req.body && req.body.password) || genPassword();
    let username = r.email;
    if (db.prepare('SELECT id FROM users WHERE username=?').get(username)) {
      username = r.email.split('@')[0] + '-' + Date.now().toString().slice(-4);
    }
    const info = db.prepare(
      'INSERT INTO users (username, email, full_name, password_hash, role, status) VALUES (?,?,?,?,?,?)'
    ).run(username, r.email, r.full_name, bcrypt.hashSync(tempPassword, 10), 'member', 'active');
    user = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
  }

  db.prepare("UPDATE registrations SET status='approved' WHERE id=?").run(r.id);
  res.json({
    user: { id: user.id, username: user.username, email: user.email, full_name: user.full_name },
    tempPassword,
    existed: !tempPassword
  });
});

router.put('/:id', requireAdmin, (req, res) => {
  const e = db.prepare('SELECT * FROM registrations WHERE id=?').get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE registrations SET status=? WHERE id=?').run(req.body.status || e.status, e.id);
  res.json(db.prepare('SELECT * FROM registrations WHERE id=?').get(e.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM registrations WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
