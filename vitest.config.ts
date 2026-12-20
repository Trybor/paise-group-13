// Gemeinsame Testausführung für alle Pakete mit einem Coverage-Bericht (docs/testing.md).
// Die Pakete behalten ihr eigenes `npm test`; dieser Einstieg ist für `npm run coverage`.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['shared', 'server', 'client'],
    coverage: {
      provider: 'v8',
      include: ['shared/src/**', 'server/src/**', 'client/src/**'],
      exclude: ['**/*.test.*', '**/test/**', '**/main.tsx', '**/*.d.ts', 'server/src/index.ts', '**/*.css'],
      reporter: [['text', { skipFull: false }], 'html'],
    },
  },
});
