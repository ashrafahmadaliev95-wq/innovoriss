require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');
const { callClaude } = require('./ai');
const QRCode = require('qrcode');

const LANG_NAMES = { tj: 'тоҷикӣ', ru: 'русӣ', en: 'англисӣ' };

const JWT_SECRET = process.env.JWT_SECRET || 'innovoris-dev-secret';
const PORT = process.env.PORT || 3000;

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function publicUser(u) {
  const { passwordHash, ...rest } = u;
  return rest;
}

function sign(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function auth(required) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      if (required) { return res.status(401).json({ error: 'Дастрасӣ рад шуд. Логин лозим аст.' }); }
      req.user = null; return next();
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const state = db.get();
      req.user = state.users.find(u => u.id === payload.id) || null;
      if (required && !req.user) { return res.status(401).json({ error: 'Корбар ёфт нашуд.' }); }
      next();
    } catch (e) {
      if (required) { return res.status(401).json({ error: 'Токен нодуруст аст.' }); }
      req.user = null; next();
    }
  };
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Танҳо барои маъмур дастрас аст.' });
  }
  next();
}

/* ---------- AUTH ---------- */
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role, org } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Ном, почта ва рамз ҳатмист.' });
  }
  const state = db.get();
  if (state.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ error: 'Ин почта аллакай сабт шудааст.' });
  }
  const user = {
    id: state.nextId.user++,
    name, email, org: org || '',
    passwordHash: bcrypt.hashSync(password, 8),
    role: role || 'researcher',
    rating: 0,
    status: 'pending',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  state.users.push(user);
  db.save();
  res.json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const state = db.get();
  const user = state.users.find(u => u.email.toLowerCase() === (email || '').toLowerCase());
  if (!user || !bcrypt.compareSync(password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Почта ё рамзи убур нодуруст аст.' });
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

app.get('/api/auth/me', auth(true), (req, res) => {
  res.json({ user: publicUser(req.user) });
});

/* ---------- PROJECTS ---------- */
app.get('/api/projects', (req, res) => {
  const { category, search } = req.query;
  let list = db.get().projects;
  if (category && category !== 'filter_all') { list = list.filter(p => p.category === category); }
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(p => p.title.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q));
  }
  res.json({ projects: list });
});

app.get('/api/projects/:id', (req, res) => {
  const p = db.get().projects.find(x => x.id === Number(req.params.id));
  if (!p) { return res.status(404).json({ error: 'Лоиҳа ёфт нашуд.' }); }
  res.json({ project: p });
});

app.post('/api/projects', auth(true), (req, res) => {
  const { title, category, desc, goal } = req.body;
  if (!title || !category || !goal) {
    return res.status(400).json({ error: 'Унвон, категория ва ҳадафи маблағгузорӣ ҳатмист.' });
  }
  const state = db.get();
  const project = {
    id: state.nextId.project++,
    title, category, desc: desc || '',
    goal: Number(goal), raised: 0,
    authorId: req.user.id, org: req.user.org || '',
    rating: 0, status: 'status_review', patent: '—',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  state.projects.push(project);
  db.save();
  res.json({ project });
});

app.post('/api/projects/:id/invest', auth(true), (req, res) => {
  const state = db.get();
  const project = state.projects.find(p => p.id === Number(req.params.id));
  if (!project) { return res.status(404).json({ error: 'Лоиҳа ёфт нашуд.' }); }
  const amount = Number(req.body.amount);
  if (!amount || amount <= 0) { return res.status(400).json({ error: 'Маблағ бояд мусбат бошад.' }); }
  project.raised = Math.min(project.goal, project.raised + amount);
  if (project.raised >= project.goal) { project.status = 'status_funded'; }
  const investment = { id: state.nextId.investment++, projectId: project.id, userId: req.user.id, amount, createdAt: new Date().toISOString() };
  state.investments.push(investment);
  state.notifications.push({
    id: (state.notifications.at(-1)?.id || 0) + 1,
    userId: project.authorId,
    icon: 'ti-coin',
    text: `${req.user.name} ба лоиҳаи «${project.title}» ${amount.toLocaleString()} TJS сармоягузорӣ кард.`,
    read: false, createdAt: new Date().toISOString().slice(0, 10),
  });
  db.save();
  res.json({ project, investment });
});

app.post('/api/projects/:id/rate', auth(true), (req, res) => {
  const state = db.get();
  const project = state.projects.find(p => p.id === Number(req.params.id));
  if (!project) { return res.status(404).json({ error: 'Лоиҳа ёфт нашуд.' }); }
  const value = Number(req.body.value);
  if (!value || value < 1 || value > 5) { return res.status(400).json({ error: 'Баҳо бояд аз 1 то 5 бошад.' }); }
  state.ratings = state.ratings.filter(r => !(r.projectId === project.id && r.userId === req.user.id));
  state.ratings.push({ projectId: project.id, userId: req.user.id, value });
  const relevant = state.ratings.filter(r => r.projectId === project.id);
  project.rating = Math.round((relevant.reduce((s, r) => s + r.value, 0) / relevant.length) * 10) / 10;
  db.save();
  res.json({ project });
});

app.get('/api/projects/:id/qrcode.png', async (req, res) => {
  const project = db.get().projects.find(p => p.id === Number(req.params.id));
  if (!project) { return res.status(404).json({ error: 'Лоиҳа ёфт нашуд.' }); }
  const base = `${req.protocol}://${req.get('host')}`;
  const url = `${base}/?project=${project.id}`;
  try {
    const buf = await QRCode.toBuffer(url, { width: 320, margin: 1, color: { dark: '#132A32', light: '#00000000' } });
    res.set('Content-Type', 'image/png');
    res.send(buf);
  } catch (e) {
    res.status(500).json({ error: 'Хатогӣ дар сохтани QR-код.' });
  }
});

/* ---------- INVESTORS ---------- */
app.get('/api/investors', (req, res) => {
  const state = db.get();
  const investors = state.users.filter(u => u.role === 'investor').map(u => {
    const portfolio = state.investments.filter(i => i.userId === u.id).length;
    return { id: u.id, name: u.name, focus: u.focus || '', portfolio, initials: u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() };
  });
  res.json({ investors });
});

/* ---------- NOTIFICATIONS ---------- */
app.get('/api/notifications', auth(true), (req, res) => {
  const list = db.get().notifications.filter(n => n.userId === req.user.id).sort((a, b) => b.id - a.id);
  res.json({ notifications: list });
});

app.post('/api/notifications/read-all', auth(true), (req, res) => {
  const state = db.get();
  state.notifications.forEach(n => { if (n.userId === req.user.id) { n.read = true; } });
  db.save();
  res.json({ ok: true });
});

/* ---------- CHAT ---------- */
app.get('/api/chats', auth(true), (req, res) => {
  const state = db.get();
  const list = state.chats.filter(c => c.participants.includes(req.user.id)).map(c => {
    const otherId = c.participants.find(id => id !== req.user.id);
    const other = state.users.find(u => u.id === otherId);
    const last = c.messages.at(-1);
    return { id: c.id, name: other ? other.name : 'Корбар', last: last ? last.text : '', messages: c.messages.map(m => ({ ...m, from: m.from === req.user.id ? 'out' : 'in' })) };
  });
  res.json({ chats: list });
});

app.post('/api/chats/:id/messages', auth(true), (req, res) => {
  const state = db.get();
  const chat = state.chats.find(c => c.id === Number(req.params.id) && c.participants.includes(req.user.id));
  if (!chat) { return res.status(404).json({ error: 'Чат ёфт нашуд.' }); }
  const text = (req.body.text || '').trim();
  if (!text) { return res.status(400).json({ error: 'Паём холист.' }); }
  const message = { id: Date.now(), from: req.user.id, text, createdAt: new Date().toISOString() };
  chat.messages.push(message);
  db.save();
  res.json({ message: { ...message, from: 'out' } });
});

/* ---------- ADMIN ---------- */
app.get('/api/admin/users', auth(true), adminOnly, (req, res) => {
  res.json({ users: db.get().users.map(publicUser) });
});

app.post('/api/admin/users/:id/status', auth(true), adminOnly, (req, res) => {
  const state = db.get();
  const user = state.users.find(u => u.id === Number(req.params.id));
  if (!user) { return res.status(404).json({ error: 'Корбар ёфт нашуд.' }); }
  user.status = req.body.status === 'active' ? 'active' : 'blocked';
  db.save();
  res.json({ user: publicUser(user) });
});

app.get('/api/admin/projects', auth(true), adminOnly, (req, res) => {
  res.json({ projects: db.get().projects });
});

/* ---------- GAMIFICATION ---------- */
function computeLeaderboard() {
  const state = db.get();
  return state.users
    .filter(u => u.role !== 'admin')
    .map(u => {
      const myProjects = state.projects.filter(p => p.authorId === u.id);
      const myInvestments = state.investments.filter(i => i.userId === u.id);
      const myRatingsGiven = state.ratings.filter(r => r.userId === u.id);
      const points = myProjects.length * 30 + myInvestments.length * 20 + myRatingsGiven.length * 2 + Math.round((u.rating || 0) * 5);
      const badges = [];
      if (myProjects.length >= 3) { badges.push('badge_prolific'); }
      if (myProjects.some(p => p.status === 'status_funded')) { badges.push('badge_funded'); }
      if (myInvestments.length >= 3) { badges.push('badge_investor'); }
      if (myProjects.some(p => p.patent && p.patent !== '—')) { badges.push('badge_patent'); }
      if (points >= 100) { badges.push('badge_star'); }
      return { id: u.id, name: u.name, role: u.role, org: u.org || '', points, badges, projects: myProjects.length, investments: myInvestments.length };
    })
    .filter(u => u.points > 0)
    .sort((a, b) => b.points - a.points);
}

app.get('/api/gamification/leaderboard', (req, res) => {
  res.json({ leaderboard: computeLeaderboard().slice(0, 20) });
});

/* ---------- ANALYTICS ---------- */
app.get('/api/analytics/summary', (req, res) => {
  const state = db.get();
  const totalRaised = state.projects.reduce((s, p) => s + p.raised, 0);
  const byCategory = {};
  state.projects.forEach(p => { byCategory[p.category] = (byCategory[p.category] || 0) + 1; });
  const totalProjects = state.projects.length || 1;
  const categoryPct = Object.fromEntries(Object.entries(byCategory).map(([k, v]) => [k, Math.round((v / totalProjects) * 100)]));
  res.json({
    stats: {
      projects: state.projects.length,
      investors: state.users.filter(u => u.role === 'investor').length,
      patents: state.projects.filter(p => p.patent && p.patent !== '—').length,
      totalRaised,
      users: state.users.length,
    },
    categoryPct,
    fundingByMonth: [40, 55, 48, 70, 64, 88],
  });
});

/* ---------- AI ASSISTANT ---------- */
app.post('/api/assistant/chat', auth(true), async (req, res) => {
  const { message, history, lang } = req.body;
  if (!message || !message.trim()) { return res.status(400).json({ error: 'Паём холист.' }); }
  const state = db.get();
  const langName = LANG_NAMES[lang] || 'тоҷикӣ';
  const openProjects = state.projects.filter(p => p.status === 'status_open').length;
  const system = [
    'Шумо ёрдамчии AI-и платформаи "InnoVoris" ҳастед — платформаи тиҷоратикунонии лоиҳаҳои илмӣ ва инноватсионии Технопарки Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон (ДДҲБСТ) дар Хуҷанд.',
    'Вазифаи шумо: ба донишҷӯён, устодон ва хатмкунандагони факултаҳои ДДҲБСТ, инчунин сармоягузорон кӯмак расонидан — чӣ гуна лоиҳа илова кунанд, патент сабт кунанд, сармоягузор ёбанд, аз бахшҳои гуногуни платформа истифода баранд.',
    `Ҳозир дар платформа ${state.projects.length} лоиҳа мавҷуд аст, ${openProjects} лоиҳа кушода барои сармоя, ва ${state.users.filter(u => u.role === 'investor').length} сармоягузор бақайдгирифташуда.`,
    `Ҷавобҳои худро мухтасар (2-5 ҷумла), дӯстона, мушаххас ва бидуни ихтироъ кардани далелҳои номаълум нависед. Ба забони ${langName} ҷавоб диҳед.`,
  ].join(' ');
  const msgs = (history || []).slice(-8)
    .filter(m => m.text)
    .map(m => ({ role: m.from === 'out' ? 'user' : 'assistant', content: m.text }))
    .concat([{ role: 'user', content: message }]);
  try {
    const reply = await callClaude(system, msgs, 500);
    res.json({ reply });
  } catch (e) {
    res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: e.message });
  }
});

