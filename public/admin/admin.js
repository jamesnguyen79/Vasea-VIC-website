// VASEA VIC admin dashboard — single-file SPA CMS.
const api = {
  async req(path, opts = {}) {
    const res = await fetch(path, { credentials: 'same-origin',
      headers: opts.body ? { 'Content-Type': 'application/json' } : {}, ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    return data;
  },
  get(p) { return this.req(p); },
  post(p, b) { return this.req(p, { method: 'POST', body: JSON.stringify(b) }); },
  put(p, b) { return this.req(p, { method: 'PUT', body: JSON.stringify(b) }); },
  del(p) { return this.req(p, { method: 'DELETE' }); },
};
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const fmtDate = d => { if (!d) return ''; const x = new Date(d); return isNaN(x) ? d : x.toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'}); };
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2500); }
function openDialog(html) { $('#dialog').innerHTML = html; $('#backdrop').classList.add('show'); }
function closeDialog() { $('#backdrop').classList.remove('show'); }
$('#backdrop').addEventListener('click', e => { if (e.target === $('#backdrop')) closeDialog(); });

let ME = null;

// ---------- Auth ----------
$('#login-form').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  try { await api.post('/api/auth/login', { username: f.username.value, password: f.password.value }); boot(); }
  catch (err) { $('#login-err').textContent = err.message; }
});
$('#logout').addEventListener('click', async e => { e.preventDefault(); await api.post('/api/auth/logout', {}); location.reload(); });

async function boot() {
  try { const r = await api.get('/api/auth/me'); ME = r.user; } catch (_) { ME = null; }
  if (!ME || ME.role !== 'admin') {
    $('#login-screen').style.display = 'grid'; $('#app').style.display = 'none';
    if (ME && ME.role !== 'admin') $('#login-err').textContent = 'This account is not an administrator.';
    return;
  }
  $('#login-screen').style.display = 'none'; $('#app').style.display = 'grid';
  $('#who').textContent = ME.full_name || ME.username;
  route('dashboard');
}

// ---------- Router ----------
const TITLES = { dashboard:'Dashboard', posts:'News & Events', bod:'Chapter BOD', circles:'Biz Circles',
  offers:'Opportunity board', applications:'Membership applications', registrations:'Registrations', members:'Members & users', settings:'Site settings' };
$('#nav').addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return; e.preventDefault(); route(a.dataset.view);
});
function route(view) {
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $('#view-' + view).classList.add('active');
  $('#page-title').textContent = TITLES[view];
  $('#page-action').innerHTML = '';
  ({ dashboard: renderDashboard, posts: renderPosts, bod: renderBod, circles: renderCircles,
     offers: renderOffers, applications: renderApplications, registrations: renderRegistrations, members: renderMembers, settings: renderSettings }[view])();
}

