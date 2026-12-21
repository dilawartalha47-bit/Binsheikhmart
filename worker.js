// Serves the built Bin Sheikh shop (dist/) and keeps one shared catalogue in D1.
const PIN_SALT = 'binsheikh:v1:';
const SCHEMA = '3';
const MAX_ITEMS = 5000;
const CATEGORIES = ['grocery', 'electronics', 'kitchen', 'beauty', 'vegetables'];
const MAX_TRIES = 10;
const LOCK_MS = 10 * 60 * 1000;
const FIELDS = ['name', 'category', 'unit', 'price', 'emoji', 'photo'];
const BATCH = 100; // D1 allows at most 100 rows per statement

const ITEM_COLS = 'id, name, category, unit, price, emoji, photo, pos';
const ITEM_FIELDS_REQUIRED = ['id', 'name', 'category', 'unit', 'price', 'emoji', 'photo', 'pos'];

/** True once this worker instance has looked at the items table. */
let tablesChecked = false;

/**
 * The last catalogue this worker instance built, with its rev.
 * A page load with the same rev is answered without reading the 1500 item rows.
 */
let snapshot = null;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env);
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : 'Server error' }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const pinHash = (pin) => sha256(PIN_SALT + pin);

const metaStmt = (db, key, value) =>
  db
    .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, String(value));

/** All meta rows in one query: about 8 small rows instead of six separate reads. */
async function metaMap(db) {
  const rows = await db.prepare('SELECT key, value FROM meta').all();
  const map = {};
  for (const row of rows.results || []) map[row.key] = String(row.value);
  return map;
}

function cleanSettings(input) {
  const s = input && typeof input === 'object' ? input : {};
  const text = (v, fallback = '') => (typeof v === 'string' ? v.slice(0, 200) : fallback);
  const digits = (v) => text(v).replace(/\D/g, '');
  return {
    shopName: text(s.shopName, 'Bin Sheikh'),
    tagline: text(s.tagline),
    since: text(s.since, '1986'),
    whatsapp: digits(s.whatsapp),
    jazzcash: digits(s.jazzcash),
    easypaisa: digits(s.easypaisa),
    accountName: text(s.accountName),
    domain: text(s.domain),
    address: text(s.address),
    hours: text(s.hours),
    logo: typeof s.logo === 'string' ? s.logo : null,
    onboarded: Boolean(s.onboarded),
  };
}

/** Returns { items } or { error }. */
function cleanItems(input) {
  if (!Array.isArray(input) || input.length < 1) return { error: 'The shop needs at least one item.' };
  if (input.length > MAX_ITEMS) return { error: 'Too many items.' };
  const seen = new Set();
  const items = [];
  for (const raw of input) {
    if (!raw || typeof raw.id !== 'string' || !raw.id) return { error: 'An item has no id.' };
    if (seen.has(raw.id)) return { error: 'Two items have the same id.' };
    if (typeof raw.name !== 'string' || !raw.name.trim()) return { error: 'An item has no name.' };
    const price = Number(raw.price);
    if (!Number.isFinite(price) || price < 0) return { error: 'An item has a wrong price.' };
    seen.add(raw.id);
    items.push({
      id: raw.id.slice(0, 80),
      name: raw.name.slice(0, 160),
      category: CATEGORIES.includes(raw.category) ? raw.category : 'grocery',
      unit: typeof raw.unit === 'string' && raw.unit ? raw.unit.slice(0, 60) : '1 pc',
      price: Math.round(price),
      emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji.slice(0, 8) : '🛍️',
      photo: typeof raw.photo === 'string' && raw.photo ? raw.photo : null,
    });
  }
  return { items };
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

const insertSql = 'INSERT INTO items (id, name, category, unit, price, emoji, photo, pos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
const updateSql = 'UPDATE items SET name = ?, category = ?, unit = ?, price = ?, emoji = ?, photo = ?, pos = ? WHERE id = ?';

const insertItem = (db, item, pos) =>
  db.prepare(insertSql).bind(item.id, item.name, item.category, item.unit, item.price, item.emoji, item.photo, pos);

const updateItem = (db, item, pos) =>
  db.prepare(updateSql).bind(item.name, item.category, item.unit, item.price, item.emoji, item.photo, pos, item.id);

async function readItems(db) {
  const rows = await db.prepare(`SELECT ${ITEM_COLS} FROM items ORDER BY pos`).all();
  return (rows.results || []).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    unit: r.unit,
    price: Number(r.price),
    emoji: r.emoji || '🛍️',
    photo: r.photo || null,
    pos: Number(r.pos),
  }));
}

