'use strict';

const express = require('express');
const db = require('../db');
const { requireAdmin, requireAuth, authOptional } = require('../middleware/auth');

const router = express.Router();

function syncCount(circleId) {
  db.prepare(
    'UPDATE circles SET member_count = (SELECT COUNT(*) FROM circle_members WHERE circle_id = ?) WHERE id = ?'
  ).run(circleId, circleId);
}

// Public: list circles (teaser data — counts, lead, category). When logged in, flags joined circles.
router.get('/', authOptional, (req, res) => {
  const circles = db.prepare('SELECT * FROM circles ORDER BY status, sort_order, id').all();
  if (req.user) {
    const mine = new Set(
      db.prepare('SELECT circle_id FROM circle_members WHERE user_id=?').all(req.user.id).map(r => r.circle_id)
    );
    for (const c of circles) c.joined = mine.has(c.id) ? 1 : 0;
  }
  res.json(circles);
});

router.get('/stats', (_req, res) => {
  const active = db.prepare("SELECT COUNT(*) c FROM circles WHERE status='active'").get().c;
  const forming = db.prepare("SELECT COUNT(*) c FROM circles WHERE status='forming'").get().c;
  const members = db.prepare('SELECT COALESCE(SUM(member_count),0) c FROM circles').get().c;
  const offers = db.prepare("SELECT COUNT(*) c FROM offers WHERE status='open'").get().c;
  res.json({ activeCircles: active, formingCircles: forming, totalMembers: members, openOffers: offers });
});

// Public: members of a circle
router.get('/:id/members', (req, res) => {
  res.json(db.prepare(
    `SELECT * FROM circle_members WHERE circle_id = ?
     ORDER BY CASE WHEN role='Lead' THEN 0 ELSE 1 END, sort_order, id`
  ).all(req.params.id));
});

// Public detail (members + activities + offer counts). Offer items only for logged-in users.
router.get('/:id', authOptional, (req, res) => {
  const circle = db.prepare('SELECT * FROM circles WHERE id = ?').get(req.params.id);
  if (!circle) return res.status(404).json({ error: 'Circle not found' });
  const members = db.prepare(
    `SELECT * FROM circle_members WHERE circle_id = ?
     ORDER BY CASE WHEN role='Lead' THEN 0 ELSE 1 END, sort_order, id`
  ).all(circle.id);
  const activities = db.prepare(
    `SELECT * FROM posts WHERE circle_id = ? AND status='published'
     ORDER BY COALESCE(event_date, published_at) DESC, id DESC`
  ).all(circle.id);
  const have = db.prepare("SELECT COUNT(*) c FROM offers WHERE circle_id=? AND kind='have' AND status='open'").get(circle.id).c;
  const need = db.prepare("SELECT COUNT(*) c FROM offers WHERE circle_id=? AND kind='need' AND status='open'").get(circle.id).c;
  const out = { ...circle, members, activities, offers: { have, need } };
  if (req.user) {
    out.joined = !!db.prepare('SELECT 1 FROM circle_members WHERE circle_id=? AND user_id=?').get(circle.id, req.user.id);
    out.offers.items = db.prepare(
      "SELECT * FROM offers WHERE circle_id=? AND status='open' ORDER BY created_at DESC, id DESC"
    ).all(circle.id);
  }
  res.json(out);
});

// Member self-service: join / leave a circle (a member may join many circles)
router.post('/:id/join', requireAuth, (req, res) => {
  const circle = db.prepare('SELECT * FROM circles WHERE id=?').get(req.params.id);
  if (!circle) return res.status(404).json({ error: 'Circle not found' });
  const exists = db.prepare('SELECT id FROM circle_members WHERE circle_id=? AND user_id=?').get(circle.id, req.user.id);
  if (!exists) {
    db.prepare('INSERT INTO circle_members (circle_id, user_id, name, role, profession, sort_order) VALUES (?,?,?,?,?,?)')
      .run(circle.id, req.user.id, req.user.full_name || req.user.username, 'Member', '', 999);
    syncCount(circle.id);
  }
  res.json({ ok: true, joined: true });
});

router.post('/:id/leave', requireAuth, (req, res) => {
  db.prepare('DELETE FROM circle_members WHERE circle_id=? AND user_id=?').run(req.params.id, req.user.id);
  syncCount(req.params.id);
  res.json({ ok: true, joined: false });
});

// ---- Circle members admin CRUD ----
router.post('/:id/members', requireAdmin, (req, res) => {
  const circle = db.prepare('SELECT id FROM circles WHERE id=?').get(req.params.id);
  if (!circle) return res.status(404).json({ error: 'Circle not found' });
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name required' });
  const info = db.prepare(
    'INSERT INTO circle_members (circle_id, name, role, profession, photo_url, sort_order) VALUES (?,?,?,?,?,?)'
  ).run(circle.id, b.name, b.role || 'Member', b.profession || '', b.photo_url || '', Number(b.sort_order) || 0);
  syncCount(circle.id);
  res.status(201).json(db.prepare('SELECT * FROM circle_members WHERE id=?').get(info.lastInsertRowid));
});

router.put('/member/:mid', requireAdmin, (req, res) => {
  const e = db.prepare('SELECT * FROM circle_members WHERE id=?').get(req.params.mid);
  if (!e) return res.status(404).json({ error: 'Not found' });
  const b = { ...e, ...req.body };
  db.prepare('UPDATE circle_members SET name=?, role=?, profession=?, photo_url=?, sort_order=? WHERE id=?')
    .run(b.name, b.role, b.profession, b.photo_url, Number(b.sort_order) || 0, e.id);
  res.json(db.prepare('SELECT * FROM circle_members WHERE id=?').get(e.id));
});

router.delete('/member/:mid', requireAdmin, (req, res) => {
  const m = db.prepare('SELECT circle_id FROM circle_members WHERE id=?').get(req.params.mid);
  db.prepare('DELETE FROM circle_members WHERE id=?').run(req.params.mid);
  if (m) syncCount(m.circle_id);
  res.json({ ok: true });
});

// ---- Circle CRUD ----
router.post('/', requireAdmin, (req, res) => {
  const b = req.body || {};
  const info = db.prepare(
    `INSERT INTO circles (name, category, description, team_lead, member_count, icon, status, sort_order)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(b.name, b.category || 'professional', b.description || '', b.team_lead || '',
        Number(b.member_count) || 0, b.icon || '', b.status || 'active', Number(b.sort_order) || 0);
  res.status(201).json(db.prepare('SELECT * FROM circles WHERE id=?').get(info.lastInsertRowid));
});

router.put('/:id', requireAdmin, (req, res) => {
  const e = db.prepare('SELECT * FROM circles WHERE id=?').get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Not found' });
  const b = { ...e, ...req.body };
  db.prepare(
    `UPDATE circles SET name=?, category=?, description=?, team_lead=?, member_count=?, icon=?, status=?, sort_order=? WHERE id=?`
  ).run(b.name, b.category, b.description, b.team_lead, Number(b.member_count) || 0, b.icon, b.status, Number(b.sort_order) || 0, e.id);
  res.json(db.prepare('SELECT * FROM circles WHERE id=?').get(e.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM circles WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
