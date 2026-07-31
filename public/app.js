let activeView = 'home';
let activeCat = 'filter_all';
let activeChatId = null;
let searchQuery = '';

let PROJECTS = [];
let INVESTORS = [];
let NOTIFICATIONS = [];
let CHATS = [];
let ADMIN_USERS = [];
let LEADERBOARD = [];
let ANALYTICS = { stats: { projects: 0, investors: 0, patents: 0, totalRaised: 0, users: 0 }, categoryPct: {}, fundingByMonth: [] };

/* ================= API HELPER ================= */
async function api(path, opts = {}) {
  const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
  if (authToken) { headers['Authorization'] = 'Bearer ' + authToken; }
  const res = await fetch(API + path, Object.assign({}, opts, { headers }));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { throw new Error(data.error || 'Хатогии сервер'); }
  return data;
}

/* ================= NAV ================= */
const NAV_MAIN = [
  { id: 'home', icon: 'ti-home', key: 'nav_home' },
  { id: 'projects', icon: 'ti-bulb', key: 'nav_projects' },
  { id: 'investors', icon: 'ti-building-bank', key: 'nav_investors' },
  { id: 'leaderboard', icon: 'ti-trophy', key: 'nav_leaderboard' },
  { id: 'analytics', icon: 'ti-chart-bar', key: 'nav_analytics' },
  { id: 'chat', icon: 'ti-message-circle', key: 'nav_chat', authOnly: true },
];
const NAV_MANAGE = [
  { id: 'profile', icon: 'ti-user-circle', key: 'nav_profile', authOnly: true },
  { id: 'admin', icon: 'ti-settings', key: 'nav_admin', adminOnly: true },
  { id: 'contacts', icon: 'ti-mail', key: 'nav_contacts' },
];

function renderNav() {
  const wrap = document.getElementById('mainnav');
  const build = (n) => {
    const locked = (n.authOnly && !currentUser) || (n.adminOnly && (!currentUser || currentUser.role !== 'admin'));
    if (n.adminOnly && !currentUser) { return ''; }
    return `<a class="navlink ${activeView === n.id ? 'active' : ''} ${locked ? 'disabled' : ''}" data-view="${n.id}" data-locked="${locked}"><i class="ti ${n.icon}"></i>${t(n.key)}${locked ? '<i class="ti ti-lock" style="margin-left:auto;font-size:13px;"></i>' : ''}</a>`;
  };
  let html = `<div class="nav-section-label">${t('nav_section_main')}</div>` + NAV_MAIN.map(build).join('');
  html += `<div class="nav-section-label">${t('nav_section_manage')}</div>` + NAV_MANAGE.map(build).join('');
  wrap.innerHTML = html;
  wrap.querySelectorAll('.navlink').forEach(el => {
    el.addEventListener('click', () => {
      if (el.dataset.locked === 'true') { openAuth('login'); return; }
      activeView = el.dataset.view; activeCat = 'filter_all';
      loadView();
      window.scrollTo(0, 0);
      closeMobileMenu();
    });
  });
}

/* ================= MOBILE MENU ================= */
function openMobileMenu() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarBackdrop').classList.add('show');
}
function closeMobileMenu() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.remove('show');
}
document.getElementById('menuToggle').addEventListener('click', openMobileMenu);
document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileMenu);

/* ================= AUTH AREA ================= */
function renderAuthArea() {
  const el = document.getElementById('authArea');
  if (currentUser) {
    el.innerHTML = `<div style="display:flex;align-items:center;gap:10px;">
      <div class="avatar" title="${currentUser.name}">${initials(currentUser.name)}</div>
      <button class="btn sm" id="logoutBtn"><i class="ti ti-logout"></i></button>
    </div>`;
    document.getElementById('logoutBtn').addEventListener('click', logout);
  } else {
    el.innerHTML = `<button class="btn sm" id="loginTop">${t('login')}</button><button class="btn sm primary" id="registerTop">${t('register')}</button>`;
    document.getElementById('loginTop').addEventListener('click', () => openAuth('login'));
    document.getElementById('registerTop').addEventListener('click', () => openAuth('register'));
  }
}
function initials(name) { return (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(); }

/* ================= AUTH MODAL ================= */
function openAuth(tab) {
  document.getElementById('authModal').classList.add('show');
  document.getElementById('tabLogin').textContent = t('login');
  document.getElementById('tabRegister').textContent = t('register');
  setAuthTab(tab);
}
function setAuthTab(tab) {
  document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
  document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
  const area = document.getElementById('authFormArea');
  if (tab === 'login') {
    area.innerHTML = `
      <div class="hint-box">${t('demo_hint')}</div>
      <form id="loginForm">
        <div class="field"><label>${t('email')}</label><input type="email" id="liEmail" required></div>
        <div class="field"><label>${t('password')}</label><input type="password" id="liPass" required></div>
        <button class="btn primary" type="submit" style="width:100%;justify-content:center;">${t('login_btn')}</button>
      </form>`;
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: document.getElementById('liEmail').value, password: document.getElementById('liPass').value }) });
        authToken = data.token; currentUser = data.user;
        closeModal('authModal'); toastMsg(t('toast_login'));
        await loadAll(); loadView();
      } catch (err) { toastMsg(err.message, true); }
    });
  } else {
    area.innerHTML = `
      <form id="registerForm">
        <div class="field"><label>${t('name')}</label><input type="text" id="reName" required></div>
        <div class="field"><label>${t('email')}</label><input type="email" id="reEmail" required></div>
        <div class="field"><label>${t('password')}</label><input type="password" id="rePass" required minlength="4"></div>
        <div class="field"><label>${t('role')}</label>
          <select id="reRole">
            <option value="researcher">${t('role_researcher')}</option>
            <option value="investor">${t('role_investor')}</option>
          </select>
        </div>
        <button class="btn primary" type="submit" style="width:100%;justify-content:center;">${t('register_btn')}</button>
      </form>`;
    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const data = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({
          name: document.getElementById('reName').value,
          email: document.getElementById('reEmail').value,
          password: document.getElementById('rePass').value,
          role: document.getElementById('reRole').value,
        }) });
        authToken = data.token; currentUser = data.user;
        closeModal('authModal'); toastMsg(t('toast_registered'));
        await loadAll(); loadView();
      } catch (err) { toastMsg(err.message, true); }
    });
  }
}
function logout() {
  authToken = null; currentUser = null;
  toastMsg(t('toast_logout'));
  activeView = 'home';
  loadAll().then(loadView);
}
function closeModal(id) { document.getElementById(id).classList.remove('show'); }

