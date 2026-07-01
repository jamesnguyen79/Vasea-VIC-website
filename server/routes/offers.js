'use strict';

const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Members only: the "I have / I need" board. Requires any logged-in user.
router.get('/', requireAuth, (req, res) => {
  const { kind, circle_id } = req.query;
  let sql = `SELECT o.*, c.name AS circle_name, c.icon AS circle_icon
             FROM offers o LEFT JOIN circles c ON c.id = o.circle_id
             WHERE o.status='open'`;
  const params = [];
  if (kind) { sql += ' AND o.kind = ?'; params.push(kind); }
  if (circle_id) { sql += ' AND o.circle_id = ?'; params.push(Number(circle_id)); }
  sql += ' ORDER BY o.created_at DESC, o.id DESC';
  res.json(db.prepare(sql).all(...params));
});

// Public teaser: counts only (no detail) so non-members are enticed to join.
router.get('/teaser', (_req, res) => {
  const have = db.prepare("SELECT COUNT(*) c FROM offers WHERE kind='have' AND status='open'").get().c;
  const need = db.prepare("SELECT COUNT(*) c FROM offers WHERE kind='need' AND status='open'").get().c;
  const sample = db.prepare("SELECT kind, title FROM offers WHERE status='open' ORDER BY id DESC LIMIT 3").all();
  res.json({ have, need, sample });
});

// A logged-in member can post an offer/request.
router.post('/', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ error: 'Title required' });
  const info = db.prepare(
    'INSERT INTO offers (kind, title, description, member_name, circle_id, status) VALUES (?,?,?,?,?,?)'
  ).run(b.kind === 'need' ? 'need' : 'have', b.title, b.description || '',
        b.member_name || req.user.full_name || req.user.username,
        b.circle_id || null, 'open');
  res.status(201).json(db.prepare('SELECT * FROM offers WHERE id=?').get(info.lastInsertRowid));
});

router.get('/admin/all', requireAdmin, (_req, res) => {
  res.json(db.prepare(
    `SELECT o.*, c.name AS circle_name FROM offers o LEFT JOIN circles c ON c.id=o.circle_id ORDER BY o.id DESC`
  ).all());
});

router.put('/:id', requireAdmin, (req, res) => {
  const e = db.prepare('SELECT * FROM offers WHERE id=?').get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Not found' });
  const b = { ...e, ...req.body };
  db.prepare('UPDATE offers SET kind=?, title=?, description=?, member_name=?, circle_id=?, status=? WHERE id=?')
    .run(b.kind, b.title, b.description, b.member_name, b.circle_id || null, b.status, e.id);
  res.json(db.prepare('SELECT * FROM offers WHERE id=?').get(e.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM offers WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
