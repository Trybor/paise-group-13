# KeyDuel – Tipptrainer mit Multiplayer

> Arbeitstitel · PAISE-Gruppe 13

## Idee

Ein Tipptrainer im Browser: vorgegebene Wörter in einer festen Zeit nachtippen und danach Tempo und Genauigkeit sehen. Zusätzlich können Freunde über einen Link einer Lobby beitreten und **live gegeneinander dieselben Wörter tippen**. Dafür braucht es keinen Account, nur einen Namen.

## Problem

Wer eine neue Tastatur kauft, tippt anfangs langsamer und macht mehr Fehler. Zum Eingewöhnen braucht man eine Übung, die sofort ohne Anmeldung startet, messbares Feedback gibt und motiviert. Bestehende Tipptrainer sind meist Einzelspieler-Tools oder verlangen für Multiplayer einen Account.

## Zielgruppe

- **Käufer:innen einer neuen Tastatur:** wollen schnell üben und ihren Fortschritt sehen.
- **Gamer / Freundesgruppen:** wollen sich spontan miteinander messen.

## Ziel

Eine im Semester umsetzbare Web-App, mit der man
1. alleine einen Tipptest machen und das Ergebnis sehen kann und
2. per Einladungslink mit anderen gleichzeitig tippen und die Ergebnisse vergleichen kann.

## Funktionen (MVP)

| Funktion | Story |
|---|---|
| Tipptest direkt auf der Startseite, ohne Anmeldung, 30 s, Timer ab dem ersten Zeichen | US-01 |
| Live-Markierung richtiger und falscher Zeichen, Backspace im aktuellen Wort | US-02 |
| Ergebnis mit WPM, CPM, Genauigkeit, richtigen und falschen Zeichen | US-03 |
| Lobby mit Namen erstellen, Einladungslink kopieren, per Link beitreten (max. 8 Personen) | US-04 |
| Host startet die Runde (ab 2 Personen), 3-2-1-Countdown, alle tippen dieselben Wörter, Rangliste nach WPM, weitere Runden | US-05 |

Der Einzelspieler funktioniert auch ohne Server. Für den Multiplayer müssen Server und Client laufen. Standardeinstellungen: Englisch, die 200 häufigsten Wörter, 30 s. Was noch geprüft werden muss, steht in [docs/implementation.md](docs/implementation.md) unter „Stand“.

## Setup

### Voraussetzungen