function publicItem(item) {
  const out = { id: item.id, name: item.name, category: item.category, unit: item.unit, price: item.price, emoji: item.emoji };
  if (item.photo) out.photo = item.photo;
  return out;
}

const sameItem = (stored, next, pos) =>
  stored.pos === pos && FIELDS.every((field) => (stored[field] ?? '') === (next[field] ?? ''));

/**
 * Writes only the items that are new, changed or gone.
 * A rate change on one item costs one written row, not the whole catalogue.
 */
async function syncItems(db, items) {
  const current = await readItems(db);
  const before = new Map(current.map((item) => [item.id, item]));
  const writes = [];

  items.forEach((item, pos) => {
    const stored = before.get(item.id);
    if (!stored) writes.push(insertItem(db, item, pos));
    else if (!sameItem(stored, item, pos)) writes.push(updateItem(db, item, pos));
  });

  const kept = new Set(items.map((item) => item.id));
  for (const gone of current) {
    if (!kept.has(gone.id)) writes.push(db.prepare('DELETE FROM items WHERE id = ?').bind(gone.id));
  }

  for (let i = 0; i < writes.length; i += BATCH) await db.batch(writes.slice(i, i + BATCH));
  return writes.length;
}

async function seed(db, env, request) {
  const seedData = await (await env.ASSETS.fetch(new URL('/seed.json', request.url))).json();
  const { items, error } = cleanItems(seedData.items);
  if (error) throw new Error(`Seed file is not valid: ${error}`);

  const writes = items.map((item, pos) => insertItem(db, item, pos));
  for (let i = 0; i < writes.length; i += BATCH) await db.batch(writes.slice(i, i + BATCH));

  await db.batch([
    metaStmt(db, 'settings', JSON.stringify(cleanSettings(seedData.settings))),
    metaStmt(db, 'pinHash', await pinHash('1234')),
    metaStmt(db, 'rev', '1'),
    metaStmt(db, 'updatedAt', new Date().toISOString()),
    metaStmt(db, 'seeded', '1'),
    metaStmt(db, 'schema', SCHEMA),
  ]);
}

/**
 * Reads the item columns once per worker instance. An old table shape gets a clear
 * message instead of a SQL error, and no row is written or copied.
 */
async function checkItemsTable(db) {
  if (tablesChecked) return;
  const rows = await db.prepare('PRAGMA table_info(items)').all();
  const found = (rows.results || []).map((row) => String(row.name));
  const missing = ITEM_FIELDS_REQUIRED.filter((name) => !found.includes(name));
  const extra = found.filter((name) => !ITEM_FIELDS_REQUIRED.includes(name));
  if (missing.length || extra.length) {
    const what = [missing.length ? `missing: ${missing.join(', ')}` : '', extra.length ? `extra: ${extra.join(', ')}` : '']
      .filter(Boolean)
      .join('; ');
    throw new Error(
      `The items table has an old shape (${what}). No row was changed. ` +
        'The shop uses the copy saved in each browser until the table is fixed.',
    );
  }
  tablesChecked = true;
}

/**
 * Makes the tables once, then seeds only when the catalogue is really empty.
 * A schema change never writes the 1,500 rows again: they stay as they are.
 */
