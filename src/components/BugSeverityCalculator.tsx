"use client";

import { useState } from "react";
import ToolOutputActions from "@/components/ToolOutputActions";
import { useToolUsage } from "@/hooks/useToolUsage";
import { trackEvent } from "@/lib/analytics";
import { assessBug, questions, triageNote, type BugFactors } from "@/lib/bug-severity";

const tool = "bug_severity_calculator";
const examples: Record<string, BugFactors> = {
  "Checkout outage": { impact: "blocked", reach: "most", workaround: "none", urgency: "immediate" },
  "Export workaround": { impact: "degraded", reach: "group", workaround: "reliable", urgency: "normal" },
  "Launch typo": { impact: "cosmetic", reach: "most", workaround: "reliable", urgency: "deadline" },
};

export default function BugSeverityCalculator() {
  const [values, setValues] = useState<Partial<BugFactors>>({});
  const [result, setResult] = useState<BugFactors | null>(null);
  const markUsed = useToolUsage(tool);
  const recommendation = result && assessBug(result);

  function change(next: Partial<BugFactors>) {
    setValues(next);
    setResult(null);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-5 py-4 text-sm">
        <span className="mr-1 font-medium text-slate-600">Try an example</span>
        {Object.entries(examples).map(([label, example]) => (
          <button key={label} type="button" className="rounded-full bg-blue-50 px-3 py-2 font-medium text-blue-800 hover:bg-blue-100" onClick={() => change(example)}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid md:grid-cols-2">
        <form className="min-w-0 space-y-4 p-5 sm:p-6" onSubmit={(event) => {
          event.preventDefault();
          const { impact, reach, workaround, urgency } = values;
          if (!impact || !reach || !workaround || !urgency) return;
          setResult({ impact, reach, workaround, urgency });
          markUsed();
          trackEvent("generator_run", { tool, mode: "local" });
        }}>
          {(Object.keys(questions) as (keyof BugFactors)[]).map((key) => (
            <label key={key} className="block text-sm font-semibold text-slate-900">
              {questions[key].label}
              <select required value={values[key] ?? ""} disabled={key === "workaround" && values.impact === "cosmetic"}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-2 py-3 font-normal disabled:bg-slate-100"
                onChange={(event) => {
                  const value = event.target.value;
                  const next = { ...values, [key]: value };
                  if (key === "impact") {
                    if (value === "cosmetic") next.workaround = "reliable";
                    else if (values.impact === "cosmetic") delete next.workaround;
                  }
                  change(next);
                }}>
                <option value="" disabled>Choose an answer</option>
                {Object.entries(questions[key].options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ))}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">Calculate severity</button>
            <button type="button" className="p-2 text-sm text-slate-600 hover:underline" onClick={() => change({})}>Reset</button>
          </div>
        </form>
        <section aria-live="polite" className="min-w-0 rounded-b-2xl bg-slate-50 p-5 sm:p-6 md:rounded-l-none md:rounded-r-2xl">
          <h2 className="text-lg font-bold text-slate-900">Triage recommendation</h2>
          {recommendation && result ? (
            <div className="mt-5 space-y-4 text-sm leading-6 text-slate-700">
              <p className="text-xl font-bold text-blue-900">{recommendation.severity}</p>
              <p>{recommendation.reason}</p>
              <p className="border-t border-slate-200 pt-4 text-xl font-bold text-blue-900">{recommendation.priority}</p>
              <p>{questions.urgency.options[result.urgency]}. {recommendation.action}</p>
              <ToolOutputActions text={triageNote(result)} tool={tool} filename="bug-triage.md" />
            </div>
          ) : (
            <div className="mt-4 space-y-4 text-sm leading-6 text-slate-600">
              <p>Choose four answers and calculate to get a suggested rating and a note you can paste into Jira.</p>
              <p><strong>Severity (S1–S4)</strong> describes how much the defect disrupts users.</p>
              <p><strong>Priority (P1–P4)</strong> adds the cost of waiting. A typo on a launch page can be low severity and high priority.</p>
            </div>
          )}
          <p className="mt-5 text-xs leading-5 text-slate-600">Use your team’s incident and release rules for the final decision.</p>
        </section>
      </div>
    </div>
  );
}