function table(cols, rows) {
  return `<div class="panel"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${cols.length}" class="muted" style="padding:1.5rem;text-align:center">Nothing here yet.</td></tr>`}</tbody></table></div>`;
}
async function uploadFile(input) {
  if (!input.files || !input.files[0]) return null;
  const fd = new FormData(); fd.append('file', input.files[0]);
  const res = await fetch('/api/upload', { method: 'POST', credentials: 'same-origin', body: fd });
  const d = await res.json(); if (!res.ok) throw new Error(d.error || 'Upload failed'); return d.url;
}

// ---------- Dashboard ----------
async function renderDashboard() {
  const el = $('#view-dashboard');
  el.innerHTML = '<p class="muted">Loading…</p>';
  const [stats, posts, regs] = await Promise.all([
    api.get('/api/circles/stats'),
    api.get('/api/posts/admin/all'),
    api.get('/api/registrations').catch(() => [])
  ]);
  const newRegs = regs.filter(r => r.status === 'new').length;
  el.innerHTML = `
    <div class="cards">
      <div class="scard"><div class="num">${posts.length}</div><div class="label">News &amp; event posts</div></div>
      <div class="scard"><div class="num">${stats.activeCircles}</div><div class="label">Active circles</div></div>
      <div class="scard"><div class="num">${stats.totalMembers}</div><div class="label">Members in circles</div></div>
      <div class="scard"><div class="num">${newRegs}</div><div class="label">New registrations</div></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Recent posts</h2><button class="btn btn-outline btn-sm" onclick="route('posts')">Manage →</button></div>
      <table><thead><tr><th>Title</th><th>Type</th><th>Status</th><th>Date</th></tr></thead><tbody>
        ${posts.slice(0,6).map(p => `<tr><td class="title">${esc(p.title)}</td>
          <td><span class="pill pill-${p.type}">${p.type}</span></td>
          <td><span class="pill ${p.status==='published'?'pill-pub':'pill-draft'}">${p.status}</span></td>
          <td>${fmtDate(p.event_date || p.published_at)}</td></tr>`).join('')}
      </tbody></table>
    </div>
    <div class="panel" style="margin-top:1.2rem">
      <div class="panel-head"><h2>Latest registrations</h2><button class="btn btn-outline btn-sm" onclick="route('registrations')">View all →</button></div>
      <table><thead><tr><th>Name</th><th>Email</th><th>Interest</th><th>Status</th></tr></thead><tbody>
        ${regs.slice(0,5).map(r => `<tr><td class="title">${esc(r.full_name)}</td><td>${esc(r.email)}</td>
          <td>${esc(r.interest||'—')}</td><td><span class="pill ${r.status==='new'?'pill-event':'pill-pub'}">${r.status}</span></td></tr>`).join('')
          || '<tr><td colspan="4" class="muted" style="text-align:center;padding:1.2rem">No registrations yet.</td></tr>'}
      </tbody></table>
    </div>`;
}

// ---------- Posts ----------
async function renderPosts() {
  $('#page-action').innerHTML = `<button class="btn btn-primary" id="add-post">+ New post</button>`;
  $('#add-post').onclick = () => postDialog();
  const el = $('#view-posts'); el.innerHTML = '<p class="muted">Loading…</p>';
  const posts = await api.get('/api/posts/admin/all');
  const rows = posts.map(p => `<tr>
    <td><div class="title">${esc(p.title)}</div><div class="muted" style="font-size:.8rem">${esc((p.summary||'').slice(0,70))}</div></td>
    <td><span class="pill pill-${p.type}">${p.type}</span></td>
    <td><span class="pill ${p.status==='published'?'pill-pub':'pill-draft'}">${p.status}</span></td>
    <td>${fmtDate(p.event_date || p.published_at)}</td>
    <td style="white-space:nowrap">
      <button class="btn btn-outline btn-sm" onclick='postDialog(${p.id})'>Edit</button>
      <button class="btn btn-danger btn-sm" onclick='delItem("posts",${p.id})'>Delete</button>
    </td></tr>`).join('');
  el.innerHTML = table(['Title','Type','Status','Date',''], rows);
}
async function postDialog(id) {
  const [p, circles] = await Promise.all([
    id ? api.get('/api/posts/' + id) : Promise.resolve({ type:'news', status:'published', is_vic:1, published_at:new Date().toISOString().slice(0,10) }),
    api.get('/api/circles')
  ]);
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>${id ? 'Edit' : 'New'} post</h2>
    <form id="post-form">
      <div class="row2">
        <div class="field"><label>Type</label><select name="type"><option value="news"${p.type==='news'?' selected':''}>News</option><option value="event"${p.type==='event'?' selected':''}>Event</option></select></div>
        <div class="field"><label>Status</label><select name="status"><option value="published"${p.status==='published'?' selected':''}>Published</option><option value="draft"${p.status==='draft'?' selected':''}>Draft</option></select></div>
      </div>
      <div class="field"><label>Title</label><input class="input" name="title" value="${esc(p.title||'')}" required></div>
      <div class="field"><label>Summary</label><textarea class="textarea" name="summary" style="min-height:70px">${esc(p.summary||'')}</textarea></div>
      <div class="field"><label>Body</label><textarea class="textarea" name="body">${esc(p.body||'')}</textarea></div>
      <div class="row2">
        <div class="field"><label>Date (published / event)</label><input class="input" type="date" name="date" value="${esc((p.event_date||p.published_at||'').slice(0,10))}"></div>
        <div class="field"><label>Location (events)</label><input class="input" name="location" value="${esc(p.location||'')}"></div>
      </div>
      <div class="row2">
        <div class="field"><label>Source / link URL</label><input class="input" name="source_url" value="${esc(p.source_url||'')}"></div>
        <div class="field"><label>Belongs to circle (optional)</label>
          <select name="circle_id"><option value="">— None (general) —</option>
          ${circles.map(c => `<option value="${c.id}"${p.circle_id===c.id?' selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Image</label>
        <input class="input" name="image_url" value="${esc(p.image_url||'')}" placeholder="https://… or upload below">
        <input type="file" accept="image/*" id="post-img" style="margin-top:.4rem">
        <span class="help">Paste a URL or upload a file.</span>
      </div>
      <label style="font-size:.85rem"><input type="checkbox" name="is_vic" ${p.is_vic?'checked':''}> VIC-relevant</label>
      <div style="margin-top:1rem;display:flex;gap:.6rem;justify-content:flex-end">
        <button type="button" class="btn btn-outline" onclick="closeDialog()">Cancel</button>
        <button class="btn btn-primary">Save</button>
      </div>
    </form>`);
  $('#post-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try {
      const up = await uploadFile($('#post-img')); if (up) f.image_url.value = up;
      const body = { type:f.type.value, status:f.status.value, title:f.title.value, summary:f.summary.value,
        body:f.body.value, location:f.location.value, source_url:f.source_url.value, image_url:f.image_url.value,
        circle_id:f.circle_id.value || null, is_vic:f.is_vic.checked ? 1 : 0 };
      if (f.type.value === 'event') body.event_date = f.date.value; else body.published_at = f.date.value;
      if (id) await api.put('/api/posts/' + id, body); else await api.post('/api/posts', body);
      closeDialog(); toast('Post saved'); renderPosts();
    } catch (err) { toast(err.message); }
  };
}

// ---------- BOD ----------
async function renderBod() {
  $('#page-action').innerHTML = `<button class="btn btn-primary" id="add-bod">+ New director</button>`;
  $('#add-bod').onclick = () => bodDialog();
  const el = $('#view-bod'); el.innerHTML = '<p class="muted">Loading…</p>';
  const list = await api.get('/api/bod/admin/all');
  const rows = list.map(m => `<tr>
    <td style="width:48px"><img src="${esc(m.photo_url||'')}" onerror="this.style.visibility='hidden'" style="width:40px;height:48px;object-fit:cover;border-radius:6px"></td>
    <td><div class="title">${esc(m.name)}</div><div class="muted" style="font-size:.8rem">${esc(m.title||'')}</div></td>
    <td>${m.sort_order}</td>
    <td><span class="pill ${m.status==='published'?'pill-pub':'pill-draft'}">${m.status}</span></td>
    <td style="white-space:nowrap">
      <button class="btn btn-outline btn-sm" onclick='bodDialog(${m.id})'>Edit</button>
      <button class="btn btn-danger btn-sm" onclick='delItem("bod",${m.id})'>Delete</button></td></tr>`).join('');
  el.innerHTML = table(['','Name','Order','Status',''], rows);
}
async function bodDialog(id) {
  const list = await api.get('/api/bod/admin/all');
  const m = id ? list.find(x => x.id === id) : { status:'published', sort_order:list.length };
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>${id ? 'Edit' : 'New'} director</h2>
    <form id="bod-form">
      <div class="field"><label>Name</label><input class="input" name="name" value="${esc(m.name||'')}" required></div>
      <div class="field"><label>Title / role</label><input class="input" name="title" value="${esc(m.title||'')}"></div>
      <div class="field"><label>Bio</label><textarea class="textarea" name="bio">${esc(m.bio||'')}</textarea></div>
      <div class="field"><label>Photo</label>
        <input class="input" name="photo_url" value="${esc(m.photo_url||'')}" placeholder="https://… or upload">
        <input type="file" accept="image/*" id="bod-img" style="margin-top:.4rem"></div>
      <div class="row2">
        <div class="field"><label>Sort order</label><input class="input" type="number" name="sort_order" value="${m.sort_order||0}"></div>
        <div class="field"><label>Status</label><select name="status"><option value="published"${m.status==='published'?' selected':''}>Published</option><option value="draft"${m.status==='draft'?' selected':''}>Hidden</option></select></div>
      </div>
      <div style="margin-top:1rem;display:flex;gap:.6rem;justify-content:flex-end">
        <button type="button" class="btn btn-outline" onclick="closeDialog()">Cancel</button>
        <button class="btn btn-primary">Save</button></div></form>`);
  $('#bod-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try {
      const up = await uploadFile($('#bod-img')); if (up) f.photo_url.value = up;
      const body = { name:f.name.value, title:f.title.value, bio:f.bio.value, photo_url:f.photo_url.value, sort_order:f.sort_order.value, status:f.status.value };
      if (id) await api.put('/api/bod/' + id, body); else await api.post('/api/bod', body);
      closeDialog(); toast('Director saved'); renderBod();
    } catch (err) { toast(err.message); }
  };
}

