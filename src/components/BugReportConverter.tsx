"use client";

import { useToolUsage } from "@/hooks/useToolUsage";
import Link from "next/link";
import { useRef, useState } from "react";
import { useSavedDraft } from "@/hooks/useSavedDraft";
import { textDraftSchema, qualityDraftSchema } from "@/lib/generator-drafts";
import DraftActions from "@/components/DraftActions";
import { isIncidentContext, splitBugNotes } from "@/lib/generator-input";
import { trackEvent } from "@/lib/analytics";
import { scoreBugReport, QualityResult } from "@/lib/ticketQuality";
import OutputFeedback from "@/components/OutputFeedback";
import ToolStepCard from "@/components/ToolStepCard";
import ToolSuccessBanner from "@/components/ToolSuccessBanner";
import TrackedLink from "@/components/TrackedLink";
import ToolOutputActions from "@/components/ToolOutputActions";

interface ParsedBugReport {
  title: string;
  priority: "Critical" | "High" | "Medium" | "Low";
  description: string;
  steps: string[];
  expected: string;
  actual: string;
  environment: {
    browser: string;
    os: string;
    appVersion: string;
    url: string;
  };
}

// QualityCriterion and TicketQualityResult types are imported from ticketQuality utility
type TicketQualityResult = QualityResult;

const BROWSERS = ["chrome", "firefox", "safari", "edge", "opera", "brave"];
const OSS = ["windows", "mac", "macos", "linux", "android", "ios"];

function firstMeaningfulLine(lines: string[]): string {
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^dear\b/i.test(line)) continue;
    if (/^hi\b/i.test(line)) continue;
    if (/^hello\b/i.test(line)) continue;
    if (/^(thanks|thank you|best regards|regards|cheers)\b/i.test(line)) continue;
    return line;
  }
  return lines[0] ?? "Untitled bug";
}

