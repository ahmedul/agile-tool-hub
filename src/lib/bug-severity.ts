export const questions = {
  impact: {
    label: "What breaks?",
    options: {
      data: "Data is lost, corrupted or exposed",
      blocked: "A core task is blocked",
      degraded: "A feature works incorrectly",
      cosmetic: "Only appearance or wording is affected",
    },
  },
  reach: {
    label: "Who is affected?",
    options: { one: "One user", group: "A group of users", most: "Most or all users" },
  },
  workaround: {
    label: "Can people still complete the task?",
    options: {
      none: "No workaround",
      partial: "Only with a difficult or unreliable workaround",
      reliable: "Yes, directly or with a reliable workaround",
    },
  },
  urgency: {
    label: "What is the time pressure?",
    options: {
      normal: "No immediate deadline",
      deadline: "A release or deadline is at risk",
      immediate: "Active business harm requires action now",
    },
  },
};

export type BugFactors = { [K in keyof typeof questions]: keyof typeof questions[K]["options"] };

function assessImpact({ impact, reach, workaround }: BugFactors) {
  if (impact === "data") return { severity: "S1 Critical", reason: "Data loss, corruption or exposure warrants immediate review even for one user." };
  if (impact === "cosmetic") return { severity: "S4 Low", reason: "The issue changes presentation while the task still works." };
  if (impact === "blocked" && reach === "most" && workaround === "none") {
    return { severity: "S1 Critical", reason: "Most users cannot complete a core task and have no alternative." };
  }
  if (impact === "blocked" && workaround !== "reliable") {
    return { severity: "S2 High", reason: "A core task has no reliable alternative for affected users." };
  }
  if (reach === "most" && workaround === "none") {
    return { severity: "S2 High", reason: "A broken feature affects most users with no workaround." };
  }
  return { severity: "S3 Medium", reason: workaround === "reliable"
    ? "Users can still complete the task despite a functional defect."
    : "The defect affects a secondary function and has limited reach or a partial workaround." };
}

export function assessBug(factors: BugFactors) {
  const impact = assessImpact(factors);
  if (impact.severity === "S1 Critical" || factors.urgency === "immediate") {
    return { ...impact, priority: "P1 Highest", action: "Escalate now to the incident owner to contain the impact and confirm scope." };
  }
  if (impact.severity === "S2 High" || factors.urgency === "deadline") {
    return { ...impact, priority: "P2 High", action: "Review with the product owner today and agree on a fix date or mitigation." };
  }
  if (impact.severity === "S3 Medium") {
    return { ...impact, priority: "P3 Medium", action: "Bring reproduction steps to the next refinement and schedule the fix." };
  }
  return { ...impact, priority: "P4 Low", action: "Add to the polish backlog and revisit if user impact changes." };
}

export function triageNote(factors: BugFactors) {
  const result = assessBug(factors);
  return [
    "## Suggested bug triage",
    result.severity + " · " + result.priority,
    "",
    "- Impact: " + questions.impact.options[factors.impact],
    "- Reach: " + questions.reach.options[factors.reach],
    "- Workaround: " + questions.workaround.options[factors.workaround],
    "- Timing: " + questions.urgency.options[factors.urgency],
    "",
    result.reason,
    result.action,
  ].join("\n");
}
