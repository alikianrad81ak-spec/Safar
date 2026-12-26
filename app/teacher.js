// App für die Lehrkraft
const STOP_MIN = 5;
const ST = { help: ['Braucht Hilfe', 'hand'], stop: ['Steht', 'pause'], walk: ['Unterwegs', 'walk'], done: ['Fertig', 'check'], wait: ['Noch nicht gestartet', 'scan'] };
const simPos = t => { const a = t.found?.length ? P[t.found[t.found.length - 1].s] : null, to = t.order.find(s => !t.found?.some(f => f.s === s)); if (!to) return [212, 462]; const r = route(a ? [a.x, a.y] : NODES.E, to), L = len(r), T = L / 1.1, k = (now() / 1000 % (2 * T)) / T; return along(r, Math.max(8, (k > 1 ? 2 - k : k) * (L - 24))); };
const code6 = () => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(6)); return [...r].map(n => a[n % a.length]).join(''); };
const teacherProto = {
  teams() {
    return Object.values(store.teams).map(t => {
      const s = t.sim, all = t.order?.length && (t.found || []).length === t.order.length, quiet = s ? s.min || 0 : t.movedAt ? mins(t.movedAt) : 0;
      const st = t.help ? 'help' : !t.startedAt ? 'wait' : all ? 'done' : (s ? s.st === 'stop' : quiet >= STOP_MIN) ? 'stop' : 'walk';
      return { ...t, st, quiet, pos: s && st === 'walk' ? simPos(t) : t.pos || NODES.E, next: (t.order || []).find(x => !t.found?.some(f => f.s === x)) };
    }).sort((a, b) => 'help,stop,wait,walk,done'.split(',').indexOf(a.st) - 'help,stop,wait,walk,done'.split(',').indexOf(b.st) || a.no - b.no);
  },
  stLine(t) { return t.st === 'help' ? (t.coming ? 'Hilfe ist unterwegs' : `Ruft seit ${Math.max(1, t.sim ? 2 : mins(t.help.t))} Min.`) : t.st === 'stop' ? `Steht seit ${t.quiet} Min.` : t.st === 'wait' ? (t.here && this.here(t) ? 'Macht sich bereit' : 'Karte noch nicht gescannt') : t.st === 'done' ? 'Fertig, geht zum Treffpunkt' : this.qrDown(t) ? 'QR-Code defekt' : t.stage === 'ask' ? 'Beantwortet die Frage' : 'Unterwegs'; },
  hard(teams) { // Ø Versuche je Station
    return (store.trip?.stations || []).map(s => { const v = teams.flatMap(t => [...(t.found || []).filter(f => f.s === s).map(f => f.tries), ...(t.cur?.s === s && t.cur.wrong?.length ? [t.cur.wrong.length + 1] : [])]); return { s, n: v.length, avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }; });
  },
  qrDown(t) { return !!t.next && t.qr?.s === t.next && t.at !== t.next; },
  msgs(teams) {
    const m = []; for (const t of teams) { if (t.help) m.push({ k: 'help', t }); if (this.qrDown(t)) m.push({ k: 'qr', t }); if (t.st === 'stop') m.push({ k: 'stop', t }); if (t.bat && t.bat <= 20 && t.st !== 'done') m.push({ k: 'bat', t }); }
    this.hard(teams).filter(h => h.n > 1 && h.avg >= 2).sort((a, b) => b.avg - a.avg).slice(0, 2).forEach(h => m.push({ k: 'hard', h })); return m.sort((a, b) => (a.k !== 'help') - (b.k !== 'help') || (a.k !== 'qr') - (b.k !== 'qr'));
  },

  teacher() {
    if (store.mode === 'server' && !store.auth.pin) return `<main class="login" data-k="pin"><div>${kompi('happy')}</div><form data-sub="pin"><h1>Für Lehrkräfte</h1><label for="${this.id}-pin">PIN vom Server</label><input id="${this.id}-pin" type="password" inputmode="numeric" data-in="pin" autocomplete="off">${this.ui.pinErr ? `<p class="err">${this.ui.pinErr}</p>` : ''}<button class="b pri"><span>Öffnen</span></button><button type="button" class="lnk" data-a="home">Zurück</button></form></main>`;
    if (store.error) { const e = store.error; store.error = ''; setTimeout(() => this.toast(e)); }
    clearTimeout(this.tick); this.tick = setTimeout(() => this.role === 'teacher' && this.root.isConnected && this.draw(), 1000);
    if (this.d) return this.setup();
    const tr = store.trip; if (!tr) return this.empty(); if (tr.ended) return this.ended(tr);
    const ts = this.teams(), ms = this.msgs(ts), tab = this.ui.tab, urgent = ms.filter(m => m.k === 'help').length, todo = ms.filter(m => m.k !== 'hard').length;
    this.beep(urgent + ms.filter(m => m.k === 'qr').length);
    const nav = [['teams', 'Teams', 'team'], ['map', 'Live-Karte', 'map'], ['msgs', 'Meldungen', 'bell'], ['trip', 'Ausflug', 'trip']];
    return `<div class="t" data-k="t"><nav aria-label="Bereiche">${nav.map(([k, n, i]) => `<button class="${tab === k ? 'on' : ''}" ${tab === k ? 'aria-current="page"' : ''} data-a="tab:${k}">${ic(i)}<span>${n}</span>${k === 'msgs' && todo ? `<em class="${urgent ? 'red' : ''}">${todo}</em>` : ''}</button>`).join('')}</nav>
<header><div><h1>${esc(tr.title)}</h1><p>${esc(tr.place)}${tr.end ? ` · Treffpunkt um ${esc(tr.end)} Uhr` : ''}</p></div>${tr.started ? btn('sheet:sig', 'Signal an alle', 'sec sm', 'send') : btn('startTrip', 'Ausflug starten', 'pri sm', 'walk')}</header>
${urgent && tab !== 'msgs' ? (t => `<button class="alarm" data-a="team:${t.code}">${ic('hand')}<span><b>Team ${t.no} braucht Hilfe</b>${this.stLine(t)}</span>${ic('next')}</button>`)(ts.find(t => t.help)) : ''}
<main class="tab-${tab} ${this.ui.team ? 'sel' : ''}" data-k="${tab}">${this['t_' + tab](ts, tr, ms)}</main></div>`;
  },
  beep(n) { if (n > (this.bn || 0)) { navigator.vibrate?.([300, 100, 300]); try { const c = this.ac ||= new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 740; g.gain.setValueAtTime(.12, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .7); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .7); } catch { } } this.bn = n; },
  empty() {
    return `<main class="empty" data-k="empty"><div class="em">${gardenMap({ view: '40 60 320 300', slice: true, stations: ['ginkgo', 'eiche', 'farn', 'kastanie'] })}</div><div><h1>Noch kein Ausflug geplant</h1><p>In wenigen Schritten: Klasse eintragen, Pflanzen wählen, Teams bilden, QR-Karten drucken.</p>${btn('new', ls.get('draft') ? 'Entwurf weiter bearbeiten' : 'Ausflug planen', 'pri', 'plus')}${btn('demo', 'Beispiel-Ausflug laden', 'sec')}<small>Das Beispiel zeigt sechs erfundene Teams mitten im Ausflug.</small>${this.fixed ? '' : '<button class="lnk" data-a="home">Zurück</button>'}</div></main>`;
  },
  ended(tr) { return `<main class="endd" data-k="ended"><div><h1>Ausflug beendet</h1><p>Namen, Standorte und Teams sind gelöscht. Übrig ist nur diese anonyme Auswertung für den Unterricht.</p>${this.bars(tr.result || [])}<div class="row">${btn('wipe', 'Auswertung löschen und neu planen', 'pri', 'plus')}${this.fixed ? '' : btn('home', 'Zur Startseite', 'sec')}</div></div></main>`; },
  bars(h) { return `<div class="bars"><h2>So oft mussten Teams probieren</h2>${h.map(x => `<div><span>${P[x.s].name}</span><i><b class="${x.avg >= 2 ? 'hi' : ''}" style="width:${x.n ? Math.min(100, x.avg / 3 * 100) : 0}%"></b></i><em>${x.n ? x.avg.toFixed(1).replace('.', ',') + ' Versuche' : 'noch keine Antwort'}</em></div>`).join('')}</div>`; },

  row(t) { const n = this.here(t); return `<button class="tr ${t.st} ${this.ui.team === t.code ? 'on' : ''}" data-k="${t.code}" data-a="team:${t.code}">${face(t.animal)}<span class="nm"><b>Team ${t.no}${t.animal ? ' · ' + ANIMALS[t.animal][0] : ''}</b><span class="st">${ic(ST[t.st][1], 18)}${this.stLine(t)}</span><small>${n} von ${t.kids.length} da${t.next && t.startedAt ? ' · sucht ' + P[t.next].name : ''}</small></span><span class="pg"><b>${(t.found || []).length}/${t.order.length}</b><i><u style="width:${(t.found || []).length / t.order.length * 100}%"></u></i></span></button>`; },
  t_teams(ts, tr) {
    const kids = ts.reduce((s, t) => s + t.kids.length, 0), here = ts.reduce((s, t) => s + this.here(t), 0), sel = ts.find(t => t.code === this.ui.team);
    return `<section class="list"><div class="sum"><span><b>${here}/${kids}</b>Kinder da</span><span><b>${ts.filter(t => t.st === 'walk').length}</b>unterwegs</span><span><b>${ts.filter(t => t.st === 'done').length}/${ts.length}</b>fertig</span></div>${ts.map(t => this.row(t)).join('')}${tr.demo ? '<small class="note">Beispieldaten, alle Namen sind erfunden.</small>' : ''}</section><section class="pane">${sel ? this.detail(sel) : this.pickHint(ts)}</section>`;
  },
  pickHint(ts) { return `<div class="hintmap">${this.lmap(ts)}<p>Tippen Sie auf ein Team, um Namen, Stationen und Hilfen zu sehen.</p></div>`; },
  lmap(ts, sel) { return gardenMap({ stations: store.trip.stations, teams: [...ts].filter(t => t.startedAt || t.help).reverse().map(t => ({ ...t, sel: t.code === sel })) }); },
  t_map(ts) { const sel = ts.find(t => t.code === this.ui.team); return `<section class="bigmap">${this.lmap(ts, this.ui.team)}<div class="lg">${['help', 'stop', 'walk', 'done'].map(s => `<span class="${s}">${ic(ST[s][1], 16)}${ST[s][0]} <b>${ts.filter(t => t.st === s).length}</b></span>`).join('')}</div></section><section class="pane">${sel ? this.detail(sel) : `<div class="side">${ts.map(t => this.row(t)).join('')}</div>`}</section>`; },
  t_msgs(ts, tr, ms) {
    const c = { help: m => ['red', 'hand', `Team ${m.t.no} braucht Hilfe`, `${this.stLine(m.t)}${m.t.next ? ' · in der Nähe von ' + P[m.t.next].name : ''}`, m.t.coming ? btn('solved:' + m.t.code, 'Erledigt', 'pri sm', 'check') : btn('come:' + m.t.code, 'Ich komme', 'red sm', 'walk')], qr: m => ['yel', 'scan', `QR-Code defekt · Team ${m.t.animal ? ANIMALS[m.t.animal][0] : m.t.no} · Station ${(m.t.found || []).length + 1}`, `Steht bei: ${P[m.t.next].name}`, btn('free:' + m.t.code, 'Station freigeben', 'pri sm', 'check')], stop: m => ['yel', 'pause', `Team ${m.t.no} steht seit ${m.t.quiet} Min.`, m.t.next ? 'Sucht ' + P[m.t.next].name : '', btn('sheet:sig:' + m.t.code, 'Signal senden', 'sec sm', 'send')], bat: m => ['yel', 'bat', `Team ${m.t.no}: Akku ${m.t.bat} %`, 'Behalten Sie das Team im Blick.', ''], hard: m => ['neu', 'bulb', `${P[m.h.s].name} ist schwierig`, `Im Schnitt ${m.h.avg.toFixed(1).replace('.', ',')} Versuche. Tipp für Teams: ${P[m.h.s].hint}`, ''] };
    return `<section class="msgs">${ms.length ? ms.map(m => { const [k, i, h, p, b] = c[m.k](m); return `<article class="${k}" data-k="${m.k}${m.t?.code || m.h.s}"><i>${ic(i, 26)}</i><div><h2>${h}</h2><p>${p}</p></div><div class="row">${b}${m.t ? btn('team:' + m.t.code, 'Team ansehen', 'txtb sm') : ''}</div></article>`; }).join('') : `<div class="calm">${kompi('happy')}<h2>Alles ruhig</h2><p>Kein Team braucht gerade Hilfe.</p></div>`}</section>`;
  },
  detail(t) {
    return `<div class="det" data-k="d${t.code}"><button class="lnk bk" data-a="team:">${ic('back')} Alle Teams</button><div class="dh ${t.st}">${face(t.animal)}<div><h2>Team ${t.no}${t.animal ? ' · ' + ANIMALS[t.animal][0] : ''}</h2><p class="st">${ic(ST[t.st][1], 18)}${this.stLine(t)}</p></div>${t.bat ? `<span class="bat ${t.bat <= 20 ? 'lo' : ''}">${ic('bat', 22)}${t.bat} %</span>` : ''}</div>
<div class="acts">${t.help && t.coming ? btn('solved:' + t.code, 'Erledigt', 'pri', 'check') : btn('come:' + t.code, 'Ich komme', t.help ? 'red' : 'sec', 'walk')}${btn('sheet:sig:' + t.code, 'Signal', 'sec', 'send')}${btn('sheet:mv:' + t.code, 'Kind umsetzen', 'sec', 'move')}</div>
${t.startedAt && t.next ? (t.at === t.next || t.free?.s === t.next ? `<p class="sig">${ic('check', 18)}Station ${t.found.length + 1} (${P[t.next].name}) ist bestätigt.</p>` : btn('free:' + t.code, 'Station freigeben', this.qrDown(t) ? 'pri' : 'sec', 'check')) : ''}
${t.signal ? `<p class="sig">${ic('send', 18)}„${SIGNALS[t.signal.k][0]}“ ${t.signalOk === t.signal.t ? 'wurde gelesen' : 'gesendet, noch nicht gelesen'}</p>` : ''}
<div class="cols"><div><h3>Kinder</h3><ul class="pr">${t.kids.map(k => `<li class="${t.here?.[k.id] ? 'ok' : ''}"><i>${t.here?.[k.id] ? ic('check', 18) : ''}</i>${esc(k.n)}<small>${t.here?.[k.id] ? 'da' : 'fehlt noch'}</small></li>`).join('')}</ul></div>
<div><h3>Stationen</h3><ul class="ms">${t.order.map(s => { const f = t.found?.find(x => x.s === s), on = t.next === s && t.startedAt, w = t.cur?.s === s ? t.cur.wrong?.length : 0; return `<li class="${f ? 'ok' : on ? 'on' : ''}">${svg(P[s].leaf())}<span>${P[s].name}</span><small>${f ? (f.tries === 1 ? 'gleich gewusst' : f.tries + ' Versuche') : on ? (w ? `${w}-mal falsch` : 'sucht gerade') : 'offen'}</small></li>`; }).join('')}</ul></div></div>
${btn('sheet:card:' + t.code, 'QR-Karte zeigen', 'txtb', 'scan')}</div>`;
  },
  t_trip(ts, tr) {
    return `<section class="trip"><div class="box"><h2>${esc(tr.title)}</h2><dl><dt>Ort</dt><dd>${esc(tr.place)}</dd><dt>Datum</dt><dd>${tr.date ? new Date(tr.date + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'offen'}</dd><dt>Treffpunkt</dt><dd>${esc(tr.meet)}, ${esc(tr.end)} Uhr</dd><dt>Lehrkraft</dt><dd>${esc(tr.teacher)}</dd></dl><div class="row">${btn('edit', 'Bearbeiten', 'sec sm')}${btn('pdf', 'QR-Karten als PDF', 'sec sm', 'file')}${btn('signs', 'Pflanzen-Schilder als PDF', 'sec sm', 'file')}</div></div>
${this.netz()}<div class="box">${this.bars(this.hard(ts))}</div>
<div class="box"><h2>Datenschutz</h2><ul class="dot"><li>Gespeichert werden nur Vornamen, Anwesenheit, Antworten und der letzte Standort jedes Teams.</li><li>Fotos bleiben auf dem Gerät des Teams.</li><li>Beim Beenden werden Namen und Standorte gelöscht.</li></ul>${btn('sheet:end', 'Ausflug beenden und Daten löschen', 'redl')}${this.fixed ? '' : '<button class="lnk" data-a="home">Zur Startseite</button>'}<claude-share></claude-share></div></section>`;
  },

  /* ----- Vorbereitung ----- */
  setup() {
    const d = this.d, st = ['Ausflug', 'Pflanzen', 'Kinder', 'Teams', 'QR-Karten'], i = d.step, sizes = [...Array(d.nT)].map((_, n) => d.kids.filter(k => k.t === n + 1).length);
    const f = (k, l, ty = 'text', ph = '') => `<label class="fld" for="${this.id}-${k}"><span>${l}</span><input id="${this.id}-${k}" type="${ty}" data-in="${k}" value="${esc(d[k])}" placeholder="${ph}" autocomplete="off"></label>`;
    const geo = store.mode !== 'claude' && 'geolocation' in navigator;
    const body = [
      () => `<h1>Wohin geht es?</h1><div class="fields">${f('title', 'Klasse', 'text', 'z. B. Klasse 3b')}${f('teacher', 'Ihr Name, wie die Kinder ihn kennen', 'text', 'z. B. Frau Berger')}${f('place', 'Park oder Garten')}${f('date', 'Datum', 'date')}${f('meet', 'Treffpunkt', 'text', 'z. B. Bank am Eingang')}${f('end', 'Zurück am Treffpunkt um', 'time')}</div>`,
      () => `<h1>Welche Pflanzen suchen die Teams?</h1><p>Sechs passen gut in zwei Stunden. Achten Sie auf die Jahreszeit: Die Fragen klappen nur, wenn das Merkmal zu sehen ist.</p><div class="pl">${PLANTS.map(p => { const on = d.stations.includes(p.id); return `<div class="${on ? 'on' : ''}"><button aria-pressed="${on}" data-a="plant:${p.id}">${svg(p.leaf())}<span><b>${p.name}</b><small>${p.season}</small><em>${p.ask}</em></span><i>${on ? ic('check', 20) : ''}</i></button>${on && geo ? `<button class="lnk" data-a="geo:${p.id}">${ic('pin', 18)} ${d.geo?.[p.id] ? 'Standort gespeichert. Neu setzen' : 'Ich stehe davor: Standort merken'}</button>` : ''}</div>`; }).join('')}</div>`,
      () => `<h1>Wer kommt mit?</h1><p>Bitte nur Vornamen. Sie können auch eine ganze Liste einfügen.</p><form class="add" data-sub="kid"><label class="vh" for="${this.id}-kid">Vorname</label><input id="${this.id}-kid" placeholder="Vorname" autocomplete="off"><button class="b pri">${ic('plus')}<span>Hinzufügen</span></button></form><p class="cnt"><b>${d.kids.length}</b> ${d.kids.length === 1 ? 'Kind' : 'Kinder'}</p><div class="chips">${d.kids.map(k => `<span data-k="${k.id}">${esc(k.n)}<button aria-label="${esc(k.n)} entfernen" data-a="delkid:${k.id}">${ic('x', 18)}</button></span>`).join('')}</div>`,
      () => `<h1>Teams bilden</h1><p>${this.ui.pick ? `Tippen Sie auf das Team für <b>${esc(d.kids.find(k => k.id === this.ui.pick)?.n)}</b>.` : 'Tippen Sie auf ein Kind und dann auf das neue Team.'}</p><div class="row">${btn('nt:-1', 'Weniger Teams', 'sec sm')}${btn('nt:1', 'Mehr Teams', 'sec sm')}${btn('mix', 'Neu mischen', 'sec sm', 'move')}</div><div class="tg">${sizes.map((n, j) => `<div class="${this.ui.pick ? 'drop' : ''}" data-a="${this.ui.pick ? 'put:' + (j + 1) : 'noop'}"><h2>Team ${j + 1} <small class="${n < 3 || n > 5 ? 'warn' : ''}">${n} ${n === 1 ? 'Kind' : 'Kinder'}${n < 3 ? ', zu klein' : n > 5 ? ', zu groß' : ''}</small></h2>${d.kids.filter(k => k.t === j + 1).map(k => `<button class="${this.ui.pick === k.id ? 'on' : ''}" data-a="pick:${k.id}">${esc(k.n)}</button>`).join('')}</div>`).join('')}</div>`,
      () => `<h1>Karten drucken, fertig</h1><p>Jedes Team bekommt seine eigene Karte. Zum Einsteigen scannen die Kinder den Code.</p><div class="row">${btn('pdf', 'Alle Karten als PDF', 'pri', 'file')}${btn('signs', 'Pflanzen-Schilder als PDF', 'sec', 'file')}</div>${this.netz()}<div class="cards">${Object.values(store.teams).sort((a, b) => a.no - b.no).map(t => this.card(t)).join('')}</div>`,
    ][i]();
    return `<div class="setup" data-k="setup"><header><button class="rd" data-a="closeSetup" aria-label="Schließen">${ic('x')}</button><ol>${st.map((s, j) => `<li class="${j === i ? 'on' : j < i ? 'ok' : ''}"><i>${j < i ? ic('check', 16) : j + 1}</i><span>${s}</span></li>`).join('')}</ol></header><main data-k="s${i}">${body}</main><footer>${i ? btn('step:-1', 'Zurück', 'sec') : '<span></span>'}${btn('step:1', i === 4 ? 'Zur Übersicht' : 'Weiter', 'pri')}</footer></div>`;
  },
  netz() { if (!store.native) return ''; const u = store.native.hostUrl(); return `<div class="box netz"><h2>So verbinden sich die Teams</h2><p>${u ? 'Alle Handys brauchen dasselbe WLAN oder den Hotspot dieses Geräts. Dann die Safar-App öffnen und die Karte scannen.' : 'Kein WLAN. Schalten Sie WLAN oder den Hotspot dieses Geräts ein.'}</p>${u ? `<p>Ohne App, zum Beispiel auf dem iPhone, im Browser: <b>${esc(u)}</b></p>` : ''}<p>Lassen Sie Safar auf diesem Gerät während des Ausflugs geöffnet.</p></div>`; },
  card(t) { return `<div class="card"><b>Team ${t.no}</b>${qrSvg(qrText(t.code))}<code>${t.code}</code><small>${t.kids.map(k => esc(k.n)).join(', ')}</small></div>`; },
  a_noop() { },
  a_new() { const d = ls.get('draft'); this.d = d || { step: 0, title: '', teacher: '', place: 'Botanischer Garten München', date: this.today(), meet: '', end: '12:00', stations: PLANTS.slice(0, 6).map(p => p.id), geo: {}, kids: [], nT: 0 }; this.draw(); },
  today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  a_edit() { const t = store.trip, ts = Object.values(store.teams); this.d = { step: 0, title: t.title, teacher: t.teacher, place: t.place, date: t.date, meet: t.meet, end: t.end, stations: [...t.stations], geo: { ...t.geo }, nT: Math.max(...ts.map(x => x.no), 1), kids: ts.flatMap(x => x.kids.map(k => ({ ...k, t: x.no }))), edit: 1 }; this.draw(); },
  a_closeSetup() { if (!this.d.edit) ls.set('draft', this.d); this.d = null; this.ui.pick = null; this.draw(); },
  a_plant(id) { const s = this.d.stations; if (store.trip?.started && this.d.edit) return this.toast('Während des Ausflugs bleiben die Pflanzen gleich.'); this.d.stations = s.includes(id) ? s.filter(x => x !== id) : PLANTS.map(p => p.id).filter(x => s.includes(x) || x === id); this.keep(); },
  keep() { if (!this.d.edit) ls.set('draft', this.d); this.draw(); },
  a_geo(id) { this.toast('Standort wird gesucht …'); navigator.geolocation.getCurrentPosition(p => { if (!this.d) return; this.d.geo = { ...this.d.geo, [id]: [p.coords.latitude, p.coords.longitude] }; this.toast(`Gespeichert, auf etwa ${Math.round(p.coords.accuracy)} m genau.`); this.keep(); }, () => this.toast('Kein GPS. Erlauben Sie den Standort im Browser.'), { enableHighAccuracy: true, timeout: 15000 }); },
  a_kid() { const el = this.root.querySelector(`#${this.id}-kid`); this.addKids(el.value); el.value = ''; el.focus(); },
  addKids(s) { // nur Vornamen: Nachnamen fallen weg, ein Buchstabe zur Unterscheidung darf bleiben
    const n = s.split(/[,;\n\t]+/).map(x => x.trim().split(/\s+/)).filter(x => x[0]).map(([a, b]) => (a + (b && /^\p{L}\.?$/u.test(b) ? ' ' + b : '')).slice(0, 20)); const d = this.d;
    for (const x of n) if (d.kids.length < 40) d.kids.push({ id: 'k' + code6(), n: x, t: 0 }); if (/\S\s+\S{2,}/.test(s.split(/[,;\n]/)[0])) this.toast('Nachnamen haben wir weggelassen.'); this.keep();
  },
  a_delkid(id) { this.d.kids = this.d.kids.filter(k => k.id !== id); this.keep(); },
  assign(mix) { const d = this.d, k = mix ? [...d.kids].sort(() => Math.random() - .5) : d.kids; if (mix) k.forEach(x => x.t = 0); for (const x of k) if (!x.t || x.t > d.nT) { const c = [...Array(d.nT)].map((_, i) => d.kids.filter(y => y.t === i + 1).length); x.t = c.indexOf(Math.min(...c)) + 1; } },
  a_nt(v) { const d = this.d, n = d.nT + +v; if (n < 1 || n > 6) return this.toast(n > 6 ? 'Es gibt sechs Tiere, also höchstens sechs Teams.' : 'Mindestens ein Team.'); d.nT = n; this.assign(!d.edit); this.keep(); },
  a_mix() { this.assign(true); this.keep(); }, a_pick(id) { this.ui.pick = this.ui.pick === id ? null : id; this.draw(); }, a_put(n) { this.d.kids.find(k => k.id === this.ui.pick).t = +n; this.ui.pick = null; this.keep(); },
  a_step(v) {
    const d = this.d, i = d.step; if (+v < 0) { d.step--; return this.keep(); }
    if (i === 0) for (const [k, l] of [['title', 'die Klasse'], ['teacher', 'Ihren Namen'], ['place', 'den Ort'], ['meet', 'den Treffpunkt']]) if (!d[k].trim()) return this.toast(`Bitte tragen Sie noch ${l} ein.`);
    if (i === 1 && d.stations.length < 2) return this.toast('Bitte wählen Sie mindestens zwei Pflanzen.');
    if (i === 2) { if (d.kids.length < 3) return this.toast('Tragen Sie mindestens drei Kinder ein.'); if (!d.nT) d.nT = Math.min(6, Math.max(1, Math.round(d.kids.length / 4))); this.assign(); }
    if (i === 3) { if ([...Array(d.nT)].some((_, j) => !d.kids.some(k => k.t === j + 1))) return this.toast('Ein Team ist noch leer.'); this.commit(); }
    if (i === 4) { ls.set('draft', null); this.d = null; this.ui = { ...this.ui, tab: 'teams', team: null, sheet: null }; return this.draw(); }
    d.step++; this.keep();
  },
  commit() {
    const d = this.d, old = store.trip, base = { title: d.title.trim(), teacher: d.teacher.trim(), place: d.place.trim(), date: d.date, meet: d.meet.trim(), end: d.end, stations: d.stations, geo: d.geo || {} };
    old && !old.ended ? store.updTrip(base) : store.setTrip({ ...base, started: null, ended: null, demo: false });
    const ts = Object.values(store.teams);
    for (let n = 1; n <= d.nT; n++) {
      const kids = d.kids.filter(k => k.t === n).map(({ id, n }) => ({ id, n })), t = ts.find(x => x.no === n), order = stationOrder(d.stations, n - 1);
      if (t) store.updTeam(t.code, t.startedAt ? { kids } : { kids, order }); else store.setTeam(code6(), { no: n, kids, order, animal: null, here: {}, found: [], cur: { s: '', wrong: [] }, help: null, coming: 0, signal: null, signalOk: 0, at: '', qr: null, free: null, startedAt: null, movedAt: null, stage: 'new', pos: NODES.E, bat: null, sim: null });
    }
    ts.filter(t => t.no > d.nT).forEach(t => store.delTeam(t.code)); d.edit = 1; ls.set('draft', null);
  },

  /* ----- Aktionen ----- */
  a_tab(t) { this.ui.tab = t; this.ui.team = null; this.draw(); }, a_team(c) { this.ui.team = c || null; if (this.ui.tab !== 'map') this.ui.tab = 'teams'; this.draw(); },
  a_startTrip() { store.updTrip({ started: now() }); this.toast('Die Teams können jetzt loslaufen.'); },
  a_come(c) { store.updTeam(c, { coming: now() }); this.toast(store.teams[c].help ? 'Das Team sieht: Sie kommen.' : 'Notiert. Das Team hatte nicht gerufen.'); },
  a_free(c) { const t = this.teams().find(x => x.code === c); if (!t?.next) return; store.updTeam(c, { free: { s: t.next, t: now() }, qr: null }); this.toast(`Station freigegeben. Team ${t.no} macht mit der Frage weiter.`); },
  a_solved(c) { const t = store.teams[c]; store.updTeam(c, { help: null, coming: 0, movedAt: now(), ...(t.sim ? { sim: { st: 'walk', min: 0 } } : {}) }); },
  a_sig(a) { const [k, c] = a.split(':'), s = { k, t: now() }; (c ? [c] : Object.keys(store.teams)).forEach(x => store.updTeam(x, { signal: s, ...(store.teams[x].sim ? { signalOk: s.t, sim: { st: 'walk', min: 0 } } : {}) })); this.ui.sheet = null; this.toast(c ? 'Signal gesendet.' : 'Signal an alle Teams gesendet.'); },
  a_mv(a) { const [c, id, to] = a.split(':'); if (!to) { this.ui.sheet = `mv:${c}:${id}`; return this.draw(); } const A = store.teams[c], B = store.teams[to], k = A.kids.find(x => x.id === id), h = !!A.here?.[id]; if (A.kids.length < 2) return this.toast('Das Team braucht mindestens ein Kind.'); store.updTeam(to, { kids: [...B.kids, k], here: { [id]: h } }); store.updTeam(c, { kids: A.kids.filter(x => x.id !== id), here: { [id]: false } }); this.ui.sheet = null; this.toast(`${k.n} ist jetzt in Team ${B.no}.`); },
  a_end() { const r = this.hard(this.teams()); Object.keys(store.teams).forEach(c => store.delTeam(c)); store.setTrip({ ended: now(), result: r, title: store.trip.title, stations: store.trip.stations, teacher: '', place: '', meet: '', end: '', started: null, demo: false }); ls.set('draft', null); this.ui.sheet = null; this.draw(); },
  a_wipe() { store.push('trip', { del: 1 }); this.ui = { scr: 'welcome', tab: 'teams' }; this.draw(); },
  async a_pin() { const r = await store.loginPin(this.ui.pin || ''); this.ui.pin = ''; this.ui.pinErr = r === 'wait' ? 'Zu viele Versuche. Warten Sie eine Minute.' : r ? '' : 'Diese PIN stimmt nicht.'; this.draw(); },
  a_pdf() { return this.pdf('Safar-QR-Karten.pdf', cardsPdf(Object.values(store.teams).sort((a, b) => a.no - b.no).map(t => ({ kopf: 'Team ' + t.no, qr: qrText(t.code), code: t.code, z: ['Scannt den Code in der Safar-App.', 'Oder tippt die sechs Zeichen ein.'] })), store.trip.title)); },
  a_signs() { return this.pdf('Safar-Pflanzen-Schilder.pdf', cardsPdf(store.trip.stations.map(s => ({ kopf: P[s].name, qr: 'SAFAR:pflanze-' + s, code: '', z: ['Schild an der Pflanze befestigen.', 'Kinder scannen es mit der Safar-App.'] })), '')); },
  async pdf(name, data) { if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) return this.toast('Herunterladen geht hier nicht. Zeigen Sie die Karten am Bildschirm.'); try { await d.save({ filename: name, data: new Blob([data], { type: 'application/pdf' }) }); } catch { this.toast('Nicht gespeichert.'); } return; } if (store.native) { let b = ''; for (const x of data) b += String.fromCharCode(x); const w = store.native.savePdf(btoa(b), name); return this.toast(w ? 'Gespeichert unter ' + w + '.' : 'Speichern hat nicht geklappt.'); } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/pdf' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  a_demo() { demoTrip(); this.ui = { scr: 'welcome', tab: 'teams' }; this.draw(); },
  tSheet(s) {
    const [n, c, id] = s.split(':'), t = store.teams[c];
    if (n === 'sig') return `<h2>${t ? `Signal an Team ${t.no}` : 'Signal an alle Teams'}</h2><p>Die Kinder sehen die Nachricht groß auf dem Bildschirm.</p>${Object.entries(SIGNALS).map(([k, v]) => btn(`sig:${k}${t ? ':' + c : ''}`, v[0], 'sec', { meet: 'pin', wait: 'hand', time: 'bell' }[k])).join('')}${btn('close', 'Abbrechen', 'txtb')}`;
    if (n === 'mv' && t) { const k = t.kids.find(x => x.id === id); return k ? `<h2>${esc(k.n)} kommt in …</h2><div class="opt">${Object.values(store.teams).filter(x => x.code !== c).sort((a, b) => a.no - b.no).map(x => `<button data-a="mv:${c}:${id}:${x.code}">${face(x.animal)}<span><b>Team ${x.no}</b>${x.kids.length} Kinder</span></button>`).join('')}</div>${btn('sheet:mv:' + c, 'Anderes Kind', 'txtb')}` : `<h2>Wen möchten Sie umsetzen?</h2><div class="opt">${t.kids.map(k => `<button data-a="mv:${c}:${k.id}"><span><b>${esc(k.n)}</b></span></button>`).join('')}</div>${btn('close', 'Abbrechen', 'txtb')}`; }
    if (n === 'card' && t) return `<h2>Karte von Team ${t.no}</h2>${this.card(t)}${btn('close', 'Schließen', 'pri')}`;
    if (n === 'end') return `<h2>Ausflug wirklich beenden?</h2><p>Namen, Teams und Standorte werden endgültig gelöscht. Die Alben auf den Geräten schließen sich. Sind alle Kinder wieder da?</p>${btn('end', 'Beenden und löschen', 'red')}${btn('close', 'Noch nicht', 'sec')}`;
    return '';
  },
  sheet(s) { return this.role === 'kid' ? this.kidSheet(s) : this.tSheet(s); },
};
Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(teacherProto));

