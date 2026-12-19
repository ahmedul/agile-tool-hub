import { expect, type Page } from "@playwright/test";
import { base } from "../src/games/reflex/lib/countries";

export const stage = (page: Page, name: string) =>
  expect(page.locator(".wsb")).toHaveAttribute("data-state", name);
export async function open(page: Page, url = base) {
  await page.goto(url);
  await expect(page.locator(".choose")).toHaveText("United States");
  await page.evaluate(() => document.fonts.ready);
  // Only shorten the two preparation timers in this test page. The real
  // animation frame, browser input timestamps and result calculation still run.
  await page.evaluate(() => {
    const schedule = window.setTimeout.bind(window);
    const browserWindow: Window = window;
    browserWindow.setTimeout = (handler, ms, ...args) =>
      schedule(
        handler,
        ms === 480 ? 75 : ms && ms >= 1500 && ms <= 4500 ? 330 : ms,
        ...args,
      );
  });
}

export async function finish(page: Page, input: "key" | "tap" | "click") {
  for (let i = 0; i < 5; i++) {
    await stage(page, "GO");
    await expect(page.locator(".arena .row b")).toHaveText(
      "Round " + (i + 1) + " of 5",
    );
    if (input === "key") await page.keyboard.press("Space");
    else if (input === "tap") await page.tap(".surface");
    else await page.click(".surface");
    if (i < 4) {
      await stage(page, "ROUND_RESULT");
      if (input === "key") await page.keyboard.press("Enter");
      else await page.click(".surface .primary");
    }
  }
  await stage(page, "COMPLETE");
  const times = await page
    .locator(".times span")
    .evaluateAll((els) => els.map((el) => parseInt(el.textContent!.slice(2))));
  expect(times).toHaveLength(5);
  await expect(page.locator(".score")).toHaveText(
    times.sort((a, b) => a - b)[2] + " ms",
  );
}