// ---------- Circles ----------
async function renderCircles() {
  $('#page-action').innerHTML = `<button class="btn btn-primary" id="add-circle">+ New circle</button>`;
  $('#add-circle').onclick = () => circleDialog();
  const el = $('#view-circles'); el.innerHTML = '<p class="muted">Loading…</p>';
  const list = await api.get('/api/circles');
  const rows = list.map(c => `<tr>
    <td><div class="title">${esc(c.icon||'')} ${esc(c.name)}</div><div class="muted" style="font-size:.8rem">${esc((c.description||'').slice(0,60))}</div></td>
    <td>${esc(c.category)}</td><td>${esc(c.team_lead||'—')}</td><td>${c.member_count}</td>
    <td><span class="pill ${c.status==='active'?'pill-pub':'pill-draft'}">${c.status}</span></td>
    <td style="white-space:nowrap">
      <button class="btn btn-outline btn-sm" onclick='membersDialog(${c.id})'>Members</button>
      <button class="btn btn-outline btn-sm" onclick='circleDialog(${c.id})'>Edit</button>
      <button class="btn btn-danger btn-sm" onclick='delItem("circles",${c.id})'>Delete</button></td></tr>`).join('');
  el.innerHTML = table(['Circle','Category','Team lead','Members','Status',''], rows);
}
async function circleDialog(id) {
  const list = await api.get('/api/circles');
  const c = id ? list.find(x => x.id === id) : { category:'professional', status:'active', member_count:0, sort_order:list.length };
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>${id ? 'Edit' : 'New'} circle</h2>
    <form id="circle-form">
      <div class="row2">
        <div class="field"><label>Name</label><input class="input" name="name" value="${esc(c.name||'')}" required></div>
        <div class="field"><label>Icon (emoji)</label><input class="input" name="icon" value="${esc(c.icon||'')}" placeholder="💻"></div>
      </div>
      <div class="field"><label>Description</label><textarea class="textarea" name="description" style="min-height:80px">${esc(c.description||'')}</textarea></div>
      <div class="row2">
        <div class="field"><label>Team lead</label><input class="input" name="team_lead" value="${esc(c.team_lead||'')}"></div>
        <div class="field"><label>Member count</label><input class="input" type="number" name="member_count" value="${c.member_count||0}"></div>
      </div>
      <div class="row2">
        <div class="field"><label>Category</label><select name="category"><option value="professional"${c.category==='professional'?' selected':''}>Professional</option><option value="interest"${c.category==='interest'?' selected':''}>Interest</option></select></div>
        <div class="field"><label>Status</label><select name="status"><option value="active"${c.status==='active'?' selected':''}>Active</option><option value="forming"${c.status==='forming'?' selected':''}>Forming</option></select></div>
      </div>
      <div class="field"><label>Sort order</label><input class="input" type="number" name="sort_order" value="${c.sort_order||0}"></div>
      <div style="display:flex;gap:.6rem;justify-content:flex-end">
        <button type="button" class="btn btn-outline" onclick="closeDialog()">Cancel</button>
        <button class="btn btn-primary">Save</button></div></form>`);
  $('#circle-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const body = { name:f.name.value, icon:f.icon.value, description:f.description.value, team_lead:f.team_lead.value,
      member_count:f.member_count.value, category:f.category.value, status:f.status.value, sort_order:f.sort_order.value };
    try { if (id) await api.put('/api/circles/' + id, body); else await api.post('/api/circles', body);
      closeDialog(); toast('Circle saved'); renderCircles(); } catch (err) { toast(err.message); }
  };
}

// ---------- Circle members ----------
async function membersDialog(circleId) {
  const c = await api.get('/api/circles/' + circleId);
  const rows = c.members.map(m => `<tr>
    <td class="title">${esc(m.name)}</td>
    <td>${esc(m.role)}</td>
    <td>${esc(m.profession || '')}</td>
    <td><button class="btn btn-danger btn-sm" onclick='delCircleMember(${circleId}, ${m.id})'>Remove</button></td></tr>`).join('');
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>Members — ${esc(c.icon || '')} ${esc(c.name)}</h2>
    <p class="help">Everyone listed here shows on the circle's public page. The member count updates automatically.</p>
    <div class="panel" style="margin:0 0 1.2rem"><table>
      <thead><tr><th>Name</th><th>Role</th><th>Profession</th><th></th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4" class="muted" style="text-align:center;padding:1rem">No members yet.</td></tr>'}</tbody>
    </table></div>
    <b>Add a member</b>
    <form id="cm-form" style="margin-top:.7rem">
      <div class="row2">
        <div class="field"><label>Name</label><input class="input" name="name" required></div>
        <div class="field"><label>Role</label><select name="role"><option value="Member">Member</option><option value="Lead">Lead</option></select></div>
      </div>
      <div class="field"><label>Profession / title</label><input class="input" name="profession"></div>
      <div style="display:flex;gap:.6rem;justify-content:flex-end">
        <button type="button" class="btn btn-outline" onclick="closeDialog()">Close</button>
        <button class="btn btn-primary">Add member</button>
      </div>
    </form>`);
  $('#cm-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try {
      await api.post(`/api/circles/${circleId}/members`, { name:f.name.value, role:f.role.value, profession:f.profession.value });
      toast('Member added'); membersDialog(circleId); renderCircles();
    } catch (err) { toast(err.message); }
  };
}
async function delCircleMember(circleId, mid) {
  if (!confirm('Remove this member from the circle?')) return;
  try { await api.del('/api/circles/member/' + mid); toast('Removed'); membersDialog(circleId); renderCircles(); }
  catch (e) { toast(e.message); }
}

