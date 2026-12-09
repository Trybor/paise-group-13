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
| `server/.env` | `CLIENT_ORIGIN` | `http://localhost:5173` | Einzige erlaubte Origin für CORS |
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
| `npm test` | Unit-Tests (Vitest) aller Pakete | alle Tests `passed` |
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
| `http://localhost:5173` öffnen | Überschrift „KeyDuel“, „Tipptest: 30 s“ (Wert aus `shared`), „Server: ok“ |
| Server mit `Strg+C` stoppen, Seite neu laden | „Server nicht erreichbar (Einzelspieler geht trotzdem)“, Seite bleibt bedienbar |

Laut MVP gilt das für Chrome, Firefox und Edge.

**3. Konfiguration**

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
- [docs/ai-usage.md](docs/ai-usage.md): AI-Einsatz und Reflexion
