/* Testmodus: jede Seite ansehen, ohne Kinder, Karten oder Schilder.
   Läuft mit einem Beispiel nur im Arbeitsspeicher. Der gespeicherte Ausflug bleibt unberührt. */
const TEST_QR = 'SAFAR:test';
const SafarTest = {
  on: false, i: 0, open: true, qr: false,
  demoOk() { return !!store.trip?.demo || (store.trip && ['claude', 'local'].includes(store.mode)); },

  wide() { return document.getElementById('stage').classList.contains('show'); },
  async toggle() { if (this.busy) return; this.busy = true; try { await (this.on ? this.stop() : this.start()); } finally { this.busy = false; } },
  async idle() { for (let n = 0; n < 40 && Object.keys(store.pend).length; n++) await new Promise(r => setTimeout(r, 100)); return !Object.keys(store.pend).length; },
  async start() {
    if (!store.ready || !await this.idle()) return APPS[0]?.toast('Bitte kurz warten, es wird noch gespeichert.');
    this.sv = { be: store.be, base: store.base || { trip: null, teams: {} }, mode: store.mode, offline: store.offline, auth: { ...store.auth }, get: ls.get, set: ls.set, wipe: ls.wipe };
    const mem = new Map(), g = ls.get; // eigene Merkliste statt localStorage
    ls.get = (k, d = null) => mem.has(k) ? mem.get(k) ?? d : ['view', 'swap'].includes(k) ? g.call(ls, k, d) : d; ls.set = (k, v) => { mem.set(k, v); }; ls.wipe = p => { [...mem.keys()].filter(k => k.startsWith(p)).forEach(k => mem.delete(k)); };
    store.remote = b => { this.sv.base = { ...this.sv.base, ...b }; }; store.pull = async () => { }; store.hostOn = async () => { };
    Object.assign(store, { be: { write: async () => { } }, base: { trip: null, teams: {} }, mode: 'test', offline: false });
    this.on = true; this.qr = false; store.view(); window.SafarBuild(); this.open = this.wide(); this.jump(0);
  },
  async stop() {
    await this.idle(); const s = this.sv; delete store.remote; delete store.pull; delete store.hostOn; Object.assign(store, this.own); Object.assign(ls, { get: s.get, set: s.set, wipe: s.wipe });
    Object.assign(store, { be: s.be, base: s.base, mode: s.mode, offline: s.offline, auth: s.auth }); this.on = false; store.view(); window.SafarBuild(); if (store.mode === 'server') store.pull();
  },
  own: { remote: store.remote, pull: store.pull, hostOn: store.hostOn },

  /* Team 2 (Füchse) in den gewünschten Stand bringen */
  team() { return Object.values(store.teams).find(t => t.no === 2); },
  set(n, more = {}) {
    const t = this.team(), order = t.order, p = P[order[n]] || { x: 214, y: 456 };
    store.updTeam(t.code, { animal: 'fuchs', here: Object.fromEntries(t.kids.map(k => [k.id, true])), startedAt: now() - 6e5, movedAt: now(), stage: 'walk', bat: 88, found: order.slice(0, n).map((s, j) => ({ s, tries: j % 2 + 1 })), pos: [p.x, p.y + 14], ...more }); return order[n];
  },
  jump(i) {
    const L = SEITEN; this.i = i = (i + L.length) % L.length; const [, , role, f] = L[i], emit = store.emit; this.qr = false;
    const a = APPS.find(x => x.fixed === role) || APPS[0]; store.emit = () => { };
    try {
      APPS.forEach(x => { x.halt(); x.camOff(); clearTimeout(x.tt); Object.assign(x, { d: null, toastT: '', rel: false, bn: 99, role: x === a ? role : x.fixed }); x.ui = { scr: 'welcome', tab: 'teams' }; if (x.role === 'kid') x.code = null; });
      voice.stop(); demoTrip(); const t = this.team(); if (role === 'kid') { a.code = t.code; a.pos = [...NODES.E]; } f(a, t, this);
    } finally { delete store.emit; if (store.emit !== emit) store.emit = emit; }
    store.emit(); this.draw();
  },
  draw() {
    const el = document.getElementById('test'), li = document.getElementById('seiten'); el.hidden = !this.on; document.getElementById('stage').classList.toggle('offen', this.on && this.open && !this.qr); li.hidden = !this.on || !(this.open || this.qr); if (!this.on) { el.innerHTML = li.innerHTML = ''; return; }
    const s = SEITEN[this.i]; el.innerHTML = `<button data-t="list" aria-expanded="${this.open}">${ic('trip', 22)}<span>Alle Seiten</span></button><button data-t="prev" aria-label="Vorige Seite">${ic('back', 24)}</button><p aria-live="polite"><b>${s[1]}</b><small>${this.i + 1} von ${SEITEN.length} · ${s[0]}</small></p><button data-t="next" aria-label="Nächste Seite">${ic('next', 24)}</button><button data-t="qr">${ic('scan', 22)}<span>Test-QR</span></button><button data-t="end">${ic('x', 22)}<span>Beenden</span></button>`;
    li.className = this.qr ? 'qrz' : '';
    if (this.qr) { li.innerHTML = `<div><h2>Test-QR: gilt immer als richtig</h2>${qrSvg(TEST_QR)}<p>Mit einem anderen Gerät scannen: als Team-Karte und an jeder Pflanze im Beispiel-Ausflug.</p><button data-t="qr">Schließen</button></div>`; return; }
    let g = ''; li.innerHTML = SEITEN.map((x, j) => `${x[0] !== g ? `<h2>${g = x[0]}</h2>` : ''}<button data-i="${j}" ${j === this.i ? 'class="on" aria-current="true"' : ''}>${x[1]}</button>`).join(''); li.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  },
  click(e) {
    const b = e.target.closest('button'); if (!b) return; const t = b.dataset.t;
    if (b.dataset.i) { if (!this.wide()) this.open = false; return this.jump(+b.dataset.i); }
    if (t === 'prev' || t === 'next') return this.jump(this.i + (t === 'next' ? 1 : -1));
    if (t === 'list') { this.open = this.qr || !this.open; this.qr = false; } else if (t === 'qr') this.qr = !this.qr; else if (t === 'end') return this.toggle(); this.draw();
  },
};

