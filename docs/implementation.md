# Implementierung – KeyDuel

Dieses Dokument beschreibt, wie die Architektur aus [architecture.md](architecture.md) umgesetzt ist und welche technischen Entscheidungen wir dabei getroffen haben. Es wird mit jedem Implementierungsschritt erweitert. Den AI-Einsatz pro Iteration dokumentiert [ai-usage.md](ai-usage.md).

## Stand

| Schritt | Inhalt | Status |
|---|---|---|
| 1 | Repository, Projektstruktur, Entwicklungsumgebung (Walking Skeleton) | ✅ |
| 2 | Einzelspieler: `shared/metrics`, Wortliste, TypingEngine, Ergebnis (US-01–03) | ✅ |
| 3 | Multiplayer: Lobby, Runde, Rangliste (US-04–05) | offen |

## Projektstruktur

npm Workspaces mit drei Paketen, wie in architecture.md §13 geplant:

```
package.json          Workspaces, gemeinsame Skripte, TypeScript + Vitest
tsconfig.base.json    gemeinsame strenge Compiler-Einstellungen
shared/               @keyduel/shared
  src/types.ts        Datenmodell (architecture.md §7) + ResultSummary
  src/constants.ts    feste MVP-Werte: 30 s, 100 Wörter, 3 s Countdown, max. 8 Personen
  src/metrics.ts      WPM, CPM, Genauigkeit (NFR-05)
  src/wordlist.ts     200 häufigste englische Wörter, randomWords (FR-02)
  src/index.ts        öffentliche Schnittstelle des Pakets
server/
  src/config.ts       PORT, CLIENT_ORIGIN aus Umgebungsvariablen
  src/index.ts        HTTP-Server mit /health, Socket.IO
client/
  src/App.tsx                    Startseite: Einzelspieler + Server-Status
  src/pages/SoloPage.tsx         Einzelspieler, Tastatur -> Engine
  src/components/WordDisplay.tsx Wörter mit Markierung je Zeichen
  src/components/ResultView.tsx  Ergebnis
  src/typing/engine.ts           TypingEngine: reiner Zustand, Regeln, Zähler
  src/typing/useTypingTest.ts    Timer und Phasen (ready, running, finished)
  src/net/config.ts              VITE_SERVER_URL
  src/net/health.ts              Server über /health wecken und Status abfragen
```

Ordner wie `server/src/lobby/` entstehen erst mit dem Feature, das sie füllt. So gibt es keine leeren Platzhalter.

## Einzelspieler (Schritt 2)

Der Einzelspieler läuft komplett im Browser und braucht keinen Server (architecture.md §1).

```
Tastendruck -> SoloPage (toTypingKey) -> useTypingTest (Timer) -> engine (Zustand)
                                                                    |
                    ResultView <- shared/metrics.summarize <- toStats
```

### Tipp-Regeln

Die Regeln stehen in `client/src/typing/engine.ts` und sind in `engine.test.ts` als Tests festgehalten.

| Fall | Verhalten |
|---|---|
| Zeichen tippen | Falsch, wenn es nicht zum Zielzeichen an dieser Position passt. Zählt in `errorKeystrokes`, auch wenn es später korrigiert wird. |
| Zu viele Zeichen | Werden als falsch markiert. Höchstens 10 über die Wortlänge hinaus, danach ignoriert. |
| Backspace | Nur im aktuellen Wort. Kein Anschlag. Startet den Timer nicht. |
| Leertaste | Springt zum nächsten Wort. Im leeren Wort ignoriert. Richtig, wenn das Wort genau die Länge des Ziels hat (Position, nicht Inhalt). |
| Übersprungene Zeichen (`th␣` statt `the␣`) | Zählen weder als richtig noch als falsch. Die Leertaste an der falschen Stelle ist ein Fehler. |
| Angefangenes Wort bei Zeitablauf | Die bis dahin getippten Zeichen zählen mit. |
| Alle Wörter getippt | Test endet vorzeitig. Gerechnet wird mit der tatsächlich gebrauchten Zeit. |

Mit diesen Regeln ergeben die Testfälle aus NFR-05 genau die geforderten Werte (11 Zeichen, 100 % bzw. 91,7 %).

### Entscheidungen

| Entscheidung | Begründung |
|---|---|
| Engine als reine Funktionen (`state -> state`) | Testbar ohne Browser und ohne Zeit. Der Hook enthält nur noch Timer und Phasen. |
| `markWord` als einzige Stelle für „richtig/falsch“ | Anzeige und Zähler verwenden dieselbe Regel und können nicht auseinanderlaufen. |
| Ende über `performance.now()`, nicht über gezählte Intervalle | Browser verzögern Intervalle (z. B. in Hintergrund-Tabs). Der Zeitstempel ist genau, das Intervall aktualisiert nur die Anzeige. |
| Unsichtbares `<input>` statt Tastatur-Listener am Dokument | Hat beim Laden den Fokus (US-01), andere Tasten wie Tab bleiben beim Browser. |
| Kennzahlen ungerundet, Rundung in `ResultView` | Der Server rechnet später die Rangliste mit denselben Funktionen und soll nicht mit gerundeten Werten sortieren. |
| Keine neue Abhängigkeit | Markierung, Timer und Ergebnis brauchen nur React. |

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
- Der Einzelspieler sendet nichts an den Server. Getippter Text und Ergebnisse bleiben im Browser.
- Wörter und Markierungen werden von React als Text gerendert, nicht als HTML.
- `npm audit`: 0 Schwachstellen (Stand Schritt 2).

## Abhängigkeiten

| Paket | Wo | Wofür |
|---|---|---|
| `socket.io` | server | Echtzeit-Verbindung (architecture.md §4) |
| `react`, `react-dom` | client | UI |
| `typescript`, `vitest` | root (dev) | Typprüfung, Tests |
| `tsx`, `@types/node` | server (dev) | TypeScript direkt ausführen |
| `vite`, `@vitejs/plugin-react`, `@types/react*`, `oxlint` | client (dev) | Build, Dev-Server, Linter |

## Abweichungen von der Architektur

| Abweichung | Grund |
|---|---|
| Zusätzlicher Ordner `client/src/components/` (in architecture.md §13 nicht vorgesehen) | `WordDisplay` und `ResultView` werden im Multiplayer wiederverwendet, sie gehören deshalb keiner einzelnen Seite. |
| Neuer Typ `ResultSummary` in `shared/types.ts` | Ergebnis der Kennzahlen. Die Rangliste (`round:results`) enthält dieselben Felder. |
