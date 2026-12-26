// Datenspeicher. Drei Betriebsarten mit derselben Schnittstelle:
//  claude  geteilte Datenbank der Claude-Seite
//  server  eigener kleiner Server (server.mjs), echter Einsatz mit GPS
//  local   nur dieses Gerät
//  In der Android-App (window.SafarNative) ist das Gerät der Lehrkraft selbst der Server.
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const merge = (a, b) => { const o = { ...(a || {}) }; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
const ls = { get(k, d = null) { try { return JSON.parse(localStorage.getItem('safar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('safar-' + k) : localStorage.setItem('safar-' + k, JSON.stringify(v)); } catch { } },
  wipe(pre) { try { Object.keys(localStorage).filter(k => k.startsWith('safar-' + pre)).forEach(k => localStorage.removeItem(k)); } catch { } } };

const store = {
  mode: 'wait', ready: false, offline: false, trip: null, teams: {}, subs: new Set(), pend: {}, busy: {}, be: null,
  sub(f) { this.subs.add(f); return () => this.subs.delete(f); },
  emit() { this.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); },
  // Serverstand übernehmen, eigene noch nicht gespeicherte Änderungen obenauf
  remote(base) { this.base = { ...(this.base || { trip: null, teams: {} }), ...base }; this.view(); },
  view() {
    const lay = (key, v) => { for (const p of this.pend[key] || []) v = p.del ? null : p.set ? p.set : v ? merge(v, p.upd) : v; return v; };
    this.trip = lay('trip', this.base.trip); this.teams = {};
    const codes = new Set([...Object.keys(this.base.teams), ...Object.keys(this.pend).filter(k => k !== 'trip')]);
    for (const c of codes) { const t = lay(c, this.base.teams[c]); if (t) this.teams[c] = { ...t, code: c }; }
    this.emit();
  },
  push(key, op) { // je Dokument nur ein Schreibvorgang gleichzeitig, Änderungen werden gebündelt
    const q = this.pend[key] ||= [], last = q[q.length - 1];
    if (last && op.upd && !last.fly && (last.upd || last.set)) { if (last.set) last.set = merge(last.set, op.upd); else last.upd = merge(last.upd, op.upd); } else q.push(op);
    this.view(); this.flush(key);
  },
  async flush(key) {
    if (this.busy[key] || !this.be) return; this.busy[key] = 1; let n = 0;
    while (this.pend[key]?.length) {
      const op = this.pend[key][0]; op.fly = 1;
      try { await this.be.write(key, op); this.pend[key].shift(); const b = this.base; if (key === 'trip') b.trip = op.del ? null : op.set || merge(b.trip, op.upd); else { const v = op.del ? null : op.set || (b.teams[key] && merge(b.teams[key], op.upd)); if (v) b.teams = { ...b.teams, [key]: v }; else { b.teams = { ...b.teams }; delete b.teams[key]; } } if (this.offline) { this.offline = false; this.emit(); } n = 0; }
      catch (e) { op.fly = 0; if (e?.code === 'invalid_argument' || e?.fatal) { this.pend[key].shift(); this.error = 'Das konnte nicht gespeichert werden. Auf dieser Seite dürfen Sie nur ansehen.'; this.view(); continue; } if (!this.offline) { this.offline = true; this.emit(); } await new Promise(r => setTimeout(r, Math.min(20000, 2000 * 2 ** n++))); }
    }
    delete this.pend[key]; this.busy[key] = 0; this.view();
  },
  setTrip(v) { this.push('trip', { set: v }); }, updTrip(v) { this.push('trip', { upd: v }); },
  setTeam(c, v) { this.push(c, { set: v }); }, updTeam(c, v) { this.push(c, { upd: v }); }, delTeam(c) { this.push(c, { del: 1 }); },
  up() { this.ready = true; this.emit(); },

  async boot() {
    if (window.SafarNative) return this.server();
    if (window.claude?.use) {
      const db = await Promise.race([window.claude.use('db').catch(() => null), new Promise(r => setTimeout(r, 12000, null))]);
      if (db) return this.claude(db);
      return this.local();
    }
    try { if (location.protocol.startsWith('http')) { const r = await fetch('api/ping', { cache: 'no-store' }); if (r.ok && (await r.json()).safar) return this.server(); } } catch { }
    this.local();
  },
  claude(db) {
    this.mode = 'claude'; const path = k => k === 'trip' ? 'safar/trip' : 'teams/' + k;
    this.be = { write: (k, op) => { const d = db.doc(path(k)); return op.del ? d.delete() : op.set ? d.set(op.set) : d.update(op.upd); } };
    let a, b; const err = () => { this.offline = true; this.up(); }, ok = s => { if (!s.metadata.fromCache) { this.offline = false; if (a && b) this.up(); } };
    db.doc('safar/trip').onSnapshot(s => { a = 1; this.remote({ trip: s.exists ? s.data() : null }); ok(s); }, err);
    db.collection('teams').onSnapshot(s => { b = 1; this.remote({ teams: Object.fromEntries(s.docs.map(d => [d.id, d.data()])) }); ok(s); }, err);
    setTimeout(() => { if (!this.ready) { this.offline = true; this.up(); } }, 10000);
  },
  local() {
    this.mode = 'local'; const ch = 'BroadcastChannel' in window ? new BroadcastChannel('safar') : null;
    this.be = { write: async (k, op) => { const s = ls.get('db', { trip: null, teams: {} }); const old = k === 'trip' ? s.trip : s.teams[k]; const v = op.del ? null : op.set || (old && merge(old, op.upd)); if (k === 'trip') s.trip = v; else if (v) s.teams[k] = v; else delete s.teams[k]; ls.set('db', s); ch?.postMessage(1); } };
    if (ch) ch.onmessage = () => this.remote(ls.get('db', { trip: null, teams: {} }));
    this.remote(ls.get('db', { trip: null, teams: {} })); this.up();
  },
  /* Server: Lehrkraft mit PIN sieht alles, ein Team nur sich selbst */
  auth: { pin: null, code: null },
  native: window.SafarNative || null, calls: {}, callId: 0,
  ask(send) { return new Promise(r => { const id = ++this.callId; this.calls[id] = r; send(id); }); },
  hostOn() { this.auth.pin = this.native.startHost() ? 'nativ' : null; return this.pull(); },
  async api(path, body) {
    if (this.native) { const [st, tx] = await this.ask(id => this.native.api(id, body ? 'POST' : 'GET', path, body ? JSON.stringify(body) : '', !!this.auth.pin)); if (st !== 200) { const e = new Error(st); e.status = st; e.fatal = st >= 400 && st < 500 && st !== 429; throw e; } return JSON.parse(tx); }
    const r = await fetch('api/' + path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'content-type': 'application/json', ...(this.auth.pin ? { 'x-pin': this.auth.pin } : {}) }, body: body && JSON.stringify(body) }); if (!r.ok) { const e = new Error(r.status); e.status = r.status; e.fatal = r.status < 500 && r.status !== 429; throw e; } return r.json(); },
  server() {
    this.mode = 'server'; if (!this.native) this.auth.pin = sessionStorage.getItem('safar-pin'); else if (ls.get('role-main') === 'teacher') this.auth.pin = this.native.startHost() ? 'nativ' : null; this.auth.code = ls.get('code-main');
    this.be = { write: (k, op) => this.api(k === 'trip' ? 'trip' : 'team/' + k, op) };
    this.remote({}); const loop = async () => { await this.pull(); setTimeout(loop, 2000); }; loop();
  },
  async pull() {
    try { const { pin, code } = this.auth; if (pin) this.remote(await this.api('all')); else if (code) { const r = await this.api('team/' + code); this.remote({ trip: r.trip, teams: r.team ? { [code]: r.team } : {} }); } else this.remote({ trip: null, teams: {} }); if (this.offline && !Object.keys(this.pend).length) this.offline = false; }
    catch (e) { if (e.status === 401) { this.auth.pin = null; sessionStorage.removeItem('safar-pin'); this.remote({ trip: null, teams: {} }); } else this.offline = true; }
    if (!this.ready) this.up(); else this.emit();
  },
  async loginPin(pin) { this.auth.pin = pin; try { this.remote(await this.api('all')); sessionStorage.setItem('safar-pin', pin); return true; } catch (e) { this.auth.pin = null; return e.status === 429 ? 'wait' : false; } },
  async findTeam(code, hint) { if (this.mode !== 'server') return !!this.teams[code]; if (this.native) { this.auth.pin = null; const [st] = await this.ask(id => this.native.find(id, code, hint || '')); if (st !== 200) return false; } this.auth.code = code; await this.pull(); if (!this.teams[code]) { this.auth.code = null; return false; } return true; },
};
if (store.native) {
  window.SafarCb = (id, st, tx) => { const f = store.calls[id]; delete store.calls[id]; f?.([st, tx]); };
  window.SafarBack = () => { const a = APPS[0]; if (!a) return false; if (a.ui.sheet && a.ui.sheet !== 'signal') { a.act('close'); return true; } if (a.d) { a.act('closeSetup'); return true; } if (a.role === 'teacher' && a.ui.team) { a.act('team:'); return true; } if (a.role === 'kid' && ['nav', 'near', 'qr', 'found', 'ask'].includes(a.ui.scr)) { a.act('hub'); return true; } return false; };
}