// ---------- Offers ----------
async function renderOffers() {
  $('#page-action').innerHTML = `<button class="btn btn-primary" id="add-offer">+ New entry</button>`;
  $('#add-offer').onclick = () => offerDialog();
  const el = $('#view-offers'); el.innerHTML = '<p class="muted">Loading…</p>';
  const list = await api.get('/api/offers/admin/all');
  const rows = list.map(o => `<tr>
    <td><span class="pill ${o.kind==='need'?'pill-event':'pill-pub'}">${o.kind==='need'?'I need':'I have'}</span></td>
    <td><div class="title">${esc(o.title)}</div><div class="muted" style="font-size:.8rem">${esc((o.description||'').slice(0,60))}</div></td>
    <td>${esc(o.member_name||'—')}</td><td>${esc(o.circle_name||'—')}</td>
    <td><span class="pill ${o.status==='open'?'pill-pub':'pill-draft'}">${o.status}</span></td>
    <td style="white-space:nowrap">
      <button class="btn btn-outline btn-sm" onclick='offerDialog(${o.id})'>Edit</button>
      <button class="btn btn-danger btn-sm" onclick='delItem("offers",${o.id})'>Delete</button></td></tr>`).join('');
  el.innerHTML = table(['Type','Title','Member','Circle','Status',''], rows);
}
async function offerDialog(id) {
  const [list, circles] = await Promise.all([api.get('/api/offers/admin/all'), api.get('/api/circles')]);
  const o = id ? list.find(x => x.id === id) : { kind:'have', status:'open' };
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>${id ? 'Edit' : 'New'} board entry</h2>
    <form id="offer-form">
      <div class="row2">
        <div class="field"><label>Type</label><select name="kind"><option value="have"${o.kind==='have'?' selected':''}>I have (offer)</option><option value="need"${o.kind==='need'?' selected':''}>I need (request)</option></select></div>
        <div class="field"><label>Status</label><select name="status"><option value="open"${o.status==='open'?' selected':''}>Open</option><option value="closed"${o.status==='closed'?' selected':''}>Closed</option></select></div>
      </div>
      <div class="field"><label>Title</label><input class="input" name="title" value="${esc(o.title||'')}" required></div>
      <div class="field"><label>Description</label><textarea class="textarea" name="description">${esc(o.description||'')}</textarea></div>
      <div class="row2">
        <div class="field"><label>Member name</label><input class="input" name="member_name" value="${esc(o.member_name||'')}"></div>
        <div class="field"><label>Circle</label><select name="circle_id"><option value="">— None —</option>${circles.map(c => `<option value="${c.id}"${o.circle_id===c.id?' selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      </div>
      <div style="display:flex;gap:.6rem;justify-content:flex-end">
        <button type="button" class="btn btn-outline" onclick="closeDialog()">Cancel</button>
        <button class="btn btn-primary">Save</button></div></form>`);
  $('#offer-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const body = { kind:f.kind.value, status:f.status.value, title:f.title.value, description:f.description.value,
      member_name:f.member_name.value, circle_id:f.circle_id.value || null };
    try { if (id) await api.put('/api/offers/' + id, body); else await api.post('/api/offers', body);
      closeDialog(); toast('Saved'); renderOffers(); } catch (err) { toast(err.message); }
  };
}

