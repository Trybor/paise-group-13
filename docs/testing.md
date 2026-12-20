# Testing – KeyDuel

Dieses Dokument beschreibt die Teststrategie, den Testumfang und die Ergebnisse der Qualitätssicherung (Phase 4). Den AI-Code-Review und die behobenen Fehler dokumentiert [review.md](review.md), die Prompts stehen in [ai-usage.md](ai-usage.md).

## Ausführen

| Befehl | Zweck |
|---|---|
| `npm test` | alle Unit- und Integrationstests (Vitest), je Paket |
| `npm run coverage` | alle Tests mit Coverage-Bericht (Konsole + `coverage/index.html`) |
| `npm run mutation` | Mini-Mutationstest: baut 17 typische Fehler ein und prüft, ob die Tests sie finden |

Voraussetzung ist Node 22 (`.nvmrc`). Die Tests brauchen weder Netzwerk noch Browser: Der Server-Integrationstest startet einen echten Server auf einem freien Port, die Client-Tests laufen in jsdom, und Zeit und Zufall sind in den Tests kontrolliert (Fake-Timer, fester Zufall). Sie laufen deshalb auf jedem Rechner gleich.

## Teststrategie

Wir testen dort am gründlichsten, wo die Anforderungen ihre Regeln haben, und so isoliert wie möglich:

