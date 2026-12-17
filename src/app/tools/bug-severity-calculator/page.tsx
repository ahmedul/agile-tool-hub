import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import BugSeverityCalculator from "@/components/BugSeverityCalculator";
import JsonLd from "@/components/JsonLd";
import ToolFeedbackPanel from "@/components/ToolFeedbackPanel";
import { buildBreadcrumbSchema, buildMetadata, buildToolSchema } from "@/lib/seo";

const name = "Bug Severity Calculator";
const href = "/tools/bug-severity-calculator";
const url = "https://agiletoolhub.com" + href;
const description = "Estimate bug severity and priority from impact, affected users, workarounds and urgency. Copy the reasoning into Jira or download a free Markdown triage note.";

export const metadata: Metadata = buildMetadata({
  title: "Bug Severity Calculator – Free Jira Triage Tool",
  description,
  canonical: url,
  keywords: ["bug severity calculator", "bug severity vs priority", "Jira bug triage"],
});

export default function BugSeverityPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <JsonLd data={buildBreadcrumbSchema([{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: name, href }])} />
      <JsonLd data={buildToolSchema({ name, description, url, applicationCategory: "BusinessApplication" })} />
      <Breadcrumbs items={[{ label: "Tools", href: "/tools" }, { label: name }]} />
      <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Free tool · Runs in your browser</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">{name}</h1>
      <p className="mb-6 mt-3 max-w-3xl text-lg text-gray-600">
        Estimate how serious a bug is and how soon to fix it. Copy the reasoning into your Jira ticket or download it as Markdown.
      </p>
      <BugSeverityCalculator />
      <section className="mt-10 max-w-3xl space-y-4 leading-7 text-slate-700">
        <h2 className="text-2xl font-bold text-slate-900">How the calculator chooses a rating</h2>
        <p>This four-level scale is a starting point for team discussion. Map the results to the labels your project uses.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>S1 Critical</strong> covers data loss, corruption or exposure, and core tasks blocked for most users with no workaround.</li>
          <li><strong>S2 High</strong> covers other core tasks without a reliable alternative, or a broken feature affecting most users with no workaround.</li>
          <li><strong>S3 Medium</strong> covers the remaining functional defects, such as a broken export button when a second export path works.</li>
          <li><strong>S4 Low</strong> covers presentation issues that leave the task usable.</li>
        </ul>
        <p>Priority starts at the same level. A deadline at risk raises it to at least P2 High. Active business harm requiring immediate action makes it P1 Highest. Timing alone leaves severity unchanged.</p>
        <p>Compare <Link href="/guides/bug-severity-vs-priority-jira-guide" className="text-blue-700 underline">severity and priority examples</Link> or add reproduction steps with the <Link href="/tools/bug-report-to-jira-ticket-converter" className="text-blue-700 underline">Bug Report Converter</Link>.</p>
      </section>
      <ToolFeedbackPanel toolName={name} toolSlug="bug-severity-calculator" />
    </div>
  );
}
