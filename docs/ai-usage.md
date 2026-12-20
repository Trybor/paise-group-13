# AI-Einsatz und Reflexion

Werkzeug: Claude Code (Claude Opus 5.5) in VS Code.

## 1. Anforderungen aus der Idee generieren

**Prompt (gekürzt):**
> du hast in der ideen md alles was ich zu dem projekt recherchiert habe. nun kriegst du von mir die definition und req aus der aufgabe *(+ Aufgabenbeschreibung)*

**Ergebnis:** Aus unseren Notizen in [Ideen.md](../Ideen.md) entstanden User Stories, Anforderungen, eine Priorisierung und ein MVP-Vorschlag. Die AI hat außerdem Unklarheiten in unserer Idee gefunden, z. B. dass „Countdown“ mehrdeutig war und dass „kein Login“ mit „Leute kicken“ kollidiert.

**Bewertung:**
- ✅ Struktur und die gefundenen Unklarheiten waren hilfreich.
- ❌ **Viel zu umfangreich:** Die erste Fassung hatte 16 Stories und 25 Anforderungen. Wir haben sie auf 11 Stories und 10 Anforderungen gekürzt. Die Spezifikation soll lesbar bleiben.
- ❌ **Zu viele Must-Haves:** „Testdauer wählen“ war Must, obwohl das Produkt auch mit einer festen Dauer funktioniert. Jetzt ist es Should.
- ❌ **Rechenfehler:** Ein generierter Testfall hatte eine falsche Genauigkeit. Das haben wir erst beim manuellen Nachrechnen gemerkt.

## 2. Anforderungen auf Widersprüche prüfen

Ein **separater AI-Agent**, der die Begründungen der ersten Sitzung nicht kannte, hat die Dokumente kritisch geprüft.

**Prompt (gekürzt, auf Englisch):**
> You are a critical requirements-engineering reviewer. Find contradictions between documents, ambiguous or untestable wording, missing edge cases, wrong priorities and unmeasurable NFRs. Do not invent issues.

**Ergebnis:** 15 Befunde. Die wichtigsten, die wir übernommen haben:
- Das Verhalten beim Weggang des Hosts war nicht definiert. Jetzt gilt: Die Lobby endet.
- Die Demo verlangte eine zweite Runde, die aber nur als Should geplant war. Sie ist jetzt Teil von US-05.
- Edge stand in den Anforderungen, fehlte aber in der Abnahme.
- Es gab keine Testfälle für die Berechnungen. Sie stehen jetzt in NFR-05.

**Nicht übernommen:** Sehr detaillierte Regeln für Sonderfälle beim Tippen, z. B. eine Leertaste mitten im Wort. Sie wären korrekt, blähen die Spezifikation aber auf. Wir klären sie bei der Implementierung über die Unit-Tests.

**Bewertung:** Das Review fand echte Widersprüche zwischen den Dokumenten. Den Rechenfehler hat es aber nicht gefunden, und unsere Grundannahmen hat es nicht infrage gestellt. Ein Beispiel ist die Frage, ob Multiplayer überhaupt Must sein soll.

## Fazit Phase 1

AI ist stark darin, eine Struktur zu schaffen und Lücken zu finden. Sie neigt aber dazu, zu viel zu spezifizieren, und setzt Zahlen, die plausibel klingen. Was ins Produkt kommt, haben wir entschieden.

---

# Phase 2 – Architektur

## 3. Architekturvorschläge erzeugen lassen

**Prompt (gekürzt):**
> Gib mir das, was die Aufgabe AI erlaubt mir zu liefern, und sage mir, was ich zu tun habe. *(+ Aufgabenbeschreibung Phase 2)*

**Ergebnis:** Die AI hat unsere Anforderungen auf ihre Folgen für die Architektur abgeklopft und drei Varianten vorgeschlagen: Monolith, Backend-as-a-Service (z. B. Firebase) und Peer-to-Peer. Microservices hat sie gleich als Overengineering ausgeschlossen. Dazu kamen Technologie-Optionen, erste Entwürfe für Diagramme, Datenmodell und API sowie eine Liste mit Risiken. Den Vorschlag haben wir unverändert in [ai-input/phase2-architektur-vorschlaege.md](ai-input/phase2-architektur-vorschlaege.md) abgelegt, damit man sieht, was von der AI kam.

**Bewertung:**
- ✅ Der Vergleich der Varianten war eine gute Grundlage. Wir mussten nicht bei null anfangen.
- ✅ Die Risikoliste hat zwei Lücken in unseren Anforderungen aufgedeckt: Was passiert, wenn der Host die Seite neu lädt? Und was, wenn jemand während einer laufenden Runde beitritt? Beides haben wir entschieden und in [requirements.md](requirements.md) nachgetragen.
- ❌ Manche Formulierungen waren zu knapp. „Host, max. 8, gleiche Wörter“ haben wir zuerst als „8 gleiche Wörter“ gelesen.
- ❌ Die AI hatte Express als Web-Framework vorgeschlagen. Unser Server liefert aber nur WebSockets und einen Health-Check aus, dafür braucht es kein Framework. Wir haben es gestrichen.

## 4. Unsere Entscheidung hinterfragen lassen: Monolith oder BaaS?

Wir haben uns für den Monolithen entschieden und das zuerst so begründet: KeyDuel soll ohne Registrierung sofort spielbar sein, also soll die Architektur einfach sein und wenige Dienste brauchen. Das haben wir die AI prüfen lassen.

**Prompt (gekürzt):**
> Spricht etwas mehr für die anderen Vorschläge?

**Ergebnis:** Die AI hat eine Schwäche in unserer Begründung gefunden. „Ohne Login“ trennt die Varianten gar nicht, denn auch BaaS und Peer-to-Peer funktionieren ohne Anmeldung. Die eigentlichen Argumente für den Monolithen sind andere: Der Server setzt die Spielregeln durch, Daten im Arbeitsspeicher verschwinden von selbst (NFR-04), und die Logik ist normal testbar. Gleichzeitig hat sie einen echten Vorteil von BaaS genannt: Es gibt keinen Kaltstart, während ein Gratis-Server nach einer Pause erst aufwachen muss. Das widerspricht unserem Ziel „sofort spielen“.

Darauf haben wir gefragt: *„Also wäre Variante B besser?“* Die Antwort war Nein, weil der Kaltstart ein Problem des Gratis-Hosters ist und nicht der Architektur. Die Nachteile von BaaS stecken dagegen in der Architektur selbst.

**Was wir daraus gemacht haben:**
- Unser Selling Point steht im [ADR 0001](adr/0001-monolith.md) jetzt als Kontext und nicht mehr als Hauptargument.
- Wir hosten das Frontend getrennt vom Server. So ist der Einzelspieler immer sofort da, auch wenn der Server schläft. Diese Idee kam erst durch die Diskussion zustande.
- Wir haben auch Vercel für alles betrachtet. Dafür hätten wir Socket.IO durch einen externen Echtzeit-Dienst und den Arbeitsspeicher durch Redis ersetzen müssen. Damit hätten wir beide ADRs umgeworfen, also haben wir es verworfen.

**Bewertung:** Das war für uns der wertvollste Teil von Phase 2. Die AI hat nicht nur bestätigt, sondern unsere eigene Begründung als zu schwach erkannt. Nebenbei haben wir uns den Unterschied zwischen Monolith (wie wird ausgeliefert?) und Layered Architecture (wie ist der Code innen aufgebaut?) erklären lassen. Beides trifft auf uns zu.

## 5. Hosting recherchieren

Die erste Hosting-Tabelle der AI stammte aus ihrem Trainingswissen. Danach hat sie die Angaben auf den Websites der Anbieter nachgeprüft.

**Ergebnis:** Zwei Aussagen aus der ersten Tabelle waren falsch:
- ❌ **Koyeb** war als Gratis-Alternative empfohlen. Die Preisseite zeigt aber keine kostenlose Server-Instanz mehr.
- ❌ **Vercel** sollte keine WebSockets unterstützen. Seit Oktober 2026 werden sie aber unterstützt. Vercel passt trotzdem nicht zu uns, weil Verbindungen nach einer maximalen Laufzeit getrennt werden und es keinen gemeinsamen Arbeitsspeicher gibt.

**Bewertung:** Angaben zu Preisen und Gratis-Tarifen veralten schnell. Ohne die Nachprüfung hätten wir in [hosting.md](hosting.md) mit falschen Voraussetzungen argumentiert. Nicht ganz klären ließ sich, ob die Region Frankfurt bei Render auch im Gratis-Tarif wählbar ist. Das sehen wir erst beim Anlegen des Dienstes.

