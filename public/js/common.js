// Shared helpers, header/footer rendering, and member login for the public site.
const API = {
  async req(path, opts = {}) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  },
  get(p) { return this.req(p); },
  post(p, body) { return this.req(p, { method: 'POST', body: JSON.stringify(body) }); },
};

let SETTINGS = {};
let ME = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt)) return d;
  return dt.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

function navHtml(active) {
  const link = (href, label, key) =>
    `<a href="${href}" class="${active === key ? 'active' : ''}">${label}</a>`;
  const logo = SETTINGS.logo_url || '/images/vasea-logo.svg';
  const slogan = SETTINGS.slogan || 'Bridging Business and Academia';
  return `
  <div class="topbar"><div class="container">
    <span>📍 ${esc(SETTINGS.contact_address || '')}</span>
    <a href="mailto:${esc(SETTINGS.contact_email || '')}" class="">✉ ${esc(SETTINGS.contact_email || '')}</a>
    <span class="spacer"></span>
    <a href="${esc(SETTINGS.facebook_url || '#')}" target="_blank" rel="noopener">Facebook</a>
    <a href="${esc(SETTINGS.parent_site || 'https://vasea.org.au/')}" target="_blank" rel="noopener">vasea.org.au</a>
  </div></div>
  <header class="site-header"><div class="container nav">
    <a class="brand" href="/">
      <img class="brand-logo" src="${esc(logo)}" alt="VASEA logo">
      <span class="brand-name">${esc(SETTINGS.site_title || 'VASEA Victoria Chapter')}<small>${esc(slogan)}</small></span>
    </a>
    <button class="nav-toggle" aria-label="Menu">☰</button>
    <nav class="nav-links">
      ${link('/', 'Home', 'home')}
      ${link('/bod', 'VIC Chapter BOD', 'bod')}
      ${link('/news', 'News & Events', 'news')}
      ${link('/circles', 'Biz Circles', 'circles')}
      <span id="auth-slot"></span>
    </nav>
  </div></header>`;
}

function footerHtml() {
  return `
  <footer class="site-footer">
    <div class="container">
      <div>
        <h4>${esc(SETTINGS.site_title || 'VASEA Victoria Chapter')}</h4>
        <p style="color:#c8d8ee">${esc(SETTINGS.tagline || '')}</p>
        <p style="color:#9fb6d6;font-size:.85rem">A state chapter of the Vietnam–Australia Scholars &amp; Experts Association (VASEA), an Australian NFP registered with ASIC.</p>
      </div>
      <div>
        <h4>Explore</h4>
        <a href="/">Home</a><a href="/bod">VIC Chapter BOD</a>
        <a href="/news">News &amp; Events</a><a href="/circles">Biz Circles</a>
        <a href="/admin">Admin</a>
      </div>
      <div>
        <h4>Contact</h4>
        <a href="mailto:${esc(SETTINGS.contact_email || '')}">${esc(SETTINGS.contact_email || '')}</a>
        <a href="tel:${esc(SETTINGS.contact_phone || '')}">${esc(SETTINGS.contact_phone || '')}</a>
        <span style="display:block;color:#c8d8ee;padding:.15rem 0">${esc(SETTINGS.contact_address || '')}</span>
        <a href="${esc(SETTINGS.facebook_url || '#')}" target="_blank" rel="noopener">Facebook</a>
      </div>
    </div>
    <div class="footer-bottom">© ${new Date().getFullYear()} VASEA Victoria Chapter. Content adapted from vasea.org.au.</div>
  </footer>`;
}

function authSlot() {
  const slot = document.getElementById('auth-slot');
  if (!slot) return;
  if (ME) {
    const nReq = (window.__refReqs && window.__refReqs.length) || 0;
    const reqLink = nReq
      ? `<a href="/profile#requests" title="Referral requests to confirm">🔔 Requests <span style="background:var(--red);color:#fff;border-radius:999px;padding:.05rem .45rem;font-size:.72rem;font-weight:700">${nReq}</span></a>`
      : '';
    slot.innerHTML = `${reqLink}<a href="/profile" title="My CV profile">👤 ${esc(ME.full_name || ME.username)}</a>
      <a href="#" id="account-link">Account</a>
      <a href="#" id="logout-link">Logout</a>`;
    document.getElementById('account-link').onclick = (e) => { e.preventDefault(); openAccount(); };
    document.getElementById('logout-link').onclick = async (e) => {
      e.preventDefault(); await API.post('/api/auth/logout', {}); ME = null; location.reload();
    };
  } else {
    slot.innerHTML = `<a href="#" id="login-link" class="btn btn-primary btn-sm" style="color:#fff">Member Login</a>`;
    document.getElementById('login-link').onclick = (e) => { e.preventDefault(); openLogin(); };
  }
}

