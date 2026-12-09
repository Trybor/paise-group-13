import { useEffect, useState, type MouseEvent } from 'react';
import { checkServerHealth, type ServerStatus } from './net/health.ts';
import { HomePage } from './pages/HomePage.tsx';
import { LobbyPage } from './pages/LobbyPage.tsx';
import { lobbyCodeFromPath, navigate, usePath } from './router.ts';

const STATUS_TEXT: Record<ServerStatus, string> = {
  checking: 'Server wird geweckt …',
  ok: 'Server: ok',
  unreachable: 'Server nicht erreichbar (Einzelspieler geht trotzdem)',
};

export default function App() {
  const [status, setStatus] = useState<ServerStatus>('checking');
  const code = lobbyCodeFromPath(usePath());

  // Weckt den Server schon beim Laden, damit er für den Multiplayer bereit ist (docs/hosting.md).
  useEffect(() => {
    const controller = new AbortController();
    checkServerHealth(controller.signal).then((result) => {
      if (!controller.signal.aborted) setStatus(result);
    });
    return () => controller.abort();
  }, []);

  function goHome(event: MouseEvent) {
    event.preventDefault();
    navigate('/');
  }

  return (
    <main>
      <h1>
        <a href="/" onClick={goHome}>
          KeyDuel
        </a>
      </h1>
      {/* key: Wechsel zu einer anderen Lobby startet die Seite frisch. */}
      {code ? <LobbyPage key={code} code={code} /> : <HomePage />}
      <p className="status">{STATUS_TEXT[status]}</p>
    </main>
  );
}