## 6. ADRs, Architekturdokument und Diagramme

**Ergebnis:** Die AI hat die [ADRs](adr/), [architecture.md](architecture.md) und [hosting.md](hosting.md) formuliert, auf Basis unserer Entscheidungen:
- React, Socket.IO und TypeScript, weil wir React schon kennen
- Lobby bleibt 10 s erhalten, wenn die Verbindung abbricht
- Wer während einer Runde beitritt, spielt ab der nächsten Runde mit
- Schummeln nehmen wir in Kauf, weil die Zielgruppe Freundesgruppen sind

Die C4-Diagramme haben wir selbst in draw.io gezeichnet. Die Mermaid-Entwürfe der AI dienten dabei als Vorlage. Im Kontextdiagramm haben wir die Tastatur-Tester:innen als eigene Gruppe ergänzt. Die AI hat unsere Diagramme danach gegengelesen und fehlende Beschriftungen gefunden (die Rahmen für Shared, Server und Render).

**Bewertung:**
- ✅ Beim Ausformulieren hat die AI einen Fehler in ihrem eigenen Datenmodell gefunden. Aus den ursprünglichen Zählern ließ sich die Genauigkeit nicht korrekt berechnen, weil korrigierte Fehler nicht erfasst wurden. Mit dem neuen Zähler `errorKeystrokes` stimmt der Testfall aus NFR-05 (11 von 12 Anschlägen, also 91,7 %).
- ⚠️ Die AI hat für Sonderfälle eigene Annahmen getroffen, z. B. 5 s Puffer für Ergebnisse oder dass bei gleichem WPM die Genauigkeit entscheidet. Sie hat sie offen aufgelistet, und wir haben sie so übernommen.
- ❌ Den Unterschied zwischen dem C4-Modell und Mermaid mussten wir erst nachfragen. Die AI hatte die Mermaid-Diagramme „C4“ genannt, obwohl sie nur den C4-Ebenen folgen und nicht der offiziellen Notation.

## Fazit Phase 2

Am meisten hat uns die AI geholfen, wenn wir nachgefragt und widersprochen haben, nicht beim ersten Vorschlag. Faktenangaben wie Preise und Funktionen von Anbietern müssen wir immer prüfen. Die Architektur haben wir entschieden: Monolith, keine Datenbank, Frontend getrennt gehostet bei Render.

---

# Phase 3 – Implementierung

Jede Iteration ist ein eigener Commit. Pro Iteration halten wir fest, was wir der AI tatsächlich geschrieben haben (**original**), wie der Prompt präzise formuliert aussieht (**überarbeitet**, als Vorlage für uns), was die AI geliefert hat und was wir daran geprüft oder geändert haben.

## 7. Schritt 1 planen: Repository und Entwicklungsumgebung

**Ziel:** Einen kleinen, prüfbaren ersten Schritt festlegen, statt die ganze App auf einmal generieren zu lassen.

**Prompt (original):**
> plane für mich den ersten schritt dieser aufgabe *(+ Aufgabenbeschreibung Phase 3)*
>
> *Nachtrag nach dem ersten Planentwurf:* dokumentiere gleichzeitig jede iteration und schreibe dazu einen verbesserten prompt um zu zeigen was unser team pro iteration als prompt gegeben hat

**Prompt (überarbeitet):**
```text
Kontext: Phase 1 und 2 liegen in docs/ (mvp.md, architecture.md, ADRs).
Aufgabe: Plane nur den ersten Schritt von Phase 3: Repository-Struktur und
Entwicklungsumgebung. Noch keine Features.
Vorgaben: Struktur und Technologien exakt aus architecture.md §4 und §13.
Keine Library ohne Begründung. Keine Konfigurationswerte im Code.
Ergebnis: Liste kleiner Iterationen, je ein Commit, jeweils mit Prüfschritt.
Zu jeder Iteration ein Eintrag in docs/ai-usage.md mit Original-Prompt,
überarbeitetem Prompt, Ergebnis und unserem Review.
```

**Ergebnis:** Ein Plan mit fünf Iterationen: Root-Konfiguration, `shared`, `server` mit `/health`, `client`, Dokumentation. Das Ziel ist ein „Walking Skeleton“: Alle drei Pakete starten und sind miteinander verbunden, aber es gibt noch keine Spiellogik.

**Bewertung:**
- ✅ Der Plan hält sich an die Architektur (npm Workspaces, kein Express) und verschiebt Routing und `socket.io-client` bewusst auf die Feature-Schritte.
- ✅ Die AI hat vorab geprüft, welche Node-Version installiert ist (v26), und Abhängigkeiten wie `dotenv` und `concurrently` vermieden, weil Node und npm das selbst können.
- ❌ Der erste Entwurf sah die Dokumentation erst am Ende vor. Wir wollten sie nach jeder Iteration, damit sie zum Git-Verlauf passt.

## 8. Iteration 1: Root-Konfiguration

**Ziel:** npm Workspaces und gemeinsame Einstellungen anlegen. Commit `03 workspaces & tooling`.

**Prompt (original):**
> *(Plan freigegeben, Umsetzung von Iteration 1)*

**Prompt (überarbeitet):**
```text
Lege im Repo-Root an: package.json mit npm Workspaces shared, server, client
und Node >= 22; Skripte dev:server, dev:client, test, typecheck, build.
tsconfig.base.json mit strict und noUncheckedIndexedAccess.
.gitignore (node_modules, dist, .env, aber nicht .env.example),
.editorconfig und .gitattributes für LF-Zeilenenden, .nvmrc.
Prüfe, ob .gitattributes bestehende Dateien umschreibt.
```

**Ergebnis:** `package.json`, `tsconfig.base.json`, `.gitignore`, `.editorconfig`, `.gitattributes`, `.nvmrc`.

**Review:**
- ⚠️ Unter Windows ist bei uns `core.autocrlf=true` gesetzt. Damit niemand gemischte Zeilenenden committet, legt `.gitattributes` LF fest. Wir haben mit `git add --renormalize .` geprüft, dass dadurch keine bestehenden Dateien geändert werden.
- ✅ `.gitignore` schließt alle `.env`-Dateien aus, lässt aber `.env.example` zu. So landen keine Zugangsdaten im Repo.

**Verifikation:** `git status` zeigt nur die sechs neuen Dateien.

## 9. Iteration 2: Paket `shared`

**Ziel:** Das gemeinsame Paket mit Datenmodell und festen MVP-Werten anlegen und Vitest einrichten. Commit `03 shared paket`.

**Prompt (original):**
> *(Fortsetzung des freigegebenen Plans, Iteration 2)*

**Prompt (überarbeitet):**
```text
Lege das Workspace-Paket shared als @keyduel/shared an, ohne Build-Schritt
(exports zeigt direkt auf src/index.ts). Übernimm die Typen aus
architecture.md §7 unverändert nach src/types.ts. Lege die festen
MVP-Werte (30 s, 3 s Countdown, max. 8 Personen) in src/constants.ts ab.
Keine leeren Platzhalter für metrics, wordlist, events.
Installiere typescript und vitest einmal im Root und schreibe einen
Smoke-Test. Prüfe mit npm test und npm run typecheck.
```

**Ergebnis:** `shared/package.json`, `tsconfig.json`, `src/types.ts`, `src/constants.ts`, `src/index.ts`, `src/constants.test.ts`. TypeScript und Vitest liegen als devDependencies im Root und gelten für alle Pakete.

**Review:**
- ✅ Die Typen sind 1:1 aus der Architektur übernommen, mit den Kommentaren zu Token und Gnadenfrist.
- ⚠️ `Lobby.players` und `Round.results` sind `Map`s. Socket.IO kann `Map`s nicht als JSON verschicken. Diese Typen sind deshalb nur für den Server-Speicher gedacht. Für die Nachrichten brauchen wir in `events.ts` eigene, flache Typen (z. B. `players: [{ id, name, connected }]` wie in §8). Das berücksichtigen wir beim Multiplayer-Schritt.
- ✅ Imports enden auf `.ts` (`allowImportingTsExtensions`). So funktionieren sie gleich in Vite, Vitest und tsx, ohne Build.
- ✅ `npm install` meldet 0 Schwachstellen.

**Verifikation:** `npm test` → 1 Test bestanden; `npm run typecheck` ohne Fehler.

## 10. Iteration 3: Server-Grundgerüst mit `/health`

**Ziel:** Ein Node-Server, der `/health` beantwortet und Socket.IO-Verbindungen annimmt, konfiguriert nur über Umgebungsvariablen. Commit `03 server skeleton mit /health`.

**Prompt (original):**
> *(Fortsetzung des freigegebenen Plans, Iteration 3)*

