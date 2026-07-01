'use strict';

const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAdmin, requireAuth } = require('../middleware/auth');
const { fromApplication, completeness } = require('../lib/profile');

const router = express.Router();

function token() { return crypto.randomBytes(16).toString('hex'); }
function genPassword() {
  return 'vasea-' + crypto.randomBytes(4).toString('hex').toUpperCase().replace(/[O0I1]/g, 'X');
}

const APP_FIELDS = [
  'type', 'title', 'first_name', 'last_name', 'dob', 'gender', 'state',
  'work_email', 'personal_email', 'phone',
  'occupation', 'organisation', 'industry', 'qualification', 'linkedin',
  'company_name', 'abn', 'company_website', 'bio', 'heard_about'
];

// ---- Public: submit a membership application ----
router.post('/', (req, res) => {
  const b = req.body || {};
  const type = b.type === 'corporate' ? 'corporate' : 'individual';
  if (!b.first_name || !b.last_name || !b.work_email || !b.state)
    return res.status(400).json({ error: 'Please complete the required personal and contact fields.' });
  if (!b.consent_terms || !b.consent_conduct)
    return res.status(400).json({ error: 'You must accept the Terms and Code of Conduct.' });

  const referrers = Array.isArray(b.referrers) ? b.referrers.filter(r => r && (r.name || r.email)) : [];
  const required = referrers.filter(r => r.required);
  if (required.length < 1 || !required[0].name || !required[0].email)
    return res.status(400).json({ error: 'At least one referrer (name and email) is required.' });
  if (referrers.length > 3) return res.status(400).json({ error: 'A maximum of three referrers is allowed.' });

  const vals = {};
  for (const f of APP_FIELDS) vals[f] = b[f] != null ? String(b[f]) : null;
  vals.type = type;
  vals.consent_terms = b.consent_terms ? 1 : 0;
  vals.consent_conduct = b.consent_conduct ? 1 : 0;
  vals.consent_news = b.consent_news ? 1 : 0;

  const cols = [...APP_FIELDS, 'consent_terms', 'consent_conduct', 'consent_news'];
  const info = db.prepare(
    `INSERT INTO applications (${cols.join(',')}) VALUES (${cols.map(c => '@' + c).join(',')})`
  ).run(vals);
  const appId = info.lastInsertRowid;

  const insRef = db.prepare(
    'INSERT INTO referrers (application_id, name, email, is_required, status, token) VALUES (?,?,?,?,?,?)'
  );
  referrers.forEach((r, i) => insRef.run(appId, r.name || '', r.email || '', (r.required || i === 0) ? 1 : 0, 'pending', token()));

  res.status(201).json({ ok: true, id: appId });
});

// ---- Public: referrer confirmation ----
router.get('/referrer/:token', (req, res) => {
  const ref = db.prepare('SELECT * FROM referrers WHERE token = ?').get(req.params.token);
  if (!ref) return res.status(404).json({ error: 'Invalid or expired link' });
  const a = db.prepare('SELECT * FROM applications WHERE id = ?').get(ref.application_id);
  res.json({
    referrer: { name: ref.name, status: ref.status, is_required: ref.is_required },
    applicant: a ? {
      name: [a.title, a.first_name, a.last_name].filter(Boolean).join(' '),
      type: a.type, occupation: a.occupation, organisation: a.organisation,
      company_name: a.company_name, state: a.state, bio: a.bio
    } : null
  });
});

router.post('/referrer/:token', (req, res) => {
  const ref = db.prepare('SELECT * FROM referrers WHERE token = ?').get(req.params.token);
  if (!ref) return res.status(404).json({ error: 'Invalid or expired link' });
  const decision = req.body && req.body.decision === 'confirmed' ? 'confirmed' : 'declined';
  db.prepare("UPDATE referrers SET status=?, note=?, responded_at=datetime('now') WHERE id=?")
    .run(decision, (req.body && req.body.note) || '', ref.id);
  // When the required referrer confirms, advance to admin review.
  if (decision === 'confirmed' && ref.is_required) {
    db.prepare("UPDATE applications SET status='admin_review' WHERE id=? AND status='referrer_verification'")
      .run(ref.application_id);
  }
  res.json({ ok: true, decision });
});

// ---- Member: referral requests addressed to me (matched by email) ----
router.get('/referrer-requests/mine', requireAuth, (req, res) => {
  const u = db.prepare('SELECT email, username FROM users WHERE id=?').get(req.user.id);
  const email = (u && (u.email || u.username)) || '';
  const rows = db.prepare(`
    SELECT r.id, r.token, r.status, r.is_required, r.created_at,
           a.id AS application_id, a.type, a.title, a.first_name, a.last_name,
           a.occupation, a.organisation, a.industry, a.company_name, a.state, a.bio, a.status AS app_status
    FROM referrers r JOIN applications a ON a.id = r.application_id
    WHERE lower(r.email) = lower(?) AND r.status = 'pending'
    ORDER BY r.created_at DESC, r.id DESC`).all(email);
  res.json(rows);
});

// ---- Admin: review queue ----
function refsFor(appId) {
  return db.prepare('SELECT id, name, email, is_required, status, token, responded_at FROM referrers WHERE application_id=? ORDER BY is_required DESC, id').all(appId);
}

router.get('/', requireAdmin, (_req, res) => {
  const apps = db.prepare('SELECT * FROM applications ORDER BY id DESC').all();
  for (const a of apps) {
    const refs = refsFor(a.id);
    a.referrers = refs;
    a.ref_confirmed = refs.filter(r => r.status === 'confirmed').length;
    a.ref_total = refs.length;
    a.required_status = (refs.find(r => r.is_required) || {}).status || 'pending';
  }
  res.json(apps);
});

router.get('/:id', requireAdmin, (req, res) => {
  const a = db.prepare('SELECT * FROM applications WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Not found' });
  a.referrers = refsFor(a.id);
  res.json(a);
});

// Approve — creates a member login + seeds CV profile. Works as an override at any status.
router.post('/:id/approve', requireAdmin, (req, res) => {
  const a = db.prepare('SELECT * FROM applications WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Not found' });

  const email = a.work_email;
  let user = db.prepare('SELECT * FROM users WHERE email=? OR username=?').get(email, email);
  let tempPassword = null;
  if (!user) {
    tempPassword = genPassword();
    let username = email;
    if (db.prepare('SELECT id FROM users WHERE username=?').get(username))
      username = (email || 'member').split('@')[0] + '-' + Date.now().toString().slice(-4);
    const profile = fromApplication(a);
    const pct = completeness(profile, a.type).pct;
    const info = db.prepare(
      `INSERT INTO users (username, email, full_name, password_hash, role, status, member_type, profile_json, profile_completion)
       VALUES (?,?,?,?,?,?,?,?,?)`
    ).run(username, email, [a.first_name, a.last_name].filter(Boolean).join(' '),
          bcrypt.hashSync(tempPassword, 10), 'member', 'active', a.type, JSON.stringify(profile), pct);
    user = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
  }
  db.prepare("UPDATE applications SET status='approved', user_id=?, reviewed_at=datetime('now') WHERE id=?")
    .run(user.id, a.id);
  res.json({
    user: { id: user.id, username: user.username, email: user.email, full_name: user.full_name },
    tempPassword, existed: !tempPassword
  });
});

router.post('/:id/reject', requireAdmin, (req, res) => {
  const a = db.prepare('SELECT id FROM applications WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Not found' });
  db.prepare("UPDATE applications SET status='rejected', reviewed_at=datetime('now') WHERE id=?").run(a.id);
  res.json({ ok: true });
});

router.delete('/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM applications WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
