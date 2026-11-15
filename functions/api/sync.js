// 작곡 노트 — 기기 동기화 (Cloudflare Pages Functions + D1)
// 바인딩: D1 데이터베이스를 변수 이름 DB 로 연결해야 해요. 표는 처음 요청 때 만들어요.
// 동기화 코드(16자, Crockford base32)는 서버에 SHA-256 해시로만 저장해요.

const MAX_BODY = 4_000_000;   // 요청 하나 4MB
const MAX_DOC = 400_000;      // 곡 하나 400KB
const MAX_DOCS = 500;         // 요청 하나에 곡 500개
const MAX_SONGS = 2000;       // 코드 하나에 곡 2000개(지운 곡 포함)
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{16}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,48}$/;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

async function ownerOf(code) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('jakgok-sync:' + code));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS songs (
      owner TEXT NOT NULL, id TEXT NOT NULL, updated INTEGER NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0, data TEXT, rev INTEGER NOT NULL,
      PRIMARY KEY (owner, id))`),
    db.prepare(`CREATE INDEX IF NOT EXISTS songs_owner_rev ON songs (owner, rev)`),
  ]);
  ready = true;
}

export async function onRequestGet({ env }) {
  return json({ ok: true, db: !!env.DB });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'no-db' }, 501);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'origin' }, 403);
  if ((+request.headers.get('content-length') || 0) > MAX_BODY) return json({ error: 'too-large' }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad-json' }, 400); }
  const code = String(body.code || '');
  if (!CODE_RE.test(code)) return json({ error: 'bad-code' }, 400);
  const since = Math.max(0, Math.floor(+body.since || 0));
  const docs = Array.isArray(body.docs) ? body.docs : [];
  if (docs.length > MAX_DOCS) return json({ error: 'too-many' }, 413);

  const db = env.DB;
  await init(db);
  const owner = await ownerOf(code);

  const stat = await db.prepare('SELECT MAX(rev) AS r, COUNT(*) AS n FROM songs WHERE owner = ?').bind(owner).first();
  if (docs.length && (stat?.n || 0) + docs.length > MAX_SONGS) {
    // 새 곡만 막고 기존 곡 갱신은 허용
    const known = new Set((await db.prepare('SELECT id FROM songs WHERE owner = ?').bind(owner).all()).results.map(r => r.id));
    if (docs.some(d => !known.has(d.id)) && (stat?.n || 0) >= MAX_SONGS) return json({ error: 'full' }, 413);
  }

  let rev = Math.max(Date.now(), (stat?.r || 0) + 1);
  const stmts = [];
  for (const d of docs) {
    if (!d || !ID_RE.test(String(d.id || ''))) continue;
    const updated = Math.floor(+d.updated || 0);
    if (!(updated > 0)) continue;
    const deleted = !!d.deleted;
    const data = deleted ? null : String(d.data || '');
    if (!deleted && (!data || data.length > MAX_DOC)) continue;
    stmts.push(db.prepare(
      `INSERT INTO songs (owner, id, updated, deleted, data, rev) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (owner, id) DO UPDATE SET updated = excluded.updated, deleted = excluded.deleted,
         data = excluded.data, rev = excluded.rev
       WHERE excluded.updated > songs.updated`
    ).bind(owner, d.id, updated, deleted ? 1 : 0, data, rev++));
  }
  if (stmts.length) await db.batch(stmts);

  const rows = (await db.prepare(
    'SELECT id, updated, deleted, data, rev FROM songs WHERE owner = ? AND rev > ? ORDER BY rev LIMIT 1000'
  ).bind(owner, since).all()).results;
  const next = rows.length ? rows[rows.length - 1].rev : since;
  return json({
    since: next,
    more: rows.length === 1000,
    docs: rows.map(r => ({ id: r.id, updated: r.updated, deleted: !!r.deleted, data: r.deleted ? null : r.data })),
  });
}
