import { defineConfig } from 'playwright/test';

export default defineConfig({
  testDir: './tests/catalog',
  timeout: 180_000,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  failOnFlakyTests: true,
  reporter: 'list',
  outputDir: '.artifacts/catalog-tests',
  use: {
    baseURL: 'http://127.0.0.1:5177',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
    // Continuous screencast readbacks can stall terrain rendering in software WebGL.
    // Keep action/DOM traces and the explicit test/failure screenshots.
    trace: { mode: 'retain-on-failure', screenshots: false },
  },
  webServer: {
    command: 'pnpm build:catalog && pnpm exec vite preview --config vite.catalog.config.ts --host 127.0.0.1 --port 5177 --strictPort',
    url: 'http://127.0.0.1:5177',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
