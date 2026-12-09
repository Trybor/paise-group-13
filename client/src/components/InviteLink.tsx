import { useRef, useState } from 'react';
import { lobbyPath } from '../router.ts';

/** Einladungslink zum Kopieren (US-04). */
export function InviteLink({ code }: { code: string }) {
  const url = `${window.location.origin}${lobbyPath(code)}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Zwischenablage nicht erlaubt (z. B. ohne HTTPS): Text markieren, Strg+C geht dann.
      inputRef.current?.select();
    }
  }

  return (
    <section className="invite">
      <label>
        Einladungslink
        <input ref={inputRef} value={url} readOnly onFocus={(e) => e.target.select()} />
      </label>
      <button type="button" onClick={copy}>
        {copied ? 'Kopiert ✓' : 'Link kopieren'}
      </button>
    </section>
  );
}
