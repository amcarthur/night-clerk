import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.pw.ts",
  timeout: 30000,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.GAME_BASE || "http://127.0.0.1:4198/",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: process.env.GAME_BASE
    ? undefined
    : {
        command: "npx vite preview --port 4198 --strictPort --host 127.0.0.1",
        url: "http://127.0.0.1:4198/",
        reuseExistingServer: !process.env.CI,
      },
});