- [Node.js](https://nodejs.org/) **22 oder neuer** (siehe `.nvmrc`) mit npm
- Git

### Installation

```bash
git clone https://github.com/Trybor/paise-group-13.git
cd paise-group-13
npm ci
```

`npm ci` installiert die Abhängigkeiten aller drei Pakete (`shared`, `server`, `client`) genau in den Versionen aus `package-lock.json`.

### Konfiguration

Die Konfiguration kommt aus `.env`-Dateien. Diese werden nicht committet, die Vorlagen schon:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

| Datei | Variable | Standard | Bedeutung |
|---|---|---|---|
| `server/.env` | `PORT` | `3000` | Port des Servers |
| `server/.env` | `CLIENT_ORIGIN` | `http://localhost:5173` | Adresse des Frontends, ohne `/` am Ende (wird exakt verglichen). Nur von dort sind `/health` (CORS) und WebSocket-Verbindungen erlaubt |
| `client/.env` | `VITE_SERVER_URL` | `http://localhost:3000` | Adresse des Servers |

Ohne `.env` gelten die Standardwerte, lokal funktioniert also alles auch ohne Kopieren.

### Starten (zwei Terminals)

**Terminal 1 – Server**
```bash
npm run dev:server
```
Erwartete Ausgabe: `KeyDuel-Server auf Port 3000 (max. 8 pro Lobby)`. Der Hinweis `.env not found` ist harmlos, dann gelten die Standardwerte.

**Terminal 2 – Client**
```bash
npm run dev:client
```
Danach im Browser `http://localhost:5173` öffnen.

Beenden mit `Strg+C` im jeweiligen Terminal.

### Automatisch prüfen

| Befehl | Zweck | Erwartetes Ergebnis |
|---|---|---|
| `npm test` | Unit- und Integrationstests (Vitest) aller Pakete. Der Server-Test startet einen echten Server auf einem freien Port (ca. 4 s) | alle Tests `passed` |
| `npm run coverage` | alle Tests mit Testabdeckung, Bericht auch in `coverage/index.html` | alle Tests `passed`, Tabelle je Datei |
| `npm run mutation` | Mini-Mutationstest: 17 eingebaute Fehler, die Tests müssen jeden finden (ca. 3 min) | `Mutation Score: 17/17 = 100 %` |
| `npm run typecheck` | TypeScript-Prüfung aller Pakete | keine Fehlermeldung |
| `npm run lint` | Linter (oxlint) für den Client | keine Fehler |
| `npm run build` | Produktions-Build des Clients | Dateien in `client/dist` |
| `npm audit` | bekannte Sicherheitslücken in Abhängigkeiten | `found 0 vulnerabilities` |

### Manuell prüfen

**1. Server** (läuft in Terminal 1, Befehle in einem weiteren Terminal):

```bash
curl http://localhost:3000/health
# {"status":"ok"}

curl -i http://localhost:3000/foo
# HTTP/1.1 404 Not Found

curl -i -H "Origin: http://localhost:5173" http://localhost:3000/health
# enthält: Access-Control-Allow-Origin: http://localhost:5173
```

Unter Windows in PowerShell `curl.exe` statt `curl` schreiben, weil `curl` dort ein Alias für `Invoke-WebRequest` ist.

**2. Client im Browser** (Server und Client laufen):

| Schritt | Erwartet |
|---|---|
| `http://localhost:5173` öffnen | Überschrift „KeyDuel“, Tipptest mit „30 s“, darunter „Server: ok“ |
| Server mit `Strg+C` stoppen, Seite neu laden | „Server nicht erreichbar (Einzelspieler geht trotzdem)“, der Tipptest funktioniert weiter |

**3. Einzelspieler** (nur der Client muss laufen; US-01–03):

| Schritt | Erwartet |
|---|---|
| Seite öffnen, nichts anklicken, lostippen | Eingabe kommt sofort an (Fokus liegt im Test), Timer zählt ab dem ersten Zeichen von 30 s herunter |
| Ein falsches Zeichen tippen | Zeichen rot **und** wellig unterstrichen |
| Backspace | Löscht im aktuellen Wort. Am Wortanfang passiert nichts (zurück ins vorige Wort geht nicht) |
| Leertaste | Springt zum nächsten Wort, das aktuelle Wort ist blau unterstrichen |
| 30 s abwarten | Ergebnis mit WPM, CPM, Genauigkeit, richtigen und falschen Zeichen. Weitere Tasten ändern nichts |
| „Neuer Test“ (oder `Esc` während des Tests) | Neue Wörter, Timer wieder 30 s |

**Werte nachrechnen:** Die ersten drei Wörter tippen, davon im ersten Wort einen falschen Buchstaben tippen und mit Backspace korrigieren, dann 30 s warten. Beispiel mit `help most when`: 14 richtige Zeichen (12 Buchstaben + 2 Leerzeichen), 0 falsche, 15 Anschläge, davon 1 Fehler. Erwartet: CPM = 14 / 0,5 = 28, WPM = 28 / 5 ≈ 6, Genauigkeit = 14 / 15 ≈ 93,3 %. Die Formeln stehen in [docs/requirements.md](docs/requirements.md), automatisch geprüft werden sie mit den Testfällen aus NFR-05 (`npm test`).

Laut MVP gilt das für Chrome, Firefox und Edge.

**4. Multiplayer** (Server und Client laufen; US-04–05; entspricht der Abnahme-Demo aus [docs/mvp.md](docs/mvp.md)):

Für zwei Personen auf einem Rechner zwei **getrennte Fenster** verwenden, z. B. ein normales und ein privates Fenster oder zwei Browser. Ein dupliziertes Tab übernimmt die Sitzung des ersten.

| Schritt | Erwartet |
|---|---|
| Fenster A: unter „Mit Freunden spielen“ Namen `Anna` eingeben, „Lobby erstellen“ | Adresse wird `/lobby/XXXXXX`, Einladungslink und Mitgliederliste mit „Anna Host du“ |
| „Link kopieren“, Link in Fenster B öffnen | „Lobby XXXXXX beitreten“ mit Namensfeld |
| Fenster B: ohne Namen „Beitreten“ | „Der Name muss 1–20 Zeichen lang sein.“ |
| Fenster B: Namen `Ben` eingeben, „Beitreten“ | Beide Fenster zeigen Anna und Ben. Nur bei Anna gibt es „Runde starten“ |
| Fenster B neu laden (F5) | Ben ist weiter in der Lobby, ohne erneute Namenseingabe |
| Anna: „Runde starten“ | Beide sehen 3-2-1, dann dieselben Wörter und 30 s. Tasten während des Countdowns zählen nicht |
| In beiden Fenstern tippen, 30 s abwarten | „Fertig! Warte auf die anderen …“, dann bei beiden dieselbe Rangliste, sortiert nach WPM |
| Anna: „Nächste Runde starten“ | Neuer Countdown mit neuen Wörtern |
| Anna: „Lobby verlassen“, bestätigen | Anna landet auf der Startseite, Ben sieht „Der Host hat die Lobby verlassen.“ |
| `http://localhost:5173/lobby/ZZZZZZ` öffnen, Namen eingeben | „Diese Lobby gibt es nicht (mehr). Prüfe den Link.“ |
| Server stoppen, während man in einer Lobby ist, dann neu starten | Hinweis „Verbindung unterbrochen …“. Nach dem Neustart ist die Lobby weg (Speicher), es erscheint die Meldung zur nicht mehr vorhandenen Lobby |

**Mit zwei Geräten im selben Netz** (z. B. Laptop und zweiter PC): Der Client muss im Netz erreichbar sein und der Server diese Adresse als Origin erlauben. `<IP>` ist die IP-Adresse des Rechners, auf dem beide laufen (`ipconfig`):

```bash
# server/.env
CLIENT_ORIGIN=http://<IP>:5173
# client/.env
VITE_SERVER_URL=http://<IP>:3000
```
Dann `npm run dev:server` und `npm run dev:client -- --host` starten und auf beiden Geräten `http://<IP>:5173` öffnen. Die Windows-Firewall muss die Ports 3000 und 5173 erlauben.

**5. Konfiguration**

| Schritt | Erwartet |
|---|---|
| `server/.env`: `PORT=4000`, `client/.env`: `VITE_SERVER_URL=http://localhost:4000`, beide neu starten | Seite zeigt „Server: ok“ |
| `server/.env`: `PORT=abc`, Server starten | Abbruch mit `Ungültiger PORT: "abc"` |
| `git status` | keine `.env`-Datei aufgeführt (ist in `.gitignore`) |

Danach die Werte in den `.env`-Dateien zurücksetzen.

### Projektstruktur

```
client/   React-App (Vite)
server/   Node.js + Socket.IO
shared/   Typen, Konstanten und Logik für Client und Server
docs/     Anforderungen, Architektur, Implementierung, AI-Einsatz
```

Details: [docs/implementation.md](docs/implementation.md)

## Dokumente

- [docs/requirements.md](docs/requirements.md): User Stories, Anforderungen, Priorisierung
- [docs/mvp.md](docs/mvp.md): MVP-Scope
- [docs/architecture.md](docs/architecture.md): Architektur, Diagramme, Datenmodell, API
- [docs/adr/](docs/adr/): Architekturentscheidungen
- [docs/hosting.md](docs/hosting.md): Hosting-Vergleich und Entscheidung
- [docs/implementation.md](docs/implementation.md): Umsetzung und technische Entscheidungen
- [docs/testing.md](docs/testing.md): Teststrategie, Rückverfolgbarkeit, Testergebnisse und Metriken
- [docs/review.md](docs/review.md): AI-Code-Review, Bewertung der Befunde, behobene Fehler
- [docs/ai-usage.md](docs/ai-usage.md): AI-Einsatz und Reflexion