**Prompt (überarbeitet):**
```text
Lege das Workspace-Paket server an: Node http-Server ohne Express,
GET /health -> 200 {"status":"ok"}, alles andere 404. Socket.IO am selben
Server, CORS nur für CLIENT_ORIGIN, maxHttpBufferSize begrenzen.
PORT und CLIENT_ORIGIN aus process.env lesen, ungültigen PORT ablehnen,
.env über Node --env-file laden statt dotenv. Keine Namen loggen (NFR-04).
Importiere eine Konstante aus @keyduel/shared, um das Workspace-Wiring
zu beweisen. Prüfe mit curl.
```

**Ergebnis:** `server/package.json`, `tsconfig.json`, `.env.example`, `src/config.ts`, `src/index.ts`. Abhängigkeiten: `socket.io` (Laufzeit), `tsx` und `@types/node` (Entwicklung).

**Review:**
- ✅ Kein Express und kein dotenv. Node bringt mit `--env-file-if-exists` das Laden der `.env` selbst mit.
- ✅ `config.ts` prüft den Port. Mit `PORT=abc` bricht der Server sofort mit einer klaren Meldung ab, statt still auf einem Zufallsport zu starten.
- ✅ `/health` setzt einen CORS-Header nur für die Frontend-Origin, damit der Client den Server beim Laden aufwecken kann (hosting.md).
- ⚠️ **Fehler beim Installieren:** Nach dem ersten `npm install socket.io -w server` stand `socket.io` nicht in `server/package.json` und lag auch nicht in `node_modules`. Aufgefallen ist das, weil wir nach der Installation die `package.json` kontrolliert haben. Der zweite Aufruf mit `--workspace=server` hat funktioniert. Lehre: Nach jeder Installation prüfen, ob die Abhängigkeit wirklich eingetragen ist.
- ⚠️ Der Server läuft auch in Produktion über `tsx`, ohne Build-Schritt. Das ist für das MVP einfach genug. Falls Render-Startzeiten zum Problem werden, ergänzen wir einen `tsc`-Build.

**Verifikation:** `npm run typecheck` ohne Fehler; `curl /health` → `200 {"status":"ok"}`; `curl /foo` → `404`; Socket.IO-Handshake (`/socket.io/?EIO=4&transport=polling`) → `200`.

## 11. Iteration 4: Client-Grundgerüst

**Ziel:** React-App mit Vite, die eine Konstante aus `shared` anzeigt und den Server beim Laden über `/health` weckt. Commit `03 client skeleton`.

**Prompt (original):**
> *(Fortsetzung des freigegebenen Plans, Iteration 4)*

**Prompt (überarbeitet):**
```text
Erzeuge client mit dem offiziellen Vite-Template react-ts und räume es auf:
Demo-Inhalte, Logos und Template-CSS entfernen. Prüfe die generierten
Einstellungen und Abhängigkeiten, statt sie blind zu übernehmen.
Binde @keyduel/shared ein und zeige ROUND_DURATION_MS an. Rufe beim Laden
GET {VITE_SERVER_URL}/health auf und zeige den Status. Die Seite muss auch
ohne Server funktionieren. Server-URL nur aus client/.env.
Noch kein Routing und kein socket.io-client.
Prüfe: typecheck, lint, build und die Seite mit und ohne laufenden Server.
```

**Ergebnis:** `client/` mit `App.tsx`, `net/config.ts`, `net/health.ts`, `vite-env.d.ts`, `.env.example`.

**Review: Was wir am Vite-Template geändert haben**
- ❌ **Kein `strict`-Modus:** Das Template schaltet `strict` in `tsconfig.app.json` nicht ein. Damit hätte der Client schwächere Typprüfungen als `shared` und `server`. Wir haben `strict` und `noUncheckedIndexedAccess` ergänzt.
- ❌ **Doppelte TypeScript-Version:** Das Template trägt `typescript ~7.0.2` noch einmal im Client ein. Wir haben es entfernt, damit alle Pakete die eine Version aus dem Root nutzen.
- ❌ Demo-Dateien (Logos, Bild, `App.css`, Counter-Code), die eigene `.gitignore` und `README.md` gelöscht. Die Root-`.gitignore` deckt alles ab.
- ✅ Den Linter `oxlint` haben wir behalten. Er ist eine einzige, schnelle Abhängigkeit und prüft die Hook-Regeln von React, die der TypeScript-Compiler nicht findet.
- ✅ `checkServerHealth` wirft nie. Ist der Server nicht erreichbar, zeigt die Seite einen Hinweis und bleibt benutzbar. Das ist die Idee aus Phase 2, das Frontend getrennt zu hosten.
- ✅ Der `fetch` wird beim Verlassen der Komponente abgebrochen (`AbortController`). So gibt es kein `setState` auf einer nicht mehr angezeigten Komponente.
- Sprache der Seite auf `de` gesetzt und Titel auf „KeyDuel“.

**Verifikation:** `npm run typecheck`, `npm run lint -w client` und `npm run build` ohne Fehler. Seite headless in Edge gerendert: Mit Server zeigt sie „Tipptest: 30 s“ und „Server: ok“, ohne Server „Server nicht erreichbar (Einzelspieler geht trotzdem)“. `/health` liefert `Access-Control-Allow-Origin: http://localhost:5173`.

## 12. Iteration 5: Setup-Anleitung und Implementierungsdokument

**Ziel:** Die App lässt sich allein mit der README installieren, konfigurieren und starten. Commit `03 README setup & implementation`.

**Prompt (original):**
> *(Fortsetzung des freigegebenen Plans, Iteration 5)*

**Prompt (überarbeitet):**
```text
Ergänze in README.md einen Abschnitt Setup: Voraussetzungen, npm ci,
.env-Vorlagen kopieren (mit Tabelle aller Variablen), Start in zwei
Terminals, Prüfbefehle, Projektstruktur. Lege docs/implementation.md an:
Struktur, technische Entscheidungen mit Begründung, Sicherheit,
Abhängigkeiten, Abweichungen von der Architektur. Prüfe vorher mit einer
frischen Installation (node_modules löschen, npm ci), dass die Anleitung stimmt.
```

**Ergebnis:** Abschnitt „Setup“ in der [README](../README.md), neues Dokument [implementation.md](implementation.md), Root-Skript `npm run lint`.

**Review:**
- ✅ Die Anleitung haben wir nicht nur geschrieben, sondern durchgespielt: `node_modules` gelöscht, `npm ci`, Tests und Typprüfung. Alles lief ohne Fehler, `npm audit` meldet 0 Schwachstellen.
- ✅ `npm ci` statt `npm install` in der Anleitung, damit alle im Team dieselben Versionen aus dem Lockfile bekommen.
- ✅ Die `.env`-Dateien sind optional, weil die Standardwerte lokal passen. Die README sagt das ausdrücklich, damit niemand am Kopieren hängen bleibt.

**Verifikation:** Frische Installation mit `npm ci`, danach `npm test`, `npm run typecheck`, `npm run lint` erfolgreich.

## 13. Iteration 6: Test-Anleitung in der README

**Ziel:** Alle im Team können Schritt 1 selbst starten und prüfen, auch ohne die AI-Sitzung. Commit `03 README test-anleitung`.

**Prompt (original):**
> zeige mir zuerst wie ich alles testen kann
>
> sag mir noch was in dieser iteration getestet wurde und dann schreibe zum readme die schritte um das ganze zu starten und zu testen

**Prompt (überarbeitet):**
```text
Fasse zusammen, welche Prüfungen in Schritt 1 gelaufen sind.
Ergänze in README.md die Start- und Testschritte: automatische Prüfungen
mit erwartetem Ergebnis, manuelle Prüfung von Server (curl), Client
(mit und ohne Server) und Konfiguration (.env, ungültiger Port).
Berücksichtige, dass wir unter Windows/PowerShell arbeiten.
```

**Ergebnis:** In der README beschreiben jetzt eigene Abschnitte das Starten sowie die automatische und die manuelle Prüfung, jeweils mit erwartetem Ergebnis.

**Review:**
- ✅ Hinweis auf `curl.exe` ergänzt: In PowerShell ist `curl` ein Alias für `Invoke-WebRequest`, die Beispiele würden sonst nicht funktionieren.
- ⚠️ Die Browser-Prüfung hat die AI nur in Edge gemacht, und zwar headless. Chrome und Firefox prüfen wir selbst.

## Fazit Schritt 1

Fünf kleine Commits statt eines großen Prompts. Die AI hat das Gerüst schnell erzeugt. Die wichtigen Korrekturen kamen aus dem Review: fehlender `strict`-Modus im Vite-Template, doppelte TypeScript-Version und eine Abhängigkeit, die trotz erfolgreicher Meldung nicht installiert war. Ohne die Prüfung nach jeder Iteration wären diese Fehler erst später aufgefallen.