// ---------- Membership applications ----------
const APP_STATUS = {
  referrer_verification: ['Referrer verification', 'pill-draft'],
  admin_review: ['Admin review', 'pill-event'],
  approved: ['Approved', 'pill-pub'],
  rejected: ['Rejected', 'pill-draft']
};
const REF_PILL = { pending: 'pill-draft', confirmed: 'pill-pub', declined: 'pill-event' };

async function renderApplications() {
  const el = $('#view-applications'); el.innerHTML = '<p class="muted">Loading…</p>';
  const list = await api.get('/api/applications');
  const rows = list.map(a => {
    const name = [a.title, a.first_name, a.last_name].filter(Boolean).join(' ');
    const st = APP_STATUS[a.status] || [a.status, 'pill-draft'];
    return `<tr>
      <td><div class="title">${esc(name)}${a.type==='corporate'?` <span class="muted">(${esc(a.company_name||'Corporate')})</span>`:''}</div>
          <div class="muted" style="font-size:.8rem">${esc(a.work_email||'')}</div></td>
      <td><span class="pill pill-news">${a.type}</span></td>
      <td><span class="pill ${a.required_status==='confirmed'?'pill-pub':a.required_status==='declined'?'pill-event':'pill-draft'}">ref ${a.ref_confirmed}/${a.ref_total}</span></td>
      <td><span class="pill ${st[1]}">${st[0]}</span></td>
      <td style="white-space:nowrap">
        <button class="btn btn-outline btn-sm" onclick='appDialog(${a.id})'>Review</button>
        ${a.status==='approved'?'<span class="pill pill-pub">✓ login</span>':`<button class="btn btn-primary btn-sm" onclick='appApprove(${a.id})'>Approve</button>`}
      </td></tr>`;
  }).join('');
  el.innerHTML = `<div class="help" style="margin-bottom:.8rem">Applications follow: <b>referrer verification → admin review → approved</b>. You can <b>approve at any time</b> (override) if you know the applicant. Approving creates their member login + seeds their CV profile.</div>`
    + table(['Applicant','Type','Referrers','Status',''], rows);
}

