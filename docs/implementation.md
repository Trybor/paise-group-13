# Implementierung – KeyDuel

Dieses Dokument beschreibt, wie die Architektur aus [architecture.md](architecture.md) umgesetzt ist und welche technischen Entscheidungen wir dabei getroffen haben. Es wird mit jedem Implementierungsschritt erweitert. Den AI-Einsatz pro Iteration dokumentiert [ai-usage.md](ai-usage.md).

## Stand

| Schritt | Inhalt | Status |
|---|---|---|
| 1 | Repository, Projektstruktur, Entwicklungsumgebung (Walking Skeleton) | ✅ |
| 2 | Einzelspieler: `shared/metrics`, Wortliste, TypingEngine, Ergebnis (US-01–03) | offen |
| 3 | Multiplayer: Lobby, Runde, Rangliste (US-04–05) | offen |

## Projektstruktur

npm Workspaces mit drei Paketen, wie in architecture.md §13 geplant:

```
package.json          Workspaces, gemeinsame Skripte, TypeScript + Vitest
tsconfig.base.json    gemeinsame strenge Compiler-Einstellungen
shared/               @keyduel/shared
  src/types.ts        Datenmodell (architecture.md §7)
  src/constants.ts    feste MVP-Werte: 30 s, 3 s Countdown, max. 8 Personen
  src/index.ts        öffentliche Schnittstelle des Pakets
server/
  src/config.ts       PORT, CLIENT_ORIGIN aus Umgebungsvariablen
  src/index.ts        HTTP-Server mit /health, Socket.IO
client/
  src/App.tsx         Startseite
  src/net/config.ts   VITE_SERVER_URL
  src/net/health.ts   Server über /health wecken und Status abfragen
```

Ordner wie `server/src/lobby/` oder `client/src/typing/` entstehen erst mit dem Feature, das sie füllt. So gibt es keine leeren Platzhalter.

## Technische Entscheidungen

| Entscheidung | Begründung |
|---|---|
| `shared` ohne eigenen Build, `exports` zeigt auf `src/index.ts` | Vite, Vitest und tsx lesen TypeScript direkt. Ein Build-Schritt für `shared` wäre nur eine weitere Fehlerquelle. |
| Imports mit Endung `.ts` (`allowImportingTsExtensions`) | Funktioniert in allen drei Umgebungen gleich, ohne Pfad-Umschreibungen. |
| Server läuft über `tsx` (Entwicklung: `tsx watch`) | Kein Build-Schritt nötig. Falls der Start in Produktion zu langsam ist, ergänzen wir einen `tsc`-Build. |
| `.env` über Node `--env-file-if-exists`, kein `dotenv` | Node kann das selbst. Eine Abhängigkeit weniger. |
| Kein Express | Der Server liefert nur `/health` und WebSockets (Entscheidung aus Phase 2). |
| TypeScript und Vitest nur einmal im Root | Eine Version für alle Pakete. |
| `strict` und `noUncheckedIndexedAccess` überall | Auch im Client, wo das Vite-Template `strict` nicht gesetzt hatte. |
| `oxlint` im Client | Prüft die Regeln für React-Hooks, die der Compiler nicht findet. |
| `.gitattributes` mit LF | Das Team arbeitet unter Windows (`core.autocrlf=true`). So bleiben die Zeilenenden im Repo einheitlich. |

## Konfiguration und Sicherheit

- Keine Konfigurationswerte oder Zugangsdaten im Code. Alle Werte kommen aus `.env`-Dateien, die per `.gitignore` ausgeschlossen sind. Vorlagen: `server/.env.example`, `client/.env.example`.
- Ein ungültiger `PORT` bricht den Serverstart mit einer klaren Meldung ab.
- CORS (Socket.IO und `/health`) erlaubt nur `CLIENT_ORIGIN`.
- `maxHttpBufferSize` begrenzt Socket.IO-Nachrichten auf 10 kB.
- Der Server loggt keine Namen (NFR-04).
- `npm audit`: 0 Schwachstellen (Stand Schritt 1).

## Abhängigkeiten

| Paket | Wo | Wofür |
|---|---|---|
| `socket.io` | server | Echtzeit-Verbindung (architecture.md §4) |
| `react`, `react-dom` | client | UI |
| `typescript`, `vitest` | root (dev) | Typprüfung, Tests |
| `tsx`, `@types/node` | server (dev) | TypeScript direkt ausführen |
| `vite`, `@vitejs/plugin-react`, `@types/react*`, `oxlint` | client (dev) | Build, Dev-Server, Linter |

## Abweichungen von der Architektur

Bisher keine.
