import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: "http://localhost:3100/api/health",
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: { ALLOW_REGISTRATION: "true", VAPID_PUBLIC_KEY: "e2e-public", VAPID_PRIVATE_KEY: "e2e-private", VAPID_SUBJECT: "mailto:e2e@example.com" }, // several tests register their own fake user
  },
});
