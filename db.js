const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, 'data.json');

function seed() {
  const adminHash = bcrypt.hashSync('admin123', 8);
  const demoHash = bcrypt.hashSync('demo123', 8);
  return {
    nextId: { user: 8, project: 7, investment: 1, notification: 5, chat: 4, message: 1 },
    users: [
      { id: 1, name: 'Технопарки ДДҲБСТ', email: 'admin@technopark-ddhbst.tj', passwordHash: adminHash, role: 'admin', org: 'Технопарки Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон', rating: 5, createdAt: '2026-06-01' },
      { id: 2, name: 'Фаридун Аҳмадзода', email: 'farrukh@example.tj', passwordHash: demoHash, role: 'researcher', org: 'ДДҲБСТ, факултаи технология ва менеҷменти инноватсионӣ', rating: 4.7, createdAt: '2026-06-10' },
      { id: 3, name: 'Технопарки ДДҲБСТ — Фонди дастгирӣ', email: 'invest@technopark-ddhbst.tj', passwordHash: demoHash, role: 'investor', org: 'Технопарки ДДҲБСТ', rating: 4.9, createdAt: '2026-06-05', focus: 'cat_ai, cat_energy' },
      { id: 4, name: 'Суғд Бизнес Кластер', email: 'invest@sughdcluster.tj', passwordHash: demoHash, role: 'investor', org: 'Суғд Бизнес Кластер', rating: 4.5, createdAt: '2026-06-12', focus: 'cat_agro, cat_eco' },
      { id: 5, name: 'Ниҳол Раҷабова', email: 'nihol@example.tj', passwordHash: demoHash, role: 'researcher', org: 'ДДҲБСТ, факултаи ҳуқуқшиносӣ', rating: 4.3, createdAt: '2026-07-05', status: 'pending' },
      { id: 6, name: 'Ҷамшед Қурбонов', email: 'jamshed@example.tj', passwordHash: demoHash, role: 'researcher', org: 'ДДҲБСТ, факултаи иқтисод ва бизнес', rating: 4.6, createdAt: '2026-06-18' },
      { id: 7, name: 'Хуҷанд Инвест Групп', email: 'invest@khujandinvest.tj', passwordHash: demoHash, role: 'investor', org: 'Хуҷанд Инвест Групп', rating: 4.4, createdAt: '2026-06-20', focus: 'cat_ai, cat_agro' },
    ],
    projects: [
      { id: 1, title: 'LexAI — ёрдамчии ҳуқуқии рақамӣ', category: 'cat_ai', authorId: 5, org: 'ДДҲБСТ, факултаи ҳуқуқшиносӣ', rating: 4.7, goal: 90000, raised: 61000, status: 'status_open', patent: 'TJ-2026-0198', desc: 'Системаи AI барои маслиҳати ибтидоии ҳуқуқӣ ва таҳлили ҳуҷҷатҳои шартномавӣ барои соҳибкорони хурду миёна.', createdAt: '2026-06-15' },
      { id: 2, title: 'BizGrowth DDHBST — платформаи дастгирии соҳибкории хурд', category: 'cat_ai', authorId: 6, org: 'ДДҲБСТ, факултаи иқтисод ва бизнес', rating: 4.9, goal: 150000, raised: 150000, status: 'status_funded', patent: 'TJ-2025-1042', desc: 'Платформаи омӯзиш ва грантдиҳии хурд барои донишҷӯён ва хатмкунандагони ДДҲБСТ, ки тарҳҳои соҳибкории худро оғоз мекунанд.', createdAt: '2026-05-20' },
      { id: 3, title: 'SolarCampus — низоми энергияи офтобии донишгоҳ', category: 'cat_energy', authorId: 2, org: 'Технопарки ДДҲБСТ', rating: 4.3, goal: 320000, raised: 118000, status: 'status_open', patent: '—', desc: 'Лоиҳаи насби панелҳои офтобӣ дар бинои таълимии ДДҲБСТ бо мақсади коҳиш додани хароҷоти барқ ва таҷрибаомӯзии донишҷӯён.', createdAt: '2026-06-28' },
      { id: 4, title: 'AgroMarket Sughd — бозори рақамии маҳсулоти кишоварзӣ', category: 'cat_agro', authorId: 6, org: 'ДДҲБСТ, факултаи иқтисод ва бизнес', rating: 4.5, goal: 95000, raised: 34000, status: 'status_review', patent: 'TJ-2026-0067', desc: 'Платформаи фурӯши мустақими маҳсулоти деҳқонони вилояти Суғд ба истеъмолкунандагон ва бозорҳои шаҳрӣ.', createdAt: '2026-07-01' },
      { id: 5, title: 'SmartGov — низоми электронии хизматрасонии давлатӣ', category: 'cat_ai', authorId: 5, org: 'ДДҲБСТ, факултаи ҳуқуқшиносӣ', rating: 4.1, goal: 70000, raised: 15000, status: 'status_open', patent: '—', desc: 'Прототипи низоми пешниҳоди аризаҳои электронӣ ба мақомоти маҳаллии вилояти Суғд, коркарди донишҷӯёни бахши идоракунии давлатӣ.', createdAt: '2026-06-22' },
      { id: 6, title: 'EcoPack Khujand — бастабандии экологии қобили таҷзия', category: 'cat_eco', authorId: 2, org: 'Технопарки ДДҲБСТ', rating: 4.6, goal: 60000, raised: 60000, status: 'status_funded', patent: 'TJ-2025-0884', desc: 'Технологияи истеҳсоли бастабандии экологӣ аз масолеҳи маҳаллии кишоварзӣ барои бозорҳо ва мағозаҳои Хуҷанд.', createdAt: '2026-05-30' },
    ],
    investments: [],
    ratings: [],
    notifications: [
      { id: 1, userId: 2, icon: 'ti-briefcase', text: 'Лоиҳаи «SolarCampus» аз ҷониби Технопарки ДДҲБСТ баррасӣ шуд', read: false, createdAt: '2026-07-06' },
      { id: 2, userId: 2, icon: 'ti-certificate', text: 'Патенти №TJ-2026-0198 тасдиқ гардид', read: false, createdAt: '2026-07-05' },
      { id: 3, userId: 2, icon: 'ti-users', text: 'Дархости ҳамкорӣ аз Суғд Бизнес Кластер', read: false, createdAt: '2026-07-04' },
      { id: 4, userId: 2, icon: 'ti-file-check', text: 'Санади қабули лоиҳа аз ҷониби Технопарки ДДҲБСТ омода аст', read: true, createdAt: '2026-07-02' },
    ],
    chats: [
      { id: 1, participants: [2, 3], messages: [
        { id: 1, from: 3, text: 'Салом! Мо лоиҳаи SolarCampus-ро дидем, оё имкони вохӯрӣ дар Технопарк ҳаст?', createdAt: '2026-07-06T10:00:00' },
        { id: 2, from: 2, text: 'Салом! Бале, метавонем пагоҳ соати 15:00 дар бинои Технопарки ДДҲБСТ вохӯрем.', createdAt: '2026-07-06T10:05:00' },
      ]},
      { id: 2, participants: [2, 4], messages: [
        { id: 3, from: 4, text: 'Ташаккур барои ҳуҷҷатҳо, мо баррасӣ мекунем.', createdAt: '2026-07-05T09:00:00' },
      ]},
      { id: 3, participants: [2, 1], messages: [
        { id: 4, from: 1, text: 'Патенти №TJ-2026-0198 бомуваффақият сабт гардид.', createdAt: '2026-07-05T08:00:00' },
      ]},
    ],
  };
}

function load() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = seed();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

let state = load();

function save() {
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2));
}

function reset() {
  state = seed();
  save();
  return state;
}

module.exports = {
  get: () => state,
  save,
  reset,
};
