'use strict';

/*
 * Seeds the database with VASEA Victoria Chapter data scraped from
 * https://vasea.org.au/victoria-chapter-bod/ and VIC-relevant news/events
 * from https://vasea.org.au/. Safe to run multiple times: it only seeds
 * tables that are currently empty, except the admin user which is upserted.
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

function seedAdmin() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  const hash = bcrypt.hashSync(password, 10);
  if (existing) {
    db.prepare('UPDATE users SET password_hash = ?, role = ?, status = ? WHERE id = ?')
      .run(hash, 'admin', 'active', existing.id);
  } else {
    db.prepare(
      "INSERT INTO users (username, email, full_name, password_hash, role, status) VALUES (?,?,?,?,?,?)"
    ).run(username, 'info@vasea.org.au', 'VASEA VIC Admin', hash, 'admin', 'active');
  }
  console.log(`Admin user ready: ${username}`);
}

function seedDemoMember() {
  const exists = db.prepare("SELECT id FROM users WHERE username = 'member'").get();
  if (!exists) {
    const hash = bcrypt.hashSync('member123', 10);
    db.prepare(
      "INSERT INTO users (username, email, full_name, password_hash, role, status) VALUES (?,?,?,?,?,?)"
    ).run('member', 'member@vasea.org.au', 'Demo Member', hash, 'member', 'active');
    console.log('Demo member ready: member / member123');
  }
}

function seedSettings() {
  const defaults = {
    site_title: 'VASEA Victoria Chapter',
    slogan: 'Bridging Business and Academia',
    logo_url: '/images/vasea-logo.svg',
    tagline: 'Vietnam–Australia Scholars & Experts Association — Victoria State Chapter',
    hero_heading: 'Connecting Vietnamese scholars, experts & entrepreneurs across Victoria',
    hero_text:
      'A community of Vietnamese-Australian scholars, experts and business leaders in Victoria — exchanging knowledge, building partnerships, and creating opportunities between Australia and Vietnam.',
    about_text:
      'The VASEA Victoria Chapter is the Victorian state chapter of the Vietnam–Australia Scholars & Experts Association (VASEA), an Australian-based not-for-profit registered with ASIC. We bring together academics, professionals and entrepreneurs to learn, collaborate and support one another, and to strengthen the relationship between Vietnam and Australia.',
    contact_email: 'info@vasea.org.au',
    contact_phone: '+61 3 8580 9596',
    contact_address: '3/419 Bay St, Brighton VIC 3186, Australia',
    facebook_url: 'https://www.facebook.com/profile.php?id=100092508350176',
    parent_site: 'https://vasea.org.au/'
  };
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING'
  );
  for (const [k, v] of Object.entries(defaults)) upsert.run(k, v);
  console.log('Settings seeded');
}

function seedBod() {
  const count = db.prepare('SELECT COUNT(*) c FROM bod_members').get().c;
  if (count > 0) return console.log('BOD already present, skipping');
  const members = [
    {
      name: 'A/Prof. Van-Hau TRIEU',
      title: 'Co-President — Research and Education / Head of Strategy and Membership Development',
      photo_url: 'https://vasea.org.au/wp-content/uploads/2026/04/Van-Hau-Trieu-1.jpg',
      bio: 'Associate Professor and Discipline Group Chair of Information Systems and Business Analytics at Deakin University, with over 20 years of experience in teaching, research and academic leadership in digital innovation. Her work focuses on the effective and responsible use of digital technologies for individual, organisational and societal benefit — including women’s empowerment, digital inclusion, cyberbullying prevention and reducing migrant-worker exploitation. She co-developed Australian Miscarriage, a digital platform supporting women experiencing miscarriage, and has received awards including the 2017 ACM SIGMIS Doctoral Dissertation Award and the 2023 AIS Early Career Award.'
    },
    {
      name: 'Mr. Son (James) NGUYEN',
      title: 'Co-President — Industry & Entrepreneurship / Head of Strategy & Partnerships',
      photo_url: 'https://vasea.org.au/wp-content/uploads/2026/04/James-Nguyen-1.jpg',
      bio: 'Technology entrepreneur with over two decades of experience across Australia, New Zealand and Vietnam in software engineering, SaaS platforms, blockchain applications, digital transformation and innovation-driven ventures. He holds a Bachelor of Software Engineering (HCMC University of Technology) and an MBA from Solvay Brussels School of Economics and Management, and is pursuing doctoral research at the University of Otago on the Verified Relational Endorsement Framework (VREF), a blockchain-based model for trust in professional evaluation. He is committed to strengthening connections between academia, industry and the innovation ecosystem.'
    },
    {
      name: 'Dr. Linh NGUYEN',
      title: 'Co-President — Government & Policy / Head of Finance & Resources',
      photo_url: 'https://vasea.org.au/wp-content/uploads/2026/04/Linh-Nguyen-1.jpg',
      bio: 'Academic leader and finance educator with over 20 years of experience across higher education, financial institutions and international capacity-building. She is Lecturer and Program Director of the Master of Applied Finance at the University of Melbourne, and previously served as Dean of the School of Banking at UEH University. Her work is recognised for innovative curriculum design, strong industry integration and the responsible adoption of emerging technologies, including generative AI, in finance education.'
    },
    {
      name: 'Dr. Thai VU',
      title: 'Vice President — Research & Education / Head of Events & Programs',
      photo_url: 'https://vasea.org.au/wp-content/uploads/2026/04/Thai-Vu-1.jpg',
      bio: 'Research Fellow at Deakin University, Melbourne. He earned a PhD in Higher Education from Curtin University (with an Australian Government RTP Scholarship) and holds a Master of TESOL. His work focuses on international students’ employability, study-to-work transition and lifelong learning, generating evidence-based policy and practice recommendations to promote inclusion and equity in international education. He has been a guest speaker and exchange scholar at several US universities.'
    },
    {
      name: 'Ms. Ngan TRAN',
      title: 'Vice President — Industry & Entrepreneurship / Head of PR & Communications',
      photo_url: 'https://vasea.org.au/wp-content/uploads/2026/04/Ngan-Tran-1.jpg',
      bio: 'Registered Australian and New Zealand Trademark Attorney and Director of Maygust Trademark Attorneys®, an IP practice specialising in brand protection, trademark strategy and IP management. With over 10 years of experience, she supports businesses with trademark protection, portfolio management and cross-border filings. She is the founder of the IP Lovers® community and author of the book “Tôi đi bảo hộ nhãn hiệu” (2023).'
    },
    {
      name: 'Dr. Duc-Thanh NGUYEN',
      title: 'Vice President — Government & Policy / Head of Platform & Operations',
      photo_url: 'https://vasea.org.au/wp-content/uploads/2026/04/Duc-Thanh-Nguyen-1.jpg',
      bio: 'Senior Lecturer in the School of Information Technology at Deakin University. His research is in Computer Vision — a sub-field of AI — with applications in robotics, camera-based surveillance, 3D vision and virtual reality, published at major venues such as CVPR, ICCV, ECCV and AAAI. He is an Associate Editor of IEEE Transactions on Multimedia and has managed competitive research funding totalling over A$3.5 million.'
    }
  ];
  const stmt = db.prepare(
    'INSERT INTO bod_members (name, title, bio, photo_url, sort_order) VALUES (?,?,?,?,?)'
  );
  members.forEach((m, i) => stmt.run(m.name, m.title, m.bio, m.photo_url, i));
  console.log(`Seeded ${members.length} BOD members`);
}

function seedPosts() {
  const count = db.prepare('SELECT COUNT(*) c FROM posts').get().c;
  if (count > 0) return console.log('Posts already present, skipping');
  const posts = [
    {
      type: 'event', title: 'VASEA Victoria — Networking Meetup and Mini Seminar',
      summary: 'The Victoria Chapter’s flagship in-person gathering: networking with local Vietnamese scholars, experts and entrepreneurs, plus a mini seminar.',
      body: 'VASEA Victoria hosted a Networking Meetup and Mini Seminar bringing together members and friends of the chapter for knowledge exchange and community building in Melbourne.',
      image_url: 'https://vasea.org.au/wp-content/uploads/2025/08/VASEA-Victoria-Networking-Meetup-Mini-Seminar-1.png',
      event_date: '2025-08-01', location: 'Melbourne, VIC',
      source_url: 'https://vasea.org.au/vasea-victoria-networking-meetup-and-mini-seminar/', is_vic: 1
    },
    {
      type: 'news', title: 'VASEA Logo officially registered as a trade mark in Australia',
      summary: 'VASEA is pleased to announce that its logo has been officially registered as a trade mark in Australia.',
      body: 'We are pleased to announce that the VASEA logo has been officially registered as a trade mark in Australia, protecting the association’s brand and identity.',
      image_url: 'https://vasea.org.au/wp-content/uploads/2026/03/VASEA-LOGO-UPDATED-scaled.png',
      published_at: '2026-03-25', source_url: 'https://vasea.org.au/vasea-logo-officially-registered-as-a-trade-mark-in-australia/', is_vic: 1
    },
    {
      type: 'news', title: 'Homeland Spring 2026: Preserving the Colours and Spirit of Vietnamese Tet in Australia',
      summary: 'On 8 February 2026, the community came together to celebrate and preserve the colours and spirit of Vietnamese Tet in Australia.',
      body: 'On 8 February 2026, members and friends gathered to celebrate Homeland Spring 2026, preserving the colours and spirit of Vietnamese Tet in Australia.',
      image_url: 'https://vasea.org.au/wp-content/uploads/2026/02/X1.jpg',
      published_at: '2026-02-10', source_url: 'https://vasea.org.au/homeland-spring-2026-preserving-the-colours-and-spirit-of-vietnamese-tet-in-australia/', is_vic: 1
    },
    {
      type: 'event', title: 'VASEA Annual General Meeting 2025',
      summary: 'VASEA AGM 2025 — the association’s annual general meeting, bringing chapters together to review the year and plan ahead.',
      body: 'The VASEA Annual General Meeting 2025 gathered members across chapters to review the year’s achievements, elect leadership and set priorities for the year ahead.',
      image_url: 'https://vasea.org.au/wp-content/uploads/2025/11/Sunday-07-Dec-2025-0930-AM-%E2%80%93-230-PM-AEST-The-University-of-Queensland-%E2%80%93-Health-Medical-Building-Online-via-Zoom-1-1.png',
      event_date: '2025-12-07', location: 'Hybrid — Online via Zoom',
      source_url: 'https://vasea.org.au/vasea-annual-general-meeting-2025/', is_vic: 1
    },
    {
      type: 'event', title: '[Webinar] Unlock the Master by Research / PhD Opportunities',
      summary: 'A webinar to help scholars start their research journey — navigating Master by Research and PhD opportunities.',
      body: 'This webinar guided participants through pathways into Master by Research and PhD study, with practical advice on getting started on a research journey.',
      image_url: 'https://vasea.org.au/wp-content/uploads/2025/10/Blue-Gradient-Business-Podcast-Poster.png',
      event_date: '2025-10-10', location: 'Online webinar',
      source_url: 'https://vasea.org.au/webinar-unlock-the-master-by-research-phd-opportunities-your-research-journey-starts-here/', is_vic: 1
    },
    {
      type: 'news', title: 'Café with VASEA — Interview with Prof. Nam-Trung Nguyen',
      summary: 'A conversation with Prof. Nam-Trung Nguyen as part of the Café with VASEA interview series.',
      body: 'The Café with VASEA series features conversations with leading Vietnamese scholars and experts. This edition spotlights Prof. Nam-Trung Nguyen.',
      image_url: 'https://vasea.org.au/wp-content/uploads/2026/05/GS-Trung-update.png',
      published_at: '2026-05-16', source_url: 'https://vasea.org.au/cafe-with-vasea-interview-with-prof-nam-trung-nguyen/', is_vic: 1
    }
  ];
  const stmt = db.prepare(
    `INSERT INTO posts (type, title, summary, body, image_url, location, event_date, source_url, is_vic, published_at)
     VALUES (@type, @title, @summary, @body, @image_url, @location, @event_date, @source_url, @is_vic, @published_at)`
  );
  for (const p of posts) {
    stmt.run({
      location: null, event_date: null, published_at: new Date().toISOString().slice(0, 10),
      ...p
    });
  }
  console.log(`Seeded ${posts.length} posts`);
}

function seedCircles() {
  const count = db.prepare('SELECT COUNT(*) c FROM circles').get().c;
  if (count > 0) return console.log('Circles already present, skipping');
  const circles = [
    { name: 'Tech & Startups', category: 'professional', icon: '💻', team_lead: 'James Nguyen', member_count: 24, status: 'active',
      description: 'Founders, engineers and product people building SaaS, AI and blockchain ventures across Australia and Vietnam.' },
    { name: 'Finance & Investment', category: 'professional', icon: '📈', team_lead: 'Dr. Linh Nguyen', member_count: 18, status: 'active',
      description: 'Finance educators, analysts and investors sharing market insight, fundraising and capital-raising know-how.' },
    { name: 'Research & Academia', category: 'professional', icon: '🎓', team_lead: 'A/Prof. Van-Hau Trieu', member_count: 31, status: 'active',
      description: 'Academics and HDR students collaborating on grants, publications and cross-border research projects.' },
    { name: 'Law & IP', category: 'professional', icon: '⚖️', team_lead: 'Ms. Ngan Tran', member_count: 12, status: 'active',
      description: 'Lawyers and IP specialists helping members protect brands and navigate cross-border legal matters.' },
    { name: 'Education & Careers', category: 'professional', icon: '📚', team_lead: 'Dr. Thai Vu', member_count: 20, status: 'active',
      description: 'Educators and mentors supporting study-to-work transition, employability and lifelong learning.' },
    { name: 'AI & Data', category: 'professional', icon: '🤖', team_lead: 'Dr. Duc-Thanh Nguyen', member_count: 15, status: 'active',
      description: 'Practitioners in AI, computer vision and data science sharing tools, datasets and applied projects.' },
    { name: 'Coffee & Connect', category: 'interest', icon: '☕', team_lead: 'Chapter Volunteers', member_count: 27, status: 'active',
      description: 'Casual monthly meetups in Melbourne for new members to connect over coffee.' },
    { name: 'Health & Wellbeing', category: 'interest', icon: '🩺', team_lead: 'Forming', member_count: 6, status: 'forming',
      description: 'A forming circle for health professionals and wellbeing enthusiasts. Looking for a team lead.' }
  ];
  const stmt = db.prepare(
    `INSERT INTO circles (name, category, description, team_lead, member_count, icon, status, sort_order)
     VALUES (@name, @category, @description, @team_lead, @member_count, @icon, @status, @sort)`
  );
  circles.forEach((c, i) => stmt.run({ ...c, sort: i }));
  console.log(`Seeded ${circles.length} circles`);
}

function seedOffers() {
  const count = db.prepare('SELECT COUNT(*) c FROM offers').get().c;
  if (count > 0) return console.log('Offers already present, skipping');
  const byName = {};
  for (const c of db.prepare('SELECT id, name FROM circles').all()) byName[c.name] = c.id;
  const offers = [
    { kind: 'have', title: 'Mentoring for early-stage SaaS founders', member_name: 'James N.', circle: 'Tech & Startups',
      description: 'Happy to mentor 2 founders this quarter on go-to-market, fundraising and product strategy.' },
    { kind: 'have', title: 'Trademark clinic — 30 min free consult', member_name: 'Ngan T.', circle: 'Law & IP',
      description: 'Offering free 30-minute trademark/IP consults to members launching a brand in AU or VN.' },
    { kind: 'have', title: 'Guest lecture on responsible AI', member_name: 'Van-Hau T.', circle: 'AI & Data',
      description: 'Available to give a guest talk on responsible/ethical AI for member events or classes.' },
    { kind: 'need', title: 'Looking for a co-founder (CTO) in Melbourne', member_name: 'A member', circle: 'Tech & Startups',
      description: 'Seeking a technical co-founder for a fintech idea. Equity + small stipend to start.' },
    { kind: 'need', title: 'Need intro to ESG reporting experts', member_name: 'A member', circle: 'Finance & Investment',
      description: 'Working on a sustainability report and would value an intro to ESG/sustainability finance experts.' },
    { kind: 'need', title: 'Seeking PhD supervisor in computer vision', member_name: 'A member', circle: 'Research & Academia',
      description: 'Master’s grad looking for a supervisor / lab in computer vision or applied ML in Victoria.' }
  ];
  const stmt = db.prepare(
    'INSERT INTO offers (kind, title, description, member_name, circle_id) VALUES (?,?,?,?,?)'
  );
  for (const o of offers) stmt.run(o.kind, o.title, o.description, o.member_name, byName[o.circle] || null);
  console.log(`Seeded ${offers.length} offers`);
}

function seedCircleMembers() {
  const count = db.prepare('SELECT COUNT(*) c FROM circle_members').get().c;
  if (count > 0) return console.log('Circle members already present, skipping');
  const byName = {};
  for (const c of db.prepare('SELECT id, name, team_lead FROM circles').all()) byName[c.name] = c;
  const data = {
    'Tech & Startups': [
      ['James Nguyen', 'Lead', 'Founder & technology entrepreneur'],
      ['An Pham', 'Member', 'Full-stack engineer'],
      ['Minh Le', 'Member', 'Product manager, fintech'],
      ['Khoa Tran', 'Member', 'Founder, logistics SaaS'],
      ['Mai Vo', 'Member', 'UX designer']
    ],
    'Finance & Investment': [
      ['Dr. Linh Nguyen', 'Lead', 'Program Director, Master of Applied Finance'],
      ['Hoang Bui', 'Member', 'Investment analyst'],
      ['Trang Do', 'Member', 'Corporate finance'],
      ['Phuc Nguyen', 'Member', 'Angel investor']
    ],
    'Research & Academia': [
      ['A/Prof. Van-Hau Trieu', 'Lead', 'Associate Professor, Information Systems'],
      ['Dr. Quang Ha', 'Member', 'Postdoctoral researcher'],
      ['Thu Nguyen', 'Member', 'PhD candidate, data science'],
      ['Dr. Lan Pham', 'Member', 'Lecturer, public health'],
      ['Bao Tran', 'Member', 'HDR student']
    ],
    'Law & IP': [
      ['Ms. Ngan Tran', 'Lead', 'Trademark Attorney, Director'],
      ['Duy Le', 'Member', 'Commercial lawyer'],
      ['Ha Vu', 'Member', 'IP paralegal']
    ],
    'Education & Careers': [
      ['Dr. Thai Vu', 'Lead', 'Research Fellow, higher education'],
      ['Nhung Dang', 'Member', 'Careers advisor'],
      ['Tuan Pham', 'Member', 'TESOL educator'],
      ['Kim Ly', 'Member', 'Student mentor']
    ],
    'AI & Data': [
      ['Dr. Duc-Thanh Nguyen', 'Lead', 'Senior Lecturer, computer vision'],
      ['Son Vo', 'Member', 'Machine learning engineer'],
      ['Linh Dao', 'Member', 'Data scientist']
    ],
    'Coffee & Connect': [
      ['Chapter Volunteers', 'Lead', 'Community hosts'],
      ['Yen Nguyen', 'Member', 'New member'],
      ['Hai Tran', 'Member', 'New member']
    ],
    'Health & Wellbeing': [
      ['Dr. Anh Le', 'Member', 'GP, interested in leading']
    ]
  };
  const stmt = db.prepare(
    'INSERT INTO circle_members (circle_id, name, role, profession, sort_order) VALUES (?,?,?,?,?)'
  );
  let total = 0;
  for (const [cname, members] of Object.entries(data)) {
    const circle = byName[cname]; if (!circle) continue;
    members.forEach((m, i) => { stmt.run(circle.id, m[0], m[1], m[2], i); total++; });
  }
  // keep member_count in sync with the actual listed members
  db.exec('UPDATE circles SET member_count = (SELECT COUNT(*) FROM circle_members WHERE circle_id = circles.id)');
  console.log(`Seeded ${total} circle members`);
}

function seedCircleActivities() {
  // Posts tied to a circle (shown in the circle's activity feed)
  const already = db.prepare('SELECT COUNT(*) c FROM posts WHERE circle_id IS NOT NULL').get().c;
  if (already > 0) return console.log('Circle activities already present, skipping');
  const byName = {};
  for (const c of db.prepare('SELECT id, name FROM circles').all()) byName[c.name] = c.id;
  const acts = [
    { circle: 'Tech & Startups', type: 'event', title: 'Founder roundtable: pitch practice night', location: 'Melbourne CBD', event_date: '2026-07-15',
      summary: 'Members pitch to each other and swap feedback before demo day.' },
    { circle: 'Tech & Startups', type: 'news', title: 'Member spinout raises pre-seed', published_at: '2026-06-02',
      summary: 'A circle member closed a pre-seed round — congrats and lessons shared inside.' },
    { circle: 'Finance & Investment', type: 'event', title: 'Workshop: reading a cap table', event_date: '2026-07-22', location: 'Online',
      summary: 'Hands-on session on cap tables and dilution for founders and investors.' },
    { circle: 'Research & Academia', type: 'event', title: 'Grant-writing clinic', event_date: '2026-08-05', location: 'Deakin University',
      summary: 'Peer review of ARC/NHMRC drafts with experienced chief investigators.' },
    { circle: 'AI & Data', type: 'news', title: 'Paper accepted at CVPR workshop', published_at: '2026-05-20',
      summary: 'Circle collaboration leads to an accepted workshop paper.' },
    { circle: 'Law & IP', type: 'event', title: 'Trademark basics for founders', event_date: '2026-07-10', location: 'Online',
      summary: 'A 45-minute primer on protecting your brand in AU and VN.' }
  ];
  const stmt = db.prepare(
    `INSERT INTO posts (type, title, summary, location, event_date, is_vic, status, circle_id, published_at)
     VALUES (@type,@title,@summary,@location,@event_date,1,'published',@circle_id,@published_at)`
  );
  for (const a of acts) {
    stmt.run({
      type: a.type, title: a.title, summary: a.summary,
      location: a.location || null, event_date: a.event_date || null,
      circle_id: byName[a.circle] || null,
      published_at: a.published_at || new Date().toISOString().slice(0, 10)
    });
  }
  console.log(`Seeded ${acts.length} circle activities`);
}

function seedApplications() {
  const count = db.prepare('SELECT COUNT(*) c FROM applications').get().c;
  if (count > 0) return console.log('Applications already present, skipping');
  const crypto = require('crypto');
  const tok = () => crypto.randomBytes(16).toString('hex');
  const info = db.prepare(
    `INSERT INTO applications (type,status,title,first_name,last_name,state,work_email,personal_email,phone,
       occupation,organisation,industry,qualification,linkedin,bio,heard_about,consent_terms,consent_conduct,consent_news)
     VALUES ('individual','admin_review','Dr.','Mai','Nguyen','VIC','mai.nguyen@example.edu.au','mai@gmail.com','+61 4xx xxx xxx',
       'Lecturer','RMIT University','Academia & Research','PhD / Doctorate','https://linkedin.com/in/mai',
       'Data scientist focused on health analytics, keen to mentor HDR students.','From a VASEA member',1,1,1)`
  ).run();
  const appId = info.lastInsertRowid;
  const ins = db.prepare('INSERT INTO referrers (application_id,name,email,is_required,status,token,responded_at) VALUES (?,?,?,?,?,?,?)');
  ins.run(appId, 'A/Prof. Van-Hau Trieu', 'vanhau@example.edu.au', 1, 'confirmed', tok(), new Date().toISOString());
  ins.run(appId, 'Dr. Thai Vu', 'thai@example.edu.au', 0, 'pending', tok(), null);
  // A pending request addressed to the demo member (member@vasea.org.au) so the in-app flow is testable.
  ins.run(appId, 'Demo Member', 'member@vasea.org.au', 0, 'pending', tok(), null);
  console.log('Seeded 1 demo application');
}

function run() {
  seedAdmin();
  seedDemoMember();
  seedSettings();
  seedBod();
  seedPosts();
  seedCircles();
  seedOffers();
  seedCircleMembers();
  seedCircleActivities();
  seedApplications();
  console.log('\nSeed complete.');
}

run();
