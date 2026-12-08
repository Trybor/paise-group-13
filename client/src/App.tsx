import { useEffect, useState } from 'react';
import { ROUND_DURATION_MS } from '@keyduel/shared';
import { checkServerHealth, type ServerStatus } from './net/health.ts';

const STATUS_TEXT: Record<ServerStatus, string> = {
  checking: 'Server wird geweckt …',
  ok: 'Server: ok',
  unreachable: 'Server nicht erreichbar (Einzelspieler geht trotzdem)',
};

export default function App() {
  const [status, setStatus] = useState<ServerStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();
    checkServerHealth(controller.signal).then((result) => {
      if (!controller.signal.aborted) setStatus(result);
    });
    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>KeyDuel</h1>
      <p>Tipptest: {ROUND_DURATION_MS / 1000} s</p>
      <p className="status">{STATUS_TEXT[status]}</p>
    </main>
  );
}