---

# Phase 3 – Schritt 2: Einzelspieler

## 14. Schritt 2 planen und Branch-Strategie

**Ziel:** Den Einzelspieler (US-01–03) in kleinen, prüfbaren Iterationen umsetzen und die Pull Requests so schneiden, dass sie später nacheinander gemerged werden können.

**Prompt (original):**
> 1. Checke ob der pull request akzeptiert wurde. 2. Checke ob ich mich im richtigen branch befinde. 3. Mache die nächste iteration um das MVP weiterzumachen. 4. Pull requests können erst später akzeptiert werden, kannst du jede iteration so pushen, dass die pull requests einfach nacheinander akzeptiert werden können? *(+ Aufgabenbeschreibung Phase 3)*

**Prompt (überarbeitet):**
```text
Prüfe mit gh, ob PR #2 gemerged ist, und ob der aktuelle Branch noch der
richtige ist. Plane dann Schritt 2 aus docs/implementation.md (Einzelspieler,
US-01–03) als Folge kleiner Commits mit Prüfschritt. Neuer Branch pro Schritt,
abgezweigt vom vorherigen Schritt, PR immer gegen main, damit die PRs
unabhängig vom Review-Zeitpunkt in Reihenfolge gemerged werden können.
```

**Ergebnis:**
- PR #2 war bereits gemerged (Merge-Commit), lokal war `main` aber noch alt, und wir standen noch auf dem gemergten Branch `phase-3-implementierung`. Neuer Branch: `phase-3-einzelspieler` vom aktualisierten `main`.
- Branch-Strategie „gestapelte PRs“: Schritt 3 zweigt später von `phase-3-einzelspieler` ab, zielt aber auch auf `main`. Weil wir mit Merge-Commits mergen, zeigt der spätere PR nach dem Merge des vorherigen nur noch seine eigenen Commits.
- Plan mit fünf Iterationen: Kennzahlen, Wortliste, TypingEngine, Seite, Doku.

**Review:**
- ✅ Die AI hat den gemergten Stand mit `gh pr view` geprüft, statt sich auf den lokalen `main` zu verlassen. Der war veraltet.
- ⚠️ Die AI hatte zwei Varianten angeboten: ein PR pro Commit oder ein PR pro Schritt. Wir haben „ein PR pro Schritt“ gewählt, damit die Reviews überschaubar bleiben.

## 15. Iteration 2.1: Kennzahlen in `shared/metrics`

**Ziel:** WPM, CPM und Genauigkeit als reine Funktionen, mit den Testfällen aus NFR-05. Commit `03 shared metrics`.

**Prompt (überarbeitet):**
```text
Lege shared/src/metrics.ts an: reine Funktionen wpm, cpm, accuracy und
summarize(stats, durationMs) nach den Formeln aus requirements.md.
Werte ungerundet zurückgeben, gerundet wird in der UI. Keine Division durch 0.
Tests: beide Fälle aus NFR-05 plus Randfälle.
```

**Ergebnis:** `metrics.ts`, `metrics.test.ts`, neuer Typ `ResultSummary` in `types.ts` (wird später auch für die Rangliste gebraucht).

**Review:**
- ✅ Die Testfälle sind wörtlich NFR-05: `the cat sat` ergibt 2,2 WPM, 11 CPM und 100 %. `thx⌫e cat sat` ergibt 11 / 12 = 91,7 %.
- ✅ Ohne Anschläge liefert `accuracy` 0 statt `NaN`. Eine Dauer ≤ 0 wirft einen Fehler, statt still `Infinity` anzuzeigen.
- ⚠️ Die Genauigkeit vergleichen wir mit `toBeCloseTo`, weil 11 / 12 keine endliche Dezimalzahl ist.

**Verifikation:** `npm test -w shared` → 6 Tests bestanden; `npm run typecheck` ohne Fehler.

## 16. Iteration 2.2: Wortliste in `shared/wordlist`

**Ziel:** Pro Test eine zufällige Wortfolge aus den 200 häufigsten englischen Wörtern (FR-02). Commit `03 shared wordlist`.

**Prompt (überarbeitet):**
```text
Lege shared/src/wordlist.ts an: Liste der 200 häufigsten englischen Wörter
(nur a–z) und randomWords(count, list, random). Der Zufallsgenerator soll
austauschbar sein, damit Tests deterministisch sind. Lege die Anzahl Wörter
pro Test als Konstante in constants.ts ab und begründe den Wert.
Tests: 200 eindeutige Einträge, nur Kleinbuchstaben, feste Folge mit festem Zufall.
```

**Ergebnis:** `wordlist.ts`, `wordlist.test.ts`, Konstante `WORDS_PER_TEST = 100` (reicht für 200 WPM in 30 s).

**Review: Was wir am AI-Code geändert haben**
- ❌ **Index außerhalb der Liste:** Der erste Entwurf war `list[Math.floor(random() * list.length)]!`. Das `!` hat die Warnung von `noUncheckedIndexedAccess` stummgeschaltet. Liefert ein eingesetzter Generator genau `1`, wäre der Index gleich `list.length` und das Ergebnis `undefined`, ohne dass TypeScript oder ein Test das gemerkt hätte. Mit `Math.random()` passiert das nie, mit einem Test-Generator aber schon. Jetzt wird der Index begrenzt, und ein eigener Test prüft den Fall `random = () => 1`.
- ⚠️ **Herkunft der Liste:** Die Wörter stammen aus dem Trainingswissen der AI und entsprechen gängigen Häufigkeitslisten. Die genaue Rangfolge haben wir nicht nachgeprüft. Für „leichte Wörter“ reicht das, für eine Sprachauswahl (US-07) würden wir eine Quelle angeben.
- ✅ Der Test prüft, dass alle 200 Wörter verschieden sind. Doppelte Einträge wären beim Abtippen einer AI-Liste ein typischer Fehler.

**Verifikation:** `npm test -w shared` → 11 Tests bestanden; `npm run typecheck` ohne Fehler.

## 17. Iteration 2.3: TypingEngine (iterativ entwickelt)

**Ziel:** Die komplexeste Logik des Einzelspielers: Tastendrücke auswerten, Zeichen einstufen, Zähler führen. Bewusst in mehreren Durchgängen statt mit einem Prompt. Commit `03 typing engine`.

**Prompt (überarbeitet), Durchgang 1:**
```text
Schreibe client/src/typing/engine.ts als reinen Zustand ohne React und Timer:
createTypingState(words), typeChar, backspace, space, toStats -> TypingStats.
Regeln aus US-02: Backspace nur im aktuellen Wort, Leertaste springt zum
nächsten Wort. errorKeystrokes zählt falsche Anschläge, auch wenn korrigiert.
Schreibe zuerst Tests: beide NFR-05-Fälle und Sonderfälle (Überlänge,
Leertaste im leeren Wort, übersprungene Zeichen, ein unkorrigierter Tippfehler).
```

**Durchgang 1 – Fehler gefunden und Ursache analysiert:**
Der Test „ein falscher Buchstabe ohne Korrektur zählt als ein Fehler“ schlug fehl:

```text
'thx cat'  erwartet: errorKeystrokes 1, incorrectChars 1
           erhalten: errorKeystrokes 2, incorrectChars 2
```

Ursache: Der AI-Entwurf hat die Leertaste am ganzen Wort gemessen (`text !== target` → Fehler). Das `x` war aber schon als Fehler gezählt. Die Leertaste kam an der richtigen Stelle und wurde trotzdem noch einmal als Fehler gezählt. Ein einziger Tippfehler hätte die Genauigkeit doppelt gesenkt.

Wir haben das nicht mit einem weiteren Sonderfall überdeckt, sondern die Regel geändert: Die Leertaste wird wie jeder andere Anschlag an ihrer **Position** gemessen. Sie ist richtig, wenn das getippte Wort genau so lang ist wie das Ziel (Funktion `spaceFits`). Die NFR-05-Fälle bleiben gleich, `th␣` (Leertaste statt `e`) bleibt ein Fehler.

**Prompt (überarbeitet), Durchgang 2 – Refactoring:**
```text
Die Seite muss jedes Zeichen gleich einstufen wie toStats. Ziehe den
Zeichenvergleich in eine Funktion markWord(target, text) ->
[{ char, status: correct | incorrect | extra | pending }] und nutze sie in
toStats. Begrenze überzählige Zeichen pro Wort und ergänze isComplete.
```