app.post('/api/assistant/analyze', auth(true), async (req, res) => {
  const { lang } = req.body;
  const state = db.get();
  const langName = LANG_NAMES[lang] || 'тоҷикӣ';
  const byCategory = {};
  const byStatus = {};
  state.projects.forEach(p => {
    byCategory[p.category] = (byCategory[p.category] || 0) + 1;
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  });
  const summary = {
    totalProjects: state.projects.length,
    totalRaised: state.projects.reduce((s, p) => s + p.raised, 0),
    totalGoal: state.projects.reduce((s, p) => s + p.goal, 0),
    byCategory, byStatus,
    investors: state.users.filter(u => u.role === 'investor').length,
    researchers: state.users.filter(u => u.role === 'researcher').length,
    avgRating: Math.round((state.projects.reduce((s, p) => s + (p.rating || 0), 0) / (state.projects.length || 1)) * 10) / 10,
  };
  const system = `Шумо таҳлилгари маълумоти платформаи илмии "InnoVoris" ҳастед. Дар асоси маълумоти оморие, ки корбар бо шакли JSON мефиристад, 3-5 хулосаи мухтасари таҳлилӣ (тамоюлҳо, категорияи пешбар, сатҳи маблағгузорӣ, тавсия барои рушд) нависед. Ҳар хулоса як ҷумлаи кӯтоҳ бошад, дар шакли рӯйхати нуқтагӣ бо "•" оғоз ёбад. Ба забони ${langName} нависед. Рақамҳоро дар TJS нишон диҳед.`;
  try {
    const insight = await callClaude(system, [{ role: 'user', content: JSON.stringify(summary) }], 500);
    res.json({ insight, summary });
  } catch (e) {
    res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: e.message });
  }
});

