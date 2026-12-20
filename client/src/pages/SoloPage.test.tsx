// @vitest-environment jsdom
// Integrationstest Einzelspieler (MVP-Anwendungsfall US-01–03):
// SoloPage → TypingTest → useTypingTest → TypingEngine → shared/metrics → ResultView.
// Echte Komponenten, nur Zeit und Zufall sind kontrolliert.

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SoloPage } from './SoloPage.tsx';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  vi.spyOn(Math, 'random').mockReturnValue(0); // jedes Wort ist "the"
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Tippt eine Folge: '⌫' = Backspace, sonst die Taste selbst. */
function type(keys: string) {
  const input = screen.getByLabelText('Tippeingabe');
  for (const k of keys) fireEvent.keyDown(input, { key: k === '⌫' ? 'Backspace' : k });
}

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** Wert zu einer Beschriftung in der Ergebnisliste. */
function result(label: string): string | null {
  return screen.getByText(label).nextElementSibling?.textContent ?? null;
}

describe('Einzelspieler (US-01–03)', () => {
  it('US-01: Timer startet erst mit dem ersten Tastendruck', () => {
    render(<SoloPage />);
    expect(document.activeElement).toBe(screen.getByLabelText('Tippeingabe'));
    advance(60_000);
    expect(screen.getByText('30 s')).toBeTruthy(); // ohne Eingabe läuft nichts ab
    type('t');
    advance(10_000);
    expect(screen.getByText('20 s')).toBeTruthy();
  });

  it('US-02: richtige und falsche Zeichen werden markiert', () => {
    const { container } = render(<SoloPage />);
    type('tx');
    const chars = container.querySelectorAll('.word.current .char');
    expect(chars[0]?.className).toContain('correct');
    expect(chars[1]?.className).toContain('incorrect');
    expect(chars[2]?.className).toContain('pending');
  });

  it('US-03/NFR-05: "thx⌫e the the" ergibt nach 30 s 11 richtige Zeichen und 91,7 %', () => {
    render(<SoloPage />);
    type('thx⌫e the the');
    advance(30_000);
    expect(result('Richtige Zeichen')).toBe('11');
    expect(result('Falsche Zeichen')).toBe('0');
    expect(result('Genauigkeit')).toBe('91,7 %');
    expect(result('CPM')).toBe('22'); // 11 Zeichen in 0,5 min
    expect(result('WPM')).toBe('4'); // 22 / 5 = 4,4
  });

  it('US-01: nach Ablauf der Zeit werden Eingaben ignoriert, neuer Test startet frisch', () => {
    render(<SoloPage />);
    type('the');
    advance(30_000);
    expect(screen.queryByLabelText('Tippeingabe')).toBeNull(); // keine Eingabe mehr möglich
    expect(result('Richtige Zeichen')).toBe('3');
    fireEvent.click(screen.getByText('Neuer Test'));
    expect(screen.getByText('30 s')).toBeTruthy();
  });
});