**Ergebnis:** `engine.ts` mit `markWord`, `isComplete`, `MAX_EXTRA_CHARS = 10`; `engine.test.ts` mit 11 Tests.

**Review:**
- ✅ Durch `markWord` gibt es nur noch eine Stelle, die über „richtig/falsch“ entscheidet. Anzeige und Rechnung können nicht auseinanderlaufen.
- ✅ Die Begrenzung auf 10 überzählige Zeichen verhindert, dass ein Wort (z. B. bei gedrückt gehaltener Taste) unbegrenzt wächst und die Anzeige sprengt.
- ✅ Die Engine kennt weder React noch Zeit. Timer und Tastatur kommen in der nächsten Iteration dazu.
- ⚠️ Festgelegt und dokumentiert: Übersprungene Zeichen (`th␣`) zählen weder als richtig noch als falsch, nur die Leertaste ist ein Fehler. Das ist eine Entscheidung, keine Vorgabe aus den Anforderungen.

**Verifikation:** `npm test` → alle Tests bestanden (Client: 11); `npm run typecheck`, `npm run lint` ohne Fehler.

## 18. Iteration 2.4: Einzelspieler-Seite

**Ziel:** Die Startseite zeigt sofort einen Tipptest mit Restzeit, Live-Markierung und Ergebnis (US-01–03). Commit `03 solo seite`.

**Prompt (überarbeitet):**
```text
Baue die Einzelspieler-Seite auf der Engine auf, ohne neue Abhängigkeit:
- Hook useTypingTest(durationMs): Timer startet mit dem ersten Tastendruck,
  Ende über Zeitstempel (performance.now), nicht über gezählte Intervalle.
  Nach Ablauf Eingaben ignorieren. Ergebnis mit summarize aus shared.
- WordDisplay: Zeichen nach markWord einfärben, Fehler zusätzlich
  unterstreichen, aktuelle Zeile sichtbar halten.
- ResultView: WPM, CPM, Genauigkeit, richtige und falsche Zeichen,
  gerundet erst hier. Button "Neuer Test".
- Eingabe über ein unsichtbares, fokussiertes <input>.
Prüfe die Seite im echten Browser, nicht nur mit Unit-Tests.
```

**Ergebnis:** `typing/useTypingTest.ts`, `pages/SoloPage.tsx`, `components/WordDisplay.tsx`, `components/ResultView.tsx`, Styles in `index.css`. `App.tsx` zeigt jetzt die Einzelspieler-Seite und weiterhin den Server-Status.

**Review: Was wir geändert haben**
- ❌ **Fokus-Falle:** Der Entwurf hat den Fokus bei `onBlur` während der Runde sofort zurück ins Eingabefeld gesetzt. Dann kommt man mit der Tastatur nicht mehr aus dem Feld heraus, was für die Barrierefreiheit schlecht ist. Gestrichen: Ein Klick auf den Text holt den Fokus zurück.
- ❌ **Linter-Warnung `set-state-in-effect`:** Das vorzeitige Ende („alle Wörter getippt“) lief über einen `useEffect`, der bei jeder Änderung `finish()` aufrufen konnte. Das ist ein zusätzlicher Render und schwer nachzuvollziehen. Weil das Ende direkt aus dem Tastendruck folgt, prüft jetzt `handleKey` den neuen Zustand. Gefunden hat das `oxlint`, nicht die AI.
- ✅ **Zeit über Zeitstempel:** Das Intervall (100 ms) aktualisiert nur die Anzeige. Ob die Zeit abgelaufen ist, entscheidet `performance.now()`. Kommt ein Tastendruck nach Ablauf, aber vor dem nächsten Intervall, wird er trotzdem abgewiesen. So hat jede Person genau 30 s, auch wenn der Browser das Intervall verzögert.
- ✅ Backspace startet den Timer nicht. Tasten mit Strg/Alt/Meta (z. B. Strg+R) bleiben beim Browser.
- ✅ Keine neue Abhängigkeit, `npm audit` meldet 0 Schwachstellen.