app.post('/api/assistant/check-novelty', auth(true), async (req, res) => {
  const { title, desc } = req.body;
  if (!title || !title.trim()) { return res.status(400).json({ error: 'Унвони лоиҳа лозим аст.' }); }
  const state = db.get();
  const existing = state.projects.slice(0, 30).map(p => `- «${p.title}»: ${p.desc || ''}`).join('\n');
  const system = 'Шумо коршиноси баррасии лоиҳаҳои илмӣ дар платформаи "InnoVoris" ҳастед. Вазифаи шумо санҷидани он аст, ки оё лоиҳаи нав ба лоиҳаҳои аллакай мавҷуда хеле монанд аст ё на. Ҷавобро ҳатман бо шакли зерин диҳед: хатти якум танҳо калимаи "UNIQUE" ё "SIMILAR". Агар "SIMILAR" бошад, дар хатти дуюм номи лоиҳаи монанд ва дар хатти сеюм 1-2 ҷумла шарҳ диҳед, ки чаро монанданд ва чӣ гуна лоиҳаи нав метавонад фарқ кунад. Агар "UNIQUE" бошад, дар хатти дуюм як ҷумлаи хушомадгӯӣ дар бораи аслии ғоя нависед. Ба забони тоҷикӣ нависед.';
  const prompt = `Лоиҳаҳои мавҷуда:\n${existing || '(лоиҳа нест)'}\n\nЛоиҳаи нав барои санҷиш:\nУнвон: ${title}\nТавсиф: ${desc || '(нест)'}`;
  try {
    const reply = await callClaude(system, [{ role: 'user', content: prompt }], 300);
    const lines = reply.split('\n').filter(Boolean);
    const verdict = (lines[0] || '').toUpperCase().includes('SIMILAR') ? 'similar' : 'unique';
    res.json({ verdict, message: lines.slice(1).join(' ') || reply });
  } catch (e) {
    res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: e.message });
  }
});

