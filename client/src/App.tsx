import { useEffect, useState } from 'react';
import { checkServerHealth, type ServerStatus } from './net/health.ts';
import { SoloPage } from './pages/SoloPage.tsx';

const STATUS_TEXT: Record<ServerStatus, string> = {
  checking: 'Server wird geweckt …',
  ok: 'Server: ok',
  unreachable: 'Server nicht erreichbar (Einzelspieler geht trotzdem)',
};

export default function App() {
  const [status, setStatus] = useState<ServerStatus>('checking');

  // Weckt den Server schon beim Laden, damit er für den Multiplayer bereit ist (docs/hosting.md).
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
      <SoloPage />
      <p className="status">{STATUS_TEXT[status]}</p>
    </main>
  );
}
