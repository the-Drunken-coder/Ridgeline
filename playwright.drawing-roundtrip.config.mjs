import { defineConfig } from 'playwright/test';
import packaged from './playwright.packaged.config.mjs';

export default defineConfig({
  ...packaged,
  testMatch: 'starter-drawing-roundtrip.spec.ts',
  use: { ...packaged.use, actionTimeout: 10_000 },
});
