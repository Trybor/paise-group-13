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

```bash
npm run dev:server   # Server auf http://localhost:3000
npm run dev:client   # App auf  http://localhost:5173
```

Im Browser `http://localhost:5173` öffnen. Die Seite zeigt „Server: ok“, wenn der Server läuft. Ohne Server bleibt der Einzelspieler nutzbar.

### Prüfen

| Befehl | Zweck |
|---|---|
| `npm test` | Unit-Tests (Vitest) aller Pakete |
| `npm run typecheck` | TypeScript-Prüfung aller Pakete |
| `npm run lint` | Linter (oxlint) für den Client |
| `npm run build` | Produktions-Build des Clients nach `client/dist` |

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
