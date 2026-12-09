import { useState, type FormEvent } from 'react';
import { NAME_MAX_LENGTH, normalizeName } from '@keyduel/shared';
import { errorText } from '../lobby/messages.ts';
import type { ClientError } from '../net/socket.ts';

interface Props {
  submitLabel: string;
  /** Gibt einen Fehler zurück oder null bei Erfolg. */
  onSubmit: (name: string) => Promise<ClientError | null>;
  autoFocus?: boolean;
}

/** Namenseingabe für „Lobby erstellen“ und „Beitreten“ (US-04). Prüft dieselbe Regel wie der Server. */
export function NameForm({ submitLabel, onSubmit, autoFocus = false }: Props) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const valid = normalizeName(name);
    if (valid === null) {
      setError(errorText('INVALID_NAME'));
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onSubmit(valid);
    setBusy(false);
    if (result) setError(errorText(result));
  }

  return (
    <form className="name-form" onSubmit={submit}>
      <label>
        Dein Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`1–${NAME_MAX_LENGTH} Zeichen`}
          autoComplete="nickname"
          autoFocus={autoFocus}
          aria-invalid={error !== null}
        />
      </label>
      <button type="submit" disabled={busy}>
        {busy ? 'Bitte warten …' : submitLabel}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