**Verifikation:**
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` ohne Fehler.
- **Im Browser geprüft:** Die AI hat Edge headless über das DevTools-Protokoll gesteuert, echte Tastendrücke geschickt und den DOM ausgelesen. Eingabe: erstes Wort mit Tippfehler und Backspace, zweites Wort richtig, drittes Wort mit unkorrigiertem Fehler.

  | Prüfung | Ergebnis |
  |---|---|
  | Fokus beim Laden | im Eingabefeld ✅ |
  | Timer vor dem ersten Zeichen / danach | 30 s / 29 s ✅ |
  | Falsches Zeichen | markiert und unterstrichen ✅ |
  | Ergebnis nach 30 s | 14 richtige, 1 falsches Zeichen, 87,5 % (14 von 16 Anschlägen), 28 CPM, 6 WPM: stimmt mit der Handrechnung überein ✅ |
  | Tippen nach Ablauf | wird ignoriert ✅ |
  | „Neuer Test“ | neue Wörter, Timer 30 s, Fokus wieder im Feld ✅ |

- ⚠️ Geprüft nur in Edge. Chrome und Firefox prüfen wir selbst (Abnahme-Demo).

## 19. Iteration 2.5: Dokumentation Einzelspieler

**Ziel:** Implementierung, Tipp-Regeln und Prüfschritte so festhalten, dass das Team den Einzelspieler ohne die AI-Sitzung erklären und testen kann. Commit `03 docs einzelspieler`.

**Prompt (überarbeitet):**
```text
Ergänze docs/implementation.md um Schritt 2: neue Dateien, Datenfluss,
Tipp-Regeln als Tabelle, Entscheidungen mit Begründung, Abweichungen von
architecture.md. Ergänze in der README eine manuelle Prüfung des
Einzelspielers mit erwartetem Ergebnis und einem Rechenbeispiel, das man
per Hand nachprüfen kann.
```

**Ergebnis:** Abschnitt „Einzelspieler“ in [implementation.md](implementation.md) mit Tipp-Regeln und Entscheidungen; Abschnitt „3. Einzelspieler“ in der [README](../README.md).

**Review:**
- ✅ Zwei kleine Abweichungen von der Architektur sind jetzt dokumentiert: der Ordner `client/src/components/` und der Typ `ResultSummary`.
- ✅ Das Rechenbeispiel in der README haben wir nachgerechnet: 14 / 15 Anschlägen = 93,3 %.

## Fazit Schritt 2

Die wichtigsten Korrekturen kamen wieder aus Tests und Werkzeugen, nicht aus dem ersten AI-Vorschlag:
- Ein Unit-Test hat gezeigt, dass ein einziger Tippfehler doppelt gezählt wurde. Wir haben die Ursache behoben (Leertaste nach Position statt nach ganzem Wort), statt den Test anzupassen.
- Ein `!` hat einen möglichen Index außerhalb der Wortliste versteckt.
- Der Linter hat einen unnötigen Effekt gefunden, das Review eine Fokus-Falle.

Die TypingEngine ist bewusst in zwei Durchgängen entstanden: erst die Regeln mit Tests, dann das Refactoring (`markWord`) für die Anzeige. Damit ist der erste Must-Teil des MVP (US-01–03) fertig. Als Nächstes folgt der Multiplayer (Schritt 3) auf einem eigenen Branch.

---

# Phase 3 – Schritt 3: Multiplayer

## 20. Schritt 3 planen

**Prompt (original):**
> mache die nächste iteration mit dem multiplayer

**Prompt (überarbeitet):**
```text
Setze Schritt 3 aus docs/implementation.md um: Multiplayer nach
architecture.md §6–9 (Events, Fehlercodes, Sonderfälle). PR #3 ist noch
offen, deshalb neuer Branch phase-3-multiplayer von phase-3-einzelspieler,
PR gegen main. Kleine Commits in dieser Reihenfolge: shared (Events,
Validierung) -> Server-Logik ohne Netzwerk mit Tests -> Gateway mit
Integrationstest -> Client. Jede neue Abhängigkeit begründen.
```

**Ergebnis:** Sieben Iterationen: Events und Validierung, LobbyService, RoundService, Gateway, Refactoring der Tipp-Komponente, Lobby-Seite, Doku. Die Server-Logik kennt Socket.IO nicht, sie meldet Änderungen über ein `Notifier`-Interface. So lässt sie sich ohne Netzwerk testen.

## 21. Iteration 3.1: Events und Eingabeprüfung in `shared`

**Ziel:** Nachrichtentypen aus architecture.md §8 und Prüfregeln, die Client und Server gemeinsam nutzen. Commit `03 shared events & validierung`.

**Prompt (überarbeitet):**
```text
Lege shared/src/events.ts an: Fehlercodes, Ack-Typ, alle Events aus
architecture.md §8 als Socket.IO-Interfaces (ClientToServerEvents,
ServerToClientEvents). Nur flache Typen, keine Maps, kein Token in
Nachrichten an alle. Lege shared/src/validation.ts an: normalizeName (1–20
Zeichen), normalizeLobbyCode, isValidStats (Typen + Plausibilität).
Neue Konstanten (Gnadenfrist, Puffer, 30 min Inaktivität) nach constants.ts.
```

**Ergebnis:** `events.ts`, `validation.ts` mit 7 Tests, neue Konstanten.

**Review:**
- ✅ Die Typen von Socket.IO gelten nur beim Kompilieren. Ein manipulierter Client kann trotzdem alles schicken. Deshalb gibt es `validation.ts` für die Prüfung zur Laufzeit.
- ⚠️ **Namenslänge:** `name.length` hätte Emojis doppelt gezählt (UTF-16). Wir zählen Code Points (`[...name].length`), ein Test prüft 20 Emojis.
- ✅ Unsichtbare Zeichen (z. B. Zero-Width-Space) sind im Namen verboten, damit niemand einen leeren oder gleich aussehenden Namen erzeugt.
- ✅ Im Lobby-Code fehlen 0/O und 1/I, damit man ihn auch abtippen kann. Mit 32 Zeichen bleibt es bei ca. 1 Mrd. Möglichkeiten (architecture.md §10).
- ⚠️ `isValidStats` verhindert unsinnige Werte (negativ, Kommazahlen, mehr Zeichen als Anschläge, über 30 Anschläge/s). Gegen Schummeln schützt es nicht, das bleibt ein akzeptiertes Risiko (architecture.md §11).

**Verifikation:** `npm test -w shared` → 18 Tests bestanden; `npm run typecheck` ohne Fehler.

## 22. Iteration 3.2: LobbyService

**Ziel:** Lobbys erstellen, beitreten, verlassen, Gnadenfrist und Löschen nach Inaktivität, ohne Netzwerk testbar. Commit `03 lobby service`.

**Prompt (überarbeitet):**
```text
Lege server/src/lobby/ an: ids.ts (Code, ID, Token mit node:crypto),
store.ts (Map Code -> Lobby), view.ts (lobby:state ohne Token),
service.ts (create, join, rejoin, leave, disconnect mit 10 s Gnadenfrist,
sweepInactive nach 30 min). Änderungen über ein Notifier-Interface melden,
kein Socket.IO im Service. Alle Regeln aus architecture.md §9 als Tests,
Timer mit vi.useFakeTimers.
```

**Ergebnis:** `lobby/ids.ts`, `store.ts`, `view.ts`, `service.ts`, `notifier.ts`, Test-Hilfe `test/recorder.ts`, 14 Tests.

**Review:**
- ✅ Codes und Tokens kommen aus `node:crypto`. Mit `Math.random` ließe sich ein Token erraten und z. B. der Host übernehmen.
- ✅ `toLobbyState` kopiert die Felder einzeln, statt `...player` zu verwenden. Sonst würde das Token an alle gehen. Ein Test prüft, dass es nicht im JSON steht.
- ✅ Der Service nimmt `unknown` an und prüft selbst (`normalizeName`, `normalizeLobbyCode`). So muss sich das Gateway nicht darum kümmern, ob es an alles gedacht hat.
- ⚠️ Getrennte Personen in der Gnadenfrist belegen ihren Platz weiter. Sonst könnte jemand, der kurz neu lädt, wegen `FULL` nicht zurück.
- ⚠️ Doppelte Namen sind erlaubt. Personen werden über die ID unterschieden, die Anforderungen verlangen nichts anderes.

**Verifikation:** `npm test -w server` → 14 Tests bestanden; `npm run typecheck` ohne Fehler.

## 23. Iteration 3.3: RoundService und Rangliste

**Ziel:** Runde starten, Countdown, Ergebnisse sammeln, Rangliste. Commit `03 round service`.

**Prompt (überarbeitet):**
```text
Lege server/src/round/service.ts an: start (nur Host, >= 2 verbundene,
Phase waiting/results), Countdown 3 s, Frist Start + 30 s + 5 s,
submit mit Fehlercodes aus architecture.md §8, Rangliste nach WPM, bei
Gleichstand Genauigkeit, Fehlende ohne Wertung am Ende. Der LobbyService
soll den RoundService informieren, wenn jemand geht oder die Lobby endet,
ohne dass die beiden sich gegenseitig importieren. Tests für alle Regeln
aus §9, Wörter im Test fest vorgeben.
```

**Ergebnis:** `round/service.ts`, 14 Tests. Der LobbyService bekommt ein kleines Interface `LobbyHooks` (`playersChanged`, `closed`), das der RoundService erfüllt.

**Review:**
- ✅ Kein gegenseitiger Import: Der LobbyService kennt nur das Interface. Ohne Hooks (z. B. in den Lobby-Tests) gibt es leere Standard-Hooks.
- ⚠️ **Entscheidung zu Verbindungsabbrüchen:** Die AI hatte zuerst vorgeschlagen, getrennte Personen sofort nicht mehr abzuwarten. Dann ginge das Ergebnis verloren, wenn jemand nach einem kurzen Netzwerkausfall wieder verbunden ist. Wir warten deshalb auf alle, die noch in der Lobby sind, auch während der Gnadenfrist. Spätestens die Frist (+5 s) oder das Entfernen nach 10 s beendet die Runde. Beide Fälle haben einen Test.
- ⚠️ `round:result` mit `roundNr: '1'` (String) wird als `WRONG_ROUND` abgelehnt. Der Vergleich ist `!==` ohne Umwandlung, der Test prüft das.
- ✅ Doppelt gesendete Ergebnisse überschreiben das erste nicht.
- ❌ **Test ohne Aussage:** Ein generierter Test enthielt `expect(others).toHaveLength(2)`. Das prüft nichts, die Zeile stand nur da, damit die Variable benutzt wird. Wir haben den Test so umgebaut, dass er die Antwort auf das zweite Ergebnis prüft.
- ⚠️ Der Test „Host verlässt während der Runde“ würde auch ohne den `closed`-Hook bestehen, weil `finish` zusätzlich prüft, ob die Lobby noch existiert. Beides bleibt drin: Der Hook räumt die Timer auf, die Prüfung ist eine zweite Absicherung.

**Verifikation:** `npm test -w server` → 28 Tests bestanden; `npm run typecheck` ohne Fehler.

## 24. Iteration 3.4: Gateway und Integrationstest

**Ziel:** Socket.IO-Events an die Services anbinden und den Demo-Ablauf über echte Verbindungen testen. Commit `03 socket gateway`.

**Prompt (überarbeitet):**
```text
Lege server/src/gateway.ts an: alle Events aus architecture.md §8, jede
Anfrage bekommt genau ein Ack, Fehler im Handler führen nicht zum Absturz.
Die Person einer Verbindung steht nur in socket.data. Trenne den Aufbau
des Servers (app.ts) vom Start (index.ts), damit ein Test einen Server
auf Port 0 starten kann. Integrationstest mit socket.io-client:
Demo aus mvp.md, Host verlässt, Neu laden mit Token, kaputte Payloads.
Prüfe npm audit nach der Installation.
```

**Ergebnis:** `gateway.ts`, `app.ts`, `socketNotifier.ts`, `types.ts`, `index.ts` verkleinert, Integrationstest `gateway.test.ts` (5 Tests). Neue Dev-Abhängigkeit `socket.io-client` (dasselbe Projekt wie `socket.io`, wird im Client ohnehin gebraucht).

**Review: Was wir geändert haben**
- ❌ **Sicherheitslücke in einer Abhängigkeit:** Nach `npm install socket.io-client` meldete `npm audit` 3 Schwachstellen (high) in `ws` (GHSA-37g9-w4hg-h9qr, Speicher-DoS). Ursache: Auch die neueste Version von `engine.io-client` pinnt `ws` auf `~8.21.0`, behoben ist es erst ab 8.22.3. Der Vorschlag von `npm audit fix --force` war, `socket.io-client` auf 4.2.0 **zurückzustufen**. Das haben wir abgelehnt. Stattdessen erzwingt ein `overrides`-Eintrag in der Root-`package.json` `ws ^8.22.3`. Das ist dieselbe Major-Version, die der Server schon nutzt (8.23.1). Danach: 0 Schwachstellen, alle Tests grün. Den Override entfernen wir, sobald `engine.io-client` selbst aktualisiert.
- ❌ **Override griff zuerst nicht:** npm hat die alte `ws`-Version aus `package-lock.json` immer wieder hergestellt. Erst nach dem Löschen des veralteten Lock-Eintrags hat npm neu aufgelöst. Lehre wie in Schritt 1: Nach jeder Installation prüfen (`npm ls ws`, `npm audit`), nicht der Ausgabe von `npm install` vertrauen.
- ❌ **CORS schützt WebSockets nicht:** Die Architektur sagt „CORS erlaubt nur die Domain des Frontends“. Browser wenden CORS aber nicht auf WebSocket-Verbindungen an. Eine fremde Webseite hätte sich also trotzdem verbinden können. Jetzt prüft `allowRequest` den `Origin`-Header selbst, ein Test verbindet sich mit `https://evil.example` und wird abgelehnt.
- ✅ **Reihenfolge beim Beitritt:** Der Service meldet `lobby:state` an den Room, bevor die neue Verbindung im Room ist. Deshalb schickt das Gateway nach dem Beitritt den Zustand noch einmal direkt an die neue Verbindung. Ohne das hätte die erstellende Person ihre eigene Lobby zunächst nicht gesehen.
- ✅ Alte Verbindungen (z. B. zweiter Tab) verlieren ihre Zuordnung, und ihr `disconnect` trennt nicht die neue Verbindung.
- ⚠️ Bekannte Lücke: Wer während einer laufenden Runde neu lädt, bekommt die Wörter nicht noch einmal und steht ohne Wertung in der Rangliste. Für das MVP reicht das.