async function appDialog(id) {
  const a = await api.get('/api/applications/' + id);
  const name = [a.title, a.first_name, a.last_name].filter(Boolean).join(' ');
  const f = (label, val) => val ? `<div style="margin-bottom:.5rem"><span class="muted" style="font-size:.78rem">${label}</span><br>${esc(val)}</div>` : '';
  const refs = (a.referrers || []).map(r => {
    const link = location.origin + '/referrer?token=' + r.token;
    return `<div class="offer" style="margin-bottom:.6rem">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem">
        <b>${esc(r.name)} ${r.is_required?'<span class="pill pill-news">required</span>':''}</b>
        <span class="pill ${REF_PILL[r.status]||'pill-draft'}">${r.status}</span>
      </div>
      <div class="muted" style="font-size:.82rem">${esc(r.email)}</div>
      <div style="margin-top:.4rem"><button class="btn btn-outline btn-sm" onclick='copyText("${link}")'>Copy confirm link</button></div>
    </div>`;
  }).join('') || '<p class="muted">No referrers.</p>';

  const prof = a.type === 'corporate'
    ? f('Company', a.company_name) + f('ABN', a.abn) + f('Website', a.company_website)
    : f('Occupation', a.occupation) + f('Organisation', a.organisation) + f('Industry', a.industry) + f('Qualification', a.qualification) + f('LinkedIn', a.linkedin);

  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>${esc(name)} <span class="pill pill-news">${a.type}</span></h2>
    <div class="row2">
      <div>
        ${f('Work email', a.work_email)}${f('Personal email', a.personal_email)}${f('Phone', a.phone)}
        ${f('State', a.state)}${f('Date of birth', a.dob)}${f('Gender', a.gender)}
      </div>
      <div>${prof}${f('Heard about us', a.heard_about)}</div>
    </div>
    ${a.bio ? `<div class="note" style="margin:.4rem 0 1rem">${esc(a.bio)}</div>` : ''}
    <h3 style="margin:.4rem 0 .6rem">Referrers</h3>
    ${refs}
    <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem">
      ${a.status==='approved'
        ? '<span class="pill pill-pub">Account created</span>'
        : `<button class="btn btn-primary" onclick='appApprove(${a.id})'>Approve &amp; create login</button>
           <button class="btn btn-danger" onclick='appReject(${a.id})'>Reject</button>`}
      <button class="btn btn-outline" onclick="closeDialog()">Close</button>
    </div>`);
}

async function appApprove(id) {
  try {
    const r = await api.post(`/api/applications/${id}/approve`, {});
    if (r.existed) { toast('This email already has a login'); renderApplications(); return; }
    showCredentials(r);
    renderApplications();
  } catch (e) { toast(e.message); }
}
async function appReject(id) {
  if (!confirm('Reject this application?')) return;
  try { await api.post(`/api/applications/${id}/reject`, {}); toast('Application rejected'); closeDialog(); renderApplications(); }
  catch (e) { toast(e.message); }
}
function showCredentials(r) {
  const loginUrl = location.origin + '/circles';
  const mail = `mailto:${encodeURIComponent(r.user.email)}?subject=${encodeURIComponent('Your VASEA Victoria member login')}`
    + `&body=${encodeURIComponent(`Hi ${r.user.full_name},\n\nYour VASEA Victoria membership has been approved.\n\nUsername: ${r.user.username}\nTemporary password: ${r.tempPassword}\n\nLog in via "Member Login" at ${loginUrl}, then complete your profile and change your password from the Account menu.\n\nWelcome aboard!\nVASEA Victoria Chapter`)}`;
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>✓ Member account created</h2>
    <p class="muted">Account for <b>${esc(r.user.full_name)}</b> is ready. The temporary password is shown <b>once</b>.</p>
    <div class="panel" style="padding:1rem 1.2rem;margin:1rem 0">
      <div style="margin-bottom:.5rem"><span class="muted" style="font-size:.8rem">Username</span><br><b>${esc(r.user.username)}</b></div>
      <div><span class="muted" style="font-size:.8rem">Temporary password</span><br><b style="font-family:monospace">${esc(r.tempPassword)}</b></div>
    </div>
    <div style="display:flex;gap:.6rem;flex-wrap:wrap">
      <button class="btn btn-outline" onclick='copyText("Username: ${esc(r.user.username)}\\nTemporary password: ${esc(r.tempPassword)}")'>Copy login details</button>
      <a class="btn btn-primary" href="${mail}">Email to member</a>
      <button class="btn btn-outline" onclick="closeDialog()">Done</button>
    </div>`);
}
function copyText(t) { navigator.clipboard.writeText(t).then(() => toast('Copied')).catch(() => toast('Copy failed')); }