function openLogin() { document.getElementById('login-modal').classList.add('show'); }
function closeLogin() { document.getElementById('login-modal').classList.remove('show'); }

function injectLoginModal() {
  const div = document.createElement('div');
  div.className = 'modal-backdrop';
  div.id = 'login-modal';
  div.innerHTML = `
    <div class="modal">
      <button class="close" onclick="closeLogin()">×</button>
      <h3>Member Login</h3>
      <p class="muted" style="font-size:.9rem">Members can access the Biz Circles board (I have / I need) and member-only listings.</p>
      <form id="login-form">
        <div class="field"><label>Username or email</label><input class="input" name="username" required></div>
        <div class="field"><label>Password</label><input class="input" type="password" name="password" required></div>
        <button class="btn btn-primary" style="width:100%">Log in</button>
        <p id="login-err" style="color:var(--red);font-size:.85rem;margin:.6rem 0 0"></p>
      </form>
      <p class="muted" style="font-size:.82rem;margin-top:.9rem">Not a member yet? <a href="/circles#join">Register your interest</a>.</p>
    </div>`;
  document.body.appendChild(div);
  div.addEventListener('click', (e) => { if (e.target === div) closeLogin(); });
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await API.post('/api/auth/login', { username: f.username.value, password: f.password.value });
      location.reload();
    } catch (err) { document.getElementById('login-err').textContent = err.message; }
  });
}

function openAccount() { document.getElementById('account-modal').classList.add('show'); }
function closeAccount() { document.getElementById('account-modal').classList.remove('show'); }

function injectAccountModal() {
  const div = document.createElement('div');
  div.className = 'modal-backdrop';
  div.id = 'account-modal';
  div.innerHTML = `
    <div class="modal">
      <button class="close" onclick="closeAccount()">×</button>
      <h3>Your account</h3>
      <p class="muted" style="font-size:.9rem">Signed in as <b>${esc((ME && (ME.full_name || ME.username)) || '')}</b>. Change your password below.</p>
      <form id="account-form">
        <div class="field"><label>Current password</label><input class="input" type="password" name="current" required></div>
        <div class="field"><label>New password (min 6 characters)</label><input class="input" type="password" name="next" minlength="6" required></div>
        <button class="btn btn-primary" style="width:100%">Update password</button>
        <p id="account-msg" style="font-size:.85rem;margin:.6rem 0 0"></p>
      </form>
    </div>`;
  document.body.appendChild(div);
  div.addEventListener('click', (e) => { if (e.target === div) closeAccount(); });
  document.getElementById('account-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const msg = document.getElementById('account-msg');
    try {
      await API.post('/api/auth/change-password', { current: f.current.value, next: f.next.value });
      msg.style.color = '#1f9254'; msg.textContent = '✓ Password updated.';
      f.reset();
    } catch (err) { msg.style.color = 'var(--red)'; msg.textContent = err.message; }
  });
}

async function initChrome(activeKey) {
  try { SETTINGS = await API.get('/api/settings'); } catch (_) {}
  try { const r = await API.get('/api/auth/me'); ME = r.user; } catch (_) { ME = null; }
  if (ME) { try { window.__refReqs = await API.get('/api/applications/referrer-requests/mine'); } catch (_) { window.__refReqs = []; } }

  const header = document.getElementById('site-header-mount');
  const footer = document.getElementById('site-footer-mount');
  if (header) header.innerHTML = navHtml(activeKey);
  if (footer) footer.innerHTML = footerHtml();
  injectLoginModal();
  if (ME) injectAccountModal();
  authSlot();

  const toggle = document.querySelector('.nav-toggle');
  if (toggle) toggle.onclick = () => document.querySelector('.nav-links').classList.toggle('open');
  document.title = (document.title ? document.title + ' · ' : '') + (SETTINGS.site_title || 'VASEA Victoria');
}
window.closeLogin = closeLogin;
window.openLogin = openLogin;
window.openAccount = openAccount;
window.closeAccount = closeAccount;
