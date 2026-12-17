import { casesCsv, casesMarkdown, criteriaForTesting, exampleCriteria, generateCases } from "@/lib/test-cases";
import { parseCsv } from "@/lib/jira-csv";

it("keeps the scenario context and generates specific adjacent integer checks", () => {
  const [positive, negative, boundary] = generateCases(exampleCriteria);
  expect(positive.setup).toContain("signed-in shopper");
  expect(positive.steps).toContain("quantity");
  expect(positive.expected).toContain("And the subtotal");
  expect(negative.steps).toContain("0 and 11");
  expect(boundary.steps).toContain("1 and 10");
  expect(negative.expected).toContain("Confirm");
});

it("separates scenarios and checklists, ignoring generator guidance", () => {
  const cases = generateCases("## Acceptance Criteria\n**Happy path:**\n```\nGiven A\nWhen B\nThen C\n```\nGiven D\nWhen E\nThen F\n- [ ] Show total\n## Clarifications Needed\n- Which price?");
  expect(cases).toHaveLength(7);
  expect(cases[1].source).toBe("Given D\nWhen E\nThen F");
  expect(cases[4].expected).toBe("Show total");
  expect(casesMarkdown(cases)).not.toContain("Which price");
});

it("exports edited values with quotes, line breaks and formula protection", () => {
  const cases = generateCases('Show "balance", in EUR');
  cases[0].steps = "=1+2";
  cases[0].expected = "First line\nSecond line";
  const parsed = parseCsv(casesCsv(cases));
  if (!parsed.ok) throw Error(parsed.message);
  expect(parsed.table.rows[0].cells).toEqual(["TC-001", "Positive", 'Show "balance", in EUR', cases[0].setup, "'=1+2", cases[0].expected, "Not run"]);
  expect(casesMarkdown(cases)).toContain("First line\nSecond line");
});

it("rejects incomplete or oversized sets without silently dropping cases", () => {
  for (const input of [" ", "Given A\nWhen B", "x".repeat(12001), "Check me\n".repeat(26)]) {
    expect(() => generateCases(input)).toThrow();
  }
});

it("keeps supplied scenario types and real constraints without generating cases for process checks", () => {
  const scenarios = "## Acceptance Criteria (Given/When/Then)\n**Happy path:**\nGiven A\nWhen B\nThen C\n**Validation / error state:**\nGiven X\nWhen Y\nThen Z";
  const checklist = "## Acceptance Criteria (Checklist)\n**Functional:**\n- [ ] Show total\n**Validation:**\n- [ ] General guidance\n**Business constraints from input:**\n- [ ] Must respond within 2 seconds\n## Clarifications Needed\n- Who?";
  const combined = criteriaForTesting(scenarios + "\n---\n" + checklist);
  expect(combined).not.toContain("General guidance");
  expect(generateCases(combined).map(c => c.kind)).toEqual(["Positive", "Negative", "Positive", "Negative", "Boundary"]);
  expect(generateCases(combined)[2].expected).toBe("Must respond within 2 seconds");
  expect(generateCases(criteriaForTesting(checklist))).toHaveLength(6);
  expect(generateCases(criteriaForTesting(checklist.replace("Must respond within 2 seconds", "[Add any constraints, limits, or policy requirements here]")))).toHaveLength(3);
});