// ---------- Registrations ----------
async function renderRegistrations() {
  const el = $('#view-registrations'); el.innerHTML = '<p class="muted">Loading…</p>';
  const list = await api.get('/api/registrations');
  const rows = list.map(r => `<tr>
    <td><div class="title">${esc(r.full_name)}</div><div class="muted" style="font-size:.8rem">${esc(r.profession||'')}</div></td>
    <td>${esc(r.email)}<div class="muted" style="font-size:.8rem">${esc(r.phone||'')}</div></td>
    <td>${esc(r.interest||'—')}<div class="muted" style="font-size:.8rem">${esc((r.message||'').slice(0,50))}</div></td>
    <td><select onchange='setRegStatus(${r.id}, this.value)' class="input" style="padding:.35rem">
      ${['new','contacted','approved'].map(s => `<option ${r.status===s?'selected':''}>${s}</option>`).join('')}</select></td>
    <td>${r.has_account
        ? '<span class="pill pill-pub">✓ has login</span>'
        : `<button class="btn btn-primary btn-sm" onclick='approveReg(${r.id})'>Approve &amp; create login</button>`}</td>
    <td><button class="btn btn-danger btn-sm" onclick='delItem("registrations",${r.id})'>Delete</button></td></tr>`).join('');
  el.innerHTML = `<div class="help" style="margin-bottom:.8rem">Approving a registration creates a <b>member login</b> with a temporary password. Send those details to the person — they log in via <b>Member Login</b> on the site, then change their password under their Account menu.</div>`
    + table(['Name','Contact','Interest','Status','Account',''], rows);
}
async function setRegStatus(id, status) {
  if (status === 'approved') return approveReg(id);
  try { await api.put('/api/registrations/' + id, { status }); toast('Updated'); } catch (e) { toast(e.message); }
}
async function approveReg(id) {
  try {
    const r = await api.post(`/api/registrations/${id}/approve`, {});
    if (r.existed) { toast('This email already has a login account'); renderRegistrations(); return; }
    const loginUrl = location.origin + '/circles';
    const mail = `mailto:${encodeURIComponent(r.user.email)}?subject=${encodeURIComponent('Your VASEA Victoria member login')}`
      + `&body=${encodeURIComponent(`Hi ${r.user.full_name},\n\nYour VASEA Victoria membership has been approved. You can now log in:\n\nUsername: ${r.user.username}\nTemporary password: ${r.tempPassword}\n\nLog in via "Member Login" at ${loginUrl} and please change your password from the Account menu after your first login.\n\nWelcome aboard!\nVASEA Victoria Chapter`)}`;
    openDialog(`<button class="close" onclick="closeDialog()">×</button>
      <h2>✓ Member account created</h2>
      <p class="muted">Account for <b>${esc(r.user.full_name)}</b> is ready. Share these login details with them — the temporary password is shown <b>only once</b>.</p>
      <div class="panel" style="padding:1rem 1.2rem;margin:1rem 0">
        <div style="margin-bottom:.5rem"><span class="muted" style="font-size:.8rem">Username</span><br><b id="cred-user">${esc(r.user.username)}</b></div>
        <div><span class="muted" style="font-size:.8rem">Temporary password</span><br><b id="cred-pass" style="font-family:monospace">${esc(r.tempPassword)}</b></div>
      </div>
      <div style="display:flex;gap:.6rem;flex-wrap:wrap">
        <button class="btn btn-outline" onclick='copyCreds("${esc(r.user.username)}","${esc(r.tempPassword)}")'>Copy login details</button>
        <a class="btn btn-primary" href="${mail}">Email to member</a>
        <button class="btn btn-outline" onclick="closeDialog()">Done</button>
      </div>`);
    renderRegistrations();
  } catch (e) { toast(e.message); }
}
function copyCreds(u, p) {
  navigator.clipboard.writeText(`Username: ${u}\nTemporary password: ${p}`).then(() => toast('Login details copied')).catch(() => toast('Copy failed'));
}

