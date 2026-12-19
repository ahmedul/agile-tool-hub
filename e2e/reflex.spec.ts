import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { finish, open, stage } from "./helpers";
import { sizes } from "../src/games/reflex/lib/card";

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
  if (process.env.NEXT_PUBLIC_WSB_ONLINE !== "1")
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
