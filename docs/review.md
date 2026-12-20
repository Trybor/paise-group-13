# AI-Code-Review und Fehlerbehebung – KeyDuel

Systematischer Code-Review in Phase 4. Teststrategie und Metriken stehen in [testing.md](testing.md), der Prompt in [ai-usage.md](ai-usage.md) (Abschnitt 29).

## Vorgehen

1. **Review durch eine eigene AI-Session.** Sie hatte nur Lesezugriff auf den Code und die Anforderungen und kannte unsere eigenen Vermutungen nicht. Sie ging jede Quelldatei nach fünf Kategorien durch: **A** Bugs und Logikfehler, **B** Fehlerbehandlung und Eingabeprüfung, **C** Security, **D** Wartbarkeit, **E** unnötige Komplexität und Duplikation. Zu jedem Befund musste sie ein konkretes Auslöseszenario nennen.
2. **Jeden Befund selbst prüfen.** Wir haben den Code gelesen, bei Bugs einen Test geschrieben, der den Fehler zeigt, und bei Bibliotheksverhalten den Quellcode von socket.io-client nachgelesen. Danach haben wir jeden Befund bewertet: bestätigt, teilweise oder abgelehnt.
3. **Beheben** nach Schwere und Aufwand. Zuerst kommt ein Test, der fehlschlägt, dann die Korrektur am Code und nicht am Test, danach die Ursachenanalyse.

## Befunde und Bewertung

Spalte AI: Schwere laut AI. Spalte Wir: unsere Bewertung nach der Prüfung.

| Nr | Kat. | Befund (gekürzt) | AI | Wir | Bewertung | Maßnahme |
|---|---|---|---|---|---|---|
| R-01 | A | Neu laden während der Runde: Der Client kennt die Runde nicht mehr, die Person kann nicht mehr werten. | mittel | mittel | ✅ bestätigt, mit Test reproduziert | **behoben: B-02** |
| R-02 | A | Ein Ergebnis, das während eines kurzen Abbruchs geschickt wird, geht verloren (`NOT_IN_LOBBY`). | mittel | mittel | ✅ bestätigt: im Quellcode von socket.io-client nachgelesen (`onconnect` schickt gepufferte Pakete vor dem `connect`-Event) | **behoben: B-04** |
| R-03 | A | Wer die Lobby über das Logo oder „Zurück“ verlässt, schickt kein `lobby:leave` und bleibt als „verbunden“ drin. | mittel | niedrig | ⚠️ teilweise: Das ist eine bewusste Entscheidung ([implementation.md](implementation.md), StrictMode). Die Folge (Geister-Teilnehmende verzögern die Runde bis zur Frist) war uns aber nicht klar. | offen, als bekannte Einschränkung |
| R-04 | C | Kein Rate-Limit: Lobby-Codes lassen sich durchprobieren. | mittel | niedrig | ⚠️ technisch richtig, Schwere überschätzt: Codes leben ≤ 30 min, sichtbar wären nur Anzeigenamen | als Risiko in [architecture.md §11](architecture.md) |
| R-05 | C | Keine Grenzen für Verbindungen (Lobby mit eigenen Sockets füllen) | mittel | niedrig | ⚠️ wie R-04 | als Risiko in §11 |
| R-06 | B | `isValidStats` prüft die Zähler nur einzeln: 360 WPM bei 0 % Genauigkeit werden angenommen. | niedrig | mittel | ✅ bestätigt. Hatten wir **vorher selbst gefunden**. Die AI stuft es niedriger ein, aber falsche Werte landen in der Rangliste aller. | **behoben: B-01** |
| R-07 | B/C | Zusatzfelder im Ergebnis werden mitgespeichert (bis ~10 KB pro Person). | niedrig | niedrig | ✅ bestätigt, widerspricht NFR-04 | **behoben: B-03** |
| R-08 | A | Zwei Tabs derselben Person: Der alte Tab wird still abgehängt, danach „Ping-Pong“. | niedrig | – | ❌ teilweise falsch: Das Abhängen ist gewollt (Kommentar im Gateway). Das behauptete Ping-Pong gibt es nicht, weil der alte Tab nicht getrennt wird und deshalb nicht neu verbindet. | keine |
| R-09 | A | Zweites `lobby:join` derselben Verbindung in die eigene Lobby: Ist sie Host, wird die Lobby aufgelöst. | niedrig | niedrig | ✅ bestätigt, aber nur mit einem selbst gebauten Client auslösbar | offen |
| R-10 | D | Nach `lobby:closed` behält die Verbindung den alten Code in `socket.data`. | niedrig | – | ❌ irrelevant: Anfragen liefern dann `NOT_IN_LOBBY`. Dass ein neuer Code zufällig gleich ist, ist bei ~1 Mrd. Codes vernachlässigbar. | keine |
| R-11 | D | Doku weicht vom Code ab: Rangliste verschachtelt, Fehlercodes fehlen in §8, Kommentar „FR-06“ statt US-04, Multiplayer rechnet immer mit 30 s | niedrig | niedrig | ✅ bestätigt | behoben (architecture.md §8, implementation.md, constants.ts) |
| R-12 | D | Eine Fehlermeldung (z. B. `TOO_LATE`) bleibt in den folgenden Runden stehen; „1–20“ und „8“ sind fest im Text. | niedrig | niedrig | ✅ bestätigt, reine Anzeige | offen |
| R-13 | E | `changed()` doppelt, `LobbyService.get()` ungenutzt, Cast im Gateway | niedrig | – | ⚠️ `get()` entfernt. Die Doppelung verhindert eine zirkuläre Abhängigkeit zwischen den Services, der Cast ist für den generischen Handler nötig. | teilweise |
| R-14 | D | `CLIENT_ORIGIN` mit `/` am Ende sperrt alle Browser aus. | niedrig | niedrig | ✅ bestätigt, Konfigurationsfehler beim Deployment | offen, Hinweis in der README (Konfiguration) |