app.post('/api/assistant/match', auth(true), async (req, res) => {
  if (req.user.role !== 'investor') { return res.status(403).json({ error: 'Ин хидмат танҳо барои сармоягузорон дастрас аст.' }); }
  const { lang } = req.body;
  const langName = LANG_NAMES[lang] || 'тоҷикӣ';
  const state = db.get();
  const focusCats = (req.user.focus || '').split(',').map(s => s.trim()).filter(Boolean);
  let candidates = state.projects.filter(p => p.status !== 'status_funded');
  let scored = candidates.map(p => ({ p, score: focusCats.includes(p.category) ? 2 : 1 }));
  scored.sort((a, b) => b.score - a.score || b.p.rating - a.p.rating);
  const top = scored.slice(0, 3).map(s => s.p);
  if (top.length === 0) { return res.json({ projects: [], blurb: '' }); }
  const system = `Шумо ёрдамчии AI-и платформаи "InnoVoris" ҳастед. Барои сармоягузор рӯйхати лоиҳаҳои тавсияшударо мухтасар (2-4 ҷумла) шарҳ диҳед — чаро ин лоиҳаҳо метавонанд ҷолиб бошанд, бо назардошти соҳаи таваҷҷуҳи сармоягузор. Ба забони ${langName} нависед.`;
  const prompt = `Соҳаи таваҷҷуҳи сармоягузор: ${focusCats.join(', ') || 'номуайян'}\nЛоиҳаҳои тавсияшуда:\n${top.map(p => `- «${p.title}» [${p.category}], рейтинг ${p.rating || 0}, ${p.raised}/${p.goal} TJS`).join('\n')}`;
  try {
    const blurb = await callClaude(system, [{ role: 'user', content: prompt }], 300);
    res.json({ projects: top, blurb });
  } catch (e) {
    res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: e.message, projects: top });
  }
});

