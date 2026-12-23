import { defineConfig, devices } from "@playwright/test";

const API_URL = "http://localhost:8099";
const APP_URL = "http://localhost:4173";
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./node_modules/.e2e/results",
  // The API limits logins per minute, and the first registered user becomes the admin
  workers: 1,
  forbidOnly: CI,
  reporter: CI ? [["github"], ["list"]] : "list",
  use: { baseURL: APP_URL, trace: "retain-on-failure" },
  projects: [
    { name: "setup", testMatch: "register.setup.ts" },
    { name: "chromium", use: devices["Desktop Chrome"], dependencies: ["setup"] },
  ],
  webServer: [
    {
      command: "bash e2e/api-server.sh",
      url: `${API_URL}/api/v1/health`,
      env: { PORT: "8099", CORS_ORIGINS: JSON.stringify([APP_URL]) },
    },
    {
      command: "npx vite build --outDir node_modules/.e2e/dist --emptyOutDir && npx vite preview --outDir node_modules/.e2e/dist --port 4173 --strictPort",
      url: APP_URL,
      env: { VITE_API_BASE_URL: API_URL },
    },
  ],
});