/* QR-Karten */
const qrText = c => (store.native ? store.native.hostUrl() || 'safar:' : store.mode === 'server' ? location.origin + location.pathname : window.SAFAR_URL || 'safar:') + '#team-' + c;
const qrM = s => { const q = qrcode(0, 'M'); q.addData(s); q.make(); return q; };
const qrSvg = s => { const q = qrM(s), n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR-Code"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#1D2A12" shape-rendering="crispEdges"/></svg>`; };
function cardsPdf(ts, title) { // A4, vier Karten je Seite
  const txt = s => { let o = ''; for (const ch of s) { const c = ch.charCodeAt(0); o += c < 256 ? ('()\\'.includes(ch) ? '\\' + ch : ch) : ch.normalize('NFD')[0].charCodeAt(0) < 256 ? ch.normalize('NFD')[0] : '?'; } return o; };
  const pages = []; for (let i = 0; i < ts.length; i += 4) pages.push(ts.slice(i, i + 4).map((t, j) => {
    const X = 28 + (j % 2) * 274, Y = 842 - 34 - 380 - (j > 1 ? 392 : 0), q = qrM(t.qr), n = q.getModuleCount(), u = 188 / n; let s = `0.75 0.72 0.65 RG 0.8 w [4 4] 0 d ${X} ${Y} 264 380 re S [] 0 d 0.243 0.431 0.141 rg ${X} ${Y + 312} 264 68 re f 1 1 1 rg BT /B ${t.kopf.length > 9 ? 27 : 34} Tf ${X + 20} ${Y + 334} Td (${txt(t.kopf)}) Tj ET BT /R 12 Tf ${X + 158} ${Y + 338} Td (${txt(title).slice(0, 22)}) Tj ET 0.11 0.16 0.07 rg\n`;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) s += `${(X + 38 + x * u).toFixed(2)} ${(Y + 298 - (y + 1) * u).toFixed(2)} ${(u + .1).toFixed(2)} ${(u + .1).toFixed(2)} re\n`;
    return s + `f BT /B 24 Tf ${X + 82} ${Y + 72} Td (${t.code}) Tj ET BT /R 12 Tf ${X + 38} ${Y + 46} Td (${txt(t.z[0])}) Tj ET BT /R 12 Tf ${X + 38} ${Y + 28} Td (${txt(t.z[1])}) Tj ET\n`;
  }).join(''));
  const o = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'];
  pages.forEach((p, i) => o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</R 3 0 R/B 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${p.length}>>stream\n${p}\nendstream`));
  let s = '%PDF-1.4\n'; const off = o.map((x, i) => { const a = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return a; }), x = s.length; s += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${off.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

/* Beispiel-Ausflug mit erfundenen Namen */
function demoTrip() {
  const st = PLANTS.slice(0, 6).map(p => p.id), t0 = now(), N = ['Mia,Emil,Lina,Can', 'Ben,Ayla,Noah,Frieda', 'Leni,Tarek,Paul,Ida', 'Jonas,Sofia,Milo,Zoe', 'Ella,Luis,Amira,Theo', 'Oskar,Nele,Yusuf,Clara'], d = new Date();
  Object.keys(store.teams).forEach(c => store.delTeam(c));
  store.setTrip({ title: 'Klasse 3b', teacher: 'Frau Berger', place: 'Botanischer Garten (Beispiel)', date: App.prototype.today(), meet: 'Bank am Eingang', end: '12:00', stations: st, geo: {}, started: t0, ended: null, demo: true });
  const S = [['hase', 2, 'walk', [1, 1], 82], [null, 0, 'wait', [], null], ['frosch', 2, 'help', [1, 3], 64], ['eule', 3, 'stop', [2, 1, 3], 17], ['biene', 6, 'done', [1, 2, 1, 2, 1, 1], 71], ['igel', 4, 'walk', [1, 1, 3, 2], 58]];
  S.forEach(([animal, n, s, tr, bat], i) => {
    const order = stationOrder(st, i), kids = N[i].split(',').map((n, j) => ({ id: `k${i}${j}`, n })), found = order.slice(0, n).map((s, j) => ({ s, tries: tr[j] })), nx = P[order[n]];
    store.setTeam(code6(), { no: i + 1, kids, order, animal, here: animal ? Object.fromEntries(kids.filter((_, j) => !(i === 3 && j === 2)).map(k => [k.id, true])) : {}, found, cur: { s: '', wrong: [] }, help: s === 'help' ? { t: t0 - 120000 } : null, coming: 0, signal: null, signalOk: 0, at: '', qr: null, free: null, startedAt: animal ? t0 - 3e6 : null, movedAt: animal ? t0 : null, stage: s === 'wait' ? 'new' : s === 'done' ? 'done' : 'walk', pos: s === 'help' ? [276, 214] : s === 'stop' ? [130, 158] : s === 'done' ? [214, 456] : nx ? [nx.x, nx.y] : NODES.E, bat, sim: animal ? { st: s === 'stop' ? 'stop' : 'walk', min: s === 'stop' ? 7 : 0 } : null });
  });
}
