import { test, expect, type Page } from "@playwright/test";
import { finish, open } from "./helpers";

// Needs a build made with NEXT_PUBLIC_WSB_ONLINE=1. The API is mocked here so
// the journey is deterministic; scripts/wsb/supabase-check.sh covers the
// real database path.
test.skip(
  process.env.NEXT_PUBLIC_WSB_ONLINE !== "1",
  "online build only: NEXT_PUBLIC_WSB_ONLINE=1",
);

const api = "**/games/world-skill-battle/api/";
const table = {
  period: "day",
  minPlayers: 20,
  established: [{ country: "JP", score: 231.5, players: 42, rank: 1 }],
  provisional: [{ country: "DE", score: 247, players: 3, rank: null }],
};

async function mock(page: Page, sent: Record<string, unknown>[]) {
  await page.route(api + "sessions", async (route) => {
    sent.push({ sessions: route.request().postDataJSON() });
    await route.fulfill({
      status: 201,
      json: { session: "11111111-2222-4333-8444-555555555555" },
    });
  });
  await page.route(api + "results", async (route) => {
    sent.push({ results: route.request().postDataJSON() });
    await route.fulfill({
      status: 201,
      json: { median: 1, eligible: true, counted: true },
    });
  });
  await page.route(api + "rankings?*", async (route) => {
    const period = new URL(route.request().url()).searchParams.get("period");
    sent.push({ rankings: period });
    await route.fulfill({ json: { ...table, period } });
  });
}

test.beforeEach(async ({ page }) => {
  await page.route("https://**", (r) => r.abort());
});

test("submits one game, reports it as ranked and shows world tables", async ({
  page,
}) => {
  const sent: Record<string, unknown>[] = [];
  await mock(page, sent);
  await open(page);
  await page.locator(".flagBtn[aria-label=Germany]").click();
  await page.locator(".gameControls .primary").click();
  await expect(page.locator(".arena .privacy")).toContainText("anonymously");
  await finish(page, "click");
  await expect(page.locator(".upload")).toHaveText(
    "Today’s ranked game for Germany.",
  );
  const [session, result] = sent as {
    sessions?: { player: string; country: string };
    results?: { player: string; rounds: number[]; device: string };
  }[];
  expect(session.sessions?.country).toBe("DE");
  expect(result.results?.player).toBe(session.sessions?.player);
  expect(result.results?.rounds).toHaveLength(5);
  expect(result.results?.device).toBe("mouse");

  await page.locator(".boards button").last().click();
  const world = page.locator(".world");
  await expect(world.locator(".ranks li")).toHaveCount(2);
  await expect(world.locator(".ranks li").first()).toContainText("Japan");
  await expect(world.locator(".ranks li").first()).toContainText("231.5 ms");
  await expect(world).toContainText("Provisional");
  await expect(world.locator(".provisional [aria-current=true]")).toContainText(
    "Germany",
  );
  await world.getByRole("button", { name: "This week" }).click();
  await expect(
    world.getByRole("button", { name: "This week" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(sent.filter((s) => "rankings" in s).map((s) => s.rankings)).toEqual([
    "day",
    "week",
  ]);
});

test("keeps playing locally when the API is unreachable", async ({ page }) => {
  await page.route(api + "**", (route) => route.abort());
  await open(page);
  await page.locator(".gameControls .primary").click();
  await finish(page, "key");
  await expect(page.locator(".upload")).toHaveText(
    "World rankings unavailable. Saved on this device.",
  );
  await expect(page.locator(".recent")).toHaveCount(1);
  await page.locator(".boards button").last().click();
  await expect(page.locator(".world [role=alert]")).toHaveText(
    "Couldn’t load the world rankings.",
  );
  await page.unroute(api + "**");
  const sent: Record<string, unknown>[] = [];
  await mock(page, sent);
  await page
    .locator(".world")
    .getByRole("button", { name: "Try again" })
    .click();
  await expect(page.locator(".world .ranks li")).toHaveCount(2);
});
