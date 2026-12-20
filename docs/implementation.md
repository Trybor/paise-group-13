# Implementierung – KeyDuel

Dieses Dokument beschreibt, wie die Architektur aus [architecture.md](architecture.md) umgesetzt ist und welche technischen Entscheidungen wir dabei getroffen haben. Es wird mit jedem Implementierungsschritt erweitert. Den AI-Einsatz pro Iteration dokumentiert [ai-usage.md](ai-usage.md).

## Stand

| Schritt | Inhalt | Status |
|---|---|---|
| 1 | Repository, Projektstruktur, Entwicklungsumgebung (Walking Skeleton) | ✅ |
| 2 | Einzelspieler: `shared/metrics`, Wortliste, TypingEngine, Ergebnis (US-01–03) | ✅ |
| 3 | Multiplayer: Lobby, Runde, Rangliste (US-04–05) | ✅ |
| 4 | Qualitätssicherung: Tests, AI-Review, Fehlerbehebung ([testing.md](testing.md), [review.md](review.md)) | ✅ |

Damit sind alle Must-Stories des MVP (US-01–05) umgesetzt. Offen für die Abnahme: die Demo in Chrome und Firefox sowie mit zwei Geräten in verschiedenen Netzen (NFR-02, NFR-03).

## Projektstruktur

npm Workspaces mit drei Paketen, wie in architecture.md §13 geplant:

```
package.json          Workspaces, gemeinsame Skripte, TypeScript + Vitest, overrides
tsconfig.base.json    gemeinsame strenge Compiler-Einstellungen
shared/               @keyduel/shared
  src/types.ts        Datenmodell (architecture.md §7) + ResultSummary
  src/constants.ts    feste MVP-Werte: 30 s, 100 Wörter, Countdown, Fristen, max. 8 Personen
  src/metrics.ts      WPM, CPM, Genauigkeit (NFR-05)
  src/wordlist.ts     200 häufigste englische Wörter, randomWords (FR-02)
  src/events.ts       alle Socket.IO-Nachrichten und Fehlercodes (architecture.md §8)
  src/validation.ts   Name, Lobby-Code, Zähler prüfen (Client und Server)
  src/index.ts        öffentliche Schnittstelle des Pakets
server/
  src/config.ts             PORT, CLIENT_ORIGIN aus Umgebungsvariablen
  src/index.ts              Start: Server bauen und lauschen
  src/app.ts                HTTP (/health), Socket.IO, Services und Gateway zusammenbauen
  src/gateway.ts            Gateway: Events -> Services, Verbindung -> Person
  src/notifier.ts           Interface, über das Services Änderungen melden
  src/socketNotifier.ts     Notifier per Socket.IO-Rooms
  src/lobby/store.ts        LobbyStore: Map Code -> Lobby
  src/lobby/service.ts      LobbyService: erstellen, beitreten, Gnadenfrist, Cleanup
  src/lobby/ids.ts          Codes, IDs, Tokens mit node:crypto
  src/lobby/view.ts         lobby:state ohne Tokens
  src/round/service.ts      RoundService: Start, Countdown, Ergebnisse, Rangliste
  src/test/recorder.ts      Notifier für Tests
client/
  src/App.tsx                     Routing: / oder /lobby/:code, Server-Status
  src/router.ts                   usePath, navigate (ohne Bibliothek)
  src/pages/HomePage.tsx          Einzelspieler + „Lobby erstellen“
  src/pages/SoloPage.tsx          Einzelspieler
  src/pages/LobbyPage.tsx         Beitreten, Lobby, Runde, Rangliste
  src/components/TypingTest.tsx   Tipptest für Einzel- und Mehrspieler
  src/components/…                WordDisplay, ResultView, NameForm, PlayerList, InviteLink, RankingTable
  src/typing/engine.ts            TypingEngine: reiner Zustand, Regeln, Zähler
  src/typing/useTypingTest.ts     Timer und Phasen (countdown, ready, running, finished)
  src/lobby/useLobby.ts           Lobby-Zustand, Beitritt, Wiederverbinden
  src/lobby/messages.ts           Fehlercodes als verständliche Meldungen
  src/net/socket.ts               SocketClient: eine Verbindung, Anfragen mit Timeout
  src/net/session.ts              Token im sessionStorage
  src/net/config.ts               VITE_SERVER_URL
  src/net/health.ts               Server über /health wecken und Status abfragen
```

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
| Alle Wörter getippt (inkl. Leertaste nach dem letzten) | Test endet vorzeitig. Im Einzelspieler wird mit der tatsächlich gebrauchten Zeit gerechnet, im Multiplayer immer mit 30 s (gleiche Basis für die Rangliste). |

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

