import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const baseURL = "http://127.0.0.1:3219";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL,
    locale: "en-US",
    launchOptions: {
      executablePath:
        process.env.CHROME_PATH ||
        (existsSync("/usr/bin/google-chrome")
          ? "/usr/bin/google-chrome"
          : undefined),
    },
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3219",
    url: baseURL + "/games/world-skill-battle",
    reuseExistingServer: !process.env.CI,
  },
});
