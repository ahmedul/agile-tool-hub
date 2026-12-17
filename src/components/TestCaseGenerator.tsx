"use client";

import { useEffect, useRef, useState } from "react";
import ToolOutputActions from "@/components/ToolOutputActions";
import { useToolUsage } from "@/hooks/useToolUsage";
import { trackEvent } from "@/lib/analytics";
import { consumeToolHandoff } from "@/lib/tool-handoff";
import { caseId, casesCsv, casesMarkdown, criteriaForTesting, exampleCriteria, generateCases, type TestCase } from "@/lib/test-cases";

const tool = "test_case_generator";
const fields = [["setup", "Preconditions"], ["steps", "Steps"], ["expected", "Expected result"]] as const;
const colors = { Positive: "bg-emerald-100 text-emerald-900", Negative: "bg-rose-100 text-rose-900", Boundary: "bg-amber-100 text-amber-900" };

export default function TestCaseGenerator() {
  const [text, setText] = useState("");
  const [cases, setCases] = useState<TestCase[]>([]);
  const [error, setError] = useState("");
  const [transferred, setTransferred] = useState(false);
  const [csv, setCsv] = useState(false);
  const markUsed = useToolUsage(tool);
  const results = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const transfer = consumeToolHandoff("cases");
      if (transfer.error) setError(transfer.error);
      const data = transfer.payload;
      if (data?.kind === "cases") {
        setText(previous => previous || criteriaForTesting(data.text));
        setTransferred(true);
      }
    });
    return () => { cancelled = true; };
  }, []);

  function generate() {
    try {
      const drafts = generateCases(text);
      setCases(drafts);
      setError("");
      markUsed();
      trackEvent("generator_run", { tool, mode: "local", case_count: drafts.length });
      requestAnimationFrame(() => results.current?.focus());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Check the criteria and try again.");
    }
  }

  return (
    <section aria-label="Test case editor" className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="criteria" className="font-semibold text-slate-900">Acceptance criteria</label>
          {!cases.length && <button type="button" className="text-sm font-semibold text-blue-700 hover:underline"
            onClick={() => { setTransferred(false); setText(exampleCriteria); setError(""); }}>Try cart example</button>}
        </div>
        {transferred && <p role="status" className="mb-3 text-sm text-blue-800">Loaded scenarios or functional criteria and any listed business constraints. Review the selection before generating. Supporting checklists stay in the original tool.</p>}
        <textarea id="criteria" rows={6} value={text} readOnly={cases.length > 0}
          className="block w-full resize-y rounded-xl border border-slate-300 p-3 leading-6 read-only:bg-slate-50"
          placeholder={exampleCriteria} aria-describedby="criteria-hint"
          onChange={event => { setTransferred(false); setText(event.target.value); setError(""); }} />
        <p id="criteria-hint" className="mt-2 text-sm text-slate-600">Use one requirement per line or paste Given/When/Then scenarios. Up to 25 criteria and 12,000 characters.</p>
        {error && <p role="alert" className="mt-2 text-sm text-rose-800">{error}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {!cases.length ? (
            <>
              <button type="button" onClick={generate} disabled={!text.trim()} className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50">Generate test cases</button>
              <button type="button" className="text-sm text-slate-600 hover:underline" onClick={() => { setTransferred(false); setText(""); setError(""); }}>Clear</button>
            </>
          ) : (
            <button type="button" className="text-sm font-semibold text-blue-700 hover:underline" onClick={() => {
              if (window.confirm("Discard these drafts and return to your criteria?")) setCases([]);
            }}>Edit criteria and discard drafts</button>
          )}
        </div>
      </div>
      {cases.length > 0 && (
        <>
          <div className="space-y-3 rounded-xl bg-blue-50 p-5">
            <h2 tabIndex={-1} ref={results} className="scroll-mt-24 text-xl font-bold text-slate-950">{cases.length} draft test cases</h2>
            <p className="text-sm leading-6 text-slate-700">Review assumptions and edit the steps and expected results below. Your edits are included in both formats. Export before leaving the page.</p>
            <div className="flex flex-wrap items-start gap-2">
              <select aria-label="Export format" value={csv ? "csv" : "markdown"} onChange={event => setCsv(event.target.value === "csv")}
                className="rounded border border-gray-300 bg-white px-3 py-2 text-sm">
                <option value="markdown">Markdown</option>
                <option value="csv">CSV</option>
              </select>
              <ToolOutputActions key={String(csv)} text={csv ? casesCsv(cases) : casesMarkdown(cases)} tool={tool}
                filename={csv ? "test-cases.csv" : "test-cases.md"} format={csv ? "csv" : "markdown"} copyLabel={csv ? "Copy CSV" : "Copy for Jira"} />
            </div>
          </div>
          {cases.map((item, index) => (
            <details key={index} open={index === 0} className="rounded-xl border border-slate-200 bg-white">
              <summary className="cursor-pointer rounded-xl p-4 text-slate-800 hover:bg-slate-50">
                <span className="ml-1 font-mono text-sm">{caseId(index)}</span>
                <span className={"ml-3 rounded-full px-3 py-1 text-xs font-semibold " + colors[item.kind]}>{item.kind}</span>
                <span className="mt-2 block truncate text-sm">{item.source.split("\n")[0]}</span>
              </summary>
              <div className="space-y-3 border-t border-slate-100 p-4">
                <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-slate-600">{item.source}</p>
                {fields.map(([field, label]) => (
                  <label key={field} className="block text-sm font-semibold text-slate-900">{label}
                    <textarea rows={field === "setup" ? 2 : 3} value={item[field]}
                      className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal leading-6"
                      onChange={event => {
                        const value = event.target.value;
                        setCases(previous => previous.map((entry, i) => i === index ? { ...entry, [field]: value } : entry));
                      }} />
                  </label>
                ))}
              </div>
            </details>
          ))}
          <a href="#criteria" className="inline-block font-medium text-blue-700 underline">Back to criteria and export options ↑</a>
        </>
      )}
    </section>
  );
}