document.getElementById('authClose').addEventListener('click', () => closeModal('authModal'));
document.getElementById('tabLogin').addEventListener('click', () => setAuthTab('login'));
document.getElementById('tabRegister').addEventListener('click', () => setAuthTab('register'));
document.getElementById('projectClose').addEventListener('click', () => closeModal('projectModal'));
document.getElementById('investClose').addEventListener('click', () => closeModal('investModal'));

/* ================= NEW PROJECT MODAL ================= */
function openProjectModal() {
  if (!currentUser) { openAuth('login'); toastMsg(t('login_required')); return; }
  document.getElementById('pmTitle').textContent = t('add_project_title');
  document.getElementById('pmSub').textContent = t('add_project_sub');
  document.getElementById('lblTitle').textContent = t('lbl_title');
  document.getElementById('lblCat').textContent = t('lbl_cat');
  document.getElementById('lblGoal').textContent = t('lbl_goal');
  document.getElementById('lblDesc').textContent = t('lbl_desc');
  document.getElementById('npSubmit').textContent = t('submit_project');
  document.getElementById('voiceBtnLabel').textContent = t('voice_btn');
  document.getElementById('noveltyBtn').textContent = t('novelty_check_btn');
  document.getElementById('voiceStatus').style.display = 'none';
  document.getElementById('noveltyResult').style.display = 'none';
  const cats = ['cat_ai', 'cat_agro', 'cat_med', 'cat_energy', 'cat_eco'];
  document.getElementById('npCat').innerHTML = cats.map(c => `<option value="${c}">${t(c)}</option>`).join('');
  document.getElementById('projectForm').reset();
  document.getElementById('projectModal').classList.add('show');
}
document.getElementById('projectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/projects', { method: 'POST', body: JSON.stringify({
      title: document.getElementById('npTitle').value,
      category: document.getElementById('npCat').value,
      goal: document.getElementById('npGoal').value,
      desc: document.getElementById('npDesc').value,
    }) });
    closeModal('projectModal'); toastMsg(t('toast_saved'));
    await loadAll(); loadView();
  } catch (err) { toastMsg(err.message, true); }
});

/* ---- Novelty check ---- */
document.getElementById('noveltyBtn').addEventListener('click', async () => {
  const title = document.getElementById('npTitle').value.trim();
  const desc = document.getElementById('npDesc').value.trim();
  if (!title) { toastMsg(t('lbl_title')); return; }
  const box = document.getElementById('noveltyResult');
  box.style.display = 'block';
  box.style.background = 'var(--paper)';
  box.style.color = 'var(--slate)';
  box.textContent = t('novelty_checking');
  try {
    const data = await api('/api/assistant/check-novelty', { method: 'POST', body: JSON.stringify({ title, desc }) });
    if (data.verdict === 'similar') {
      box.style.background = 'var(--red-tint)'; box.style.color = 'var(--red)';
      box.innerHTML = `<b>${t('novelty_similar')}</b><br>${data.message}`;
    } else {
      box.style.background = 'var(--teal-tint)'; box.style.color = 'var(--teal-dark)';
      box.innerHTML = `<b>${t('novelty_unique')}</b><br>${data.message}`;
    }
  } catch (err) {
    box.style.background = 'var(--red-tint)'; box.style.color = 'var(--red)';
    box.textContent = err.message;
  }
});

/* ---- Voice to idea ---- */
document.getElementById('voiceBtn').addEventListener('click', () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = document.getElementById('voiceStatus');
  status.style.display = 'block';
  if (!SpeechRecognition) {
    status.style.color = 'var(--red)';
    status.textContent = t('voice_not_supported');
    return;
  }
  const rec = new SpeechRecognition();
  rec.lang = LANG === 'ru' ? 'ru-RU' : LANG === 'en' ? 'en-US' : 'ru-RU';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  status.style.color = 'var(--gold-dark)';
  status.textContent = t('voice_listening');
  rec.start();
  rec.onresult = async (e) => {
    const transcript = e.results[0][0].transcript;
    status.textContent = t('voice_processing');
    try {
      const data = await api('/api/assistant/structure', { method: 'POST', body: JSON.stringify({ transcript, lang: LANG }) });
      if (data.title) { document.getElementById('npTitle').value = data.title; }
      if (data.desc) { document.getElementById('npDesc').value = data.desc; }
      if (data.category) { document.getElementById('npCat').value = data.category; }
      status.style.display = 'none';
      toastMsg(t('toast_saved'));
    } catch (err) {
      status.style.color = 'var(--red)';
      status.textContent = err.message;
    }
  };
  rec.onerror = () => { status.style.color = 'var(--red)'; status.textContent = t('voice_not_supported'); };
});

