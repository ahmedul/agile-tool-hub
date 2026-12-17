import { afterEach, expect, it, vi } from "vitest";
import { reviewStarterPack } from "../scripts/review-starter-pack.mjs";

const config = {
  start: "2026-12-04T00:00:00+01:00", end: "2026-12-11T00:00:00+01:00",
  now: Date.parse("2026-12-17T00:00:00Z"),
  key: "rk_live_fixture", linkId: "plink_pack", checkoutUrl: "https://buy.stripe.com/fixture",
};
const link = { id: config.linkId, url: config.checkoutUrl, livemode: true, active: true };
function payment(id: string, changes = {}, type = "checkout.session.completed") {
  return { id: "evt_" + id, type, livemode: true, data: { object: {
    id, payment_link: config.linkId, payment_status: "paid", mode: "payment",
    currency: "eur", amount_total: 1900, livemode: true, ...changes,
  } } };
}

afterEach(() => { vi.unstubAllGlobals(); });

it("reconciles delayed payments and actual amounts across pages without counting retries or unrelated orders", async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json(link))
    .mockResolvedValueOnce(Response.json({ has_more: true, data: [
      payment("paid"), payment("other", { payment_link: "plink_other" }),
      payment("test", { livemode: false }), payment("pending", { payment_status: "unpaid" }),
    ] }))
    .mockResolvedValueOnce(Response.json({ has_more: false, data: [
      payment("paid"), payment("late", { amount_total: 1550 }, "checkout.session.async_payment_succeeded"),
    ] }));
  vi.stubGlobal("fetch", request);
  const result = await reviewStarterPack(config);
  expect(result).toMatchObject({ verifiedPurchases: 2, grossEur: 34.5 });
  const params = new URL(request.mock.calls[2][0]).searchParams;
  expect(params.get("starting_after")).toBe("evt_pending");
  expect(params.get("created[lt]")).toBe(String(Date.parse("2026-12-10T23:00:00Z") / 1000));
  expect(params.getAll("types[]")).toContain("checkout.session.async_payment_succeeded");
});

it("never reports partial totals or zero sales when access or coverage is missing", async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({ ...link, url: "https://buy.stripe.com/other" }))
    .mockResolvedValueOnce(Response.json(link))
    .mockResolvedValueOnce(Response.json({ has_more: true, data: [payment("one")] }))
    .mockResolvedValueOnce(new Response("", { status: 403 }));
  vi.stubGlobal("fetch", request);
  await expect(reviewStarterPack({ ...config, now: config.now + 31 * 86400000 })).rejects.toThrow("30-day");
  await expect(reviewStarterPack(config)).rejects.toThrow("does not match");
  await expect(reviewStarterPack(config)).rejects.toThrow("403");
});
