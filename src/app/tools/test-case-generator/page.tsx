import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import TestCaseGenerator from "@/components/TestCaseGenerator";
import ToolFeedbackPanel from "@/components/ToolFeedbackPanel";
import { buildBreadcrumbSchema, buildMetadata, buildToolSchema } from "@/lib/seo";

const name = "Test Case Generator";
const href = "/tools/test-case-generator";
const url = "https://agiletoolhub.com" + href;
const description = "Turn acceptance criteria into editable positive, negative and boundary test cases. Copy steps and expected results for Jira or download CSV and Markdown.";

export const metadata = buildMetadata({
  title: "Free Test Case Generator from Acceptance Criteria",
  description, canonical: url,
  keywords: ["test case generator", "acceptance criteria to test cases", "QA test cases", "Jira test cases"],
});

export default function TestCaseGeneratorPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <JsonLd data={buildBreadcrumbSchema([{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: name, href }])} />
      <JsonLd data={buildToolSchema({ name, description, url, applicationCategory: "BusinessApplication" })} />
      <Breadcrumbs items={[{ label: "Tools", href: "/tools" }, { label: name }]} />
      <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Free tool · Runs in your browser</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{name}</h1>
      <p className="mb-6 mt-3 text-lg leading-7 text-slate-600">{description}</p>
      <TestCaseGenerator />
      <section className="mt-10 space-y-4 leading-7 text-slate-700">
        <h2 className="text-2xl font-bold text-slate-950">How to test a cart quantity limit</h2>
        <p>Suppose the cart accepts whole numbers from 1 to 10 inclusive. The following three checks cover different ways the rule could fail.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Positive</strong> — Set the quantity to 3 and verify that the subtotal equals three times the unit price.</li>
          <li><strong>Negative</strong> — Try 0 and 11 separately. Confirm whether the product should reject the value or remove the item.</li>
          <li><strong>Boundary</strong> — Try 1 and 10 separately and verify that both quantities are accepted.</li>
        </ul>
        <p>The generator uses local rules. It recognizes whole-number ranges written like “integer between 1 and 10”. Other requirements get draft prompts for you to refine. Confirm the expected behavior with your team before running a test.</p>
        <p>Start with the <Link className="text-blue-700 underline" href="/tools/acceptance-criteria-generator">Acceptance Criteria Generator</Link> or record outcomes in the <Link className="text-blue-700 underline" href="/templates/qa-test-case-template">QA test case template</Link>.</p>
      </section>
      <ToolFeedbackPanel toolName={name} toolSlug="test-case-generator" />
    </div>
  );
}