/* ================= QR MODAL ================= */
function openQrModal(projectId, title) {
  document.getElementById('qrTitle').textContent = t('qr_title');
  document.getElementById('qrHint').textContent = title;
  document.getElementById('qrDownloadLabel').textContent = t('qr_download');
  document.getElementById('qrPrintLabel').textContent = t('qr_print');
  const src = `/api/projects/${projectId}/qrcode.png`;
  document.getElementById('qrImage').src = src;
  document.getElementById('qrDownload').href = src;
  document.getElementById('qrDownload').setAttribute('download', `innovoris-project-${projectId}.png`);
  document.getElementById('qrModal').classList.add('show');
}
document.getElementById('qrClose').addEventListener('click', () => closeModal('qrModal'));

/* ================= INVEST MODAL ================= */
let investTargetId = null;
function openInvestModal(projectId, title) {
  if (!currentUser) { openAuth('login'); toastMsg(t('login_required')); return; }
  investTargetId = projectId;
  document.getElementById('imTitle').textContent = t('invest_title');
  document.getElementById('imProjectName').textContent = title;
  document.getElementById('lblAmount').textContent = t('lbl_amount');
  document.getElementById('invSubmit').textContent = t('invest_submit');
  document.getElementById('investForm').reset();
  document.getElementById('investModal').classList.add('show');
}
document.getElementById('investForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api(`/api/projects/${investTargetId}/invest`, { method: 'POST', body: JSON.stringify({ amount: document.getElementById('invAmount').value }) });
    closeModal('investModal'); toastMsg(t('toast_invest'));
    await loadAll(); loadView();
  } catch (err) { toastMsg(err.message, true); }
});

/* ================= RATING ================= */
async function rateProject(id, value) {
  if (!currentUser) { openAuth('login'); toastMsg(t('login_required')); return; }
  try {
    await api(`/api/projects/${id}/rate`, { method: 'POST', body: JSON.stringify({ value }) });
    toastMsg(t('toast_rated'));
    await loadAll(); loadView();
  } catch (err) { toastMsg(err.message, true); }
}

/* ================= DATA LOADING ================= */
async function loadAll() {
  const params = new URLSearchParams();
  if (activeCat !== 'filter_all') { params.set('category', activeCat); }
  if (searchQuery) { params.set('search', searchQuery); }
  const [projRes, invRes, anaRes, lbRes] = await Promise.all([
    api('/api/projects?' + params.toString()),
    api('/api/investors'),
    api('/api/analytics/summary'),
    api('/api/gamification/leaderboard'),
  ]);
  PROJECTS = projRes.projects;
  INVESTORS = invRes.investors;
  ANALYTICS = anaRes;
  LEADERBOARD = lbRes.leaderboard;

  if (currentUser) {
    try {
      const [notifRes, chatRes] = await Promise.all([api('/api/notifications'), api('/api/chats')]);
      NOTIFICATIONS = notifRes.notifications;
      CHATS = chatRes.chats;
      if (activeChatId === null && CHATS.length) { activeChatId = CHATS[0].id; }
    } catch (e) { NOTIFICATIONS = []; CHATS = []; }
    if (currentUser.role === 'admin') {
      try { const a = await api('/api/admin/users'); ADMIN_USERS = a.users; } catch (e) { ADMIN_USERS = []; }
    }
  } else {
    NOTIFICATIONS = []; CHATS = [];
  }
}

/* ================= VIEWS ================= */
function statusBadgeClass(s) { return s === 'status_funded' ? 'teal' : s === 'status_review' ? 'gray' : 'gold'; }

function projectCard(p) {
  const pct = p.goal ? Math.round((p.raised / p.goal) * 100) : 0;
  return `
  <div class="proj-card">
    <div class="top-row">
      <span class="badge ${statusBadgeClass(p.status)}">${t(p.status)}</span>
      <span class="stars" data-rate-id="${p.id}"><i class="ti ti-star-filled"></i> ${p.rating || 0}</span>
    </div>
    <h3>${p.title}</h3>
    <div class="meta">${p.org || ''}${p.patent && p.patent !== '—' ? ' · ' + p.patent : ''}</div>
    <div class="desc">${p.desc || ''}</div>
    <div>
      <div class="progress"><div style="width:${pct}%;"></div></div>
      <div class="foot-row"><span>${t('raised')}: <b class="mono" style="color:var(--ink);">${(p.raised || 0).toLocaleString()} TJS</b></span><span>${pct}%</span></div>
    </div>
    <div style="display:flex;gap:8px;margin-top:4px;">
      <button class="btn sm" style="flex:1;" data-rate-id="${p.id}">${t('rating')} ★</button>
      <button class="btn sm" data-qr-id="${p.id}" data-qr-title="${p.title.replace(/"/g, '')}" title="QR"><i class="ti ti-qrcode"></i></button>
      <button class="btn sm gold" style="flex:1;" data-invest-id="${p.id}" data-invest-title="${p.title.replace(/"/g, '')}">${t('invest')}</button>
    </div>
  </div>`;
}