**Verifikation:** `npm test -w server` → 33 Tests bestanden (davon 5 über echte Verbindungen, ca. 4 s); `npm run typecheck` ohne Fehler; `npm audit` → 0 Schwachstellen.

## 25. Iteration 3.5: Refactoring – Tipptest als wiederverwendbare Komponente

**Ziel:** Der Multiplayer braucht denselben Tipptest, aber mit vorgegebenen Wörtern und gemeinsamem Start nach dem Countdown. Das Verhalten des Einzelspielers soll gleich bleiben. Commit `03 refactor typing test`.

**Prompt (überarbeitet):**
```text
Refactoring ohne Verhaltensänderung im Einzelspieler: Mache aus
useTypingTest + SoloPage eine Komponente TypingTest(words, durationMs,
startAt?, onFinish, onEscape?). Ohne startAt startet der Timer mit dem
ersten Zeichen, mit startAt (performance.now) für alle gleichzeitig nach
einem Countdown; vorher werden Tasten ignoriert. onFinish genau einmal.
Neuer Test = neuer key statt restart-Funktion. Prüfe danach den
Einzelspieler mit demselben Browser-Test wie in Schritt 2.
```

**Ergebnis:** `components/TypingTest.tsx` (Tastatur, Anzeige), `typing/useTypingTest.ts` mit Phase `countdown`, `SoloPage.tsx` nur noch 30 Zeilen.

**Review:**
- ✅ **Neuer Test über `key`:** Statt jeden Zustand in einer `restart`-Funktion von Hand zurückzusetzen, erzeugt React die Komponente neu. Damit kann man keinen Zustand mehr vergessen.
- ✅ **`onFinish` über Refs:** Timer und Tastendruck lesen den aktuellen Tippzustand aus einer Ref. Mit einem Wert aus dem State hätte das Intervall einen veralteten Stand gemeldet (Stale Closure). Eine zweite Ref `finished` stellt sicher, dass das Ergebnis genau einmal gemeldet wird, auch wenn Intervall und Tastendruck gleichzeitig das Ende erkennen.
- ✅ Im Multiplayer misst jeder Client die 30 s selbst ab dem Ende seines Countdowns (architecture.md §8). Die Uhren müssen dafür nicht synchron sein.
- ⚠️ Beim Test lief bei uns schon ein Vite-Dev-Server auf Port 5173, der zweite Start brach ab. Wir haben geprüft, dass der laufende Server die aktuellen Dateien ausliefert, bevor wir dem Ergebnis vertraut haben.

**Verifikation:** `npm run typecheck`, `npm run lint`, `npm test` ohne Fehler. Browser-Test aus Schritt 2 in Edge headless erneut: Fokus, Timer, Markierung, Ergebnis (12 richtige Zeichen, 12 / 14 = 85,7 %, 24 CPM), „Neuer Test“, alles wie vorher.

## 26. Iteration 3.6: Lobby-Seite im Client

**Ziel:** Lobby erstellen, per Link beitreten, gemeinsam tippen, Rangliste, weitere Runde (US-04, US-05). Commit `03 client lobby`.

**Prompt (überarbeitet):**
```text
Baue den Multiplayer im Client:
- net/socket.ts: eine typisierte Socket.IO-Verbindung, erst bei Bedarf
  aufbauen; Anfragen mit Timeout, die nie werfen.
- Token im sessionStorage, nach (Neu-)Verbinden automatisch lobby:rejoin.
- Routing nur für / und /lobby/:code, ohne Router-Bibliothek.
- Startseite: Einzelspieler + "Lobby erstellen". Lobby-Seite: Name eingeben,
  Mitglieder, Link kopieren, Start nur für den Host ab 2 Personen,
  Countdown + TypingTest, Rangliste, nächste Runde, verlassen.
- Fehlercodes als verständliche Meldungen.
Prüfe die Demo aus mvp.md mit zwei Browser-Tabs.
```

**Ergebnis:** `net/socket.ts`, `net/session.ts`, `router.ts`, `lobby/useLobby.ts`, `lobby/messages.ts`, `pages/HomePage.tsx`, `pages/LobbyPage.tsx`, Komponenten `NameForm`, `PlayerList`, `InviteLink`, `RankingTable`, `format.ts`. Neue Abhängigkeit im Client: `socket.io-client`.

**Review:**
- ❌ **Doppelter Cast:** Der erste Entwurf von `request()` hatte `socket.timeout(...) as unknown as KeyDuelSocket`. Ein solcher Cast schaltet die Typprüfung ab, und sie würde Fehler zwischen Client und Server nicht mehr melden. Mit dem Typ `ReturnType<KeyDuelSocket['timeout']>` geht es ohne Cast.
- ✅ **Kein `leave` beim Verlassen der Seite:** Es lag nahe, im Cleanup des Effekts `lobby:leave` zu schicken. Im React-StrictMode wird der Effekt beim Entwickeln aber einmal auf- und wieder abgebaut, dann würde der Host seine eigene Lobby sofort schließen. `leave` gibt es deshalb nur über den Button. Wer einfach weg navigiert, bleibt verbunden, und beim Erstellen einer neuen Lobby verlässt das Gateway die alte.
- ✅ Kein `react-router`: Für zwei Seiten reichen 30 Zeilen mit `useSyncExternalStore` und `history.pushState`.
- ✅ Der Name wird im Formular mit derselben Funktion geprüft wie auf dem Server (`normalizeName`). `maxLength` am Eingabefeld haben wir bewusst weggelassen, weil es UTF-16-Einheiten zählt und z. B. Emojis zu früh abschneiden würde.
- ✅ Der Host muss das Verlassen bestätigen, weil die Lobby dann für alle endet.
- ⚠️ Wer während einer Runde neu lädt, sieht „Du spielst ab der nächsten Runde mit“ (bekannte Lücke aus Iteration 3.4).

**Verifikation:** `npm run typecheck`, `npm run lint`, `npm run build` ohne Fehler. **Abnahme-Demo im Browser:** Zwei getrennte Tabs (Anna, Ben) in Edge headless, gesteuert über das DevTools-Protokoll, gegen den lokalen Server:

| Prüfung | Ergebnis |
|---|---|
| Lobby erstellen → URL `/lobby/F6SFW7`, Einladungslink | ✅ |
| Ben öffnet Link, leerer Name wird abgelehnt, Beitritt mit Name | ✅ |
| Anna sieht Ben (Host- und „du“-Markierung), Ben hat keinen Start-Button | ✅ |
| Ben lädt neu und ist weiter in der Lobby (Token) | ✅ |
| Countdown 3-2-1 bei beiden, gleiche Wörter, Tasten im Countdown ignoriert | ✅ |
| Rangliste bei beiden gleich: Anna 4 WPM (10 Zeichen), Ben 2 WPM (5 Zeichen) = Handrechnung | ✅ |
| Zweite Runde mit neuen Wörtern | ✅ |
| Host verlässt → Ben sieht „Der Host hat die Lobby verlassen.“ | ✅ |
| Unbekannte Lobby → „Diese Lobby gibt es nicht (mehr).“ | ✅ |

⚠️ Getestet in Edge, auf einem Rechner. Chrome, Firefox und zwei Geräte in verschiedenen Netzen (NFR-02) prüfen wir selbst.

## 27. Iteration 3.7: Dokumentation Multiplayer