## Multiplayer (Schritt 3)

Der Server folgt den Schichten aus architecture.md §5: **Gateway** (Transport) → **Services** (Regeln) → **Store** (Daten).

```
Browser --Socket.IO--> gateway.ts --> LobbyService / RoundService --> LobbyStore
   ^                                         |
   +--------- socketNotifier.ts <-- Notifier-+
```

- Die Services kennen kein Socket.IO. Sie melden Änderungen über das Interface `Notifier`. In Tests sammelt `RecordingNotifier` die Ereignisse, im Betrieb verschickt `SocketNotifier` sie an den Room der Lobby.
- `LobbyService` informiert den `RoundService` über das Interface `LobbyHooks`, wenn jemand entfernt wird oder die Lobby endet. So importieren sich die beiden Services nicht gegenseitig.
- Wer eine Verbindung ist, steht nur in `socket.data` auf dem Server. IDs aus Nachrichten des Clients werden nie übernommen.

### Ablauf einer Runde im Client

1. `round:countdown` kommt an → `startAt = performance.now() + 3000`.
2. `TypingTest` zeigt 3-2-1 und ignoriert Tasten bis `startAt`, dann laufen 30 s.
3. Nach Ablauf schickt der Client seine Zähler (`round:result`) und wartet.
4. `round:results` → Rangliste. Der Host kann die nächste Runde starten.

Jeder Client misst seine 30 s selbst ab seinem Countdown. Netzwerklatenz verschiebt nur den Start, nicht die Dauer (architecture.md §8).

### Regeln (umgesetzt und getestet)

| Fall | Verhalten | Test |
|---|---|---|
| Rundenstart | nur Host, mindestens 2 verbundene Personen, nicht während einer Runde | `round/service.test.ts` |
| Ergebnisse | Rangliste, sobald alle Teilnehmenden in der Lobby geschickt haben, spätestens Start + 3 s + 30 s + 5 s | `round/service.test.ts` |
| Gleichstand | höhere Genauigkeit zuerst | `round/service.test.ts` |
| Ohne Ergebnis | ohne Wertung am Ende | `round/service.test.ts` |
| Verbindungsabbruch | 10 s Gnadenfrist, Rückkehr mit Token, Runde läuft weiter, Ergebnis nach Rückkehr wird noch angenommen | `lobby/service.test.ts`, `round/service.test.ts` |
| Host geht / kommt nicht zurück | Lobby endet für alle (`HOST_LEFT`) | beide + `gateway.test.ts` |
| 30 min keine Aktivität | Lobby wird gelöscht (`INACTIVE`) | `lobby/service.test.ts` |
| Beitritt während einer Runde | erlaubt, spielt ab der nächsten Runde | `round/service.test.ts` |
| Zweiter Tab mit gleichem Token | die neue Verbindung übernimmt, die alte verliert die Zuordnung | – (Gateway) |

### Entscheidungen

| Entscheidung | Begründung |
|---|---|
| Eingaben als `unknown` an die Services, Prüfung mit `shared/validation.ts` | Socket.IO-Typen gelten nur beim Kompilieren. Ein Client kann beliebige Daten schicken. |
| Origin-Prüfung mit `allowRequest` | CORS gilt im Browser nicht für WebSockets. Ohne Prüfung könnte sich jede Webseite verbinden. |
| `app.ts` getrennt von `index.ts` | Integrationstests starten einen echten Server auf einem freien Port. |
| Eigener Router (`router.ts`) statt `react-router` | Es gibt nur zwei Seiten. |
| Token in `sessionStorage` | Überlebt Neuladen, nicht aber das Schließen des Tabs (NFR-04). Jeder Tab ist eine eigene Person. |
| Kein `lobby:leave` beim Verlassen der Seite | Im StrictMode würde der Host sonst beim Entwickeln seine eigene Lobby schließen. Verlassen nur über den Button. |
| Anfragen mit 5 s Timeout, Fehler als Meldung | Der Gratis-Server kann schlafen (hosting.md). Die Seite hängt dann nicht, sondern sagt, was los ist. |

### Bekannte Einschränkungen