function viewHome() {
  const recent = PROJECTS.slice(0, 4);
  const s = ANALYTICS.stats;
  return `
  <div class="hero">
    <div class="hero-stamp"></div>
    <div class="hero-left">
      <h1>${t('hero_title')}</h1>
      <p>${t('hero_sub')}</p>
      <div class="hero-actions">
        <button class="btn gold" id="heroAdd"><i class="ti ti-plus"></i>${t('hero_cta1')}</button>
        <button class="btn" style="background:transparent;color:#fff;border-color:rgba(255,255,255,0.3);" data-view="projects">${t('hero_cta2')}</button>
      </div>
    </div>
    <div class="hero-stats">
      <div class="hs"><div class="v">${s.projects}</div><div class="l">${t('stat_projects')}</div></div>
      <div class="hs"><div class="v">${s.investors}</div><div class="l">${t('stat_investors')}</div></div>
      <div class="hs"><div class="v">${s.patents}</div><div class="l">${t('stat_patents')}</div></div>
    </div>
  </div>
  <div class="grid cols-4" style="margin-bottom:26px;">
    <div class="metric"><div class="m-label"><i class="ti ti-bulb"></i>${t('stat_projects')}</div><div class="m-value">${s.projects}</div></div>
    <div class="metric"><div class="m-label"><i class="ti ti-building-bank"></i>${t('stat_investors')}</div><div class="m-value">${s.investors}</div></div>
    <div class="metric"><div class="m-label"><i class="ti ti-certificate"></i>${t('stat_patents')}</div><div class="m-value">${s.patents}</div></div>
    <div class="metric"><div class="m-label"><i class="ti ti-coin"></i>${t('funding')}</div><div class="m-value mono">${(s.totalRaised || 0).toLocaleString()} TJS</div></div>
  </div>
  <div class="section-title">${t('recent_projects')}<span class="btn sm" data-view="projects">${t('view_all')}</span></div>
  <div class="grid cols-4">${recent.length ? recent.map(projectCard).join('') : emptyState()}</div>
  `;
}

function emptyState() { return `<div class="loading" style="grid-column:1/-1;">${t('empty_projects')}</div>`; }

function viewProjects() {
  const cats = ['filter_all', 'cat_ai', 'cat_agro', 'cat_med', 'cat_energy', 'cat_eco'];
  return `
  <div class="page-head">
    <div><h1 class="page-title">${t('nav_projects')}</h1><p class="page-sub">${t('hero_sub')}</p></div>
    <button class="btn gold" id="addProjectBtn"><i class="ti ti-plus"></i>${t('add_project')}</button>
  </div>
  <div class="filter-bar">${cats.map(c => `<button class="chip ${activeCat === c ? 'active' : ''}" data-cat="${c}">${t(c)}</button>`).join('')}</div>
  <div class="grid cols-4">${PROJECTS.length ? PROJECTS.map(projectCard).join('') : emptyState()}</div>
  `;
}

function viewInvestors() {
  const showMatch = currentUser && currentUser.role === 'investor';
  return `
  <div class="page-head">
    <div><h1 class="page-title">${t('investors_title')}</h1><p class="page-sub">${t('hero_sub')}</p></div>
    <button class="btn primary" id="becomeInvestorBtn"><i class="ti ti-user-plus"></i>${t('become_investor')}</button>
  </div>
  ${showMatch ? `
  <div class="card" style="margin-bottom:22px;background:var(--gold-tint);border-color:var(--gold);">
    <div class="section-title" style="margin-bottom:8px;"><span><i class="ti ti-sparkles" style="color:var(--gold-dark);margin-right:6px;"></i>${t('match_title')}</span>
      <button class="btn sm gold" id="matchBtn">${t('match_btn')}</button></div>
    <div id="matchResult"></div>
  </div>` : ''}
  <div class="grid cols-3">
  ${INVESTORS.length ? INVESTORS.map(inv => `
    <div class="card">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
        <div class="avatar" style="width:44px;height:44px;font-size:14px;">${inv.initials}</div>
        <div><div style="font-weight:600;font-size:15px;">${inv.name}</div><div style="font-size:12px;color:var(--slate);">${t('portfolio')}: ${inv.portfolio}</div></div>
      </div>
      <div style="font-size:12px;color:var(--slate);">${t('invested_in')}: ${(inv.focus || '').split(',').map(c => t(c.trim())).join(', ')}</div>
    </div>`).join('') : emptyState()}
  </div>`;
}

