# VASEA Victoria Chapter — Website + CMS

A full-stack website for the **VASEA Victoria State Chapter** with a built-in, WordPress-style admin dashboard. Content (news, events, board of directors, business circles, the opportunity board, members and site settings) is fully editable from the admin — no code changes needed.

Built with **Node.js + Express + SQLite**. Data is seeded from the VIC-relevant content on [vasea.org.au](https://vasea.org.au/) (the Victoria Chapter BOD page and VIC news/events).

---

## Quick start

```bash
cd "Vasea VIC website"
npm install        # installs express, better-sqlite3, jwt, bcrypt, multer
npm start          # first run auto-creates + seeds the database
```

Then open:

- **Public site:** http://localhost:4000
- **Admin dashboard:** http://localhost:4000/admin

**Default admin login:** `admin` / `admin123` — change it under *Settings → Change password* after first login.
A demo member account (`member` / `member123`) is also created so you can preview the members-only Biz Circles board.

> Tip: copy `.env.example` to `.env` to set your own `PORT`, `JWT_SECRET`, and initial admin credentials before the first run.

---

## Sitemap

| Page | Path | What it shows |
|------|------|---------------|
| **Home** | `/` | Hero, chapter stats, about, and a **Latest News & Events** region that always shows the newest items (the full archive lives on its own page, so this stays tidy as content grows). |
| **VIC Chapter BOD** | `/bod` | The six Victoria Chapter directors, with photos, roles and bios (from vasea.org.au). |
| **News & Events** | `/news` | Filterable (All / News / Events), newest-first, with "Load more" paging so it scales to any volume. |
| **Biz Circles** | `/circles` | **Members-only** area. Public visitors see a teaser — active circles, team leads, member counts, and how many "I have / I need" entries exist — with a register-to-unlock call to action. Logged-in members see the full opportunity board and can post. |
| **Admin** | `/admin` | The CMS dashboard. |

## What the admin can manage

- **News & Events** — create/edit/delete posts, set type, status (draft/published), date, image (URL or upload), source link.
- **Chapter BOD** — directors, ordering, photos, show/hide.
- **Biz Circles** — name, icon, description, **team lead**, **member count**, category (professional/interest), active/forming status.
- **Opportunity board** — the "I have" / "I need" entries.
- **Registrations** — membership-interest submissions from the public form, with status tracking (new → contacted → approved).
- **Members & users** — create member accounts (so people can log in to the board) and additional admins.
- **Site settings** — site title, hero text, about text, contact details, social links.

## How the members-only area works

The Biz Circles page is designed to **convert visitors into members**. Non-members see real, live numbers (active circles, total members, open offers/requests) and a blurred preview of the board, with prominent *Login* and *Register* actions. The registration form feeds straight into the admin's Registrations list. An admin then creates a member account; that member can log in (top-right **Member Login**) to unlock the full board and post their own "I have / I need" entries.

## Membership application, referrers & approval (national VASEA flow)

The chapter uses the same application model as the national VASEA MMS design:

1. **Apply** (`/apply`) — a multi-step form (Individual or Corporate) collecting the required basics up front (name, work email, state, professional/corporate details) plus **referrers: one required** (an existing member) and **up to two optional**. Consents to Terms and Code of Conduct are required.
2. **Referrer verification** — each referrer gets a unique confirm link (`/referrer?token=…`) to confirm or decline. When the required referrer confirms, the application advances to admin review. (Links are shown to the admin to send; automated email can be added later.)
3. **Admin review** (admin → **Applications**) — the admin sees each application with referrer statuses (confirmed/declined/pending). The admin can **approve at any time as an override** if they already know the applicant. Approving creates the member login (temp password shown once) **and seeds their CV profile** from the application.
4. **Account activated** — the member logs in and completes their profile.

Application status flow: `referrer_verification → admin_review → approved` (or `rejected`).

## Member CV profile & completeness (`/profile`)

Every member has a CV-style profile that works for **both academia and industry**, plus a **Corporate** variant:

- **Individual:** headline, bio, expertise areas, work experience, education & qualifications, positions & board roles, key projects, publications (with venue/year/link), ORCID & LinkedIn, availability/community roles.
- **Corporate:** about the organisation, org details (ABN, website, industry), products & services, what you're looking for, representatives.
- A **profile completeness %** with a weighted checklist guides members to fill the rest over time. Members edit their own profile inline; other members' profiles are viewable read-only at `/profile?id=…`.

Note: this VIC site is a **light, standalone pilot** of the national system — single-tenant, no payments/subscriptions — implementing the membership, referrer, approval, circles and profile parts of the MMS design.

## Project structure

```
Vasea VIC website/
├── server/
│   ├── index.js            # Express app + static hosting + auto-seed on first run
│   ├── db.js               # SQLite schema
│   ├── seed.js             # VASEA VIC seed data (run automatically, or `npm run seed`)
│   ├── middleware/auth.js  # JWT auth (admin + member roles)
│   └── routes/             # auth, posts, bod, circles, offers, registrations, users, settings, upload
├── public/
│   ├── index.html, bod.html, news.html, circles.html
│   ├── css/style.css, js/common.js
│   └── admin/              # index.html, admin.js, admin.css (the CMS SPA)
├── data/                   # SQLite database file (created on first run)
└── package.json
```

## API (JSON)

`/api/auth` (login/logout/me/change-password), `/api/posts`, `/api/bod`, `/api/circles` (+`/stats`), `/api/offers` (+`/teaser`, members-only board), `/api/registrations`, `/api/users`, `/api/settings`, `/api/upload`. Write endpoints require an admin JWT (sent automatically via an httpOnly cookie); the Biz Circles board requires any logged-in user.

## Notes

- Content was adapted from publicly available pages on vasea.org.au (Victoria Chapter BOD and VIC-relevant news/events). Member counts and the sample "I have / I need" entries are illustrative starter data — edit or replace them in the admin.
- Uploaded images are stored in `public/uploads/`. The SQLite database lives in `data/` — back up that folder to back up all content.
- To reset to fresh seed data, stop the server, delete `data/vasea-vic.db*`, and start again.
