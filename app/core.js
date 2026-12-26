// Gemeinsames Gerüst: Darstellung, Ereignisse, Vorlesen
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => Date.now(), mins = t => Math.max(0, Math.floor((now() - t) / 60000));
const btn = (a, t, c = '', i = '') => `<button class="b ${c}" data-a="${a}">${i ? ic(i) : ''}<span>${t}</span></button>`;
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function morph(a, b) { // gleicht vorhandenes DOM an neues an; Fokus, Scrollposition und Klicks bleiben erhalten
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1 || a.hasAttribute('data-keep')) return;
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) { a.setAttribute(name, value); if (name === 'value' && a !== document.activeElement) a.value = value; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  const bc = [...b.childNodes]; let i = 0;
  for (const n of bc) {
    let c = a.childNodes[i]; const k = n.nodeType === 1 && n.getAttribute('data-k');
    if (k) { const hit = [...a.childNodes].slice(i).find(e => e.nodeType === 1 && e.getAttribute('data-k') === k && e.nodeName === n.nodeName); if (hit && hit !== c) { a.insertBefore(hit, c); c = hit; } }
    if (!c) a.appendChild(n); else if (c.nodeName !== n.nodeName || (c.nodeType === 1 && c.getAttribute('data-k') !== n.getAttribute('data-k'))) a.replaceChild(n, c); else morph(c, n);
    i++;
  }
  while (a.childNodes.length > bc.length) a.lastChild.remove();
}

const voice = { t: null, on: false, seq: 0,
  async say(text, done) {
    if (this.on) { this.stop(); return done(); }
    const id = ++this.seq, end = () => { if (id === this.seq) { this.on = false; done(); } }; this.on = true;
    if (window.SafarNative) { if (!SafarNative.canSpeak()) { end(); return 'none'; } window.SafarSaid = i => i === 'v' + id && end(); SafarNative.speak('v' + id, text); return; }
    if (this.t) { try { await this.t.speak(text, { language: 'de', rate: .9 }); } catch (e) { if (e?.code === 'not_granted') this.t = null; } return end(); }
    if (!window.speechSynthesis) { end(); return 'none'; }
    const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = .9; const v = speechSynthesis.getVoices().find(v => v.lang.startsWith('de')); if (v) u.voice = v; u.onend = u.onerror = end; speechSynthesis.cancel(); speechSynthesis.speak(u);
  },
  stop() { this.seq++; this.on = false; try { this.t?.stop(); window.SafarNative?.stopSpeak(); window.speechSynthesis?.cancel(); } catch { } } };
if (window.claude?.use) window.claude.use('tts').then(t => voice.t = t).catch(() => { });

const APPS = [];
class App {
  constructor(root, id, role = null) {
    Object.assign(this, { root, id, fixed: role, role: role || ls.get('role-' + id), ui: { scr: 'welcome', tab: 'teams' }, code: null, d: null }); root.classList.add('app');
    this.un = store.sub(() => this.draw()); APPS.push(this);
    root.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && root.contains(el)) this.act(el.dataset.a, el, e); });
    root.addEventListener('input', e => { const f = e.target.dataset.in; if (f) this.input(f, e.target); });
    root.addEventListener('submit', e => { e.preventDefault(); this.act(e.target.dataset.sub, e.target, e); });
    root.addEventListener('change', e => { if (e.target.dataset.file) this.photo(e.target); });
    root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-a]')) { e.preventDefault(); this.act(e.target.dataset.a, e.target, e); } if (e.key === 'Escape' && this.ui.sheet) { this.ui.sheet = null; this.draw(); } });
    root.addEventListener('paste', e => { if (e.target.id === this.id + '-kid') { e.preventDefault(); this.addKids(e.clipboardData.getData('text')); } });
    this.resume(); this.draw();
  }
  destroy() { this.un(); this.halt?.(); this.camOff?.(); clearTimeout(this.tt); APPS.splice(APPS.indexOf(this), 1); this.root.replaceWith(this.root.cloneNode(false)); }
  resume() {
    const c = ls.get('code-' + this.id); if (!c) return; if (!store.ready) { this.wantResume = true; return; } this.wantResume = false;
    const t = store.teams[c]; if (!t) { if (!store.offline) ls.set('code-' + this.id, null); return; }
    this.code = c; this.pos = t.pos || NODES.E; this.ui.scr = t.startedAt ? (this.left().length ? 'hub' : 'done') : 'team';
  }
  draw() {
    if (this.wantResume && store.ready) this.resume();
    const html = !store.ready ? `<div class="load">${kompi('happy')}<p>Kompi sucht die Richtung …</p></div>` : this.role === 'kid' ? this.kid() : this.role === 'teacher' ? this.teacher() : this.start();
    const h = html + (this.ui.sheet ? `<div class="veil" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true" data-k="sheet">${this.ui.sheet === 'x' ? '' : this.sheet(this.ui.sheet)}</div>` : '') + (this.toastT ? `<div class="toast" role="status">${esc(this.toastT)}</div>` : '') + (store.offline && store.ready ? `<div class="off" role="status">Kein Netz. Wir speichern, sobald es wieder da ist.</div>` : '');
    if (h === this.last) return; this.last = h; const t = document.createElement('div'); t.innerHTML = h; t.className = this.root.className; for (const { name, value } of this.root.attributes) t.setAttribute(name, value); morph(this.root, t); this.after?.();
  }
  toast(t) { this.toastT = t; this.draw(); clearTimeout(this.tt); this.tt = setTimeout(() => { this.toastT = ''; this.draw(); }, 3500); }
  go(scr, extra = {}) { voice.stop(); Object.assign(this.ui, { scr, sheet: null }, extra); this.draw(); }
  start() {
    return `<main class="start" data-k="start"><div class="hero">${gardenMap({ view: '0 60 400 330', slice: true })}<div class="hk">${kompi('happy')}</div></div><div class="pick"><h1>Safar</h1><p>Mit Kompi auf Pflanzen-Safari</p>
<button class="role kidr" data-a="role:kid">${face('fuchs')}<span><b>Wir sind ein Team</b>Karte scannen und losgehen</span>${ic('next')}</button>
<button class="role" data-a="role:teacher"><i>${ic('team', 30)}</i><span><b>Ich bin Lehrkraft</b>Ausflug planen und begleiten</span>${ic('next')}</button>
${store.mode === 'local' ? '<small>Ohne gemeinsamen Speicher: Alles bleibt auf diesem Gerät.</small>' : ''}${SafarTest.on ? '' : '<button class="lnk" data-a="test">Testmodus: alle Seiten ansehen</button>'}<claude-share></claude-share></div></main>`;
  }
  act(a, el, e) {
    const [n, ...r] = a.split(':'), arg = r.join(':'); this.toastT = '';
    if (n === 'close') { if (this.ui.sheet === 'signal') return; this.ui.sheet = null; return this.draw(); }
    if (n === 'role') { this.role = arg || null; ls.set('role-' + this.id, this.role); this.ui = { scr: 'welcome', tab: 'teams' }; if (store.native) { if (arg === 'teacher') store.hostOn(); else store.auth.pin = null; } if (arg === 'kid') this.resume(); return this.draw(); }
    if (n === 'test') return SafarTest.toggle();
    if (n === 'home') { this.camOff(); this.role = this.fixed; ls.set('role-' + this.id, this.role); this.ui = { scr: 'welcome', tab: 'teams' }; return this.draw(); }
    (this['a_' + n] || (() => console.warn('Aktion fehlt', a))).call(this, arg, el, e);
  }
}
