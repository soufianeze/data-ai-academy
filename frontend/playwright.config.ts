import { defineConfig, devices } from "@playwright/test";

/**
 * Tests de bout en bout. Prérequis : backend (port 8000) et frontend (port 3000) démarrés,
 * base initialisée avec `python -m app.cli init`.
 *   npx playwright install chromium   (une seule fois)
 *   npm run test:e2e
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "fr-FR",
    trace: "retain-on-failure",
    launchOptions: process.env.E2E_CHROME_PATH ? { executablePath: process.env.E2E_CHROME_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } }],
});
