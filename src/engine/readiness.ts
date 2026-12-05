import type {
  RankedQuestion,
  ReadinessAxisDetail,
  ReadinessReport,
  RecordStatus,
  RequirementRecord,
} from "./types";

const SIX_AXES: Array<{
  axis: ReadinessAxisDetail["axis"];
  label: string;
}> = [
  { axis: "scope_pages", label: "Scope / Pages" },
  { axis: "features", label: "Core Features" },
  { axis: "content_owner", label: "Content & Hosting Owner" },
  { axis: "design", label: "Design Baseline" },
  { axis: "timeline", label: "Timeline / Deadline" },
  { axis: "definition_of_done", label: "Definition of Done" },
];

function weightForStatus(status: RecordStatus): number {
  if (status === "confirmed") return 1.0;
  if (status === "unclear") return 0.35;
  return 0.0;
}

function resolveAxisStatus(records: RequirementRecord[], axis: ReadinessAxisDetail["axis"]): RecordStatus {
  const matching = records.filter((r) => r.category === axis);
  if (matching.length === 0) return "missing";

  // If any record on this axis is unclear (or tentative/contradiction), and none confirmed, it's unclear.
  // If there is a confirmed record and also an unclear/contradicted record on the SAME axis:
  // contradictions/tentative on scope_pages or timeline demote to unclear.
  const hasContradiction = matching.some((r) => r.flags?.includes("CONTRADICTION"));
  if (hasContradiction) return "unclear";

  const hasConfirmed = matching.some((r) => r.status === "confirmed");
  const hasUnclear = matching.some((r) => r.status === "unclear");

  if (axis === "timeline" || axis === "scope_pages" || axis === "design") {
    if (hasUnclear) return "unclear";
    if (hasConfirmed) return "confirmed";
    return "missing";
  }

  // For features/content_owner/DoD: confirmed core feature counts as confirmed even if an optional add-on is tentative
  if (hasConfirmed) return "confirmed";
  if (hasUnclear) return "unclear";
  return "missing";
}

/**
 * Computes the 6-axis heuristic Scope Readiness Score:
 *   Confirmed = 1.0, Unclear = 0.35, Missing = 0.0
 *   Score = Math.round((sum / 6) * 100)
 *
 * Clinic example: features=1.0, design=0.35, timeline=0.35, others=0 => 1.70/6 = 28.33% -> 28%.
 * FORBIDDEN: Never outputs "Ready to Build" while any P0 question/decision is unresolved.
 */
export function computeReadiness(
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[]
): ReadinessReport {
  const axes: ReadinessAxisDetail[] = SIX_AXES.map(({ axis, label }) => {
    const status = resolveAxisStatus(records, axis);
    return {
      axis,
      label,
      status,
      weight: weightForStatus(status),
    };
  });

  const sum = axes.reduce((acc, a) => acc + a.weight, 0);
  const rawPct = (sum / SIX_AXES.length) * 100;
  const score = Math.round(rawPct);

  const unresolvedP0Count = activeQuestions.filter((q) => q.tier === "P0").length;
  const readyToBuildAllowed = unresolvedP0Count === 0 && score >= 85;

  let label = "Clarification Needed (Heuristic)";
  if (unresolvedP0Count > 0) {
    label = `P0 Blockers Open (${unresolvedP0Count}) — Heuristic`;
  } else if (readyToBuildAllowed) {
    label = "Scope Substantially Confirmed (Heuristic)";
  } else {
    label = "Partial Clarity — Confirm Remaining Gaps (Heuristic)";
  }

  const calculationFormula = `(${axes.map((a) => a.weight.toFixed(2)).join(" + ")}) / 6 × 100 = ${rawPct.toFixed(
    1
  )}% → ${score}% (Heuristic)`;

  return {
    score,
    label,
    isHeuristic: true,
    readyToBuildAllowed,
    unresolvedP0Count,
    axes,
    calculationFormula,
  };
}