function viewProfile() {
  if (!currentUser) { return `<div class="loading">${t('login_required')}</div>`; }
  const mine = PROJECTS.filter(p => p.authorId === currentUser.id);
  const me = LEADERBOARD.find(u => u.id === currentUser.id);
  return `
  <div class="page-head"><div><h1 class="page-title">${t('profile_title')}</h1></div></div>
  <div class="grid cols-3" style="margin-bottom:24px;">
    <div class="card" style="grid-column:span 1;">
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;">
        <div class="avatar" style="width:64px;height:64px;font-size:20px;">${initials(currentUser.name)}</div>
        <div style="font-weight:600;font-size:16px;">${currentUser.name}</div>
        <span class="badge gold">${t('role_' + currentUser.role) || currentUser.role}</span>
        <div style="font-size:12.5px;color:var(--slate);">${t('org')}: ${currentUser.org || '—'}</div>
        <div style="font-size:12px;color:var(--slate);">${currentUser.email}</div>
        ${me ? `<div class="mono" style="font-size:20px;font-weight:600;color:var(--gold-dark);margin-top:6px;">${me.points} ${t('points')}</div>` : ''}
        ${me && me.badges.length ? `<div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;margin-top:4px;">${me.badges.map(b => `<span class="badge teal">${t(b)}</span>`).join('')}</div>` : ''}
      </div>
    </div>
    <div class="card" style="grid-column:span 2;">
      <div class="grid cols-3">
        <div><div style="font-size:12px;color:var(--slate);margin-bottom:6px;">${t('my_projects')}</div><div style="font-size:22px;font-family:'Fraunces',serif;">${mine.length}</div></div>
        <div><div style="font-size:12px;color:var(--slate);margin-bottom:6px;">${t('my_patents')}</div><div style="font-size:22px;font-family:'Fraunces',serif;">${mine.filter(p => p.patent && p.patent !== '—').length}</div></div>
        <div><div style="font-size:12px;color:var(--slate);margin-bottom:6px;">${t('rating')}</div><div style="font-size:22px;font-family:'Fraunces',serif;">${currentUser.rating || 0}</div></div>
      </div>
    </div>
  </div>
  <div class="section-title">${t('my_projects')}</div>
  ${mine.length ? '' : ''}
  <div class="grid cols-4">${mine.length ? mine.map(projectCard).join('') : emptyState()}</div>
  `;
}

function bar(pct, label, value) { return `<div class="bar-col"><div class="bar" style="height:${pct}%;"></div><div class="bl mono">${value}</div><div class="bl">${label}</div></div>`; }

function viewAnalytics() {
  const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн'];
  const vals = ANALYTICS.fundingByMonth && ANALYTICS.fundingByMonth.length ? ANALYTICS.fundingByMonth : [0, 0, 0, 0, 0, 0];
  const maxV = Math.max(...vals, 1);
  const cats = Object.entries(ANALYTICS.categoryPct || {});
  return `
  <div class="page-head"><div><h1 class="page-title">${t('analytics_title')}</h1></div></div>
  <div class="grid cols-2" style="margin-bottom:20px;">
    <div class="card">
      <div class="section-title" style="margin-bottom:6px;">${t('funding_month')}</div>
      <div class="bar-chart">${vals.map((v, i) => bar(Math.round((v / maxV) * 100), months[i] || '', v + 'K')).join('')}</div>
    </div>
    <div class="card">
      <div class="section-title" style="margin-bottom:10px;">${t('top_categories')}</div>
      ${cats.length ? cats.map(([k, pct]) => `
        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;"><span>${t(k)}</span><span class="mono">${pct}%</span></div>
          <div class="progress"><div style="width:${pct}%;background:var(--gold);"></div></div>
        </div>`).join('') : `<div class="loading">${t('empty_projects')}</div>`}
    </div>
  </div>
  <div class="grid cols-4" style="margin-bottom:20px;">
    <div class="metric"><div class="m-label">${t('stat_projects')}</div><div class="m-value">${ANALYTICS.stats.projects}</div></div>
    <div class="metric"><div class="m-label">${t('stat_investors')}</div><div class="m-value">${ANALYTICS.stats.investors}</div></div>
    <div class="metric"><div class="m-label">${t('stat_patents')}</div><div class="m-value">${ANALYTICS.stats.patents}</div></div>
    <div class="metric"><div class="m-label">${t('funding')}</div><div class="m-value mono">${(ANALYTICS.stats.totalRaised || 0).toLocaleString()}</div></div>
  </div>
  <div class="card">
    <div class="section-title" style="margin-bottom:10px;">
      <span><i class="ti ti-sparkles" style="color:var(--gold);margin-right:6px;"></i>${t('ai_analysis_title')}</span>
      <button class="btn sm gold" id="aiAnalyzeBtn">${t('ai_analyze_btn')}</button>
    </div>
    <div id="aiInsightArea" class="ai-insight">—</div>
  </div>
  `;
}

function viewAdmin() {
  if (!currentUser || currentUser.role !== 'admin') { return `<div class="loading">${t('login_required')}</div>`; }
  return `
  <div class="page-head"><div><h1 class="page-title">${t('admin_title')}</h1><p class="page-sub">${t('admin_desc')}</p></div></div>
  <div class="grid cols-4" style="margin-bottom:20px;">
    <div class="metric"><div class="m-label">${t('admin_users')}</div><div class="m-value">${ADMIN_USERS.length}</div></div>
    <div class="metric"><div class="m-label">${t('admin_projects')}</div><div class="m-value">${PROJECTS.length}</div></div>
    <div class="metric"><div class="m-label">${t('stat_patents')}</div><div class="m-value">${ANALYTICS.stats.patents}</div></div>
    <div class="metric"><div class="m-label">${t('pending')}</div><div class="m-value">${ADMIN_USERS.filter(u => u.status === 'pending').length}</div></div>
  </div>
  <div class="card" style="padding:0;overflow:hidden;">
    <table>
      <thead><tr><th>${t('col_name')}</th><th>${t('col_role')}</th><th>${t('col_status')}</th><th>${t('col_date')}</th><th>${t('col_action')}</th></tr></thead>
      <tbody>
      ${ADMIN_USERS.map(u => `
        <tr>
          <td style="font-weight:500;">${u.name}</td>
          <td>${t('role_' + u.role) !== 'role_' + u.role ? t('role_' + u.role) : u.role}</td>
          <td><span class="badge ${u.status === 'active' ? 'teal' : u.status === 'blocked' ? 'gray' : 'gold'}">${t(u.status || 'active')}</span></td>
          <td class="mono" style="color:var(--slate);">${u.createdAt || ''}</td>
          <td>${u.role === 'admin' ? '—' : `<button class="btn sm" data-admin-action="${u.status === 'pending' || u.status === 'blocked' ? 'active' : 'blocked'}" data-admin-user="${u.id}">${u.status === 'active' ? t('block') : t('approve')}</button>`}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>
  `;
}

function viewChat() {
  if (!currentUser) { return `<div class="loading">${t('login_required')}</div>`; }
  const chat = CHATS.find(c => c.id === activeChatId) || CHATS[0];
  return `
  <div class="page-head"><div><h1 class="page-title">${t('chat_title')}</h1></div></div>
  <div class="chat-wrap">
    <div class="chat-list">
      ${CHATS.map(c => `<div class="chat-list-item ${chat && c.id === chat.id ? 'active' : ''}" data-chat="${c.id}"><div class="cn">${c.name}</div><div class="cl">${c.last}</div></div>`).join('') || `<div class="loading">${t('empty_projects')}</div>`}
    </div>
    <div class="chat-body">
      <div class="chat-msgs" id="chatMsgs">${chat ? chat.messages.map(m => `<div class="msg ${m.from}">${m.text}</div>`).join('') : ''}</div>
      <div class="chat-input"><input type="text" id="chatInput" placeholder="${t('type_message')}"><button class="btn primary" id="chatSend"><i class="ti ti-send"></i></button></div>
    </div>
  </div>`;
}

function viewContacts() {
  return `
  <div class="page-head"><div><h1 class="page-title">${t('contacts_title')}</h1><p class="page-sub">${t('contacts_sub')}</p></div></div>
  <div class="grid cols-2">
    <div class="card">
      <form id="contactForm">
        <div class="field"><label>${t('f_name')}</label><input type="text" required></div>
        <div class="field"><label>${t('f_email')}</label><input type="email" required></div>
        <div class="field"><label>${t('f_message')}</label><textarea rows="5" required></textarea></div>
        <button class="btn gold" type="submit"><i class="ti ti-send"></i>${t('f_send')}</button>
      </form>
    </div>
    <div class="card">
      <div style="display:flex;gap:10px;margin-bottom:16px;"><i class="ti ti-map-pin" style="color:var(--gold);"></i><div><div style="font-weight:500;">Хуҷанд</div><div style="font-size:12.5px;color:var(--slate);">Технопарки ДДҲБСТ, микроноҳияи 17, хонаи 1</div></div></div>
      <div style="display:flex;gap:10px;margin-bottom:16px;"><i class="ti ti-mail" style="color:var(--gold);"></i><div style="font-weight:500;">ashraf.ahmadaliev95@gmail.com</div></div>
      <div style="display:flex;gap:10px;"><i class="ti ti-phone" style="color:var(--gold);"></i><div style="font-weight:500;">+992 92 758 30 06</div></div>
    </div>
  </div>`;
}

function viewLeaderboard() {
  const medals = ['🥇', '🥈', '🥉'];
  return `
  <div class="page-head"><div><h1 class="page-title">${t('leaderboard_title')}</h1><p class="page-sub">${t('leaderboard_sub')}</p></div></div>
  <div class="card" style="padding:0;overflow:hidden;">
  ${LEADERBOARD.length ? LEADERBOARD.map((u, i) => `
    <div style="display:flex;align-items:center;gap:14px;padding:14px 18px;border-bottom:1px solid var(--line);">
      <div style="width:32px;font-size:16px;font-weight:600;color:${i < 3 ? 'var(--gold)' : 'var(--slate)'};text-align:center;">${medals[i] || (i + 1)}</div>
      <div class="avatar" style="width:38px;height:38px;">${initials(u.name)}</div>
      <div style="flex:1;">
        <div style="font-weight:600;font-size:14px;">${u.name}</div>
        <div style="font-size:11.5px;color:var(--slate);">${u.org || ''}</div>
        <div style="display:flex;gap:6px;margin-top:5px;flex-wrap:wrap;">
          ${u.badges.map(b => `<span class="badge gold">${t(b)}</span>`).join('')}
        </div>
      </div>
      <div style="text-align:right;">
        <div class="mono" style="font-size:18px;font-weight:600;color:var(--ink);">${u.points}</div>
        <div style="font-size:11px;color:var(--slate);">${t('points')}</div>
      </div>
    </div>`).join('') : `<div class="loading">${t('empty_projects')}</div>`}
  </div>`;
}

const VIEWS = { home: viewHome, projects: viewProjects, investors: viewInvestors, profile: viewProfile, analytics: viewAnalytics, admin: viewAdmin, chat: viewChat, contacts: viewContacts, leaderboard: viewLeaderboard };

/* ================= RENDER ================= */
function renderNotifs() {
  document.getElementById('notifTitle').textContent = t('notifications');
  document.getElementById('notifMark').textContent = t('mark_all');
  const unread = NOTIFICATIONS.filter(n => !n.read).length;
  document.getElementById('notifDot').style.display = unread ? 'block' : 'none';
  document.getElementById('notifList').innerHTML = NOTIFICATIONS.length ? NOTIFICATIONS.map(n => `
    <div class="notif-item"><i class="ti ${n.icon || 'ti-bell'}"></i><div><div>${n.text}</div><div class="n-time">${n.createdAt || ''}</div></div></div>
  `).join('') : `<div class="notif-item">${t('no_notif')}</div>`;
}

async function loadView() {
  document.getElementById('content').innerHTML = `<div class="loading">${t('loading')}</div>`;
  try { await loadAll(); } catch (e) { toastMsg(e.message, true); }
  renderShell();
}

function renderShell() {
  document.documentElement.lang = LANG === 'tj' ? 'tg' : LANG;
  document.getElementById('brandSub').textContent = t('brandSub');
  document.getElementById('globalSearch').placeholder = t('search');
  document.getElementById('footerText').textContent = t('footer');
  document.querySelectorAll('#langSwitch button').forEach(b => b.classList.toggle('active', b.dataset.lang === LANG));
  renderNav();
  renderAuthArea();
  renderNotifs();
  document.getElementById('content').innerHTML = VIEWS[activeView] ? VIEWS[activeView]() : VIEWS.home();
  attachContentEvents();
  if (aiOpen) { renderAiPanel(); }
}

function wireProjectCardButtons(root) {
  root.querySelectorAll('[data-invest-id]').forEach(el => el.addEventListener('click', () => openInvestModal(el.dataset.investId, el.dataset.investTitle)));
  root.querySelectorAll('[data-qr-id]').forEach(el => el.addEventListener('click', () => openQrModal(el.dataset.qrId, el.dataset.qrTitle)));
  root.querySelectorAll('[data-rate-id]').forEach(el => el.addEventListener('click', () => {
    const v = prompt(t('rating') + ' (1-5)', '5');
    const n = Number(v);
    if (n >= 1 && n <= 5) { rateProject(el.dataset.rateId, n); }
  }));
}

function attachContentEvents() {
  document.querySelectorAll('[data-view]').forEach(el => el.addEventListener('click', () => { activeView = el.dataset.view; activeCat = 'filter_all'; loadView(); window.scrollTo(0, 0); }));
  document.querySelectorAll('[data-cat]').forEach(el => el.addEventListener('click', () => { activeCat = el.dataset.cat; loadView(); }));
  document.querySelectorAll('[data-chat]').forEach(el => el.addEventListener('click', () => { activeChatId = Number(el.dataset.chat); renderShell(); }));
  wireProjectCardButtons(document);
  const addBtn = document.getElementById('addProjectBtn'); if (addBtn) { addBtn.addEventListener('click', openProjectModal); }
  const heroAdd = document.getElementById('heroAdd'); if (heroAdd) { heroAdd.addEventListener('click', openProjectModal); }
  const becomeInv = document.getElementById('becomeInvestorBtn'); if (becomeInv) { becomeInv.addEventListener('click', () => { if (!currentUser) { openAuth('register'); } else { toastMsg(t('toast_saved')); } }); }
  const matchBtn = document.getElementById('matchBtn');
  if (matchBtn) {
    matchBtn.addEventListener('click', async () => {
      const area = document.getElementById('matchResult');
      matchBtn.disabled = true;
      area.innerHTML = `<div class="loading" style="padding:20px 0;">${t('match_loading')}</div>`;
      try {
        const data = await api('/api/assistant/match', { method: 'POST', body: JSON.stringify({ lang: LANG }) });
        if (!data.projects || !data.projects.length) {
          area.innerHTML = `<div style="font-size:13px;color:var(--slate);">${t('match_empty')}</div>`;
        } else {
          area.innerHTML = (data.blurb ? `<p style="font-size:13.5px;color:var(--ink-soft);margin:0 0 14px;">${data.blurb}</p>` : '') +
            `<div class="grid cols-3">${data.projects.map(projectCard).join('')}</div>`;
          wireProjectCardButtons(area);
        }
      } catch (err) {
        area.innerHTML = `<div style="font-size:13px;color:var(--red);">${err.message}</div>`;
      }
      matchBtn.disabled = false;
    });
  }
  const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');
  if (aiAnalyzeBtn) {
    aiAnalyzeBtn.addEventListener('click', async () => {
      if (!currentUser) { openAuth('login'); toastMsg(t('login_required')); return; }
      const area = document.getElementById('aiInsightArea');
      area.textContent = t('ai_thinking');
      aiAnalyzeBtn.disabled = true;
      try {
        const data = await api('/api/assistant/analyze', { method: 'POST', body: JSON.stringify({ lang: LANG }) });
        area.textContent = data.insight;
      } catch (err) {
        area.textContent = err.message === 'Failed to fetch' ? t('ai_error') : err.message;
      } finally {
        aiAnalyzeBtn.disabled = false;
      }
    });
  }
  document.querySelectorAll('[data-admin-action]').forEach(el => el.addEventListener('click', async () => {
    try { await api(`/api/admin/users/${el.dataset.adminUser}/status`, { method: 'POST', body: JSON.stringify({ status: el.dataset.adminAction }) }); toastMsg(t('toast_saved')); await loadAll(); renderShell(); }
    catch (err) { toastMsg(err.message, true); }
  }));
  const cf = document.getElementById('contactForm');
  if (cf) { cf.addEventListener('submit', (e) => { e.preventDefault(); toastMsg(t('toast_sent')); cf.reset(); }); }
  const cs = document.getElementById('chatSend');
  if (cs) {
    const doSend = async () => {
      const inp = document.getElementById('chatInput');
      const text = inp.value.trim();
      if (!text || !activeChatId) { return; }
      try {
        await api(`/api/chats/${activeChatId}/messages`, { method: 'POST', body: JSON.stringify({ text }) });
        inp.value = '';
        await loadAll();
        renderShell();
      } catch (err) { toastMsg(err.message, true); }
    };
    cs.addEventListener('click', doSend);
    document.getElementById('chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { doSend(); } });
  }
}

/* ================= HELPERS ================= */
let toastTimer;
function toastMsg(msg, isErr) {
  const el = document.getElementById('toast');
  el.innerHTML = `<i class="ti ${isErr ? 'ti-alert-circle' : 'ti-check'}"></i> ${msg}`;
  el.classList.toggle('err', !!isErr);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

document.getElementById('langSwitch').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-lang]');
  if (!b) { return; }
  LANG = b.dataset.lang;
  renderShell();
});

let searchDebounce;
document.getElementById('globalSearch').addEventListener('input', (e) => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => { searchQuery = e.target.value; activeView = 'projects'; loadView(); }, 400);
});

