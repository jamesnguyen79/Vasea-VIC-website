'use strict';

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { emptyProfile, completeness } = require('../lib/profile');

const router = express.Router();

function load(user) {
  let profile;
  try { profile = user.profile_json ? JSON.parse(user.profile_json) : null; } catch (_) { profile = null; }
  if (!profile) profile = emptyProfile(user.member_type || 'individual');
  const comp = completeness(profile, user.member_type || 'individual');
  return {
    id: user.id, username: user.username, full_name: user.full_name, email: user.email,
    role: user.role, member_type: user.member_type || 'individual',
    profile, completion: comp.pct, sections: comp.sections
  };
}

// Current user's CV profile
router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json(load(user));
});

router.put('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Not found' });
  const type = user.member_type || 'individual';
  const profile = (req.body && req.body.profile) || emptyProfile(type);
  const pct = completeness(profile, type).pct;
  db.prepare('UPDATE users SET profile_json=?, profile_completion=? WHERE id=?')
    .run(JSON.stringify(profile), pct, user.id);
  res.json(load(db.prepare('SELECT * FROM users WHERE id=?').get(user.id)));
});

// View another member's CV (logged-in members only)
router.get('/:id', requireAuth, (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id=? AND role IN ('member','admin')").get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Not found' });
  const data = load(user);
  delete data.email; // keep contact private on public-facing view
  res.json(data);
});

module.exports = router;