**Ziel:** Architektur der Umsetzung, Regeln, Sicherheitsmaßnahmen, Abweichungen und Prüfschritte festhalten. Commit `03 docs multiplayer`.

**Prompt (überarbeitet):**
```text
Ergänze docs/implementation.md um Schritt 3: Schichten und Datenfluss,
Regeln aus architecture.md §9 mit dem Test, der sie prüft, Entscheidungen,
bekannte Einschränkungen, Sicherheit, neue Abhängigkeiten inkl. Override,
alle Abweichungen von architecture.md §8 und §13. README: manuelle
Prüfung des Multiplayers als Abnahme-Demo, auch mit zwei Geräten.
Prüfe die Setup-Anleitung vorher in einem frischen Klon mit npm ci.
```

**Ergebnis:** Abschnitt „Multiplayer“ in [implementation.md](implementation.md) mit Regeltabelle und Testverweisen, sechs dokumentierte Abweichungen, README-Abschnitt „4. Multiplayer“ mit Anleitung für zwei Geräte.

**Review:**
- ✅ **Frischer Klon:** `git clone`, `npm ci`, `npm audit` (0), `npm test` (62 Tests), `npm run typecheck`, `npm run build` ohne Fehler. Damit ist sicher, dass Lockfile und Override zusammenpassen. Den Klon haben wir in einem eigenen Ordner gemacht, damit laufende Dev-Server nicht gestört werden.
- ✅ Die Abweichungen von der API in §8 (`result: … | null`, neue Fehlercodes `NOT_IN_LOBBY` und `INVALID_INPUT`) haben wir erst beim Gegenlesen von architecture.md gegen den Code gefunden. Sie sind jetzt dokumentiert.
- ✅ Anleitung für zwei Geräte ergänzt: Ohne angepasste `CLIENT_ORIGIN` würde die neue Origin-Prüfung die Verbindung vom zweiten Gerät ablehnen.
- ⚠️ Die README-Zeile „Server stoppen und neu starten“ beschreibt das Verhalten laut Code (`lobby:rejoin` → `NOT_FOUND`). Die AI hat sie nicht im Browser getestet, weil der Dev-Server in unserem Terminal lief.

## Fazit Schritt 3

Alle Must-Stories (US-01–05) sind umgesetzt. Die Demo aus mvp.md läuft im Browser.

Was gut funktioniert hat:
- Zuerst die Server-Logik ohne Netzwerk, mit 28 Unit-Tests, erst dann das Gateway. Der Integrationstest mit echten Verbindungen lief danach auf Anhieb.
- Die Browser-Prüfung mit zwei Tabs hat die ganze Demo abgedeckt, inklusive Neuladen und Host-Weggang.

Was wir korrigieren mussten:
- **Sicherheit:** `npm audit` hat nach dem Installieren von `socket.io-client` eine Lücke gefunden. Der automatische Vorschlag der Werkzeuge (Downgrade auf 4.2.0) wäre falsch gewesen. Außerdem hat die Origin-Prüfung für WebSockets gefehlt, obwohl die Architektur „CORS nur für das Frontend“ verspricht.
- **Typsicherheit:** ein doppelter Cast (`as unknown as`), der die Prüfung zwischen Client und Server ausgehebelt hätte.
- **Test ohne Aussage:** ein generierter Test, der nichts geprüft hat.
- **Design:** Getrennte Personen werden abgewartet, damit ihr Ergebnis nach einem kurzen Verbindungsabbruch nicht verloren geht.

Offen für die Abnahme: Chrome, Firefox und zwei Geräte in verschiedenen Netzen (NFR-02, NFR-03).

---

# Phase 4 – Qualitätssicherung und Testing

Ergebnisse im Detail: [testing.md](testing.md) (Strategie, Metriken, AI-Tests) und [review.md](review.md) (Review, Fehler). Hier stehen nur Prompts und Reflexion.

## 28. Testfälle aus den Anforderungen generieren lassen

**Ziel:** Fehlende Tests für die beiden ungetesteten Client-Hooks (`useTypingTest`, `useLobby`), ohne dass die AI die Annahmen des Codes übernimmt.

**Prompt (original):**
> ja passt mache das … vermeide wiederholungen, mache es kiss aber trotzdem so dass es die anforderungen der aufgabe erfüllt *(+ Aufgabenbeschreibung Phase 4)*

**Prompt (überarbeitet, an eine eigene AI-Session):**
```text
Erzeuge Vitest-Tests für client/src/typing/useTypingTest.ts und
client/src/lobby/useLobby.ts. Leite die Erwartungen aus docs/requirements.md
(US-01–05, NFR-05), architecture.md §8–§9 und implementation.md ab, NICHT aus dem
Code. Jeder Testname beginnt mit der Anforderungs-ID. Positive, negative und
Grenzfälle. Socket per vi.mock ersetzen, Fake-Timer inkl. performance.
Schreibe die Dateien in ein Scratch-Verzeichnis, führe sie nicht aus und passe
sie nicht an die Implementierung an. Melde unklare Anforderungen.
```

**Ergebnis:** 63 Tests, 2 davon rot, und 7 gemeldete Unklarheiten in den Anforderungen.

**Review:**
- ❌ Die zwei roten Tests waren Fehler der AI (T-1: 33 s in einem `act()` vorgespult). Wir haben das mit einer Probe bestätigt, bevor wir den Test geändert haben. Den Code haben wir nicht angepasst.
- ⚠️ Unrealistische Testdaten (T-2), Tests mit irreführendem Namen (T-3) und 6 doppelte Tests (T-4). Viele Tests bedeuten nicht automatisch mehr Qualität.
- ✅ Einige Fälle hatten wir selbst nicht bedacht, z. B. eine Eingabe genau am Zeitende oder einen veralteten Callback. Auch die gemeldete Unklarheit „Leertaste nach dem letzten Wort?“ war berechtigt.

## 29. Systematischer AI-Code-Review

**Prompt (an eine eigene AI-Session, nur Lesezugriff):**
```text
Systematischer Code-Review von shared/, server/, client/ (ohne Tests) gegen
docs/requirements.md und architecture.md §8–§11. Für JEDE Datei alle Kategorien:
A Bugs/Logik, B Fehlerbehandlung/Eingabeprüfung, C Security, D Wartbarkeit,
E Komplexität/Duplikation. Tabelle: Nr | Kategorie | Datei:Zeile | Befund |
Schwere | konkretes Auslöseszenario. Keine allgemeinen Ratschläge.
```

**Ergebnis:** 14 Befunde (R-01–R-14).

**Review:**
- ✅ Zwei echte Fehler im Zusammenspiel von Client und Server, die kein Test gefunden hatte (R-01, R-02). R-02 haben wir im Quellcode von socket.io-client nachgeprüft.
- ❌ R-08 beschreibt ein „Ping-Pong“ zwischen zwei Tabs, das es nicht geben kann. R-10 ist bei ~1 Mrd. Codes irrelevant.
- ⚠️ Bei Security stuft die AI die Schwere ohne unseren Kontext ein (R-04, R-05). Unseren eigenen Fund R-06 bewertet sie dagegen zu niedrig.

## 30. Fehler beheben und Qualität messen

**Vorgehen:** Für jeden bestätigten Fehler zuerst einen Test, der fehlschlägt, dann die Korrektur am Code, dann die Ursachenanalyse (B-01–B-04). Zusätzlich zur Coverage ein kleiner Mutationstest, der prüft, ob die Tests Fehler auch *erkennen* und nicht nur Code ausführen.

**Review:**
- ✅ Alle vier Regressionstests waren vor der Korrektur rot. Bei B-01 zeigt eine Gegenprobe, dass die strengere Server-Prüfung echte Eingaben nicht ablehnt.
- ⚠️ Beim Ausführen lief lokal Node 20 statt Node 22. Vitest stürzte dadurch beim Ausgeben von Fehlern ab. Reproduzierbarkeit heißt auch: Laufzeitversion einhalten.

## Fazit Phase 4

- AI eignet sich gut, um Testfälle und Review-Hinweise in die Breite zu sammeln. Am wertvollsten waren die Befunde, die mehrere Komponenten betreffen (R-01, R-02), weil wir dort selbst nicht gesucht hatten.
- Jedes AI-Ergebnis mussten wir prüfen: 2 falsche Tests, 3 schwache Testarten, 2 falsche oder irrelevante Review-Befunde und Schweregrade ohne unseren Kontext.
- Die Coverage stieg von 50 % auf 78 % der Zeilen. Aussagekräftiger ist aber, dass jeder der 17 eingebauten Fehler von einem Test gefunden wird und jede Anforderung einem Test zugeordnet ist.
