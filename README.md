# Safar: Pflanzen-Safari für Schulklassen

[![Tests](https://github.com/alikianrad81ak-spec/safar/actions/workflows/safar.yml/badge.svg)](https://github.com/alikianrad81ak-spec/safar/actions/workflows/safar.yml)

Mit Safar entdecken Kinder der Klassen 3 und 4 beim Ausflug echte Pflanzen. Jedes Team folgt der Karte, sucht die Pflanze, scannt den QR-Code am Schild und beantwortet eine Frage, für die man genau hinschauen muss. Die Lehrkraft sieht alle Teams live auf dem Tablet und kann jederzeit helfen.

**[App im Browser öffnen](https://alikianrad81ak-spec.github.io/safar/)**

![Handy der Kinder und Tablet der Lehrkraft nebeneinander](bilder/uebersicht.png)

## So läuft eine Mission

| Karte | Ganz nah | Gefunden | Frage | Belohnung |
|---|---|---|---|---|
| ![Karte mit Weg und Entfernung](bilder/karte.png) | ![Bild der gesuchten Pflanze](bilder/nah.png) | ![Name der Pflanze und eine Tatsache](bilder/gefunden.png) | ![Beobachtungsfrage mit drei Antworten](bilder/frage.png) | ![Neues Blatt im Album](bilder/album.png) |

- Die Ankunft zählt erst mit dem QR-Code am Schild. GPS hilft nur beim Finden.
- Eine falsche Antwort kostet nichts: Kompi gibt einen Tipp, und das Team versucht es noch mal.
- Ist ein Schild kaputt, meldet das Team es mit einem Tipp. Die Lehrkraft gibt die Station frei.

## Ausprobieren

1. [App öffnen](https://alikianrad81ak-spec.github.io/safar/) und auf **Testmodus** tippen.
2. Unter „Alle Seiten“ jede Seite direkt ansehen oder mit ← und → blättern.
3. Am Computer zeigt „Handy + Tablet“ beide Apps nebeneinander, live verbunden.

Der [Test-QR](bilder/test-qr.png) gilt im Testmodus und im Beispiel-Ausflug als Team-Karte und an jeder Pflanze.

Die Fassung im Browser speichert nur auf dem eigenen Gerät. Damit mehrere Geräte zusammenspielen, braucht es den Server oder die Android-App.

## Mit mehreren Geräten

**Server** (Node 18 oder neuer, keine weiteren Pakete):

    SAFAR_PIN=eine-lange-pin node server.mjs

Dann http://localhost:8080 öffnen. Handys geben Kamera und GPS nur über HTTPS frei.

**Android:** [`android/Safar.apk`](android/Safar.apk) installieren. Das Gerät der Lehrkraft ist selbst der Server, die Teams sind im selben WLAN oder Hotspot. Die Installation auf einem echten Gerät ist noch nicht getestet.

## Vor einem echten Ausflug

- Die Gartenkarte ist erfunden. Karte, Lage und Suchtipps stehen in `app/data.js`.
- Die Lehrkraft geht einmal durch den Garten und speichert bei jeder Pflanze den Standort.
- Schilder drucken: „Ausflug“ → „Pflanzen-Schilder als PDF“.
- Die Pflanzenbilder sind Zeichnungen. Echte Fotos nach `app/fotos/` legen und in `app/data.js` eintragen: `foto: 'fotos/eiche.jpg'`.
- Einwilligung der Eltern und Freigabe der Schule klären.

## Datenschutz

Gespeichert werden Vornamen, Anwesenheit, Antworten und der letzte Standort jedes Teams. Fotos bleiben auf dem Gerät. „Ausflug beenden“ löscht Namen, Teams und Standorte. Alle Namen im Beispiel sind erfunden.

## Tests

Bei jeder Änderung prüft GitHub die App im echten Browser und veröffentlicht sie nur, wenn alles klappt: richtiger, falscher und kaputter QR-Code, richtige und falsche Antwort, alle Seiten auf Handy, Tablet und Computer, Kamera, GPS und zwei Geräte am Server.

    pip install -r tests/requirements.txt && playwright install chromium
    python tests/test_safar.py

## Aufbau

| Pfad | Inhalt |
|---|---|
| `app/` | Die App: HTML, CSS und JavaScript ohne Framework |
| `app/kids.js`, `app/teacher.js` | App der Teams, App der Lehrkraft |
| `app/data.js` | Pflanzen, Fragen, Zeichnungen, Karte |
| `app/store.js` | Speichern und Abgleich zwischen Geräten |
| `app/test.js` | Testmodus |
| `server.mjs` | Server für mehrere Geräte |
| `android/` | Android-App, `build.sh` baut sie |
| `tests/` | Automatische Tests |

## Team

Hochschulprojekt an der Hochschule Düsseldorf

- Ali Kianrad (Teamleitung, UI/UX)
- Fatemeh Naghipour
- Mohammad Amin Salmanpour
- Mehrnoush Allafi Marand

Fremde Bestandteile: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), [jsQR](https://github.com/cozmo/jsQR) (Apache 2.0), Schrift [Nunito](https://github.com/googlefonts/nunito) (OFL 1.1).
