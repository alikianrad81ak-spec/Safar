// Start: auf Handy und Tablet füllt die App den Bildschirm, am Computer gibt es eine Vorführansicht
window.SAFAR_URL = location.origin + location.pathname;
{
  const stage = document.getElementById('stage'), bar = document.getElementById('bar'), desk = document.getElementById('desk'), big = matchMedia('(pointer:fine) and (min-width:1100px) and (min-height:560px)');
  const SZ = { phone: [393, 852], tab: [1180, 820], tabp: [820, 1180] }; let view = ls.get('view', 'both'), swap = ls.get('swap', false), devs = [];
  const shown = () => big.matches ? view : 'full';
  const lay = () => { // Geräte maßstäblich einpassen
    if (shown() === 'full') return; const W = desk.clientWidth, H = desk.clientHeight, gap = 34, s = devs.map(d => SZ[d.k]), pad = d => d.k === 'phone' ? 24 : 36; const tw = devs.reduce((a, d, i) => a + s[i][0] + pad(d), 0) , th = Math.max(...devs.map((d, i) => s[i][1] + pad(d)));
    const k = Math.min(1, (W - 48 - gap * (devs.length - 1)) / tw, (H - 36) / th); let x = (W - tw * k - gap * (devs.length - 1)) / 2;
    devs.forEach((d, i) => { const [w, h] = s[i], p = pad(d); Object.assign(d.el.style, { width: w + p + 'px', height: h + p + 'px', transform: `translate(${x}px,${(H - (h + p) * k) / 2}px) scale(${k})` }); x += (w + p) * k + gap; });
  };
  const build = () => {
    while (APPS.length) APPS[0].destroy(); const v = shown(); desk.innerHTML = ''; stage.className = (big.matches ? 'show ' : '') + (SafarTest.on ? 'testing ' : '') + (v === 'full' ? '' : 'framed');
    const set = v === 'both' ? [['phone', 'phone', swap ? 'teacher' : 'kid'], ['tab', 'tab', swap ? 'kid' : 'teacher']] : v === 'full' ? [['full', 'main', null]] : [[v, 'main', null]];
    devs = set.map(([k, id, role]) => { const el = document.createElement('div'); el.className = 'dev ' + (k.startsWith('tab') ? 'tab' : k); const r = document.createElement('div'); el.append(r); desk.append(el); new App(r, id, role); return { k, el }; });
    bar.innerHTML = `<b>Safar</b>${[['both', 'Handy + Tablet'], ['phone', 'Handy'], ['tab', 'Tablet quer'], ['tabp', 'Tablet hoch'], ['full', 'Vollbild']].map(([k, n]) => `<button class="${view === k ? 'on' : ''}" aria-pressed="${view === k}" data-v="${k}">${n}</button>`).join('')}<span class="sp"></span>${v === 'both' ? '<button data-v="swap">Rollen tauschen</button>' : ''}<button data-v="test" class="${SafarTest.on ? 'on' : ''}" aria-pressed="${SafarTest.on}">Testmodus</button>`; SafarTest.draw(); lay();
  };
  bar.addEventListener('click', e => { const v = e.target.dataset.v; if (!v) return; if (v === 'test') return SafarTest.toggle(); if (v === 'swap') ls.set('swap', swap = !swap); else ls.set('view', view = v); build(); });
  window.SafarBuild = build; for (const id of ['test', 'seiten']) document.getElementById(id).addEventListener('click', e => SafarTest.click(e));
  big.addEventListener('change', build); const ro = new ResizeObserver(lay); ro.observe(desk);
  const link = () => { const m = location.hash.match(/^#team-([A-Z0-9]{6})$/i); if (!m) return; const c = m[1].toUpperCase(), go = () => { const a = APPS.find(a => a.fixed !== 'teacher'); if (!a || !store.ready) return; un(); a.role = 'kid'; ls.set('role-' + a.id, 'kid'); a.ui.scr = 'scan'; a.login(c); history.replaceState(null, '', location.pathname); }; const un = store.sub(go); go(); };
  build(); store.boot(); link(); addEventListener('hashchange', link);
  // Installierbar nur außerhalb von Claude: Manifest und Offline-Start
  if (!window.claude && !window.SafarNative) document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest">');
  if (!window.claude && !window.SafarNative && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
