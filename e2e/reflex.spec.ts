import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { base } from "../src/games/reflex/lib/countries";
import { sizes } from "../src/games/reflex/lib/card";

const stage = (page: Page, name: string) =>
  expect(page.locator(".wsb")).toHaveAttribute("data-state", name);
async function open(page: Page) {
  await page.goto(base);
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

async function finish(page: Page, input: "key" | "tap" | "click") {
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

test.beforeEach(async ({ page }) => {
  await page.route("https://**", (r) => r.abort());
});
test("desktop keyboard, interruptions, record, sharing, replay, standings and language", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(page.locator("script[src*='googletagmanager']")).toHaveCount(0);
  await page.locator(".boards button").last().click();
  await expect(page.getByText(/Online competition/)).toBeVisible();
  await page.locator(".choose").click();
  const search = page.getByRole("combobox");
  await search.fill("xyzxyz");
  await expect(page.getByText(/No matches/)).toBeVisible();
  await search.fill("DE");
  await search.press("ArrowDown");
  await search.press("ArrowUp");
  await search.press("Enter");
  await expect(page.locator(".choose")).toHaveText("Germany");
  await page.locator(".gameControls .primary").click();
  await page.keyboard.press("Space");
  await stage(page, "FALSE_START");
  await page.locator(".surface .primary").click();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await stage(page, "INTERRUPTED");
  await page.locator(".surface .primary").click();
  await finish(page, "key");
  await expect(page.locator(".prize")).toBeVisible();
  await page.locator(".actions .primary").click();
  await expect(page.locator(".social a")).toHaveCount(4);
  await expect(page.locator(".share p")).toContainText("Germany");
  for (let i = 0; i < sizes.length; i++) {
    await page.locator(".formats button").nth(i).click();
    await expect(page.locator(".cardPreview img")).toHaveAttribute(
      "width",
      String(sizes[i][0]),
    );
    const download = page.waitForEvent("download");
    await page.locator(".export .textlink").click();
    const file = await readFile(await (await download).path());
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual(sizes[i]);
  }
  await page.locator(".actions .outline").click();
  await expect(page.locator(".track .filled")).toHaveCount(0);
  await page.getByLabel("Exit game").click();
  await page.locator(".flagBtn[aria-label=Brazil]").click();
  await page.locator(".gameControls .primary").click();
  await finish(page, "click");
  await expect(page.locator(".ranks li")).toHaveCount(2);
  await expect(page.locator(".ranks li").first()).toHaveClass("gold");
  await expect(page.locator(".ranks [aria-current=true]")).toContainText(
    "Brazil",
  );
  await page.reload();
  await expect(page.locator(".choose")).toHaveText("Brazil");
  await expect(page.locator(".recent")).toHaveCount(2);
  await page.locator(".language").click();
  await expect(page.locator(".wsb")).toHaveAttribute("lang", "de");
  await expect(page.locator(".choose")).toHaveText("Brasilien");
});
test.describe("mobile", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 740 },
  });
  test("touch, orientation, blocked storage and offline play", async ({
    page,
    context,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("blocked");
        },
      }),
    );
    await open(page);
    await expect(page.locator(".gameControls .primary")).toBeInViewport();
    await page.tap(".choose");
    await page.getByRole("combobox").fill("Japan");
    await page.getByRole("option", { name: /Japan/ }).tap();
    await expect(page.locator(".choose")).toHaveText("Japan");
    await context.setOffline(true);
    await page.tap(".gameControls .primary");
    await page.evaluate(() =>
      window.dispatchEvent(new Event("orientationchange")),
    );
    await stage(page, "INTERRUPTED");
    await page.tap(".surface .primary");
    await finish(page, "tap");
    await expect(page.locator(".actions .primary")).toBeInViewport();
    await expect(page.locator(".wsb [role=alert]")).toContainText(
      "Storage unavailable",
    );
    await context.setOffline(false);
  });
});
test("tablet and phone layouts keep the CTA visible and the picker dismissible", async ({
  page,
}) => {
  await open(page);
  for (const [width, height] of [
    [768, 1024],
    [390, 844],
    [360, 640],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".gameControls .primary")).toBeInViewport({
      ratio: 1,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.locator(".choose").click();
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});
