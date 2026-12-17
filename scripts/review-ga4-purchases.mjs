import { pathToFileURL } from "node:url";

// Read only. Keep transaction IDs in memory and print aggregate counts only.
export async function reviewGa4Purchases({ propertyId, token, start, end }) {
  if (!/^\d+$/.test(propertyId ?? "") || !token?.trim()) {
    throw new Error("Set GA4_PROPERTY_ID and GA4_READ_TOKEN locally.");
  }
  for (const date of [start, end]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || start > end) {
      throw new Error("Provide valid YYYY-MM-DD start and inclusive end dates.");
    }
  }
  const response = await fetch("https://analyticsdata.googleapis.com/v1beta/properties/" + propertyId + ":runReport", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      dateRanges: [{ startDate: start, endDate: end }],
      dimensions: [{ name: "transactionId" }],
      metrics: [{ name: "eventCount" }, { name: "grossPurchaseRevenue" }],
      dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "purchase", caseSensitive: true } } },
      currencyCode: "EUR", limit: "10000",
    }),
  });
  if (!response.ok) throw new Error("GA4 report failed with HTTP " + response.status);
  const { rows = [], rowCount = 0, metadata } = await response.json();
  if (metadata?.currencyCode !== "EUR" || !metadata.timeZone || metadata.subjectToThresholding ||
      metadata.dataLossFromOtherRow || metadata.samplingMetadatas?.length || !Array.isArray(rows) || rows.length !== rowCount) {
    throw new Error("GA4 report incomplete, sampled or restricted. Check the property directly.");
  }
  let purchaseEvents = 0, missingIdEvents = 0, gross = 0;
  const ids = new Set();
  for (const row of rows) {
    const id = row.dimensionValues?.[0]?.value;
    const count = Number(row.metricValues?.[0]?.value);
    const amount = row.metricValues?.[1]?.value;
    if (typeof id !== "string" || !Number.isSafeInteger(count) || count < 1 ||
        !amount?.trim() || !Number.isFinite(Number(amount))) throw new Error("Unexpected GA4 purchase row.");
    purchaseEvents += count;
    if (!id.trim() || id === "(not set)" || id === "(other)") missingIdEvents += count;
    else ids.add(id);
    gross += Number(amount);
  }
  return {
    start, endInclusive: end, timeZone: metadata.timeZone, purchaseEvents,
    uniqueTransactions: ids.size, missingIdEvents,
    repeatedIdEvents: purchaseEvents - missingIdEvents - ids.size,
    ga4GrossEur: Math.round(gross * 100) / 100,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await reviewGa4Purchases({
      start: process.argv[2], end: process.argv[3],
      propertyId: process.env.GA4_PROPERTY_ID, token: process.env.GA4_READ_TOKEN,
    }), null, 2));
  } catch (error) {
    console.error("GA4 purchases unknown.", error.message);
    process.exitCode = 1;
  }
}