app.post('/api/assistant/structure', auth(true), async (req, res) => {
  const { transcript, lang } = req.body;
  if (!transcript || !transcript.trim()) { return res.status(400).json({ error: 'Матн холист.' }); }
  const langName = LANG_NAMES[lang] || 'тоҷикӣ';
  const system = `Шумо ёрдамчие ҳастед, ки нутқи озоди корбарро ба лоиҳаи сохторёфта табдил медиҳед. Аз матни зерин унвони кӯтоҳ (то 8 калима), тавсифи 2-3 ҷумла ва категорияи мувофиқ (яке аз: cat_ai, cat_agro, cat_med, cat_energy, cat_eco) истихроҷ кунед. ЧАВОБ ФАҚАТ БО ФОРМАТИ JSON, БЕ МАТНИ ИЛОВАГӢ: {"title": "...", "desc": "...", "category": "..."}. Матни унвон ва тавсифро ба забони ${langName} нависед.`;
  try {
    const reply = await callClaude(system, [{ role: 'user', content: transcript }], 400);
    const clean = reply.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    res.json(parsed);
  } catch (e) {
    res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: e.message || 'Хатогӣ дар коркарди AI.' });
  }
});

/* ---------- FALLBACK ---------- */
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`InnoVoris MVP server running at http://localhost:${PORT}`);
});