**Fazit zum AI-Review:** Von 14 Befunden waren 9 berechtigt. Darunter waren zwei echte Fehler im Zusammenspiel von Client und Server (R-01, R-02), die keiner unserer Tests gefunden hatte. Bei R-02 lag die Ursache sogar in einer Eigenheit der Bibliothek. 3 Befunde waren teilweise berechtigt, 2 falsch oder irrelevant (R-08, R-10). Bei Security und DoS stufte die AI die Schwere systematisch höher ein, als es für unseren Kontext (Freundesgruppen, kurzlebige Lobbys) passt. Den Fehler, den wir selbst für wichtig hielten (R-06), fand sie auch, stufte ihn aber als „niedrig“ ein. Der Review ist also eine gute Liste von Hinweisen, aber kein objektiver Qualitätsnachweis: Erst die eigene Prüfung macht daraus Befunde.

## Behobene Fehler

| Nr | Fehler | Ursache (Root Cause) | Korrektur | Regressionstest |
|---|---|---|---|---|
| B-01 | Unmögliche Zähler wurden angenommen, z. B. 900 richtige *und* 900 falsche Zeichen bei 900 Anschlägen | Der Kommentar beschrieb die richtige Regel, der Code prüfte aber jeden Zähler nur einzeln gegen `keystrokes`. Die Beziehungen zwischen den Zählern wurden nie geprüft. | Richtige Zeichen ≤ richtige Anschläge, falsche Zeichen ≤ falsche Anschläge (`shared/src/validation.ts`). Die Gegenprobe zeigt, dass echte Engine-Zähler weiter gültig sind. | `validation.test.ts`, `engine.test.ts` („toStats und Server-Prüfung“) |
| B-02 | Neu laden während der Runde: kein Mitspielen mehr, Platz ohne Wertung | `round:countdown` wird nur einmal an alle geschickt. `lobby:rejoin` stellte die Lobby wieder her, die laufende Runde aber nicht. | Nach dem Rejoin bekommen Teilnehmende ohne Ergebnis die Runde erneut, mit der Restzeit bis zum Start (`server/src/gateway.ts`). Der Client konnte mit einem Start in der Vergangenheit schon umgehen. | `gateway.test.ts` („Neu laden während der Runde“) |
| B-03 | Beliebige Zusatzfelder im Ergebnis wurden gespeichert | Das geprüfte Objekt wurde unverändert gespeichert. Die Prüfung sagte nur „hat die vier Felder“, nicht „hat nur diese“. | Nur die vier Zähler kopieren (`server/src/round/service.ts`) | `round/service.test.ts` („NFR-04: speichert nur die vier Zähler“) |
| B-04 | Ein Ergebnis während eines kurzen Abbruchs ging verloren, mit der falschen Meldung „Du bist nicht mehr in dieser Lobby“ | socket.io-client schickt gepufferte Nachrichten beim Neuverbinden **vor** dem `connect`-Event. Unser `lobby:rejoin` läuft aber erst im `connect`-Handler. Der Server kannte die neue Verbindung also noch nicht. Die Regel aus Phase 3 („Getrennte werden abgewartet, damit ihr Ergebnis nicht verloren geht“) war richtig gedacht, verließ sich aber auf eine Reihenfolge, die die Bibliothek nicht garantiert. | `useLobby` merkt sich das Ergebnis bei `NOT_IN_LOBBY`/`TIMEOUT` und schickt es nach dem erfolgreichen Rejoin erneut (`client/src/lobby/useLobby.ts`) | `useLobby.test.ts` („Ergebnis bei Verbindungsabbruch“) |

Alle vier Regressionstests sind ohne die Korrektur rot und mit ihr grün. Zusätzlich deckt der Mutationstest ([testing.md](testing.md#ergebnisse-und-qualitätsmetriken)) B-01, B-02 und B-04 ab: Entfernt man die Korrektur, schlägt ein Test fehl.

## Bekannte offene Punkte

R-03, R-09, R-12 und R-14 sind niedrig eingestuft und für die Abnahme nicht kritisch. Kritische Fehler sind nach unserem Kenntnisstand keine offen.
