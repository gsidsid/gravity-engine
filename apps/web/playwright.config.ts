import { webGPUArgs } from './scripts/gpu-observer.mjs'
import { defineConfig } from 'playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  outputDir: 'artifacts/playwright',
  snapshotPathTemplate: '{testDir}/baselines/{platform}/{arg}{ext}',
  updateSnapshots: 'none',
  use: {
    channel: process.env.GRAVITY_BROWSER ?? 'chrome',
    headless: !process.env.GRAVITY_HEADED,
    launchOptions: { args: webGPUArgs() },
    deviceScaleFactor: 1,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --strictPort --port 5195',
    url: 'http://127.0.0.1:5195',
  },
})