const plan = (a, step) => { store.updTrip({ started: null }); a.a_edit(); a.d.step = step; };
const SEITEN = [
  ['Start', 'Startseite', null, () => { }],
  ['Kinder: Los geht’s', 'Begrüßung', 'kid', a => { a.code = null; }],
  ['Kinder: Los geht’s', 'Team-Karte scannen', 'kid', a => { a.code = null; a.ui.scr = 'scan'; }],
  ['Kinder: Los geht’s', 'Wer ist da?', 'kid', a => { a.ui.scr = 'team'; }],
  ['Kinder: Los geht’s', 'Tier aussuchen', 'kid', (a, t, T) => { T.set(0, { startedAt: null, stage: 'new' }); a.ui.scr = 'animal'; }],
  ['Kinder: Los geht’s', 'So funktioniert’s', 'kid', (a, t, T) => { T.set(0, { startedAt: null, stage: 'new' }); a.ui.scr = 'how'; }],
  ['Kinder: Los geht’s', 'Regeln im Park', 'kid', (a, t, T) => { T.set(0, { startedAt: null, stage: 'new' }); a.ui.scr = 'rules'; }],
  ['Kinder: Los geht’s', 'Warten auf das Startzeichen', 'kid', (a, t, T) => { T.set(0, { startedAt: null, stage: 'new' }); store.updTrip({ started: null }); a.ui.scr = 'ready'; }],
  ['Kinder: Los geht’s', 'Bereit, Album noch leer', 'kid', (a, t, T) => { T.set(0, { startedAt: null, stage: 'new' }); a.ui.scr = 'ready'; }],
  ['Kinder: Mission', 'Karte mit Weg', 'kid', (a, t, T) => { T.set(0, { pos: NODES.E }); a.ui.scr = 'nav'; }],
  ['Kinder: Mission', 'Ganz nah: Bild der Pflanze', 'kid', (a, t, T) => { T.set(0, { stage: 'near' }); a.ui.scr = 'near'; }],
  ['Kinder: Mission', 'QR-Code scannen', 'kid', (a, t, T) => { T.set(0, { stage: 'near' }); a.ui.scr = 'qr'; }],
  ['Kinder: Mission', 'Falscher QR-Code', 'kid', (a, t, T) => { T.set(0, { stage: 'near' }); a.ui.scr = 'qr'; a.ui.qrBad = 1; }],
  ['Kinder: Mission', 'QR kaputt: Team wartet', 'kid', (a, t, T) => { T.set(0, { stage: 'near', qr: { t: now(), s: t.order[0] } }); a.ui.scr = 'qr'; }],
  ['Kinder: Mission', 'Pflanze gefunden', 'kid', (a, t, T) => { T.set(0, { stage: 'found', at: t.order[0] }); a.ui.scr = 'found'; }],
  ['Kinder: Mission', 'Frage', 'kid', (a, t, T) => { T.set(0, { stage: 'ask', at: t.order[0] }); a.ui.scr = 'ask'; }],
  ['Kinder: Mission', 'Falsche Antwort: Tipp von Kompi', 'kid', (a, t, T) => { T.set(0, { stage: 'ask', at: t.order[0], cur: { s: t.order[0], wrong: [1] } }); a.ui.scr = 'ask'; a.ui.bad = 1; }],
  ['Kinder: Mission', 'Richtig: neues Blatt', 'kid', (a, t, T) => { T.set(1); a.ui.scr = 'reward'; a.ui.was = t.order[0]; }],
  ['Kinder: Album und Hilfe', 'Album, 1 von 6', 'kid', (a, t, T) => { T.set(1); a.ui.scr = 'hub'; }],
  ['Kinder: Album und Hilfe', 'Blatt im Album', 'kid', (a, t, T) => { T.set(1); a.ui.scr = 'hub'; a.ui.sheet = 'leaf:' + t.order[0]; }],
  ['Kinder: Album und Hilfe', 'Unser Team', 'kid', (a, t, T) => { T.set(1); a.ui.scr = 'hub'; a.ui.sheet = 'exit'; }],
  ['Kinder: Album und Hilfe', 'Wir finden es nicht', 'kid', (a, t, T) => { T.set(1); a.pos = [P[t.order[0]].x, P[t.order[0]].y]; a.ui.scr = 'nav'; a.ui.sheet = 'lost'; }],
  ['Kinder: Album und Hilfe', 'Lehrerin rufen', 'kid', (a, t, T) => { T.set(1); a.ui.scr = 'hub'; a.ui.sheet = 'help'; }],
  ['Kinder: Album und Hilfe', 'Hilfe ist gerufen', 'kid', (a, t, T) => { T.set(1, { help: { t: now() } }); a.ui.scr = 'hub'; a.ui.sheet = 'help'; }],
  ['Kinder: Album und Hilfe', 'Lehrerin kommt', 'kid', (a, t, T) => { T.set(1, { help: { t: now() }, coming: now() }); a.ui.scr = 'hub'; a.ui.sheet = 'help'; }],
  ['Kinder: Album und Hilfe', 'Nachricht der Lehrerin', 'kid', (a, t, T) => { T.set(1, { signal: { k: 'meet', t: now() } }); a.ui.scr = 'hub'; }],
  ['Kinder: Ende', 'Letztes Blatt', 'kid', (a, t, T) => { T.set(6, { stage: 'done' }); a.ui.scr = 'reward'; a.ui.was = t.order[5]; }],
  ['Kinder: Ende', 'Geschafft, Album voll', 'kid', (a, t, T) => { T.set(6, { stage: 'done' }); a.ui.scr = 'done'; }],
  ['Kinder: Ende', 'Der Ausflug ist vorbei', 'kid', a => { App.prototype.a_end.call(a); }],
  ['Kinder: Ende', 'Unbekannte Karte', 'kid', a => { a.code = 'XXXXXX'; a.ui.scr = 'hub'; }],
  ['Lehrkraft: Planen', 'Noch kein Ausflug', 'teacher', () => { Object.keys(store.teams).forEach(c => store.delTeam(c)); store.push('trip', { del: 1 }); }],
  ['Lehrkraft: Planen', '1 Ausflug', 'teacher', a => plan(a, 0)],
  ['Lehrkraft: Planen', '2 Pflanzen', 'teacher', a => plan(a, 1)],
  ['Lehrkraft: Planen', '3 Kinder', 'teacher', a => plan(a, 2)],
  ['Lehrkraft: Planen', '4 Teams', 'teacher', a => plan(a, 3)],
  ['Lehrkraft: Planen', '5 QR-Karten', 'teacher', a => plan(a, 4)],
  ['Lehrkraft: Unterwegs', 'Vor dem Start', 'teacher', () => { store.updTrip({ started: null }); Object.values(store.teams).forEach(t => store.updTeam(t.code, { found: [], help: null, startedAt: null, stage: 'new', sim: null, movedAt: null, bat: null })); }],
  ['Lehrkraft: Unterwegs', 'Alle Teams', 'teacher', () => { }],
  ['Lehrkraft: Unterwegs', 'Team im Detail', 'teacher', (a, t, T) => { T.set(1); a.ui.team = t.code; }],
  ['Lehrkraft: Unterwegs', 'QR-Karte eines Teams', 'teacher', (a, t, T) => { T.set(1); a.ui.team = t.code; a.ui.sheet = 'card:' + t.code; }],
  ['Lehrkraft: Unterwegs', 'Signal an ein Team', 'teacher', (a, t, T) => { T.set(1); a.ui.team = t.code; a.ui.sheet = 'sig:' + t.code; }],
  ['Lehrkraft: Unterwegs', 'Kind umsetzen', 'teacher', (a, t, T) => { T.set(1); a.ui.team = t.code; a.ui.sheet = 'mv:' + t.code; }],
  ['Lehrkraft: Unterwegs', 'Neues Team wählen', 'teacher', (a, t, T) => { T.set(1); a.ui.team = t.code; a.ui.sheet = `mv:${t.code}:${t.kids[0].id}`; }],
  ['Lehrkraft: Unterwegs', 'Signal an alle', 'teacher', a => { a.ui.sheet = 'sig'; }],
  ['Lehrkraft: Unterwegs', 'Live-Karte', 'teacher', (a, t, T) => { T.set(1); a.ui.tab = 'map'; }],
  ['Lehrkraft: Unterwegs', 'Meldungen', 'teacher', a => { a.ui.tab = 'msgs'; }],
  ['Lehrkraft: Unterwegs', 'Meldung: QR-Code defekt', 'teacher', (a, t, T) => { T.set(0, { stage: 'near', qr: { t: now(), s: t.order[0] } }); a.ui.tab = 'msgs'; const k = APPS.find(x => x.fixed === 'kid'); if (k) { k.code = t.code; k.pos = [P[t.order[0]].x, P[t.order[0]].y + 14]; k.ui.scr = 'qr'; } }],
  ['Lehrkraft: Unterwegs', 'Keine Meldungen', 'teacher', a => { Object.values(store.teams).forEach(t => store.updTeam(t.code, { help: null, bat: 80, found: (t.found || []).map(f => ({ ...f, tries: 1 })), ...(t.sim ? { sim: { st: 'walk', min: 0 } } : {}) })); a.ui.tab = 'msgs'; }],
  ['Lehrkraft: Ende', 'Ausflug', 'teacher', a => { a.ui.tab = 'trip'; }],
  ['Lehrkraft: Ende', 'Ausflug beenden?', 'teacher', a => { a.ui.tab = 'trip'; a.ui.sheet = 'end'; }],
  ['Lehrkraft: Ende', 'Auswertung', 'teacher', a => { a.a_end(); }],
];
addEventListener('keydown', e => { if (!SafarTest.on || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d) { e.preventDefault(); SafarTest.jump(SafarTest.i + d); } });
