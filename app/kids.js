// App für die Kinder-Teams
const teamName = t => t.animal ? ANIMALS[t.animal][0] : 'Team ' + t.no;
const kidProto = {
  get T() { return store.teams[this.code]; },
  left() { const t = this.T, f = (t?.found || []).map(x => x.s); return (t?.order || []).filter(s => !f.includes(s)); },
  here(t = this.T) { return t.kids.filter(k => t.here?.[k.id]).length; },
  teacherWord() { return /^herr/i.test(store.trip?.teacher || '') ? 'Lehrer' : 'Lehrerin'; },
  save(p) { store.updTeam(this.code, { ...p, seenAt: now() }); },

  kid() {
    const s = this.ui.scr, t = this.T, tr = store.trip;
    if (this.code && (!t || !tr || tr.ended)) return this.over(tr);
    if (!this.code && !['welcome', 'scan'].includes(s)) { this.ui.scr = 'welcome'; return this.kid(); }
    if (t?.signal && t.signal.t !== t.signalOk && this.ui.scr !== 'scan') this.ui.sheet = 'signal'; else if (this.ui.sheet === 'signal') this.ui.sheet = null;
    if (['nav', 'near', 'qr', 'found', 'ask'].includes(s) && !this.left().length) { this.ui.scr = 'done'; return this.kid(); }
    // Lehrkraft hat die Station freigegeben: direkt weiter zu „Gefunden“
    const cur = t?.startedAt && this.left()[0]; if (cur && t.free?.s === cur && t.at !== cur && ['hub', 'nav', 'near', 'qr'].includes(s) && !this.rel) { this.rel = true; setTimeout(() => { this.rel = false; if (this.T?.free?.s === this.left()[0] && this.T.at !== this.left()[0]) this.arrived(); }); }
    const v = this['k_' + s](t, tr), steps = ['welcome', 'scan', 'team', 'animal', 'how', 'rules', 'ready'], i = steps.indexOf(s); this.sayT = v.say;
    const snd = `<button class="rd ${voice.on ? 'on' : ''}" data-a="say" aria-label="${voice.on ? 'Vorlesen stoppen' : 'Vorlesen'}">${ic('sound')}<span>Vorlesen</span></button>`;
    const head = i >= 0 ? `${i || !this.fixed ? `<button class="rd" data-a="kback" aria-label="Zurück">${ic('back')}</button>` : '<i></i>'}<div class="dots" role="img" aria-label="Schritt ${i + 1} von 7">${steps.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>${snd}`
      : `${s === 'hub' ? `<button class="tb" data-a="sheet:exit" aria-label="Unser Team">${face(t.animal)}<b>${teamName(t)}</b></button>` : `<button class="rd" data-a="hub" aria-label="Zurück zum Team">${ic('back')}</button>`}<span class="gap"></span>${snd}<button class="rd sos ${t.help ? 'on' : ''}" data-a="sheet:help">${ic('hand')}<span>${this.teacherWord()} rufen</span></button>`;
    return `<section class="kid ${s} ${v.c || ''}" data-k="${s}${v.k || ''}"><header>${head}</header><div class="art">${v.art}</div><div class="txt">${v.txt}</div>${v.foot ? `<footer>${v.foot}</footer>` : ''}</section>`;
  },
  over(tr) {
    this.ui.sheet = null; this.halt(); voice.stop();
    if (tr && !tr.ended && !store.offline) return `<section class="kid welcome" data-k="lost"><header><i></i></header><div class="art">${kompi('think')}</div><div class="txt"><h1>Diese Karte kenne ich nicht mehr</h1><p>Holt euch eine neue Karte und scannt sie.</p></div><footer>${btn('kreset', 'Neue Karte scannen', 'pri')}</footer></section>`;
    return `<section class="kid welcome" data-k="over"><header><i></i></header><div class="art">${kompi('cheer')}</div><div class="txt"><h1>Der Ausflug ist vorbei</h1><p>Danke für eure Hilfe! Eure Namen und Fotos werden jetzt von diesem Gerät gelöscht.</p></div><footer>${btn('kreset', 'Fertig', 'pri')}</footer></section>`;
  },
  a_kreset() { ls.wipe('foto-' + this.code); ls.set('code-' + this.id, null); this.code = null; this.halt(); if (store.mode === 'server') store.auth.code = null; this.go('welcome'); },

  /* ----- Start ----- */
  camBox() { return `<div class="cam ${this.stream ? 'live' : ''}"><video data-keep playsinline muted></video><i></i><i></i><i></i><i></i>${this.stream ? '' : `<div>${ic('scan', 64)}${this.ui.camErr ? `<p>${this.ui.camErr}</p>` : btn('cam', 'Kamera öffnen', 'sec', 'cam')}</div>`}</div>`; },
  k_welcome() { return { say: 'Hallo! Ich bin Kompi. Ich zeige euch den Weg zu spannenden Pflanzen. Seid ihr bereit?', art: kompi('happy'), txt: '<h1>Hallo, ich bin Kompi!</h1><p>Ich zeige euch den Weg zu spannenden Pflanzen.</p>', foot: btn('go:scan', 'Los geht’s', 'pri') }; },
  k_scan() {
    const free = Object.values(store.teams).filter(t => !t.startedAt && !t.sim).sort((a, b) => a.no - b.no)[0];
    return { say: 'Scannt eure Team-Karte. Haltet die Karte vor die Kamera. Ihr könnt auch den Code eintippen.', art: this.camBox(),
      txt: `<h1>Scannt eure Team-Karte</h1><form class="code" data-sub="code"><label for="${this.id}-code">Oder tippt den Code von der Karte ein</label><div><input id="${this.id}-code" data-in="code" value="${esc(this.ui.codeV || '')}" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="z. B. K7PM4X"><button class="b pri" ${(this.ui.codeV || '').length === 6 ? '' : 'disabled'}><span>Weiter</span></button></div></form>${this.ui.codeErr ? `<p class="err">${this.ui.codeErr}</p>` : ''}${store.trip?.demo && free && store.mode !== 'server' ? `<button class="lnk" data-a="use:${free.code}">Beispiel: Karte von Team ${free.no} benutzen</button>` : ''}` };
  },
  k_team(t) {
    const n = this.here(); return { say: `Ihr seid Team ${t.no}! Wer ist da? Jedes Kind tippt auf seinen Namen.`, art: `<div class="badge"><small>Ihr seid</small><b>Team ${t.no}!</b></div>`, c: 'mid',
      txt: `<h1>Wer ist da?</h1><p>Jedes Kind tippt auf seinen Namen.</p><div class="kids">${t.kids.map(k => `<button class="kn ${t.here?.[k.id] ? 'on' : ''}" aria-pressed="${!!t.here?.[k.id]}" data-a="here:${k.id}"><span>${esc(k.n)}</span><i>${ic('check')}</i></button>`).join('')}</div>`,
      foot: `<p class="cnt"><b>${n} von ${t.kids.length}</b> sind da</p>${btn('go:animal', 'Weiter', 'pri' + (n ? '' : ' dis'))}` };
  },
  k_animal(t) {
    const taken = Object.values(store.teams).filter(x => x.code !== t.code && x.animal).map(x => x.animal);
    return { say: 'Welches Tier seid ihr? Entscheidet zusammen!', art: t.animal ? face(t.animal, 'big') : kompi('think'), txt: `<h1>${t.animal ? 'Ihr seid die ' + ANIMALS[t.animal][0] + '!' : 'Welches Tier seid ihr?'}</h1><p>Entscheidet zusammen.</p><div class="ani">${Object.keys(ANIMALS).map(a => `<button class="${t.animal === a ? 'on' : ''}" aria-pressed="${t.animal === a}" ${taken.includes(a) ? 'disabled' : ''} data-a="animal:${a}">${face(a)}<span>${taken.includes(a) ? 'vergeben' : ANIMALS[a][0]}</span></button>`).join('')}</div>`, foot: btn('go:how', 'Weiter', 'pri' + (t.animal ? '' : ' dis')) };
  },
  k_how() { return { say: 'So funktioniert’s. ' + HOW.map(h => h[1] + '. ' + h[2]).join(' '), art: `<div class="trio">${svg(A.ginkgo())}${svg(A.oak())}${svg(A.palm(7))}</div>`, txt: `<h1>So funktioniert’s</h1><ol class="hw">${HOW.map(h => `<li><i>${ic(h[0], 30)}</i><span><b>${h[1]}</b>${h[2]}</span></li>`).join('')}</ol>`, foot: btn('go:rules', 'Verstanden', 'pri') }; },
  k_rules() { return { say: 'Unsere Regeln im Park. ' + RULES.map(r => r[1]).join(' '), art: gardenMap({ view: '60 120 280 230', slice: true }), c: 'fill', txt: `<h1>Unsere Regeln im Park</h1><ul class="hw">${RULES.map(r => `<li><i>${ic(r[0], 28)}</i><span><b>${r[1]}</b></span></li>`).join('')}</ul>`, foot: btn('go:ready', 'Das machen wir!', 'pri') }; },
  k_ready(t, tr) {
    const p = P[t.order[0]], go = tr.started;
    return { say: `Ihr seid bereit! Euer Album ist noch leer. ${go ? `Eure erste Pflanze ist: ${p.name}.` : 'Wartet auf das Startzeichen.'}`, art: this.album(t), c: 'alb', txt: `<h1>${teamName(t)}, ihr seid bereit!</h1><p>Euer Album ist noch leer. Sammelt ${t.order.length} Blätter!</p><div class="next">${svg(p.leaf())}<span>Eure erste Pflanze<b>${p.name}</b></span></div>`, foot: go ? btn('begin', 'Los zur ersten Pflanze', 'pri', 'walk') : `<p class="cnt">Wartet auf das Startzeichen von ${esc(tr.teacher)}.</p>` };
  },

  /* ----- Team-Zentrale ----- */
  album(t, tap = false, fresh = null) {
    const f = t.found || [];
    return `<div class="book n${t.order.length}">${t.order.map(s => { const got = f.find(x => x.s === s), ph = got && ls.get(`foto-${t.code}-${s}`), T = tap && got ? 'button' : 'div'; return `<${T} class="lf ${got ? 'got' : ''} ${fresh === s ? 'new' : ''}" ${T === 'button' ? `data-a="leaf:${s}"` : ''}>${svg(got ? P[s].leaf() : `<g class="ghost">${P[s].leaf()}</g>`)}${ph ? '<i class="ph">' + ic('cam', 16) + '</i>' : ''}<span>${got ? P[s].name : '?'}</span></${T}>`; }).join('')}</div>`;
  },
  k_hub(t) {
    const l = this.left(), p = P[l[0]], n = t.found?.length || 0;
    return { say: `Ihr habt ${n} von ${t.order.length} Blättern. ${p ? `Eure nächste Pflanze ist: ${p.name}. ${p.find}` : ''}`, art: this.album(t, true), c: 'alb', txt: `<div class="cnt2"><b>${n} von ${t.order.length}</b> Blättern gesammelt</div>${p ? `<div class="next big">${svg(p.leaf())}<span>Nächste Pflanze<b>${p.name}</b><em>${p.find}</em></span></div>` : '<h1>Album voll!</h1>'}`, foot: p ? btn('nav', n ? 'Weiter zur Pflanze' : 'Zur Pflanze', 'pri', 'walk') : btn('go:done', 'Zum Ziel', 'pri') };
  },

  /* ----- Mission ----- */
  where() { // Entfernung und Richtung: GPS, wenn vorhanden, sonst Probelauf auf der Karte
    const id = this.left()[0], p = P[id], g = store.trip?.geo?.[id], c = this.gps;
    if (g && c && now() - c.t < 30000) { const R = 111320, dx = (g[1] - c.lng) * R * Math.cos(g[0] * Math.PI / 180), dy = (g[0] - c.lat) * R, m = Math.hypot(dx, dy); this.pos = [Math.max(0, Math.min(400, p.x - dx)), Math.max(0, Math.min(520, p.y + dy))]; return { id, m, real: true, acc: c.acc, deg: Math.atan2(dx, dy) * 180 / Math.PI - (this.heading || 0), line: route(this.pos, id) }; }
    const line = route(this.pos, id), nx = line.find((q, i) => i && dist(q, line[0]) > 1) || line[line.length - 1]; return { id, m: len(line), deg: Math.atan2(nx[0] - line[0][0], line[0][1] - nx[1]) * 180 / Math.PI, line };
  },
  k_nav(t) {
    const w = this.where(), p = P[w.id], m = w.m < 30 ? Math.round(w.m) : Math.round(w.m / 5) * 5;
    const gpsWait = store.trip?.geo?.[w.id] && !w.real && this.canGps(), [x, y] = this.pos;
    return { say: `Sucht: ${p.name}. Noch ${m} Meter. ${p.find}`, c: 'fill', art: gardenMap({ stations: [w.id, ...(t.found || []).map(f => f.s)], found: (t.found || []).map(f => f.s), target: w.id, line: w.line, me: [x, y, t.animal] }),
      txt: `<div class="cmp"><svg viewBox="0 0 100 100" role="img" aria-label="Kompass"><circle cx="50" cy="50" r="47" fill="${OR}"/><circle cx="50" cy="50" r="38" fill="#FFF8EA"/><g class="ndl" style="transform:rotate(${w.deg.toFixed(0)}deg)"><path d="M50 16L66 62 50 53 34 62Z" fill="${G}"/></g></svg><div><b class="m">noch ${m} m</b><span class="nr">Pflanze ${t.found.length + 1} von ${t.order.length}</span></div></div>
<h1>Sucht: ${p.name}</h1><p>${ic('bulb', 22)} ${this.ui.tip ? p.find2 : p.find}</p>${gpsWait ? `<p class="hint">${this.gpsErr || 'Kompi sucht noch das GPS. Schaut auf den Tipp und die Karte.'}</p>` : ''}`,
      foot: `${w.real || gpsWait ? btn('arrive', 'Wir stehen davor', 'pri', 'check') : btn('walk', this.walk ? 'Anhalten' : 'Losgehen (Probelauf)', 'pri', this.walk ? 'pause' : 'walk')}${btn('sheet:lost', 'Wir finden es nicht', 'sec')}` };
  },
  bild(id, c = '') { return `<div class="foto ${c}">${plantPic(id)}</div>`; },
  k_near() { // ab etwa 15 m: Pfeil und Entfernung blenden aus, das Bild der Pflanze erscheint
    const s = this.left()[0];
    return { say: 'Ihr seid ganz nah! Sucht diese Pflanze.', k: s, art: this.bild(s, 'in'), txt: '<h1>Ihr seid ganz nah!</h1><p>Sucht diese Pflanze.</p>', foot: btn('qr', 'Gefunden! QR scannen', 'pri', 'scan') };
  },
  k_qr(t, tr) { // nur der QR-Code am Schild (oder die Lehrkraft) bestätigt die Ankunft
    const s = this.left()[0], broken = t.qr?.s === s, demo = tr.demo || ['claude', 'local'].includes(store.mode), other = tr.stations.find(x => x !== s), rufen = `QR kaputt? ${this.teacherWord()} rufen`;
    const test = demo ? `<div class="probe"><span>Zum Ausprobieren:</span><button class="lnk" data-a="schild:${s}">Richtiges Schild scannen</button><button class="lnk" data-a="schild:${other}">Falsches Schild scannen</button></div>` : '';
    if (this.ui.qrBad) return { k: 'x', say: 'Das ist eine andere Pflanze. Schaut euch das Foto nochmal an!', art: this.bild(s), txt: '<h1>Das ist eine andere Pflanze.</h1><p>Schaut euch das Foto nochmal an!</p>', foot: btn('qr', 'Nochmal scannen', 'pri', 'scan') + (broken ? '' : btn('qrbroken', rufen, 'redl', 'hand')) };
    if (broken) return { k: 'w', say: `${tr.teacher} weiß Bescheid. Bleibt zusammen an der Pflanze. Gleich geht es weiter.`, art: kompi('happy'), txt: `<h1>${esc(tr.teacher)} weiß Bescheid</h1><p>Bleibt zusammen an der Pflanze. Gleich geht es weiter.</p>`, foot: btn('qragain', 'Doch noch mal scannen', 'sec', 'scan') };
    return { say: 'Scannt den QR-Code auf dem Schild an der Pflanze.', art: this.camBox(), txt: `<h1>Scannt den QR-Code</h1><p>Er ist auf dem Schild an der Pflanze.</p>${test}`, foot: btn('qrbroken', rufen, 'redl', 'hand') };
  },
  k_found(t) { const p = P[this.left()[0]] || P[this.ui.was]; return { say: `Gefunden! Das ist: ${p.name}. Wusstet ihr das? ${p.fact}`, art: `<div class="spot">${svg(p.leaf(), 'leafy')}</div>`, c: 'win', txt: `<h1>Ihr habt ${p.art === 'der' ? 'den' : 'die'} ${p.name} gefunden!</h1><div class="fact">${ic('bulb', 28)}<p><b>Wusstet ihr das?</b>${p.fact}</p></div>`, foot: btn('ask', 'Zur Frage', 'pri', 'eye') }; },
  opts(s) { const q = P[s].q.map((o, i) => ({ i, t: o[0], a: o[1] })); if (P[s].fest) return P[s].fest.map(i => q[i]); const r = hash(this.code + s) % 6; return [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][r].map(i => q[i]); },
  k_ask(t) {
    const s = this.left()[0], p = P[s], w = t.cur?.s === s ? t.cur.wrong || [] : [], bad = this.ui.bad;
    return { say: bad ? `Fast! Schaut noch mal genau hin. ${p.hint}` : `${p.ask} ${this.opts(s).map(o => o.t).join(', oder ')}?`, k: s, art: bad ? `<div class="hlp"><div>${kompi('think')}</div><p><b>Fast! Schaut noch mal.</b>${p.hint}</p></div>` : `<div class="qart"><i>${ic('eye', 40)}</i><p>Schaut die Pflanze genau an.</p></div>`, c: bad ? 'bad' : '',
      txt: `<h1>${p.ask}</h1><div class="ans">${this.opts(s).map(o => `<button data-k="${o.i}" class="${w.includes(o.i) ? 'no' : ''}" ${w.includes(o.i) ? 'disabled' : ''} data-a="answer:${o.i}">${svg(o.a())}<span>${o.t}</span>${w.includes(o.i) ? `<i>${ic('x')}</i>` : ''}</button>`).join('')}</div>` };
  },
  k_reward(t) {
    const s = this.ui.was, p = P[s], n = t.found.length, all = t.order.length, ph = ls.get(`foto-${t.code}-${s}`);
    return { say: `Super! Richtig! Ihr habt ein neues Blatt: ${p.name}. Ihr habt ${n} von ${all} Blättern.`, art: `<div class="prize">${kompi('cheer')}<div class="lfb">${svg(p.leaf())}</div></div>`, c: 'win', txt: `<h1>Richtig! Ein neues Blatt für euch</h1><p><b>${n} von ${all}</b> Blättern im Album</p><div class="strip">${t.order.map(x => `<i class="${t.found.some(f => f.s === x) ? 'got' : ''} ${x === s ? 'new' : ''}">${svg(P[x].leaf())}</i>`).join('')}</div>${ph ? `<img class="shot" src="${esc(ph)}" alt="Euer Foto">` : `<label class="b sec">${ic('cam')}<span>Foto fürs Album (wenn ihr wollt)</span><input type="file" accept="image/*" capture="environment" data-file="${s}"></label>`}`, foot: btn(n === all ? 'go:done' : 'go:hub', n === all ? 'Album ansehen' : 'Weiter', 'pri') };
  },
  k_done(t, tr) { return { say: `Geschafft! Ihr habt alle ${t.order.length} Blätter. Geht jetzt zusammen zum Treffpunkt: ${tr.meet}.`, art: this.album(t, true), c: 'alb win', txt: `<div class="mini">${kompi('cheer')}</div><h1>Geschafft, ${teamName(t)}!</h1><p>Euer Album ist voll. Geht jetzt zusammen zum Treffpunkt:</p><div class="next">${ic('pin', 36)}<span><b>${esc(tr.meet)}</b></span></div>` }; },

  /* ----- Aktionen ----- */
  a_go(s) { if (s === 'animal' && !this.here()) return this.toast('Tippt zuerst auf eure Namen.'); if (s === 'how' && !this.T.animal) return this.toast('Sucht euch zuerst ein Tier aus.'); if (s !== 'scan') this.camOff(); this.go(s); },
  a_kback() { const st = ['welcome', 'scan', 'team', 'animal', 'how', 'rules', 'ready'], i = st.indexOf(this.ui.scr); this.camOff(); if (!i) return this.act('home'); if (this.ui.scr === 'team') { this.code = null; ls.set('code-' + this.id, null); } this.go(st[i - 1]); },
  a_say() { voice.say(this.sayT.replace(/<[^>]+>/g, ''), () => this.draw()).then(r => r === 'none' && this.toast('Vorlesen geht auf diesem Gerät nicht.')); this.draw(); },
  a_sheet(s) { this.ui.sheet = s; this.draw(); },
  async a_code() { await this.login((this.ui.codeV || '').toUpperCase()); },
  a_use(c) { this.login(c); },
  async login(c, hint) {
    if (this.checking) return; this.checking = true; if (store.native) this.toast('Kompi sucht euer Team …'); const ok = await store.findTeam(c, hint); this.checking = false; this.toastT = '';
    if (!ok) { this.ui.codeErr = store.native ? 'Wir finden das Team nicht. Seid ihr im WLAN eurer Lehrkraft? Stimmt der Code?' : store.trip || store.mode === 'server' ? 'Diesen Code gibt es nicht. Schaut noch mal auf die Karte.' : 'Es gibt noch keinen Ausflug. Fragt eure Lehrkraft.'; return this.draw(); }
    this.camOff(); this.code = c; ls.set('code-' + this.id, c); this.ui.codeV = ''; this.ui.codeErr = ''; const t = this.T; this.pos = t.pos || NODES.E; this.go(t.startedAt ? 'hub' : 'team');
  },
  async a_cam() {
    try { this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); if (!['scan', 'qr'].includes(this.ui.scr)) return this.camOff(); this.draw(); const v = this.root.querySelector('video'); v.srcObject = this.stream; await v.play();
      if (!window.jsQR) await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'lib/jsQR.js'; s.onload = r; s.onerror = j; document.head.append(s); });
      const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      this.camI = setInterval(() => { if (!v.isConnected) return this.camOff(); if (!v.videoWidth || this.checking) return; const k = Math.min(1, 480 / v.videoWidth); cv.width = v.videoWidth * k; cv.height = v.videoHeight * k; cx.drawImage(v, 0, 0, cv.width, cv.height); const q = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); if (q?.data === TEST_QR) return this.a_testqr(); if (q && this.ui.scr === 'qr') { const s = q.data.match(/pflanze-([a-z]+)/)?.[1]; return s ? this.a_schild(s) : this.toast('Das ist kein Pflanzen-Schild.'); } const m = q?.data.match(/^(https?:\/\/[^/#\s]+)?.*team-([A-Z0-9]{6})/i); if (m) this.login(m[2].toUpperCase(), m[1]); }, 220);
    } catch { this.camOff(); this.ui.camErr = this.ui.scr === 'qr' ? 'Die Kamera geht hier nicht.' : 'Die Kamera geht hier nicht. Tippt den Code ein.'; this.draw(); }
  },
  camOff() { clearInterval(this.camI); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; },
  a_here(id) { this.save({ here: { [id]: !this.T.here?.[id] } }); },
  a_animal(a) { this.save({ animal: a }); },
  a_begin() { this.pos = [...NODES.E]; this.save({ startedAt: now(), movedAt: now(), stage: 'walk', pos: this.pos, found: [] }); this.battery(); this.a_nav(); },
  a_hub() { this.halt(); this.camOff(); this.go(this.left().length ? 'hub' : 'done'); },
  a_nav() { this.gpsOn(); if (this.T.at === this.left()[0]) return this.go('found'); this.save({ stage: 'walk' }); this.go('nav', { tip: 0, bad: 0 }); },
  a_walk() { this.walk ? this.halt() : this.walk = setInterval(() => { const w = this.where(); if (w.m <= 15) return this.a_arrive(); this.pos = along(w.line, 2.8); this.sync(); this.draw(); }, 100); this.draw(); },
  halt() { clearInterval(this.walk); this.walk = null; },
  sync(force) { if (force || now() - (this.lastS || 0) > 2500) { this.lastS = now(); this.save({ pos: this.pos.map(n => Math.round(n)), movedAt: now() }); } },
  a_arrive() { this.halt(); const s = this.left()[0]; if (!this.gps || !store.trip.geo?.[s]) this.pos = [P[s].x, P[s].y + 14]; this.sync(true); this.save({ stage: 'near' }); navigator.vibrate?.(120); this.go('near'); },
  a_qr() { this.go('qr', { qrBad: 0, camErr: '' }); this.a_cam(); },
  a_qragain() { this.save({ qr: null }); this.a_qr(); },
  a_qrbroken() { this.camOff(); this.save({ qr: { t: now(), s: this.left()[0] }, movedAt: now() }); this.go('qr', { qrBad: 0 }); },
  a_schild(s) { if (this.ui.scr !== 'qr') return; if (s === this.left()[0]) return this.arrived(); this.camOff(); navigator.vibrate?.([60, 60, 60]); this.go('qr', { qrBad: 1 }); },
  a_testqr() { // Test-Code: gilt im Beispiel-Ausflug immer als richtig
    if (!SafarTest.demoOk()) return this.toast(store.trip ? 'Der Test-Code gilt nur im Beispiel-Ausflug.' : 'Startet zuerst den Testmodus.');
    if (this.ui.scr === 'qr') return this.arrived();
    const t = Object.values(store.teams).filter(t => !t.startedAt && !t.sim).sort((a, b) => a.no - b.no)[0]; if (t) this.login(t.code); else this.toast('Kein freies Team. Ladet das Beispiel neu.');
  },
  arrived() { this.halt(); this.camOff(); const s = this.left()[0]; this.save({ at: s, qr: null, stage: 'found', movedAt: now() }); navigator.vibrate?.(120); this.go('found'); },
  a_ask() { this.save({ stage: 'ask', movedAt: now() }); this.go('ask', { bad: 0 }); },
  a_answer(i) {
    i = +i; const t = this.T, s = this.left()[0], w = t.cur?.s === s ? t.cur.wrong || [] : [];
    if (i) { this.save({ cur: { s, wrong: [...w, i] }, movedAt: now() }); return this.go('ask', { bad: 1 }); }
    const found = [...(t.found || []), { s, tries: w.length + 1 }], done = found.length === t.order.length; Object.assign(this.ui, { scr: 'reward', was: s, bad: 0 }); this.save({ found, cur: { s: '', wrong: [] }, stage: done ? 'done' : 'walk', movedAt: now() }); this.battery(); navigator.vibrate?.([60, 60, 120]); this.go('reward', { was: s, bad: 0 });
  },
  a_leaf(s) { this.a_sheet('leaf:' + s); },
  a_tip() { this.ui.tip = 1; this.ui.sheet = null; this.draw(); },
  a_later() { this.halt(); const l = this.left(), t = this.T; this.save({ order: [...t.found.map(f => f.s), ...l.slice(1), l[0]] }); this.go('hub'); this.toast('Gut! Diese Pflanze kommt später dran.'); },
  a_help() { this.save({ help: { t: now() }, coming: 0 }); this.draw(); },
  a_helpoff() { this.save({ help: null, coming: 0, movedAt: now() }); this.ui.sheet = null; this.draw(); },
  a_sigok() { this.ui.sheet = null; this.save({ signalOk: this.T.signal.t }); this.draw(); },
  async photo(inp) {
    const f = inp.files[0], s = inp.dataset.file; inp.value = ''; if (!f) return;
    try { const im = await createImageBitmap(f), k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ls.set(`foto-${this.code}-${s}`, c.toDataURL('image/jpeg', .72)); this.last = ''; this.toast('Foto ist im Album. Es bleibt auf diesem Gerät.'); } catch { this.toast('Das Foto hat nicht geklappt. Versucht es noch mal.'); }
  },
  canGps() { return store.mode !== 'claude' && 'geolocation' in navigator && !this.gpsDead; },
  gpsOn() {
    if (this.gw != null || !this.canGps() || !Object.keys(store.trip?.geo || {}).length) return;
    this.gw = navigator.geolocation.watchPosition(p => { this.gps = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: now() }; this.gpsErr = ''; if (this.ui.scr !== 'nav') return; const old = this.lastP, w = this.where(); if (!w.real) return; if (!old || dist(old, this.pos) > 4) { this.lastP = this.pos; this.sync(); } if (w.m <= 15) this.a_arrive(); else this.draw(); }, e => { this.gpsErr = e.code === 1 ? 'GPS ist ausgeschaltet. Schaut auf den Tipp und die Karte.' : 'Kein GPS hier. Schaut auf den Tipp und die Karte.'; this.draw(); }, { enableHighAccuracy: true, maximumAge: 2000 });
    const o = e => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h != null && Math.abs(h - (this.heading || 0)) > 4) { this.heading = h; if (this.ui.scr === 'nav') this.draw(); } };
    const D = window.DeviceOrientationEvent; if (D?.requestPermission) D.requestPermission().then(r => r === 'granted' && addEventListener('deviceorientation', o)).catch(() => { }); else addEventListener('deviceorientationabsolute', o);
  },
  async battery() { try { const b = await navigator.getBattery(); if (this.T) this.save({ bat: Math.round(b.level * 100) }); } catch { } },

  kidSheet(s) {
    const t = this.T, [n, a] = s.split(':'), L = this.teacherWord(), who = esc(store.trip?.teacher || 'Eure Lehrkraft');
    if (n === 'help') return !t.help ? `<h2>${L} rufen?</h2><p>${who} sieht dann sofort, wo ihr seid.</p>${btn('help', 'Ja, wir brauchen Hilfe', 'red', 'hand')}${btn('close', 'Nein, alles gut', 'sec')}` : `<div class="sk">${kompi('happy')}</div><h2>${t.coming ? `${who} kommt zu euch!` : `${who} weiß Bescheid`}</h2><p><b>Bleibt zusammen stehen</b> und wartet hier.</p>${btn('helpoff', 'Alles wieder gut', 'pri', 'check')}${btn('close', 'Schließen', 'sec')}`;
    if (n === 'lost') return `<div class="sk">${kompi('think')}</div><h2>Kein Problem!</h2>${btn('tip', 'Noch ein Tipp von Kompi', 'pri', 'bulb')}${btn('arrive', 'Wir stehen doch davor', 'sec', 'check')}${this.left().length > 1 ? btn('later', 'Später suchen', 'sec', 'next') : ''}${btn('sheet:help', L + ' rufen', 'redl', 'hand')}`;
    if (n === 'leaf') { const p = P[a], ph = ls.get(`foto-${t.code}-${a}`); return `<div class="lfb">${svg(p.leaf())}</div><h2>${p.name}</h2><p>${p.fact}</p>${ph ? `<img class="shot" src="${esc(ph)}" alt="Euer Foto von: ${p.name}">` : `<label class="b sec">${ic('cam')}<span>Foto dazu machen</span><input type="file" accept="image/*" capture="environment" data-file="${a}"></label>`}${btn('close', 'Schließen', 'pri')}`; }
    if (n === 'exit') return `<h2>Team ${t.no}: ${teamName(t)}</h2><p>${t.kids.map(k => esc(k.n)).join(', ')}</p>${btn('close', 'Weiter spielen', 'pri')}${btn('kreset', 'Anderes Team an diesem Gerät', 'sec')}`;
    if (n === 'signal' && t.signal) return `<div class="sk">${ic('send', 72)}</div><small>Nachricht von ${who}</small><h2>${SIGNALS[t.signal.k][1]}</h2>${t.signal.k === 'meet' ? `<p>Treffpunkt: <b>${esc(store.trip.meet)}</b></p>` : ''}${btn('sigok', 'Verstanden', 'pri', 'check')}`;
    return '';
  },
};
Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(kidProto));
App.prototype.input = function (f, el) {
  if (f === 'code') { el.value = this.ui.codeV = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); this.ui.codeErr = ''; return this.draw(); }
  if (f === 'pin') { this.ui.pin = el.value; return; }
  this.d[f] = el.value; ls.set('draft', this.d); if (f === 'title') this.draw();
};
