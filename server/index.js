'use strict';

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cookieParser = require('cookie-parser');

// Ensure DB exists and is seeded on first boot.
const dbPath = path.join(__dirname, '..', 'data', 'vasea-vic.db');
const freshDb = !fs.existsSync(dbPath);
require('./db');
if (freshDb) {
  console.log('No database found — seeding initial VASEA VIC data...');
  require('./seed');
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/bod', require('./routes/bod'));
app.use('/api/circles', require('./routes/circles'));
app.use('/api/offers', require('./routes/offers'));
app.use('/api/registrations', require('./routes/registrations'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/users', require('./routes/users'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/upload', require('./routes/upload'));

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// Static site
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
app.use(express.static(PUBLIC_DIR));

// Friendly routes
const pages = { '/': 'index.html', '/bod': 'bod.html', '/news': 'news.html', '/circles': 'circles.html', '/circle': 'circle.html', '/apply': 'apply.html', '/referrer': 'referrer.html', '/profile': 'profile.html', '/admin': 'admin/index.html' };
for (const [route, file] of Object.entries(pages)) {
  app.get(route, (_req, res) => res.sendFile(path.join(PUBLIC_DIR, file)));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`\nVASEA VIC website running at http://localhost:${PORT}`);
  console.log(`Admin dashboard:           http://localhost:${PORT}/admin\n`);
});
