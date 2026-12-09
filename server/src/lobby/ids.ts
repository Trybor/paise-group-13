// Zufällige Codes, IDs und Tokens, erzeugt mit crypto (architecture.md §10).
// Math.random wäre vorhersagbar: Mit einem erratenen Token könnte man eine
// fremde Person (z. B. den Host) übernehmen.

import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { LOBBY_CODE_ALPHABET, LOBBY_CODE_LENGTH } from '@keyduel/shared';

/** Neuer Lobby-Code, der in `taken` noch nicht vorkommt. */
export function generateLobbyCode(taken: (code: string) => boolean): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < LOBBY_CODE_LENGTH; i++) {
      code += LOBBY_CODE_ALPHABET[randomInt(LOBBY_CODE_ALPHABET.length)];
    }
    if (!taken(code)) return code;
  }
}

/** Öffentliche ID einer Person, steht in Nachrichten an alle. */
export function generatePlayerId(): string {
  return randomUUID();
}

/** Geheimes Token zum Wiederbeitreten (128 Bit), nur für den eigenen Client. */
export function generateToken(): string {
  return randomBytes(16).toString('base64url');
}
