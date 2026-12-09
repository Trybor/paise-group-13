import { NameForm } from '../components/NameForm.tsx';
import { saveSession } from '../net/session.ts';
import { api } from '../net/socket.ts';
import { lobbyPath, navigate } from '../router.ts';
import { SoloPage } from './SoloPage.tsx';

/** Startseite: sofort Einzelspieler (US-01), darunter Lobby erstellen (US-04). */
export function HomePage() {
  async function createLobby(name: string) {
    const res = await api.create(name);
    if (!res.ok) return res.error;
    saveSession({ code: res.code, token: res.token });
    navigate(lobbyPath(res.code));
    return null;
  }

  return (
    <>
      <SoloPage />
      <section className="multiplayer">
        <h2>Mit Freunden spielen</h2>
        <p>Erstelle eine Lobby und schicke den Link an deine Freunde. Kein Account nötig.</p>
        <NameForm submitLabel="Lobby erstellen" onSubmit={createLobby} />
      </section>
    </>
  );
}
