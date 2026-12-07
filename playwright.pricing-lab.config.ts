import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/pricing-lab",
  reporter: "list",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3116", trace: "off", screenshot: "off", video: "off" },
  webServer: {
    command: "node tools/electricity/pricing-lab-server.ts 3116",
    port: 3116,
    reuseExistingServer: false,
  },
});
