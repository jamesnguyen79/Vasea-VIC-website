'use strict';

const express = require('express');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

function slugify(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

// GET /api/posts?type=news|event&status=published&limit=
// Public sees published only; admin (via /api/admin/posts) sees all.
router.get('/', (req, res) => {
  const { type, limit, circle_id } = req.query;
  let sql = "SELECT * FROM posts WHERE status = 'published'";
  const params = [];
  if (type) { sql += ' AND type = ?'; params.push(type); }
  if (circle_id) { sql += ' AND circle_id = ?'; params.push(Number(circle_id)); }
  sql += " ORDER BY COALESCE(event_date, published_at) DESC, id DESC";
  if (limit) { sql += ' LIMIT ?'; params.push(Number(limit)); }
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

// ---- Admin CRUD ----
router.get('/admin/all', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM posts ORDER BY id DESC').all());
});

router.post('/', requireAdmin, (req, res) => {
  const b = req.body || {};
  const info = db.prepare(
    `INSERT INTO posts (type, title, slug, summary, body, image_url, location, event_date, source_url, is_vic, status, circle_id, published_at)
     VALUES (@type,@title,@slug,@summary,@body,@image_url,@location,@event_date,@source_url,@is_vic,@status,@circle_id,@published_at)`
  ).run({
    type: b.type === 'event' ? 'event' : 'news',
    title: b.title, slug: slugify(b.slug || b.title),
    summary: b.summary || '', body: b.body || '', image_url: b.image_url || '',
    location: b.location || null, event_date: b.event_date || null, source_url: b.source_url || '',
    is_vic: b.is_vic ? 1 : 0,
    status: b.status === 'draft' ? 'draft' : 'published',
    circle_id: b.circle_id || null,
    published_at: b.published_at || new Date().toISOString().slice(0, 10)
  });
  res.status(201).json(db.prepare('SELECT * FROM posts WHERE id = ?').get(info.lastInsertRowid));
});

router.put('/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const b = { ...existing, ...req.body };
  db.prepare(
    `UPDATE posts SET type=@type, title=@title, slug=@slug, summary=@summary, body=@body, image_url=@image_url,
      location=@location, event_date=@event_date, source_url=@source_url, is_vic=@is_vic, status=@status, circle_id=@circle_id, published_at=@published_at
     WHERE id=@id`
  ).run({
    id: existing.id,
    type: b.type === 'event' ? 'event' : 'news',
    title: b.title, slug: slugify(b.slug || b.title),
    summary: b.summary || '', body: b.body || '', image_url: b.image_url || '',
    location: b.location || null, event_date: b.event_date || null, source_url: b.source_url || '',
    is_vic: b.is_vic ? 1 : 0,
    status: b.status === 'draft' ? 'draft' : 'published',
    circle_id: (b.circle_id === '' || b.circle_id == null) ? null : Number(b.circle_id),
    published_at: b.published_at || existing.published_at
  });
  res.json(db.prepare('SELECT * FROM posts WHERE id = ?').get(existing.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
