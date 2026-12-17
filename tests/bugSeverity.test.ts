import { assessBug, triageNote, type BugFactors } from "@/lib/bug-severity";

const outage: BugFactors = { impact: "blocked", reach: "most", workaround: "none", urgency: "normal" };

it("escalates a widespread outage and data exposure even without a deadline", () => {
  for (const factors of [outage, { ...outage, reach: "one", impact: "data", workaround: "reliable" } as const]) {
    expect(assessBug(factors)).toMatchObject({ severity: "S1 Critical", priority: "P1 Highest" });
  }
});

it("accounts for reach and the reliability of alternatives", () => {
  expect(assessBug({ ...outage, reach: "group" }).severity).toBe("S2 High");
  expect(assessBug({ ...outage, workaround: "partial" }).severity).toBe("S2 High");
  expect(assessBug({ ...outage, impact: "degraded" }).severity).toBe("S2 High");
  expect(assessBug({ ...outage, workaround: "reliable" })).toMatchObject({ severity: "S3 Medium", priority: "P3 Medium" });
});

it("changes priority independently of severity", () => {
  const typo: BugFactors = { ...outage, impact: "cosmetic", workaround: "reliable" };
  expect(assessBug(typo)).toMatchObject({ severity: "S4 Low", priority: "P4 Low" });
  expect(assessBug({ ...typo, urgency: "deadline" })).toMatchObject({ severity: "S4 Low", priority: "P2 High" });
  expect(assessBug({ ...typo, urgency: "immediate" })).toMatchObject({ severity: "S4 Low", priority: "P1 Highest" });
});

it("includes the selected evidence, decision and next action in the exported note", () => {
  const note = triageNote(outage);
  for (const value of ["Most or all users", "No workaround", "No immediate deadline", "A core task is blocked", ...Object.values(assessBug(outage))]) {
    expect(note).toContain(value);
  }
});
