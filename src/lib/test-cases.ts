import { serializeCsv } from "./jira-csv";

export type TestCase = {
  kind: "Positive" | "Negative" | "Boundary";
  source: string;
  setup: string;
  steps: string;
  expected: string;
};

export const exampleCriteria = `Given a signed-in shopper with an item in the cart
When they set the quantity to a whole number between 1 and 10
Then the cart shows the new quantity
And the subtotal updates to match`;

// The acceptance criteria tool also includes a generic QA checklist and process guidance.
// Prefer its authored scenarios, or just the functional section for checklist-only exports.
export function criteriaForTesting(markdown: string) {
  const criteria = markdown.split("## Clarifications Needed")[0];
  const scenarios = criteria.split("## Acceptance Criteria (Checklist)")[0].trim().replace(/\s*---$/, "");
  const functional = criteria.split("**Functional:**")[1]?.split("**Validation:**")[0].trim();
  const constraints = criteria.split("**Business constraints from input:**")[1]?.trim();
  const primary = scenarios || functional;
  if (!primary) return markdown;
  if (!constraints || constraints.startsWith("- [ ] [Add any constraints")) return primary;
  return primary + "\n\n**Business constraints from input:**\n" + constraints;
}

type Rule = { given: string; when: string; then: string; source: string; kind?: TestCase["kind"] };
const scenarioLabels = new Map<string, TestCase["kind"]>([
  ["**Happy path:**", "Positive"],
  ["**Validation / error state:**", "Negative"],
  ["**Edge case:**", "Boundary"],
]);

function parseRules(text: string): Rule[] {
  const rules: Rule[] = [];
  let rule: Rule | undefined;
  let kind: TestCase["kind"] | undefined;
  let field: "given" | "when" | "then" = "given";
  function finish() {
    if (!rule) return;
    if (!rule.when || !rule.then) throw new Error("Include When and Then in each scenario, or enter one plain requirement per line.");
    rules.push(rule);
    rule = undefined;
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^(?:[-*+]\s+|\d+[.)]\s+)(?:\[[xX ]\]\s*)?/, "").trim();
    if (/^##\s+(Clarifications Needed|Preset Guidance)/i.test(line)) break;
    if (scenarioLabels.has(line)) {
      finish();
      kind = scenarioLabels.get(line);
      continue;
    }
    if (!line || /^(?:#|\x60{3}|---|\*\*|Scenario:|Feature:|Acceptance criteria:$)/i.test(line)) continue;
    const match = /^(Given|When|Then|And|But)\s+(.+)$/i.exec(line);
    if (!match) {
      finish();
      rules.push({ given: "", when: "", then: line, source: line });
      continue;
    }
    const keyword = match[1].toLowerCase();
    if (keyword === "given" || (keyword === "when" && rule?.then)) finish();
    if (!rule) {
      rule = { given: "", when: "", then: "", source: "", kind };
      kind = undefined;
    }
    if (keyword === "given" || keyword === "when" || keyword === "then") field = keyword;
    rule[field] += (rule[field] ? "\n" + match[1] + " " : "") + match[2];
    rule.source += (rule.source ? "\n" : "") + line;
  }
  finish();
  return rules;
}

export function generateCases(text: string): TestCase[] {
  if (text.length > 12000) throw new Error("Use up to 12,000 characters at a time.");
  const rules = parseRules(text);
  if (!rules.length) throw new Error("Enter at least one acceptance criterion.");
  if (rules.length > 25) throw new Error("Use up to 25 criteria per batch. Split the list and try again.");
  return rules.flatMap(({ given, when, then, source, kind }): TestCase[] => {
    const setup = given || "Prepare a user and data that meet the requirement.";
    const steps = when || "Exercise the behavior described in the requirement.";
    if (kind) return [{ kind, source, setup, steps, expected: then }];
    const range = /\bbetween (\d{1,8}) and (\d{1,8})\b/i.exec(source);
    const integers = range && /\b(?:whole numbers?|integers?)\b/i.test(source) && Number(range[1]) < Number(range[2]);
    const min = Number(range?.[1]), max = Number(range?.[2]);
    const invalid = integers ? "Repeat with " + (min - 1) + " and " + (max + 1) + " in separate runs."
      : "Repeat with one required input missing or one precondition unmet. Specify which one.";
    const edge = integers ? "Repeat separately with " + min + " and " + max + ". Confirm whether both limits are inclusive."
      : "Repeat at the smallest and largest allowed values. For a state change, repeat the action once more.";
    return [
      { kind: "Positive", source, setup, steps, expected: then },
      { kind: "Negative", source, setup, steps: steps + "\n" + invalid,
        expected: "Confirm the rejection or recovery behavior with the team. Check that no unintended change is saved." },
      { kind: "Boundary", source, setup, steps: steps + "\n" + edge,
        expected: "For each allowed case, verify this outcome and confirm the behavior at the limit.\n" + then },
    ];
  });
}

export const caseId = (index: number) => "TC-" + String(index + 1).padStart(3, "0");

export function casesMarkdown(cases: TestCase[]) {
  return cases.map((item, index) => [
    "## " + caseId(index) + " · " + item.kind, "Criterion\n" + item.source,
    "Preconditions\n" + item.setup, "Steps\n" + item.steps, "Expected result\n" + item.expected,
    "Status: Not run",
  ].join("\n\n")).join("\n\n");
}

export function casesCsv(cases: TestCase[]) {
  const safe = (value: string) => /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return serializeCsv(["ID", "Type", "Criterion", "Preconditions", "Steps", "Expected result", "Status"],
    cases.map((item, index) => [caseId(index), item.kind, item.source, item.setup, item.steps, item.expected, "Not run"].map(safe)));
}
