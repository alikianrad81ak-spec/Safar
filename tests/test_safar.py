"""Prüft die App im echten Browser: Mission, Freigabe durch die Lehrkraft, alle Seiten, Kamera, GPS.

    pip install -r tests/requirements.txt && playwright install chromium
    python tests/test_safar.py

Mit CHROME=/pfad/zu/chrome lässt sich ein vorhandener Browser benutzen. Der Kamera-Test braucht ffmpeg.
"""
import os, pathlib, shutil, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'tests' / 'ergebnis'
WEB, SRV = 'http://localhost:8123/', 'http://localhost:8131/'
failed, js_errors = [], []


def check(name, ok):
    print(('✓ ' if ok else '✗ ') + name, flush=True)
    if not ok:
        failed.append(name)


def watch(page):
    page.set_default_timeout(15000)
    page.on('pageerror', lambda e: js_errors.append(str(e)))
    return page


def tap(root, *labels):
    for label in labels:
        root.get_by_text(label, exact=True).click()


def onboarding(kid):
    tap(kid, 'Los geht’s')
    kid.locator('.lnk').click()                 # Beispiel-Karte statt Scannen
    kid.locator('.kn').first.click()
    tap(kid, 'Weiter')
    kid.locator('.ani button:enabled').first.click()
    tap(kid, 'Weiter')


def mission(browser):
    """Handy und Tablet nebeneinander: der ganze Ablauf mit allen Abzweigungen."""
    page = watch(browser.new_page(viewport={'width': 1440, 'height': 860}))
    page.goto(WEB)
    page.click('text=Beispiel-Ausflug laden')
    kid, teacher = page.locator('.dev.phone'), page.locator('.dev.tab')
    onboarding(kid)
    check('So funktioniert’s nennt Karte und QR-Code', kid.get_by_text('Folgt der Karte und scannt den QR-Code.').count() == 1)
    tap(kid, 'Verstanden', 'Das machen wir!', 'Los zur ersten Pflanze')
    check('Karte: Stieleiche ist Pflanze 1 von 6', kid.get_by_text('Pflanze 1 von 6').count() == 1 and 'Stieleiche' in kid.locator('h1').inner_text())

    tap(kid, 'Losgehen (Probelauf)')
    kid.get_by_text('Ihr seid ganz nah!').wait_for(timeout=40000)
    check('Nah dran: Bild der Pflanze statt Pfeil', kid.locator('.foto').count() == 1 and kid.locator('.cmp').count() == 0)

    tap(kid, 'Gefunden! QR scannen', 'Falsches Schild scannen')
    check('Falscher QR-Code wird erkannt', kid.get_by_text('Das ist eine andere Pflanze.').count() == 1)
    tap(kid, 'Nochmal scannen', 'Richtiges Schild scannen')
    check('Richtiger QR-Code: Pflanze gefunden', kid.get_by_text('Eine Eiche kann über 500 Jahre alt werden.').count() == 1)

    tap(kid, 'Zur Frage', 'Mit spitzen Zacken')
    check('Falsche Antwort: Tipp von Kompi', kid.get_by_text('Schaut euch den Blattrand ganz genau an!').count() == 1)
    tap(kid, 'Mit runden Bögen')
    check('Richtige Antwort: 1 von 6 im Album', kid.get_by_text('1 von 6').count() == 1)
    tap(kid, 'Weiter')

    kid.locator('footer .pri').click()
    tap(kid, 'Wir finden es nicht', 'Wir stehen doch davor', 'Gefunden! QR scannen', 'QR kaputt? Lehrerin rufen')
    teacher.locator('nav >> text=Meldungen').click()
    alert = teacher.locator('article', has_text='QR-Code defekt · Team Füchse · Station 2')
    # Der Name hängt vom gewählten Tier ab
    alert = alert if alert.count() else teacher.locator('article', has_text='QR-Code defekt')
    check('QR kaputt: Lehrkraft bekommt eine Meldung', alert.count() == 1)
    alert.get_by_text('Station freigeben').click()
    kid.get_by_text('gefunden!').wait_for()
    check('Station freigeben: Team ist sofort bei „Gefunden“', True)
    page.close()


def all_pages(browser):
    """Testmodus: jede Seite öffnen, in drei Größen."""
    wide = """() => [...document.querySelectorAll('.app')].some(a => { const r = a.getBoundingClientRect().right;
        return [...a.querySelectorAll('*')].some(e => !e.closest('svg') && e.getBoundingClientRect().width && e.getBoundingClientRect().right > r + 2) })"""
    for name, w, h, touch in (('Computer', 1440, 860, False), ('Handy', 393, 852, True), ('Tablet', 1180, 820, True)):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
        page = watch(ctx.new_page())
        page.goto(WEB)
        page.click('.start >> text=Testmodus' if touch else '#bar >> text=Testmodus')
        page.wait_for_selector('#test b')
        count, bad = page.evaluate('SEITEN.length'), []
        for _ in range(count):
            page.wait_for_timeout(60)
            if page.evaluate(wide):
                bad.append(page.inner_text('#test b'))
            page.click('#test [data-t=next]')
        check(f'{name}: alle {count} Seiten passen{" außer " + ", ".join(bad) if bad else ""}', not bad)
        ctx.close()