function inferTitle(lines: string[], normalized: string): string {
  const impactLine = lines.find((line) => /(impacted|impact|outage|incident)/i.test(line));
  const serviceIdMatch = normalized.match(/service\s*id\s*[:#]?\s*([\d\s|,]+)/i);
  const vprnMatch = normalized.match(/\bvprn\s*[:#-]?\s*(\d+)\b/i);

  if (impactLine && (serviceIdMatch || vprnMatch)) {
    const serviceId = serviceIdMatch?.[1]?.replace(/\s+/g, " ").trim();
    const vprn = vprnMatch?.[1];
    if (vprn && serviceId) return `Outage impact check for VPRN ${vprn} (Service ID ${serviceId})`;
    if (vprn) return `Outage impact check for VPRN ${vprn}`;
    if (serviceId) return `Outage impact check for Service ID ${serviceId}`;
  }

  if (/\boutage\b/i.test(normalized)) {
    const location = normalized.match(/\b([a-z]{3}\d{2})\b/i)?.[1]?.toUpperCase();
    return location ? `Outage investigation for ${location} services` : "Service outage impact investigation";
  }

  return cleanLine(firstMeaningfulLine(lines));
}

function detectBrowser(normalized: string): string {
  const lower = normalized.toLowerCase();

  // Prefer explicit browser mentions to avoid false positives like hostnames (edge03.fra12)
  const explicit = lower.match(/\b(?:browser|using|in|on)\s+(chrome|firefox|safari|edge|opera|brave)\b/i);
  if (explicit?.[1]) {
    const value = explicit[1];
    return value[0].toUpperCase() + value.slice(1);
  }

  for (const browser of BROWSERS) {
    const pattern = new RegExp(`\\b${browser}\\b`, "i");
    if (pattern.test(normalized)) {
      return browser[0].toUpperCase() + browser.slice(1);
    }
  }

  return "Not specified";
}

function deriveIncidentSteps(normalized: string): string[] {
  const steps: string[] = [];

  if (/\boutage\b/i.test(normalized)) {
    steps.push("Identify the outage window and affected location/service.");
  }
  if (/desire\s*db/i.test(normalized)) {
    steps.push("Check Desire DB service placement data for the affected VPRN/service.");
  }
  if (/cli|edge/i.test(normalized)) {
    steps.push("Validate actual service placement directly on edge CLI.");
  }
  if (/mad|ams|fra\d+/i.test(normalized)) {
    steps.push("Compare reported locations versus actual active locations.");
  }
  if (/confirm|could you please confirm|verify/i.test(normalized)) {
    steps.push("Confirm whether data source mismatch or outage propagation caused the discrepancy.");
  }

  return steps.slice(0, 5);
}

function cleanLine(line: string): string {
  return line
    .replace(/^[-*]\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .replace(/^\[[^\]]+\]\s*/, "")
    .trim();
}

function toSentence(value: string, fallback: string): string {
  const text = value.trim();
  if (!text) return fallback;
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function extractMarkdownSection(markdown: string, heading: string): string {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`##\\s+${escaped}\\n([\\s\\S]*?)(?=\\n##\\s+|$)`, "i");
  const match = markdown.match(regex);
  return match?.[1]?.trim() ?? "";
}

function sanitizeInput(input: string): string {
  const hasTemplateHeadings = [
    "## Title",
    "## Description",
    "## Steps to Reproduce",
    "## Expected Result",
    "## Actual Result",
    "## Environment",
  ].filter((heading) => input.includes(heading)).length >= 3;

  if (!hasTemplateHeadings) return input;

  const description = extractMarkdownSection(input, "Description");
  if (!description) return input;

  // If the description itself contains nested template headings, strip them.
  return description
    .replace(/##\s+(Title|Issue Type|Priority|Description|Steps to Reproduce|Expected Result|Actual Result|Environment|Acceptance Criteria)\b/gi, " ")
    .replace(/-\s+(Browser|OS|Version|URL):\s*[^\n]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function summarizeIncidentDescription(normalized: string): string {
  const vprn = normalized.match(/\bvprn\s*[:#-]?\s*(\d+)\b/i)?.[1];
  const serviceIdsRaw = normalized.match(/service\s*id\s*[:#]?\s*([\d\s|,]+)/i)?.[1];
  const serviceIds = serviceIdsRaw?.replace(/\s+/g, " ").trim();
  const location = normalized.match(/\b([a-z]{3}\d{2})\b/i)?.[1]?.toUpperCase();
  const placementMismatch = /desire\s*db/i.test(normalized) && /cli/i.test(normalized);

  if (!/\boutage\b/i.test(normalized)) return normalized;

  const parts: string[] = [];
  if (vprn || serviceIds) {
    parts.push(
      `Reported outage impact investigation for ${
        vprn ? `VPRN ${vprn}` : "the affected service"
      }${serviceIds ? ` (Service ID ${serviceIds})` : ""}.`
    );
  } else {
    parts.push("Reported outage impact investigation for the affected cloud service.");
  }

  if (placementMismatch) {
    parts.push(
      "Desire DB indicates placement on additional edges, while direct edge CLI verification shows service presence only on expected locations."
    );
  }

  parts.push(
    `Need confirmation whether this is a data-consistency issue in Desire DB${
      location ? ` or an impact related to the ${location} outage` : " or outage-related propagation impact"
    }.`
  );

  return parts.join(" ");
}

function redactPeopleMentions(text: string): string {
  return text
    .replace(
      /\b(i\s+have\s+worked\s+with|worked\s+with|coordinated\s+with|talked\s+to|spoke\s+with)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g,
      "$1 [redacted]"
    )
    .replace(
      /\b(confirmed\s+by|reviewed\s+by|reported\s+by)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g,
      "$1 [redacted]"
    );
}

function detectPriority(text: string): ParsedBugReport["priority"] {
  const lower = text.toLowerCase();
  if (/(production down|outage|data loss|payment failed|cannot login|can't login|crash on launch)/.test(lower)) return "Critical";
  if (/(blocked|cannot proceed|major|high impact|fails every time)/.test(lower)) return "High";
  if (/(minor|cosmetic|typo|low impact)/.test(lower)) return "Low";
  return "Medium";
}

function parseBugReport(input: string): ParsedBugReport {
  const sourceInput = sanitizeInput(input);
  const lines = splitBugNotes(input);
  const sanitizedLines = splitBugNotes(sourceInput);
  const normalized = sourceInput.replace(/\s+/g, " ").trim();

  const explicitExpected = lines.find((line) => /^(expected|should|expected result)[:\s]/i.test(line));
  const explicitActual = lines.find((line) => /^(actual|observed|actual result|instead)[:\s]/i.test(line));

  const numberedSteps = sanitizedLines
    .filter((line) => /^\d+[.)]\s+/.test(line))
    .map(cleanLine)
    .filter(Boolean);

  const placeholderSteps = [
    "open the affected page.",
    "perform the reported action.",
    "observe the issue.",
  ];

  const hasOnlyPlaceholderNumberedSteps =
    numberedSteps.length === placeholderSteps.length &&
    numberedSteps.every((step, index) => step.toLowerCase() === placeholderSteps[index]);

  const actionSentences = normalized
    .split(/[.!?]/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => /\b(open|go to|navigate|click|tap|select|submit|enter|refresh|try)\b/i.test(sentence));

  const incidentSteps = isIncidentContext(normalized) ? deriveIncidentSteps(normalized) : [];
  const labeledSteps = sanitizedLines
    .filter(line => /^steps(?:\s+to\s+reproduce)?\s*:/i.test(line))
    .map(line => line.replace(/^steps(?:\s+to\s+reproduce)?\s*:\s*/i, ""))
    .filter(Boolean);

  const steps = numberedSteps.length && !hasOnlyPlaceholderNumberedSteps
    ? numberedSteps
    : labeledSteps.length
      ? labeledSteps
    : incidentSteps.length
      ? incidentSteps
    : actionSentences.slice(0, 5).map((sentence, index) =>
        index === 0 ? `Open the app/page and prepare the scenario (${sentence})` : sentence,
      );

  const browser = detectBrowser(normalized);
  const osMatch = OSS.find((os) => new RegExp(`\\b${os}\\b`, "i").test(normalized));
  const urlMatch = normalized.match(/https?:\/\/[^\s)]+/i);
  const versionMatch = normalized.match(/\b(v(?:ersion)?\s*\d+(?:\.\d+){0,3}|\d{1,3}(?:\.\d+){1,3})\b/i);

  const titleSource = explicitActual ?? inferTitle(sanitizedLines.length ? sanitizedLines : lines, normalized);
  const title = cleanLine(titleSource)
    .replace(/^(actual|observed|expected|description)\s*:\s*/i, "")
    .slice(0, 90);

  let expected = "Feature behaves as designed without errors.";
  let actual = "Unexpected behavior occurs.";

  if (explicitExpected) expected = cleanLine(explicitExpected.replace(/^(expected|should|expected result)\s*:\s*/i, ""));
  if (explicitActual) actual = cleanLine(explicitActual.replace(/^(actual|observed|actual result|instead)\s*:\s*/i, ""));

  if (!explicitExpected) {
    const shouldSentence = normalized.match(/\bshould\b[^.?!]*/i)?.[0];
    if (shouldSentence) expected = shouldSentence;
    else if (/\boutage\b/i.test(normalized)) {
      expected = "Service metadata and placement should remain consistent across systems during and after outage events.";
    }
  }

  if (!explicitActual) {
    const failureSentence = normalized.match(/\b(doesn'?t|does not|fails|failed|error|stuck|blank|nothing happens|crash(?:es|ed)?)\b[^.?!]*/i)?.[0];
    if (failureSentence) actual = failureSentence;
    else if (/\boutage\b/i.test(normalized) && /desire\s*db/i.test(normalized)) {
      actual = "Desire DB appears to report service placement on additional edges not confirmed via direct CLI checks.";
    } else if (/\boutage\b/i.test(normalized)) {
      actual = "Service behavior/data appears inconsistent after the reported outage window.";
    }
  }

  const priority = detectPriority(normalized);

  const description = /\boutage\b/i.test(normalized)
    ? summarizeIncidentDescription(normalized)
    : normalized;

  const redactedDescription = redactPeopleMentions(description);

  return {
    title: toSentence(title, "Untitled bug").replace(/[.!?]$/, ""),
    priority,
    description: redactedDescription,
    steps: steps.length ? steps.map((step) => toSentence(cleanLine(step), "")) : ["Open the affected page.", "Perform the reported action.", "Observe the issue."],
    expected: toSentence(expected, "Feature behaves as designed."),
    actual: toSentence(actual, "Unexpected behavior occurs."),
    environment: {
      browser,
      os: osMatch ? osMatch.toUpperCase() : "Not specified",
      appVersion: versionMatch ? versionMatch[0] : "Not specified",
      url: urlMatch ? urlMatch[0] : "Not specified",
    },
  };
}

function convertBugReport(input: string): string {
  const parsed = parseBugReport(input);

  const title = parsed.title.length > 80 ? `${parsed.title.slice(0, 77)}...` : parsed.title;
  const steps = parsed.steps.map((step, index) => `${index + 1}. ${step}`).join("\n");
  const isIncident = /\boutage|incident|impact investigation|service placement|desire db\b/i.test(
    `${parsed.title} ${parsed.description}`
  );

  const acceptanceCriteria = isIncident
    ? [
        "- [ ] System-of-record data (e.g., Desire DB) matches direct edge CLI verification for affected services",
        "- [ ] Unexpected service placement entries are corrected or explained with root cause",
        "- [ ] Outage impact scope is confirmed (affected vs unaffected locations/services)",
        "- [ ] Findings, remediation steps, and follow-up owner are documented for operations",
      ].join("\n")
    : [
        "- [ ] Repro steps no longer produce the issue",
        "- [ ] Expected result is met in the affected environment(s)",
        "- [ ] Regression checks pass on related flows",
        "- [ ] QA can verify with clear pass/fail outcome",
      ].join("\n");

  return `## Title
${title}

## Issue Type
Bug

## Priority
${parsed.priority}

## Description
${parsed.description}

## Steps to Reproduce
${steps}

## Expected Result
${parsed.expected}

## Actual Result
${parsed.actual}

## Environment
- Browser: ${parsed.environment.browser}
- OS: ${parsed.environment.os}
- Version: ${parsed.environment.appVersion}
- URL: ${parsed.environment.url}

## Acceptance Criteria
${acceptanceCriteria}`;
}



export default function BugReportConverter() {
  const markUsed = useToolUsage("bug_report");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [input, setInput, inputDraft] = useSavedDraft("tool-draft-bug-report", "", textDraftSchema);
  const [output, setOutput, outputDraft] = useSavedDraft("tool-output-bug-report", "", textDraftSchema);
  const loading = false;
  const [error, setError] = useState("");
  const [quality, setQuality, qualityDraft] = useSavedDraft<TicketQualityResult | null>("tool-quality-bug-report", null, qualityDraftSchema);

  const quickExamples = [
    "Login button does nothing on Chrome 124 (macOS). Steps: 1) Open /login 2) enter valid creds 3) click Login. Expected dashboard. Actual spinner forever.",
    "Checkout fails on mobile Safari when card CVV has 4 digits. Expected validation message. Actual generic error and payment not processed.",
    "After outage in FRA12, Desire DB shows service placement on extra edges not matching CLI. Need impact verification and source-of-truth confirmation.",
  ];

  const handleGenerate = async () => {
    if (!input.trim()) return;
    setError("");
    // Always use local mode (AI mode not yet available)
    markUsed();
    trackEvent("generator_run", { tool: "bug_report", mode: "local" });

    const generated = convertBugReport(input);
    const qualityResult = scoreBugReport(generated);
    setCopied(false);
    setOutput(generated);
    setQuality(qualityResult);
    trackEvent("ticket_quality_scored", {
      tool: "bug_report",
      mode: "local",
      score: qualityResult.score,
      grade: qualityResult.grade,
    });
  };

  const canGenerate = Boolean(input.trim()) && !loading;

  return (
    <div className="space-y-6">
      <DraftActions drafts={[inputDraft, outputDraft, qualityDraft]} onReset={() => {
        setError("");
        setCopied(false);
        requestAnimationFrame(() => inputRef.current?.focus());
      }} />
      <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-sky-50 p-5">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-violet-700 text-white">Fast Mode</span>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">No Login</span>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200">AI Mode Coming Soon</span>
        </div>
        <p className="text-sm text-slate-700">
          Turn messy bug notes into clean Jira tickets with proper structure, repro steps, and acceptance checks.
          <Link href="/pricing" className="text-violet-700 hover:underline ml-1 font-medium">See plans</Link>
        </p>
      </div>

      <ToolStepCard accentClassName="text-violet-700" stepLabel="Step 1">
        <label htmlFor="bug-notes" className="block text-sm font-semibold text-slate-800 mb-2">Paste bug notes or chat transcript</label>
        <textarea
          id="bug-notes"
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="From Slack, Zoom notes, or your own words. The tool will clean it up for Jira."
          className="w-full border border-slate-300 rounded-xl p-4 text-sm text-slate-800 min-h-[140px] focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
        />
        <p className="text-xs text-slate-500 mt-2">Tip: include expected vs actual behavior if you have it.</p>

        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">Need a quick start?</p>
          <div className="flex flex-wrap gap-2">
            {quickExamples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setInput(example)}
                className="px-3 py-1.5 rounded-full border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:border-violet-400 hover:text-violet-700 transition-colors"
              >
                Try example
              </button>
            ))}
          </div>
        </div>
      </ToolStepCard>

      <ToolStepCard
        accentClassName="text-violet-700"
        stepLabel="Step 2"
        description="We auto-detect priority, environment, and repro details. You can edit output before pasting into Jira."
      />

      <ToolStepCard accentClassName="text-violet-700" stepLabel="Step 3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleGenerate}
            disabled={!canGenerate}
            className="bg-violet-700 text-white px-6 py-3 rounded-xl font-semibold hover:bg-violet-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "Generating..." : "Generate Jira Ticket"}
          </button>
          <p className="text-sm text-slate-600">Usually ready in under 2 seconds.</p>
        </div>
      </ToolStepCard>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {output && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <ToolSuccessBanner title="Done" subtitle="Ticket generated. QA is smiling somewhere." />
          {quality && (
            <div className="mb-3 rounded-lg border border-gray-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-sm font-medium text-gray-700">Ticket Quality Score</p>
                <span
                  className={`text-xs px-2 py-1 rounded font-semibold ${
                    quality.grade === "Excellent"
                      ? "bg-green-100 text-green-700"
                      : quality.grade === "Good"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {quality.score}/100 · {quality.grade}
                </span>
              </div>
              <div className="h-2 w-full rounded bg-gray-100 mb-3">
                <div
                  className={`h-2 rounded transition-all ${
                    quality.score >= 85
                      ? "bg-green-500"
                      : quality.score >= 65
                      ? "bg-blue-500"
                      : "bg-amber-500"
                  }`}
                  style={{ width: `${quality.score}%` }}
                />
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600">
                {quality.criteria.map((item) => (
                  <li key={item.label} className="flex items-center gap-1.5">
                    <span className={item.met ? "text-green-600" : "text-amber-600"}>{item.met ? "✓" : "!"}</span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mb-3 space-y-2">
            <h3 className="text-sm font-medium text-gray-700">Generated Jira Ticket</h3>
            <ToolOutputActions
              key={output}
              text={output}
              tool="bug_report"
              filename="jira-bug-report.md"
              onCopied={() => setCopied(true)}
              onRegenerate={handleGenerate}
              canRegenerate={canGenerate}
            />
            {copied && (
              <p className="pt-2 text-sm text-slate-700">
                Want a shared template for your team?{" "}
                <TrackedLink
                  href="/packs/jira-agile-starter-pack"
                  label="bug_report_pack_preview"
                  eventParams={{ surface: "bug_report", placement: "after_copy" }}
                  className="font-medium text-blue-700 underline"
                >
                  Preview the €19 Jira &amp; Agile Starter Pack
                </TrackedLink>
              </p>
            )}
          </div>
          <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-800 whitespace-pre-wrap overflow-auto">
            {output}
          </pre>
          <OutputFeedback tool="bug_report" mode="local" />
        </div>
      )}
    </div>
  );
}
