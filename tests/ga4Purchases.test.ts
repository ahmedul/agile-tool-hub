import { afterEach, expect, it, vi } from "vitest";
import { reviewGa4Purchases } from "../scripts/review-ga4-purchases.mjs";

const config = { propertyId: "123", token: "fixture", start: "2026-09-11", end: "2026-09-14" };
const metadata = { currencyCode: "EUR", timeZone: "Europe/Berlin" };
const row = (value: string, count: string, amount: string) => ({
  dimensionValues: [{ value }], metricValues: [{ value: count }, { value: amount }],
});

afterEach(() => vi.unstubAllGlobals());

it("reads only purchase events and reports duplicate and missing IDs without printing identifiers", async () => {
  const request = vi.fn().mockResolvedValue(Response.json({
    metadata, rowCount: 2, rows: [row("private-id", "2", "38"), row("(not set)", "1", "19")],
  }));
  vi.stubGlobal("fetch", request);
  const result = await reviewGa4Purchases(config);
  expect(result).toMatchObject({ uniqueTransactions: 1, missingIdEvents: 1, repeatedIdEvents: 1, ga4GrossEur: 57, purchaseEvents: 3 });
  expect(JSON.stringify(result)).not.toContain("private-id");
  const query = JSON.parse(request.mock.calls[0][1].body);
  expect(query.dimensionFilter.filter.stringFilter.value).toBe("purchase");
  expect(query.dateRanges[0]).toEqual({ startDate: config.start, endDate: config.end });
});

it("distinguishes no reported purchases from missing credentials, errors and incomplete coverage", async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({ metadata }))
    .mockResolvedValueOnce(new Response("", { status: 403 }))
    .mockResolvedValueOnce(Response.json({ metadata, rowCount: 1 }))
    .mockResolvedValueOnce(Response.json({ metadata: { ...metadata, subjectToThresholding: true } }));
  vi.stubGlobal("fetch", request);
  await expect(reviewGa4Purchases({ ...config, token: "" })).rejects.toThrow("GA4_READ_TOKEN");
  await expect(reviewGa4Purchases({ ...config, start: "2026-02-31" })).rejects.toThrow("valid");
  expect(request).not.toHaveBeenCalled();
  await expect(reviewGa4Purchases(config)).resolves.toMatchObject({ purchaseEvents: 0 });
  await expect(reviewGa4Purchases(config)).rejects.toThrow("403");
  await expect(reviewGa4Purchases(config)).rejects.toThrow("incomplete");
  await expect(reviewGa4Purchases(config)).rejects.toThrow("incomplete");
});