def camera(pw, launch):
    """Echte Kamera-Erkennung mit einem Bild als Kamerasignal."""
    if not shutil.which('ffmpeg'):
        return print('– Kamera übersprungen: ffmpeg fehlt')
    for code, want in (('SAFAR:pflanze-kiefer', 'Das ist eine andere Pflanze.'), ('SAFAR:pflanze-eiche', 'Eine Eiche kann'), ('SAFAR:test', 'Eine Eiche kann')):
        tmp = pathlib.Path(tempfile.mkdtemp())
        b = pw.chromium.launch(**launch)
        p = b.new_page(viewport={'width': 640, 'height': 480})
        p.goto(WEB)
        p.evaluate("""c => { document.body.innerHTML = '<div style="background:#cbb;height:480px;display:grid;place-items:center"><div style="width:300px;transform:rotate(8deg)">' + qrSvg(c) + '</div></div>' }""", code)
        p.screenshot(path=tmp / 'qr.png')
        b.close()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-i', tmp / 'qr.png', '-t', '1', '-r', '10', '-pix_fmt', 'yuvj420p', '-q:v', '2', tmp / 'qr.mjpeg'], check=True)
        b = pw.chromium.launch(**launch, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-video-capture={tmp / "qr.mjpeg"}'])
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, has_touch=True, is_mobile=True, permissions=['camera'])
        kid = watch(ctx.new_page())
        kid.goto(WEB)
        kid.wait_for_selector('.start')
        kid.evaluate('demoTrip()')
        kid.click('text=Wir sind ein Team')
        onboarding(kid)
        tap(kid, 'Verstanden', 'Das machen wir!', 'Los zur ersten Pflanze', 'Wir finden es nicht', 'Wir stehen doch davor', 'Gefunden! QR scannen')
        try:
            kid.get_by_text(want).first.wait_for(timeout=20000)
            check(f'Kamera liest {code}', True)
        except Exception:
            check(f'Kamera liest {code}', False)
        b.close()


def real_trip(browser):
    """Zwei Geräte am eigenen Server, mit GPS."""
    pin, data = 'nur-fuer-tests', pathlib.Path(tempfile.mkdtemp()) / 'daten.json'
    srv = subprocess.Popen(['node', ROOT / 'server.mjs'], env={**os.environ, 'SAFAR_PIN': pin, 'PORT': '8131', 'SAFAR_DATA': str(data)}, stdout=subprocess.DEVNULL)
    try:
        wait_for(SRV + 'api/ping')
        t = watch(browser.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True, is_mobile=True).new_page())
        t.goto(SRV)
        t.click('text=Ich bin Lehrkraft')
        t.fill('input[type=password]', pin)
        t.click('text=Öffnen')
        t.click('text=Beispiel-Ausflug laden')
        t.wait_for_timeout(1500)
        t.evaluate("store.updTrip({ demo: false, geo: { eiche: [48.1633, 11.5005] } })")
        code = t.evaluate('Object.values(store.teams).find(t => t.no == 2).code')
        at = lambda m: {'latitude': 48.1633 + m / 111320, 'longitude': 11.5005, 'accuracy': 5}
        ctx = browser.new_context(viewport={'width': 393, 'height': 852}, has_touch=True, is_mobile=True, permissions=['geolocation'], geolocation=at(80))
        kid = watch(ctx.new_page())
        kid.goto(SRV + '#team-' + code)
        kid.locator('.kn').first.click()
        tap(kid, 'Weiter')
        kid.locator('.ani button:enabled').first.click()
        tap(kid, 'Weiter', 'Verstanden', 'Das machen wir!', 'Los zur ersten Pflanze')
        kid.get_by_text('noch 80 m').wait_for()
        ctx.set_geolocation(at(17))
        kid.wait_for_timeout(1200)
        far = kid.locator('.near').count() == 0
        ctx.set_geolocation(at(13))
        kid.wait_for_selector('.near')
        check('GPS: Bild erst ab 15 m, keine Ankunft ohne QR-Code', far and kid.locator('.found').count() == 0)
        tap(kid, 'Gefunden! QR scannen')
        check('Echter Ausflug: keine Knöpfe zum Ausprobieren', kid.locator('.probe').count() == 0)
        tap(kid, 'QR kaputt? Lehrerin rufen')
        t.click('nav >> text=Meldungen')
        t.locator('article', has_text='QR-Code defekt').get_by_text('Station freigeben').click()
        kid.wait_for_selector('.found')
        check('Zwei Geräte: Freigabe kommt beim Team an', True)
    finally:
        srv.terminate()


def wait_for(url):
    for _ in range(50):
        try:
            return urllib.request.urlopen(url, timeout=1)
        except OSError:
            time.sleep(.2)
    raise SystemExit('Nicht erreichbar: ' + url)


def main():
    web = subprocess.Popen([sys.executable, '-m', 'http.server', '8123', '-d', ROOT / 'app'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    launch = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}
    try:
        wait_for(WEB)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(**launch)
            for step in (mission, all_pages, real_trip):
                try:
                    step(browser)
                except Exception as e:
                    check(f'{step.__name__} abgebrochen: {str(e)[:300]}', False)
                    SHOTS.mkdir(exist_ok=True)
                    for i, p in enumerate(q for c in browser.contexts for q in c.pages):
                        p.screenshot(path=SHOTS / f'{step.__name__}-{i}.png')
            browser.close()
            camera(pw, launch)
    finally:
        web.terminate()
    check('Keine JavaScript-Fehler' + (': ' + '; '.join(js_errors[:3]) if js_errors else ''), not js_errors)
    print(f'\n{len(failed)} Fehler' if failed else '\nAlles in Ordnung')
    sys.exit(bool(failed))


if __name__ == '__main__':
    main()
