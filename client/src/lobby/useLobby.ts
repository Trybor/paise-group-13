// Zustand einer Lobby aus Sicht dieses Browsers: Beitritt, Mitglieder,
// aktuelle Runde und Rangliste. Spricht nur über net/socket.ts mit dem Server.

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CloseReason,
  LobbyStateEvent,
  RoundCountdownEvent,
  RoundResultsEvent,
  TypingStats,
} from '@keyduel/shared';
import { clearSession, loadSession, saveSession } from '../net/session.ts';
import { api, getSocket, type ClientError } from '../net/socket.ts';

export type LobbyStatus =
  | { kind: 'connecting' }
  | { kind: 'needName' } // Link geöffnet, noch nicht beigetreten
  | { kind: 'joined' }
  | { kind: 'failed'; error: ClientError } // z. B. NOT_FOUND, FULL
  | { kind: 'closed'; reason: CloseReason };

export interface ActiveRound extends RoundCountdownEvent {
  /** performance.now()-Zeitpunkt, zu dem das Tippen beginnt. */
  startAt: number;
}

export function useLobby(code: string) {
  const [status, setStatus] = useState<LobbyStatus>({ kind: 'connecting' });
  const [online, setOnline] = useState(true);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [lobby, setLobby] = useState<LobbyStateEvent | null>(null);
  const [round, setRound] = useState<ActiveRound | null>(null);
  const [results, setResults] = useState<RoundResultsEvent | null>(null);
  /** Ergebnis, das wegen eines Verbindungsabbruchs nicht ankam (B-04). Wird nach dem Rejoin erneut geschickt. */
  const pendingResult = useRef<{ roundNr: number; stats: TypingStats } | null>(null);

  useEffect(() => {
    const socket = getSocket();
    let active = true;

    // Bei jedem (Neu-)Verbinden: mit gespeichertem Token zurück in die Lobby.
    async function resume() {
      setOnline(true);
      const session = loadSession();
      if (session?.code !== code) {
        setStatus((s) => (s.kind === 'connecting' ? { kind: 'needName' } : s));
        return;
      }
      const res = await api.rejoin(code, session.token);
      if (!active) return;
      if (res.ok) {
        setPlayerId(res.playerId);
        setStatus({ kind: 'joined' });
        const pending = pendingResult.current;
        pendingResult.current = null;
        if (pending) void api.sendResult(pending.roundNr, pending.stats);
      } else if (res.error === 'TIMEOUT') {
        setStatus({ kind: 'failed', error: res.error });
      } else {
        // Token ungültig oder Lobby weg: neu beitreten (oder Fehler beim Beitritt sehen).
        clearSession();
        setPlayerId(null);
        setStatus(res.error === 'NOT_FOUND' ? { kind: 'failed', error: 'NOT_FOUND' } : { kind: 'needName' });
      }
    }

    const onState = (state: LobbyStateEvent) => state.code === code && setLobby(state);
    const onCountdown = (event: RoundCountdownEvent) => {
      setResults(null);
      setRound({ ...event, startAt: performance.now() + event.countdownMs });
    };
    const onResults = (event: RoundResultsEvent) => setResults(event);
    const onClosed = ({ reason }: { reason: CloseReason }) => {
      clearSession();
      setStatus({ kind: 'closed', reason });
    };
    const onDisconnect = () => setOnline(false);

    socket.on('connect', resume);
    socket.on('disconnect', onDisconnect);
    socket.on('lobby:state', onState);
    socket.on('round:countdown', onCountdown);
    socket.on('round:results', onResults);
    socket.on('lobby:closed', onClosed);
    if (socket.connected) void resume();

    return () => {
      active = false;
      socket.off('connect', resume);
      socket.off('disconnect', onDisconnect);
      socket.off('lobby:state', onState);
      socket.off('round:countdown', onCountdown);
      socket.off('round:results', onResults);
      socket.off('lobby:closed', onClosed);
    };
  }, [code]);

  /** Beitritt über den Link (US-04). Gibt einen Fehler zurück oder null. */
  const join = useCallback(
    async (name: string): Promise<ClientError | null> => {
      const res = await api.join(code, name);
      if (!res.ok) {
        if (res.error === 'NOT_FOUND' || res.error === 'FULL') setStatus({ kind: 'failed', error: res.error });
        return res.error;
      }
      saveSession({ code, token: res.token });
      setPlayerId(res.playerId);
      setStatus({ kind: 'joined' });
      return null;
    },
    [code],
  );

  const startRound = useCallback(async (): Promise<ClientError | null> => {
    const res = await api.startRound();
    return res.ok ? null : res.error;
  }, []);

  const sendResult = useCallback(async (roundNr: number, stats: TypingStats): Promise<ClientError | null> => {
    const res = await api.sendResult(roundNr, stats);
    if (res.ok) return null;
    // Gepufferte Nachrichten gehen beim Neuverbinden vor dem Rejoin raus (socket.io-client).
    // Dann kennt der Server die Verbindung noch nicht: nach dem Rejoin erneut schicken.
    if (res.error === 'NOT_IN_LOBBY' || res.error === 'TIMEOUT') {
      pendingResult.current = { roundNr, stats };
      return null;
    }
    return res.error;
  }, []);

  const leave = useCallback(async () => {
    clearSession();
    await api.leave();
  }, []);

  return { status, online, playerId, lobby, round, results, join, startRound, sendResult, leave };
}