async function prepareDb(db, env, request) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)'),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        unit TEXT NOT NULL,
        price INTEGER NOT NULL,
        emoji TEXT,
        photo TEXT,
        pos INTEGER NOT NULL
      )`,
    ),
  ]);

  await checkItemsTable(db);

  const meta = await metaMap(db);
  if (meta.seeded && meta.schema === SCHEMA) return;

  const row = await db.prepare('SELECT COUNT(*) AS n FROM items').first();
  if (Number(row?.n || 0) > 0) {
    await db.batch([metaStmt(db, 'seeded', '1'), metaStmt(db, 'schema', SCHEMA)]);
    return;
  }
  snapshot = null;
  await seed(db, env, request);
}

/** A write needs a real origin match and a good PIN. Returns null or { status, error }. */
async function requireAdmin(request, db) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return { status: 403, error: 'Wrong origin' };

  const pin = (request.headers.get('x-pin') || '').trim();
  if (!pin) return { status: 403, error: 'Write the admin PIN.' };

  const meta = await metaMap(db);
  if (Number(meta.blockedUntil || 0) > Date.now()) {
    return { status: 403, error: 'Too many wrong PINs. Wait 10 minutes.' };
  }
  const ok = meta.pinHash ? (await pinHash(pin)) === meta.pinHash : pin === '1234';
  if (ok) {
    if (meta.tries && meta.tries !== '0') await metaStmt(db, 'tries', '0').run();
    return null;
  }

  const tries = Number(meta.tries || 0) + 1;
  if (tries < MAX_TRIES) {
    await metaStmt(db, 'tries', String(tries)).run();
    return { status: 401, error: 'Wrong PIN.' };
  }
  await db.batch([metaStmt(db, 'blockedUntil', String(Date.now() + LOCK_MS)), metaStmt(db, 'tries', '0')]);
  return { status: 403, error: 'Too many wrong PINs. Wait 10 minutes.' };
}

async function getCatalog(request, db) {
  const meta = await metaMap(db);
  const rev = Number(meta.rev || 0);
  const etag = `"v${rev}"`;
  const browserCopy = { etag, 'cache-control': 'no-cache' };

  // The browser kept its copy and nothing changed: send no body.
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: browserCopy });

  if (snapshot && snapshot.rev === rev) return new Response(snapshot.body, { headers: { 'content-type': 'application/json; charset=utf-8', ...browserCopy } });

  const items = await readItems(db);
  const body = JSON.stringify({
    rev,
    updatedAt: meta.updatedAt || '',
    settings: meta.settings ? JSON.parse(meta.settings) : null,
    items: items.map(publicItem),
  });
  snapshot = { rev, body };
  return new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', ...browserCopy } });
}

async function saveCatalog(request, db) {
  const problem = await requireAdmin(request, db);
  if (problem) return json({ error: problem.error }, problem.status);

  const body = await readJson(request);
  if (!body) return json({ error: 'The request is not valid JSON.' }, 400);
  const { items, error } = cleanItems(body.items);
  if (error) return json({ error }, 400);

  const written = await syncItems(db, items);
  const rev = Number((await metaMap(db)).rev || 0) + 1;
  const now = new Date().toISOString();
  await db.batch([
    metaStmt(db, 'settings', JSON.stringify(cleanSettings(body.settings))),
    metaStmt(db, 'rev', String(rev)),
    metaStmt(db, 'updatedAt', now),
  ]);
  snapshot = null; // next page load rebuilds from the new rev

  return json({ ok: true, rev, updatedAt: now, count: items.length, written: written + 3 });
}

async function handleApi(request, env) {
  if (!env.DB) return json({ error: 'The shared catalogue is not ready yet.' }, 503);
  const db = env.DB;
  await prepareDb(db, env, request);

  const url = new URL(request.url);
  const path = url.pathname;

  if (path === '/api/catalog') {
    if (request.method === 'GET') return getCatalog(request, db);
    if (request.method === 'POST') return saveCatalog(request, db);
  }

  if (path === '/api/pin' && request.method === 'GET') {
    const problem = await requireAdmin(request, db);
    return problem ? json({ ok: false, error: problem.error }, problem.status) : json({ ok: true });
  }

  if (path === '/api/pin' && request.method === 'POST') {
    const problem = await requireAdmin(request, db);
    if (problem) return json({ error: problem.error }, problem.status);

    const body = await readJson(request);
    if (!body) return json({ error: 'The request is not valid JSON.' }, 400);
    const next = String(body.newPin || '').trim();
    if (!/^[0-9]{4,8}$/.test(next)) return json({ error: 'The new PIN must have 4 to 8 digits.' }, 400);
    await metaStmt(db, 'pinHash', await pinHash(next)).run();
    return json({ ok: true });
  }

  return json({ error: 'Not found' }, 404);
}