// ---------- Members / users ----------
async function renderMembers() {
  $('#page-action').innerHTML = `<button class="btn btn-primary" id="add-user">+ New user</button>`;
  $('#add-user').onclick = () => userDialog();
  const el = $('#view-members'); el.innerHTML = '<p class="muted">Loading…</p>';
  const list = await api.get('/api/users');
  const rows = list.map(u => `<tr>
    <td><div class="title">${esc(u.full_name||u.username)}</div><div class="muted" style="font-size:.8rem">@${esc(u.username)}</div></td>
    <td>${esc(u.email||'—')}</td>
    <td><span class="pill ${u.role==='admin'?'pill-event':'pill-news'}">${u.role}</span></td>
    <td><span class="pill ${u.status==='active'?'pill-pub':'pill-draft'}">${u.status}</span></td>
    <td style="white-space:nowrap">
      <button class="btn btn-outline btn-sm" onclick='userDialog(${u.id})'>Edit</button>
      ${u.id===ME.id?'':`<button class="btn btn-danger btn-sm" onclick='delItem("users",${u.id})'>Delete</button>`}</td></tr>`).join('');
  el.innerHTML = `<div class="help" style="margin-bottom:.8rem">Create <b>member</b> accounts so people can log in to the Biz Circles board, or additional <b>admin</b> accounts.</div>` + table(['Name','Email','Role','Status',''], rows);
}
async function userDialog(id) {
  let u = { role:'member', status:'active' };
  if (id) { const list = await api.get('/api/users'); u = list.find(x => x.id === id); }
  openDialog(`<button class="close" onclick="closeDialog()">×</button>
    <h2>${id ? 'Edit' : 'New'} user</h2>
    <form id="user-form">
      <div class="row2">
        <div class="field"><label>Username</label><input class="input" name="username" value="${esc(u.username||'')}" ${id?'disabled':''} required></div>
        <div class="field"><label>Full name</label><input class="input" name="full_name" value="${esc(u.full_name||'')}"></div>
      </div>
      <div class="field"><label>Email</label><input class="input" type="email" name="email" value="${esc(u.email||'')}"></div>
      <div class="row2">
        <div class="field"><label>Role</label><select name="role"><option value="member"${u.role==='member'?' selected':''}>Member</option><option value="admin"${u.role==='admin'?' selected':''}>Admin</option></select></div>
        <div class="field"><label>Status</label><select name="status"><option value="active"${u.status==='active'?' selected':''}>Active</option><option value="disabled"${u.status==='disabled'?' selected':''}>Disabled</option></select></div>
      </div>
      <div class="field"><label>Password ${id?'(leave blank to keep)':''}</label><input class="input" type="text" name="password" ${id?'':'required'}></div>
      <div style="display:flex;gap:.6rem;justify-content:flex-end">
        <button type="button" class="btn btn-outline" onclick="closeDialog()">Cancel</button>
        <button class="btn btn-primary">Save</button></div></form>`);
  $('#user-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const body = { full_name:f.full_name.value, email:f.email.value, role:f.role.value, status:f.status.value };
    if (f.password.value) body.password = f.password.value;
    try {
      if (id) await api.put('/api/users/' + id, body);
      else await api.post('/api/users', { ...body, username:f.username.value });
      closeDialog(); toast('User saved'); renderMembers();
    } catch (err) { toast(err.message); }
  };
}

// ---------- Settings ----------
async function renderSettings() {
  const el = $('#view-settings'); el.innerHTML = '<p class="muted">Loading…</p>';
  const s = await api.get('/api/settings');
  const fld = (k, label, ta) => ta
    ? `<div class="field"><label>${label}</label><textarea class="textarea" name="${k}">${esc(s[k]||'')}</textarea></div>`
    : `<div class="field"><label>${label}</label><input class="input" name="${k}" value="${esc(s[k]||'')}"></div>`;
  el.innerHTML = `
    <div class="panel" style="padding:1.4rem;max-width:760px">
      <form id="settings-form">
        ${fld('site_title','Site title')}
        ${fld('slogan','Slogan (under the name)')}
        ${fld('logo_url','Logo URL (or /images/your-logo.png)')}
        ${fld('tagline','Tagline')}
        ${fld('hero_heading','Home hero heading')}
        ${fld('hero_text','Home hero text', true)}
        ${fld('about_text','About text', true)}
        <div class="row2">${fld('contact_email','Contact email')}${fld('contact_phone','Contact phone')}</div>
        ${fld('contact_address','Address')}
        <div class="row2">${fld('facebook_url','Facebook URL')}${fld('parent_site','Parent site URL')}</div>
        <button class="btn btn-primary">Save settings</button>
      </form>
    </div>
    <div class="panel" style="padding:1.4rem;max-width:760px;margin-top:1.2rem">
      <h2 style="margin-top:0;font-size:1.1rem">Change your password</h2>
      <form id="pw-form">
        <div class="row2">
          <div class="field"><label>Current password</label><input class="input" type="password" name="current" required></div>
          <div class="field"><label>New password</label><input class="input" type="password" name="next" required></div>
        </div>
        <button class="btn btn-outline">Update password</button>
      </form>
    </div>`;
  $('#settings-form').onsubmit = async e => {
    e.preventDefault();
    const body = {}; new FormData(e.target).forEach((v, k) => body[k] = v);
    try { await api.put('/api/settings', body); toast('Settings saved'); } catch (err) { toast(err.message); }
  };
  $('#pw-form').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try { await api.post('/api/auth/change-password', { current:f.current.value, next:f.next.value });
      toast('Password updated'); f.reset(); } catch (err) { toast(err.message); }
  };
}

// ---------- shared delete ----------
async function delItem(kind, id) {
  if (!confirm('Delete this item? This cannot be undone.')) return;
  try { await api.del(`/api/${kind}/${id}`); toast('Deleted');
    ({ posts:renderPosts, bod:renderBod, circles:renderCircles, offers:renderOffers,
       registrations:renderRegistrations, users:renderMembers }[kind])();
  } catch (e) { toast(e.message); }
}

// expose for inline handlers
Object.assign(window, { route, postDialog, bodDialog, circleDialog, offerDialog, userDialog, delItem, setRegStatus, approveReg, copyCreds, closeDialog, membersDialog, delCircleMember, appDialog, appApprove, appReject, copyText });

boot();
