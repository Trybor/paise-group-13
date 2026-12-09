import type { CloseReason } from '@keyduel/shared';
import type { ClientError } from '../net/socket.ts';

/** Verständliche Meldungen zu den Fehlercodes (architecture.md §8). */
const ERROR_TEXT: Partial<Record<ClientError, string>> = {
  INVALID_NAME: 'Der Name muss 1–20 Zeichen lang sein.',
  NOT_FOUND: 'Diese Lobby gibt es nicht (mehr). Prüfe den Link.',
  FULL: 'Die Lobby ist voll (höchstens 8 Personen).',
  NOT_HOST: 'Nur der Host kann die Runde starten.',
  NOT_ENOUGH_PLAYERS: 'Zum Starten braucht es mindestens 2 Personen.',
  WRONG_PHASE: 'Gerade läuft schon eine Runde.',
  TOO_LATE: 'Dein Ergebnis kam zu spät und wird nicht gewertet.',
  NOT_IN_LOBBY: 'Du bist nicht mehr in dieser Lobby.',
  TIMEOUT: 'Der Server antwortet nicht. Vielleicht wacht er gerade auf, bitte gleich noch einmal versuchen.',
};

export function errorText(error: ClientError): string {
  return ERROR_TEXT[error] ?? 'Etwas ist schiefgelaufen. Bitte noch einmal versuchen.';
}

export const CLOSE_TEXT: Record<CloseReason, string> = {
  HOST_LEFT: 'Der Host hat die Lobby verlassen.',
  INACTIVE: 'Die Lobby wurde nach 30 Minuten ohne Aktivität geschlossen.',
};
