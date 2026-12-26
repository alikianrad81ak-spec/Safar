// Safar-Server ohne Abhängigkeiten. Start: SAFAR_PIN=123456 node server.mjs   (Node 18 oder neuer)
// Rechte: Mit PIN alles. Ohne PIN sieht und ändert ein Gerät nur das Team, dessen Code es kennt.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { timingSafeEqual, createHash } from 'node:crypto';
const DIR = path.dirname(fileURLToPath(import.meta.url)), WEB = path.join(DIR, 'app'), FILE = process.env.SAFAR_DATA || path.join(DIR, 'daten.json'), PORT = process.env.PORT || 8080, PIN = process.env.SAFAR_PIN;
if (!PIN || PIN.length < 6) { console.error('Bitte eine PIN mit mindestens 6 Zeichen setzen: SAFAR_PIN=... node server.mjs'); process.exit(1); }
let db = { trip: null, teams: {} }; try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { }
const save = () => { fs.writeFileSync(FILE + '.neu', JSON.stringify(db), { mode: 0o600 }); fs.renameSync(FILE + '.neu', FILE); };
const isObj = v => v && typeof v === 'object' && !Array.isArray(v), BAD = ['__proto__', 'constructor', 'prototype'];
const merge = (a, b) => { const o = { ...(a || {}) }; for (const k of Object.keys(b)) if (!BAD.includes(k)) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
const TEAM = ['animal', 'here', 'order', 'stage', 'found', 'cur', 'help', 'coming', 'pos', 'movedAt', 'seenAt', 'startedAt', 'signalOk', 'bat', 'at', 'qr'];
const h = s => createHash('sha256').update(String(s)).digest(), fails = new Map();
const miss = ip => { const f = fails.get(ip); fails.set(ip, f && f.t > Date.now() - 60000 ? { n: f.n + 1, t: f.t } : { n: 1, t: Date.now() }); }, blocked = ip => { const f = fails.get(ip); return f && f.n >= 40 && f.t > Date.now() - 60000; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer(async (q, r) => {
  const send = (c, o) => { r.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
  try {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p.startsWith('/api/')) {
      const a = p.slice(5), ip = q.socket.remoteAddress; if (a === 'ping') return send(200, { safar: 1 }); if (blocked(ip)) return send(429, {});
      const given = q.headers['x-pin'], boss = given && timingSafeEqual(h(given), h(PIN)); if (given && !boss) { miss(ip); return send(401, {}); }
      let op = null; if (q.method === 'POST') { let s = ''; for await (const c of q) { s += c; if (s.length > 1e5) return send(413, {}); } op = JSON.parse(s); if (!isObj(op)) return send(400, {}); }
      if (a === 'all') return boss ? send(200, db) : send(401, {});
      if (a === 'trip' && op) { if (!boss) return send(403, {}); db.trip = op.del ? null : op.set || (db.trip && merge(db.trip, op.upd)); save(); return send(200, {}); }
      const m = a.match(/^team\/([A-Z0-9]{6})$/); if (!m) return send(404, {}); const c = m[1], t = Object.hasOwn(db.teams, c) ? db.teams[c] : null;
      if (!op) { if (!t && !boss) miss(ip); return send(200, { trip: t ? db.trip : db.trip?.ended ? { ended: db.trip.ended } : null, team: t }); }
      if (boss) { if (op.del) delete db.teams[c]; else if (op.set) db.teams[c] = op.set; else if (t) db.teams[c] = merge(t, op.upd); else return send(404, {}); }
      else { if (!t || !isObj(op.upd)) return send(403, {}); db.teams[c] = merge(t, Object.fromEntries(Object.entries(op.upd).filter(([k]) => TEAM.includes(k)))); }
      save(); return send(200, {});
    }
    const f = path.join(WEB, p === '/' ? 'index.html' : p); if (!f.startsWith(WEB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('Nicht gefunden'); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(r);
  } catch { if (!r.headersSent) send(400, {}); }
}).listen(PORT, () => console.log(`Safar läuft auf http://localhost:${PORT}`));
