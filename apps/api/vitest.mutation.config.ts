import { defineConfig } from 'vitest/config';

/**
 * Stryker executes this config once per mutant. The container-backed suites
 * provide HTTP evidence but add no mutation coverage for the pure-logic files
 * in `stryker.conf.json`, so they are excluded here. Ordinary `pnpm test`
 * runs still use `vitest.config.ts` and collect every suite.
 */
export default defineConfig({
  test: {
    hookTimeout: 60000,
    testTimeout: 30000,
    exclude: [
      '**/node_modules/**',
      '**/.stryker-tmp/**',
      '**/*.integration.spec.ts',
    ],
    reporters: ['default'],
  },
});