| Ebene | Was | Wie | Werkzeug |
|---|---|---|---|
| Unit | Formeln, Eingabeprüfung, Wortliste (`shared`) | reine Funktionen, Grenzwerte, ungültige Eingaben | Vitest |
| Unit | LobbyService, RoundService (`server`) | ohne Netzwerk: `RecordingNotifier` statt Socket.IO, Fake-Timer für Countdown, Fristen, 30 min | Vitest |
| Unit | TypingEngine, `useTypingTest`, `useLobby` (`client`) | Engine als reine Funktionen; Hooks mit `renderHook`, Socket per `vi.mock` ersetzt | Vitest, Testing Library, jsdom |
| Integration | **IT-1 Multiplayer:** Gateway + Services + Socket.IO | echter Server, echte Socket.IO-Clients, MVP-Demo über das Netzwerk | `server/src/gateway.test.ts` |
| Integration | **IT-2 Einzelspieler:** SoloPage → TypingTest → Hook → Engine → Metrics → Ergebnis | echte Komponenten, Tastendrücke wie im Browser | `client/src/pages/SoloPage.test.tsx` |
| Manuell | Darstellung, Browser, zwei Geräte, Antwortzeit | Prüfschritte in der [README](../README.md#manuell-prüfen) | – |

**Bewusst nicht automatisiert:**

- Reine Darstellungskomponenten (`PlayerList`, `RankingTable`, `InviteLink`, `NameForm`, `LobbyPage`): Sie enthalten keine eigenen Regeln, sondern zeigen Daten aus den getesteten Hooks an. Ein Test würde vor allem das Markup festschreiben.
- `net/socket.ts` und `net/config.ts` sind dünne Hüllen um Socket.IO. Ihr Verhalten deckt IT-1 auf der Server-Seite ab.
- NFR-01 (50 ms), NFR-02 (2 s über zwei Netze), NFR-03 (drei Browser) und NFR-06 (Kosten) lassen sich nur mit echten Browsern, Geräten oder Rechnungen prüfen. Sie bleiben manuelle Abnahmetests.

## Rückverfolgbarkeit: Anforderung → Test

Jeder Test trägt im Namen oder im `describe` die Anforderung, die er prüft.

| Anforderung | Positive Fälle | Negative und Grenzfälle | Tests |
|---|---|---|---|
| US-01 Sofort üben | Fokus im Test, Timer ab erstem Zeichen | Backspace startet nicht; nichts läuft ohne Eingabe; Eingabe genau am Zeitende abgewiesen; nur ein `onFinish` | `useTypingTest`, IT-2 |
| US-02 Live-Feedback | richtig/falsch/offen markiert | Backspace nur im aktuellen Wort; Leertaste im leeren Wort; max. 10 Zeichen zu viel | `engine`, IT-2 |
| US-03 / FR-04 Ergebnis | WPM, CPM, Genauigkeit angezeigt | Dauer ≤ 0; keine Anschläge → 0 statt NaN; angefangenes Wort zählt | `metrics`, `useTypingTest`, IT-2 |
| **NFR-05** | `the cat sat` → 11 / 100 % | `thx⌫e cat sat` → 11 / 91,7 % | `metrics`, `engine`, **IT-2 über die ganze Kette** |
| FR-02 Wortfolge | zufällig, reproduzierbar | Zufall = 1, leere Liste, Anzahl < 0 | `wordlist` |
| US-04 / FR-05 Lobby per Link | erstellen, beitreten, Liste für alle | Name leer/zu lang/Steuerzeichen; `NOT_FOUND`; `FULL` bei 8; Code einer fremden Lobby ignoriert | `validation`, `lobby/service`, `useLobby`, IT-1 |
| US-05 / FR-06 / FR-07 Rennen | Countdown, gleiche Wörter, Rangliste nach WPM, zweite Runde | nicht Host; < 2 Personen; Start während Runde; falsche Runde; zu spät; Abbruch und Rückkehr; Host geht | `round/service`, `useLobby`, `useTypingTest`, IT-1 |
| NFR-04 Datenschutz | – | kein Token in `lobby:state`; Löschen nach 30 min; nur die vier Zähler gespeichert | `lobby/service`, `round/service`, IT-1 |
| Security (architecture.md §10) | – | fremde Origin abgelehnt; kaputte Payloads → Fehlercode statt Absturz; unplausible Zähler abgelehnt | IT-1, `validation` |

**Mindestens ein vollständiger MVP-Anwendungsfall:** IT-1 spielt die Demo aus [mvp.md](mvp.md) über das Netzwerk durch (erstellen, beitreten, Runde, Rangliste, zweite Runde), IT-2 den Einzelspieler von der ersten Taste bis zum Ergebnis.

## AI-generierte Tests

Eine eigene AI-Session hat Tests für `useTypingTest` und `useLobby` erzeugt, **nur aus den Anforderungen**, ohne den Code „passend“ zu machen (Prompt: [ai-usage.md](ai-usage.md), Abschnitt 28). So sollte sie nicht dieselben Annahmen wie der Code übernehmen. Ergebnis: 63 Tests, davon 2 rot. Wir haben jeden Test gelesen und gegen die Anforderungen geprüft:

| Nr | Befund | Ursache | Entscheidung |
|---|---|---|---|
| T-1 | **2 Tests rot**: die Runde endete nie bzw. die Restzeit blieb bei 30 s | Fehler im Test, nicht im Code: Die AI spulte 33 s in *einem* `act()` vor. React rendert dazwischen nicht, die Phase blieb künstlich auf `countdown`. Im Browser rendert React alle 100 ms. | Test korrigiert (Countdown und Runde getrennt vorspulen). Den Code haben wir nicht angepasst, damit der Test besteht. |
| T-2 | Testdaten unrealistisch: Lobby-Code `AB12CD` | `1` kommt im Code-Alphabet nicht vor. Fiel nicht auf, weil der Hook Codes nicht prüft. | Code auf `AB23CD` geändert |
| T-3 | Irreführende Tests: „nur der Host kann starten“, „NOT_ENOUGH_PLAYERS“, „TOO_LATE“ | Der Hook reicht nur den Rückgabewert des Mocks durch. Der Name verspricht eine Regel, die er nicht prüft (die prüfen `round/service.test.ts` und IT-1). | zu einem Test „reicht Fehler unverändert weiter“ zusammengefasst |
| T-4 | 6 Tests doppelt (US-02, NFR-05 über den Hook) | wiederholen `engine.test.ts` | gelöscht |
| ✅ | Wertvoll: Eingabe genau am Zeitende, veralteter `onFinish`-Callback, Aushängen während `rejoin`, Listener werden abgemeldet | Fälle, an die wir selbst nicht gedacht hatten | übernommen |

Die AI hat außerdem unklare Anforderungen gemeldet. Die wichtigste: Ob nach dem letzten Wort eine Leertaste nötig ist, damit der Test vorzeitig endet. Wir haben die Regel in [implementation.md](implementation.md) präzisiert („inkl. Leertaste nach dem letzten“). Bei 100 Wörtern in 30 s ist der Fall in der Praxis kaum erreichbar.

## Ergebnisse und Qualitätsmetriken

**Testergebnis:** 133 Tests, alle grün (shared 19, server 35, client 79). Vor Phase 4 waren es 62.

**Testabdeckung** (`npm run coverage`, v8):

| | Statements | Branches | Funktionen | Zeilen |
|---|---|---|---|---|
| Vor Phase 4 | 49,9 % | 43,4 % | 48,2 % | 50,1 % |
| Nach Phase 4 | **76,8 %** | **67,7 %** | **71,0 %** | **77,8 %** |

| Bereich | Zeilen | Einordnung |
|---|---|---|
| `shared` (Formeln, Prüfung) | 100 % | Kern der NFR-05-Korrektheit |
| `server/src/lobby`, `server/src/round` | 99–100 % | alle Regeln aus US-04/05 und architecture.md §9 |
| `client/src/typing`, `useLobby` | 100 % | vorher 0 % für beide Hooks |
| Darstellung, `socket.ts`, `App.tsx` | 0 % | bewusst nicht automatisiert (siehe oben) |

**Interpretation:** 100 % Zeilen heißt nur, dass jede Zeile einmal *ausgeführt* wurde, nicht dass ihr Ergebnis geprüft wird. Ein Test ohne sinnvolle Assertion erhöht die Abdeckung genauso. Die Abdeckung zeigt uns also nur Lücken (z. B. die Hooks vor Phase 4), sie ist kein Qualitätsnachweis. Die verbleibenden ~23 % sind fast nur Darstellung.

**Mutation Score** (`npm run mutation`): Um zu prüfen, ob die Tests Fehler wirklich *erkennen*, baut ein kleines Skript nacheinander 17 typische Fehler ein, je einen pro Anforderung. Beispiele: WPM mit 6 statt 5 Zeichen, „Lobby voll“ erst ab 9, Token in `lobby:state`, Rangliste aufsteigend, Backspace startet den Timer. **Ergebnis: 17/17 erkannt.** Vor Phase 4 hätten die 4 Mutanten in den Client-Hooks überlebt, denn dort gab es keinen einzigen Test. Die Mutanten zu B-01, B-02 und B-04 betreffen Code, der erst mit den Korrekturen entstanden ist. Einschränkung: Die Mutanten haben wir selbst ausgewählt. Ein Werkzeug wie Stryker würde systematisch tausende erzeugen; für unser Projekt war uns das zu aufwendig.

**Gefundene und behobene Fehler:** 4 (B-01 bis B-04 in [review.md](review.md#behobene-fehler)). Zu jedem gibt es zuerst einen Test, der ohne Korrektur fehlschlägt (Regressionstest).

**Reproduzierbarkeit:** Beim Ausführen fiel auf, dass auf einem Entwicklerrechner Node 20 statt der geforderten Version 22 lief. Die Tests liefen trotzdem, aber Vitest stürzte beim *Ausgeben* fehlgeschlagener Tests ab (`Map.groupBy` gibt es erst ab Node 21). Deshalb: Node-Version mit `.nvmrc` einhalten (`nvm use`).
