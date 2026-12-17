import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/seo";
import CopyButton from "@/components/CopyButton";
import TrackedLink from "@/components/TrackedLink";

export const metadata: Metadata = buildMetadata({
  title: "Jira & Agile Starter Pack | Ready-to-Use Team Templates",
  description:
    "A practical Jira and Agile template bundle for Scrum teams: user stories, bug reports, acceptance criteria, sprint planning, retrospectives, and AI prompts.",
  keywords: [
    "Jira template bundle",
    "Agile team templates",
    "Scrum template pack",
    "Jira ticket templates",
    "acceptance criteria templates",
  ],
  canonical: "https://agiletoolhub.com/packs/jira-agile-starter-pack",
});

const sample = [
  ["Summary", "Login button does not respond when clicked in Chrome 114"],
  ["Environment", "macOS 13, Chrome 114"],
  ["Steps to reproduce", "Open /login, enter valid credentials and click Login."],
  ["Expected", "The user signs in and reaches the dashboard."],
  ["Actual", "Nothing happens. There is no network request or error message."],
];

const packCheckoutUrl = process.env.NEXT_PUBLIC_STARTER_PACK_CHECKOUT_URL;

export default function JiraAgileStarterPackPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <section className="grid items-start gap-7 lg:grid-cols-[1.4fr_0.8fr] lg:gap-10">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Editable team templates</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-950 sm:text-5xl">
            Jira &amp; Agile Starter Pack
          </h1>
          <p className="mt-4 text-lg leading-7 text-gray-600">
            Give your team a shared format for writing tickets, checking acceptance criteria and running sprints. Unzip the files, edit the examples and paste them into Jira, Confluence or Notion.
          </p>
          <a className="mt-5 inline-block font-semibold text-blue-700 underline underline-offset-4" href="#preview">
            Preview a filled bug report ↓
          </a>
        </div>

        <aside className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-800">One-time purchase</p>
          <p className="mt-2 text-4xl font-bold text-gray-950">€19</p>
          <p className="mt-1 text-sm font-medium text-blue-800">Early-access price · regular price €29</p>
          <p className="mt-4 text-sm leading-6 text-slate-700">One ZIP with 11 editable Markdown files. Includes a licence for you and your small team.</p>
          {packCheckoutUrl ? (
            <TrackedLink
              href={packCheckoutUrl}
              label="starter_pack_checkout"
              eventName="checkout_start"
              eventParams={{ product: "jira_agile_starter_pack", price: 19, currency: "EUR" }}
              className="mt-6 block rounded-lg bg-blue-700 px-5 py-3 text-center font-semibold text-white hover:bg-blue-800"
            >
              Get the pack for €19
            </TrackedLink>
          ) : (
            <p className="mt-6 rounded-lg border border-blue-300 bg-white px-4 py-3 text-center text-sm font-medium text-blue-900">
              Checkout is being prepared
            </p>
          )}
          <p className="mt-3 text-center text-sm text-slate-600">Download the ZIP after payment.</p>
        </aside>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold text-gray-950">Inside the ZIP</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {[
            ["6 templates", "Write user stories, bug reports, feature requests and acceptance criteria. Plan a sprint and run the retrospective."],
            ["2 checklists", "Use the Definition of Ready before bringing work into a sprint and the Definition of Done before closing it."],
            ["3 supporting files", "Start with the README, review tickets with the quality guide and use the five AI prompts for refinement, estimation and retrospectives."],
          ].map(([title, description]) => (
            <div key={title} className="rounded-xl border border-gray-200 p-5">
              <h3 className="font-bold text-gray-950">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-gray-600">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="preview" className="mt-10 scroll-mt-24 rounded-2xl border border-gray-200 bg-slate-50 p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Sample from the bug report template</p>
        <h2 className="mt-2 text-2xl font-bold text-gray-950">From “login is broken” to a reproducible bug</h2>
        <dl className="my-5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-5">
          {sample.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 text-sm leading-6 sm:grid-cols-[10rem_1fr]">
              <dt className="font-semibold text-gray-950">{label}</dt>
              <dd className="text-slate-700">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-4">
          <CopyButton text={sample.map(([label, value]) => label + ": " + value).join("\n")} label="Copy sample" eventName="starter_pack_sample_copy" />
          <Link className="text-sm font-semibold text-blue-700 hover:underline" href="/templates/jira-bug-report-template">
            Open the free bug report template →
          </Link>
        </div>
      </section>

      <section className="mt-10 space-y-3 leading-7 text-gray-600">
        <h2 className="text-xl font-bold text-gray-950">When is the pack worth buying?</h2>
        <p>If you need one ticket today, use the <Link className="text-blue-700 underline" href="/templates">free templates</Link> or <Link className="text-blue-700 underline" href="/tools">free tools</Link>. The pack brings the files together so your team can keep a shared set of editable templates and reuse them each sprint.</p>
        <p>You and your small team can adapt the files for internal work. The licence excludes resale, republication and redistribution as a competing template collection.</p>
      </section>
    </div>
  );
}
