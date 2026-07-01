'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'vasea-vic.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  full_name TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',          -- 'admin' | 'member'
  status TEXT NOT NULL DEFAULT 'active',          -- 'active' | 'pending' | 'disabled'
  member_type TEXT DEFAULT 'individual',          -- 'individual' | 'corporate'
  profile_json TEXT,
  profile_completion INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bod_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  title TEXT,                                     -- e.g. Co-President ...
  bio TEXT,
  photo_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL DEFAULT 'news',              -- 'news' | 'event'
  title TEXT NOT NULL,
  slug TEXT,
  summary TEXT,
  body TEXT,
  image_url TEXT,
  location TEXT,                                   -- for events
  event_date TEXT,                                -- ISO date for events
  source_url TEXT,
  is_vic INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published',        -- 'published' | 'draft'
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS circles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'professional',   -- 'professional' | 'interest'
  description TEXT,
  team_lead TEXT,
  member_count INTEGER NOT NULL DEFAULT 0,
  icon TEXT,
  status TEXT NOT NULL DEFAULT 'active',            -- 'active' | 'forming'
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS circle_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  circle_id INTEGER NOT NULL,
  user_id INTEGER,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'Member',                      -- 'Lead' | 'Member'
  profession TEXT,
  photo_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'have',               -- 'have' (I have) | 'need' (I need)
  title TEXT NOT NULL,
  description TEXT,
  member_name TEXT,
  circle_id INTEGER,
  status TEXT NOT NULL DEFAULT 'open',              -- 'open' | 'closed'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  profession TEXT,
  interest TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',               -- 'new' | 'contacted' | 'approved'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL DEFAULT 'individual',         -- 'individual' | 'corporate'
  status TEXT NOT NULL DEFAULT 'referrer_verification', -- referrer_verification | admin_review | approved | rejected
  -- personal
  title TEXT, first_name TEXT, last_name TEXT, dob TEXT, gender TEXT, state TEXT,
  -- contact
  work_email TEXT, personal_email TEXT, phone TEXT,
  -- professional (individual)
  occupation TEXT, organisation TEXT, industry TEXT, qualification TEXT, linkedin TEXT,
  -- corporate
  company_name TEXT, abn TEXT, company_website TEXT,
  -- about
  bio TEXT, heard_about TEXT,
  -- consents
  consent_terms INTEGER DEFAULT 0, consent_conduct INTEGER DEFAULT 0, consent_news INTEGER DEFAULT 0,
  user_id INTEGER,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS referrers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  is_required INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',           -- pending | confirmed | declined
  token TEXT NOT NULL,
  note TEXT,
  responded_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
);
`);

// --- lightweight migrations for existing databases ---
const postCols = db.prepare("PRAGMA table_info(posts)").all();
if (!postCols.some(c => c.name === 'circle_id')) {
  db.exec('ALTER TABLE posts ADD COLUMN circle_id INTEGER');
}
const cmCols = db.prepare("PRAGMA table_info(circle_members)").all();
if (!cmCols.some(c => c.name === 'user_id')) {
  db.exec('ALTER TABLE circle_members ADD COLUMN user_id INTEGER');
}
const userCols = db.prepare("PRAGMA table_info(users)").all();
for (const [col, ddl] of [
  ['member_type', "ALTER TABLE users ADD COLUMN member_type TEXT DEFAULT 'individual'"],
  ['profile_json', 'ALTER TABLE users ADD COLUMN profile_json TEXT'],
  ['profile_completion', 'ALTER TABLE users ADD COLUMN profile_completion INTEGER DEFAULT 0']
]) {
  if (!userCols.some(c => c.name === col)) db.exec(ddl);
}

module.exports = db;