const notifBtn = document.getElementById('notifBtn');
const notifDropdown = document.getElementById('notifDropdown');
notifBtn.addEventListener('click', (e) => { e.stopPropagation(); notifDropdown.classList.toggle('show'); });
document.addEventListener('click', (e) => { if (!notifDropdown.contains(e.target) && e.target !== notifBtn) { notifDropdown.classList.remove('show'); } });
document.getElementById('notifMark').addEventListener('click', async () => {
  if (!currentUser) { return; }
  try { await api('/api/notifications/read-all', { method: 'POST' }); await loadAll(); renderNotifs(); toastMsg(t('toast_saved')); } catch (e) { toastMsg(e.message, true); }
});
[document.getElementById('authModal'), document.getElementById('projectModal'), document.getElementById('investModal')].forEach(overlay => {
  overlay.addEventListener('click', (e) => { if (e.target === overlay) { overlay.classList.remove('show'); } });
});

/* ================= AI ASSISTANT WIDGET ================= */
let aiHistory = [];
let aiOpen = false;

function aiGreetIfEmpty() {
  if (aiHistory.length === 0) {
    aiHistory.push({ from: 'in', text: t('ai_welcome') });
  }
}

function renderAiPanel() {
  document.getElementById('aiPanelTitle').textContent = t('ai_title');
  document.getElementById('aiInput').placeholder = t('ai_placeholder');
  document.getElementById('aiMsgs').innerHTML = aiHistory.map(m => `<div class="msg ${m.from}">${m.text}</div>`).join('');
  const box = document.getElementById('aiMsgs');
  box.scrollTop = box.scrollHeight;
}

