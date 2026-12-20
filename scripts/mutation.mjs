// Mini-Mutationstest (docs/testing.md "Qualitätsmetriken").
// Baut nacheinander je einen typischen Fehler in den Code ein und prüft, ob die
// Tests ihn finden ("killed"). Überlebt ein Mutant, fehlt ein aussagekräftiger Test.
// Aufruf: npm run mutation   (Dateien werden nach jedem Lauf wiederhergestellt)

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const MUTANTS = [
  // [Anforderung, Paket, Datei, Original, Mutation]
  ['NFR-05 WPM-Formel', '@keyduel/shared', 'shared/src/metrics.ts', 'CHARS_PER_WORD = 5', 'CHARS_PER_WORD = 6'],
  ['NFR-05 Genauigkeit', '@keyduel/shared', 'shared/src/metrics.ts', '(stats.keystrokes - stats.errorKeystrokes) / stats.keystrokes', 'stats.keystrokes / stats.keystrokes'],
  ['US-04 Name max. 20', '@keyduel/shared', 'shared/src/validation.ts', 'length > NAME_MAX_LENGTH', 'length > NAME_MAX_LENGTH + 1'],
  ['B-01 Zähler-Plausibilität', '@keyduel/shared', 'shared/src/validation.ts', 'keystrokes - stats.errorKeystrokes)', 'keystrokes)'],
  ['US-04 Lobby voll bei 8', 'server', 'server/src/lobby/service.ts', 'lobby.players.size >= MAX_PLAYERS', 'lobby.players.size > MAX_PLAYERS'],
  ['NFR-04 Löschen nach 30 min', 'server', 'server/src/lobby/service.ts', '>= LOBBY_IDLE_MS', '>= LOBBY_IDLE_MS * 2'],
  ['NFR-04 kein Token in lobby:state', 'server', 'server/src/lobby/view.ts', 'connected: p.connected }', 'connected: p.connected, token: p.token }'],
  ['US-05 nur Host startet', 'server', 'server/src/round/service.ts', "if (lobby.hostId !== playerId) return { ok: false, error: 'NOT_HOST' };", ''],
  ['US-05 ab 2 Personen', 'server', 'server/src/round/service.ts', 'participants.length < MIN_PLAYERS', 'participants.length < 1'],
  ['US-05 Rangliste nach WPM', 'server', 'server/src/round/service.ts', 'b.result.wpm - a.result.wpm', 'a.result.wpm - b.result.wpm'],
  ['B-02 Runde nach Neuladen', 'server', 'server/src/gateway.ts', 'resendRound(socket, res.lobby, res.player.id);', ''],
  ['Security Origin-Prüfung', 'server', 'server/src/app.ts', 'origin === undefined || origin === clientOrigin', 'true'],
  ['US-02 Leerzeichen-Regel', 'client', 'client/src/typing/engine.ts', 'return text.length === target.length;', 'return true;'],
  ['US-01 Backspace startet Timer nicht', 'client', 'client/src/typing/useTypingTest.ts', "if (key.type === 'backspace') return;", ''],
  ['US-01 keine Eingabe nach Ablauf', 'client', 'client/src/typing/useTypingTest.ts', '} else if (now - startedAt.current >= durationMs) {', '} else if (false) {'],
  ['US-04 nur eigene Lobby', 'client', 'client/src/lobby/useLobby.ts', 'state.code === code && setLobby(state)', 'setLobby(state)'],
  ['B-04 Ergebnis erneut senden', 'client', 'client/src/lobby/useLobby.ts', 'if (pending) void api', 'if (false) void api'],
];

let killed = 0;
for (const [req, project, file, from, to] of MUTANTS) {
  const original = readFileSync(file, 'utf8');
  if (!original.includes(from)) throw new Error(`Mutant passt nicht mehr: ${file}: ${from}`);
  writeFileSync(file, original.replace(from, to));
  let survived = true;
  try {
    execSync(`npx vitest run --project ${project} --reporter=dot`, { stdio: 'ignore' });
  } catch {
    survived = false; // mindestens ein Test schlägt fehl
  } finally {
    writeFileSync(file, original);
  }
  if (!survived) killed++;
  console.log(`${survived ? 'ÜBERLEBT' : 'killed  '}  ${req}  (${file})`);
}
console.log(`\nMutation Score: ${killed}/${MUTANTS.length} = ${Math.round((killed / MUTANTS.length) * 100)} %`);
process.exitCode = killed === MUTANTS.length ? 0 : 1;
