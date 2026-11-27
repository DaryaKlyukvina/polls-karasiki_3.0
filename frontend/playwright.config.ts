import { defineConfig, devices } from "@playwright/test";

// Браузерные тесты идут против работающего стенда: бэкенд (docker compose) + фронт (npm run dev).
// Перед запуском: в backend выполнить seed_demo и задать AUTH_THROTTLE_RATE=1000/min (см. TESTING.md).
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const executablePath = process.env.CHROME_PATH; // необязательно: свой Chrome вместо скачанного Playwright

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL,
    locale: "ru-RU",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], browserName: "chromium", launchOptions: executablePath ? { executablePath } : {} } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } }, testMatch: /theme-responsive/ },
  ],
});