function openAiPanel() {
  aiOpen = true;
  aiGreetIfEmpty();
  document.getElementById('aiPanel').classList.add('show');
  renderAiPanel();
  document.getElementById('aiInput').focus();
}
function closeAiPanel() {
  aiOpen = false;
  document.getElementById('aiPanel').classList.remove('show');
}

document.getElementById('aiFab').addEventListener('click', () => { aiOpen ? closeAiPanel() : openAiPanel(); });
document.getElementById('aiPanelClose').addEventListener('click', closeAiPanel);

async function sendAiMessage() {
  if (!currentUser) { closeAiPanel(); openAuth('login'); toastMsg(t('login_required')); return; }
  const inp = document.getElementById('aiInput');
  const text = inp.value.trim();
  if (!text) { return; }
  inp.value = '';
  aiHistory.push({ from: 'out', text });
  renderAiPanel();
  const box = document.getElementById('aiMsgs');
  box.insertAdjacentHTML('beforeend', '<div class="ai-typing" id="aiTypingIndicator"><span></span><span></span><span></span></div>');
  box.scrollTop = box.scrollHeight;
  try {
    const data = await api('/api/assistant/chat', { method: 'POST', body: JSON.stringify({ message: text, history: aiHistory.slice(0, -1), lang: LANG }) });
    aiHistory.push({ from: 'in', text: data.reply });
  } catch (err) {
    aiHistory.push({ from: 'in', text: err.message === 'Failed to fetch' ? t('ai_error') : err.message });
  }
  renderAiPanel();
}
document.getElementById('aiSend').addEventListener('click', sendAiMessage);
document.getElementById('aiInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { sendAiMessage(); } });

/* ================= BOOT ================= */
(async function boot() {
  loadView();
})();
