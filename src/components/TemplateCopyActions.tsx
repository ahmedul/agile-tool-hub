"use client";

import CopyButton from "./CopyButton";
import TrackedLink from "./TrackedLink";
import { useState } from "react";
import type { TemplateSection } from "@/lib/template-copy";

const formats = [
  ["markdown", "Copy Markdown"],
  ["jira", "Copy for Jira"],
  ["github", "Copy for GitHub"],
  ["linear", "Copy for Linear"],
] as const;

interface TemplateCopyActionsProps {
  sections: TemplateSection[];
  slug: string;
}

export default function TemplateCopyActions({ sections, slug }: TemplateCopyActionsProps) {
  const [selected, setSelected] = useState(0);
  const [copied, setCopied] = useState(false);
  const markdown = sections[selected]?.markdown ?? "";
  const csv = sections[selected]?.format === "csv";
  const params = { template_slug: slug, section: selected + 1 };

  return (
    <div className="mb-8 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">Quick copy</p>
          <p className="text-xs text-gray-600">
            Copy the selected template and adapt it to your team.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {csv ? (
            <CopyButton key={`csv-${selected}`} text={markdown} label="Copy CSV" eventName="template_copy" eventParams={{ ...params, format: "csv" }} />
          ) : formats.map(([format, label]) => (
            <CopyButton
              key={`${format}-${selected}`}
              text={markdown}
              label={label}
              eventName="template_copy"
              eventParams={{ ...params, format }}
              onCopied={() => setCopied(true)}
            />
          ))}
        </div>
      </div>
      {sections.length > 1 && (
        <label className="mt-4 block text-sm font-medium text-gray-700">
          Template section
          <select value={selected} onChange={(event) => setSelected(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2">
            {sections.map((section, index) => <option key={index} value={index}>{section.title}</option>)}
          </select>
        </label>
      )}
      {copied && slug === "complete-jira-ticket-template" && (
        <aside className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-slate-700">
          <p className="font-semibold text-slate-950">Need more Jira templates for your team?</p>
          <p>Get six editable templates, two Scrum checklists and five AI prompts.</p>
          <TrackedLink
            href="/packs/jira-agile-starter-pack#preview"
            label="template_pack_preview"
            eventParams={{ surface: "template", placement: "after_copy", template_slug: slug }}
            className="mt-1 inline-block rounded-sm font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Preview the €19 Starter Pack <span aria-hidden="true">→</span>
          </TrackedLink>
        </aside>
      )}
    </div>
  );
}