- Wer während einer laufenden Runde neu lädt, bekommt die Wörter nicht noch einmal und steht ohne Wertung in der Rangliste.
- Schummeln ist möglich, weil Clients ihre Zähler selbst melden (akzeptiertes Risiko, architecture.md §11). `isValidStats` fängt nur unsinnige Werte ab.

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
- CORS (Socket.IO und `/health`) erlaubt nur `CLIENT_ORIGIN`. WebSocket-Verbindungen mit fremdem `Origin` lehnt der Server zusätzlich über `allowRequest` ab.
- `maxHttpBufferSize` begrenzt Socket.IO-Nachrichten auf 10 kB.
- Jede Nachricht wird auf dem Server geprüft: Name 1–20 Zeichen ohne Steuer- und unsichtbare Zeichen, Lobby-Code aus 32 Zeichen, Zähler als ganze Zahlen mit Obergrenzen. Fehler führen zu einem Fehlercode, nie zum Absturz.
- Lobby-Codes, IDs und Tokens kommen aus `node:crypto`. Tokens (128 Bit) gehen nur an den eigenen Client, nie in `lobby:state`.
- Host-Rechte prüft der Server über die Verbindung (`socket.data`), nie über Angaben des Clients.
- Der Server loggt keine Namen (NFR-04). Lobbys liegen nur im Arbeitsspeicher und werden nach 30 min Inaktivität gelöscht.
- Der Einzelspieler sendet nichts an den Server. Getippter Text und Ergebnisse bleiben im Browser.
- Namen, Wörter und Markierungen werden von React als Text gerendert, nicht als HTML (kein XSS).
- `npm audit`: 0 Schwachstellen (Stand Schritt 3), mit einem Override für `ws` (siehe Abhängigkeiten).

## Abhängigkeiten

| Paket | Wo | Wofür |
|---|---|---|
| `socket.io` | server | Echtzeit-Verbindung (architecture.md §4) |
| `socket.io-client` | client; server (dev) | Gegenstück im Browser; im Server nur für den Integrationstest |
| `react`, `react-dom` | client | UI |
| `typescript`, `vitest` | root (dev) | Typprüfung, Tests |
| `tsx`, `@types/node` | server (dev) | TypeScript direkt ausführen |
| `vite`, `@vitejs/plugin-react`, `@types/react*`, `oxlint` | client (dev) | Build, Dev-Server, Linter |

**Override `ws ^8.22.3`** (Root-`package.json`): `engine.io-client` (Teil von `socket.io-client`) pinnt `ws` auch in der neuesten Version auf `~8.21.0`. Diese Version hat eine bekannte Schwachstelle (GHSA-37g9-w4hg-h9qr). Der Override erzwingt die gepatchte Version derselben Major-Version, die `socket.io` auf dem Server ohnehin nutzt. `npm ls` meldet die Version deshalb als „invalid“. Das ist erwartet, `npm ci`, Tests und `npm audit` laufen fehlerfrei. Im Browser wird `ws` gar nicht verwendet. Der Override wird entfernt, sobald `engine.io-client` selbst aktualisiert.

## Abweichungen von der Architektur

| Abweichung | Grund |
|---|---|
| Zusätzlicher Ordner `client/src/components/` (in architecture.md §13 nicht vorgesehen) | Komponenten wie `TypingTest` und `WordDisplay` nutzen Einzel- und Mehrspieler gemeinsam. Sie gehören keiner einzelnen Seite. |
| Neuer Typ `ResultSummary` in `shared/types.ts` | Ergebnis der Kennzahlen. Die Rangliste (`round:results`) enthält dieselben Felder. |
| `round:results` enthält je Person `result: ResultSummary \| null` statt flacher Felder (§8) | `null` bedeutet „kein Ergebnis“. Mit flachen Feldern müsste man 0-Werte von „nicht abgegeben“ unterscheiden. |
| Neuer Fehlercode `NOT_IN_LOBBY` (und `INVALID_INPUT`) | §8 sieht keinen Fehler für Anfragen von Verbindungen vor, die in keiner Lobby (mehr) sind, z. B. nach dem Ende der Lobby. |
| Dateien `notifier.ts`, `socketNotifier.ts`, `app.ts`, `types.ts` im Server | Nicht in §13, nötig für die Trennung Gateway/Services und für Integrationstests. |
| Client-Ordner `lobby/` und `router.ts` | §13 nennt nur `pages`, `typing`, `net`. Der Lobby-Zustand ist weder Seite noch Netzwerk. |
