'use strict';

const express = require('express');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', (_req, res) => {
  res.json(db.prepare("SELECT * FROM bod_members WHERE status='published' ORDER BY sort_order, id").all());
});

router.get('/admin/all', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM bod_members ORDER BY sort_order, id').all());
});

router.post('/', requireAdmin, (req, res) => {
  const b = req.body || {};
  const info = db.prepare(
    'INSERT INTO bod_members (name, title, bio, photo_url, sort_order, status) VALUES (?,?,?,?,?,?)'
  ).run(b.name, b.title || '', b.bio || '', b.photo_url || '', Number(b.sort_order) || 0, b.status || 'published');
  res.status(201).json(db.prepare('SELECT * FROM bod_members WHERE id=?').get(info.lastInsertRowid));
});

router.put('/:id', requireAdmin, (req, res) => {
  const e = db.prepare('SELECT * FROM bod_members WHERE id=?').get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Not found' });
  const b = { ...e, ...req.body };
  db.prepare('UPDATE bod_members SET name=?, title=?, bio=?, photo_url=?, sort_order=?, status=? WHERE id=?')
    .run(b.name, b.title, b.bio, b.photo_url, Number(b.sort_order) || 0, b.status, e.id);
  res.json(db.prepare('SELECT * FROM bod_members WHERE id=?').get(e.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM bod_members WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
