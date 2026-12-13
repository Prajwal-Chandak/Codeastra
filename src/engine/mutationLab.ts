import type {
  AcceptanceCondition,
  MutationCaseResult,
  MutationClassification,
  MutationLabReport,
  MutationOperator,
  RequirementRecord,
} from "./types.ts";

const OPERATOR_LABELS: Record<MutationOperator, string> = {
  negation_reversal: "Negation Reversal",
  mandatory_to_optional: "Mandatory -> Optional",
  optional_to_mandatory: "Optional -> Mandatory",
  actor_substitution: "Actor Substitution",
  permission_expansion: "Permission Expansion",
  permission_restriction: "Permission Restriction",
  boundary_condition: "Boundary Condition Modification",
  quantity_modification: "Quantity Modification",
  condition_removal: "Condition Removal",
  timing_modification: "Timing / Deadline Modification",
  exception_removal: "Exception / Validation Removal",
};

function findLinkedDoD(
  rec: RequirementRecord,
  acceptanceConditions: AcceptanceCondition[]
): AcceptanceCondition[] {
  return acceptanceConditions.filter(
    (ac) => ac.requirementId === rec.id && ac.status !== "rejected"
  );
}

function evaluateDoDCoverageForOperator(
  operator: MutationOperator,
  rec: RequirementRecord,
  linkedDod: AcceptanceCondition[]
): { covered: boolean; suggestedDoD: { given: string; when: string; then: string } } {
  const approvedDod = linkedDod.filter((ac) => ac.status === "approved" && !ac.needsReview);
  const pool = approvedDod.length > 0 ? approvedDod : linkedDod;
  const combinedDodText = pool
    .map((d) => `${d.given} ${d.when} ${d.then}`)
    .join(" ")
    .toLowerCase();

  switch (operator) {
    case "quantity_modification": {
      const numMatch = `${rec.statement} ${rec.source_quote ?? ""}`.match(
        /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i
      );
      const covered =
        approvedDod.length > 0 &&
        Boolean(numMatch && combinedDodText.includes(numMatch[1].toLowerCase()));
      return {
        covered,
        suggestedDoD: {
          given: `Exact agreed scope quantity (${numMatch?.[1] ?? "specified count"}) is configured`,
          when: "QA counts implemented items/pages against the brief",
          then: `Delivered count matches agreed ${numMatch?.[1] ?? "count"} with zero missing or unapproved additions`,
        },
      };
    }
    case "negation_reversal":
    case "permission_expansion": {
      const covered =
        approvedDod.length > 0 &&
        /\b(without\s+login|guest|excluded|disabled|not\s+present|only\s+authorized|restricted)\b/i.test(
          combinedDodText
        );
      return {
        covered,
        suggestedDoD: {
          given: `Constraint on "${rec.statement}" is active in the build`,
          when: "A QA tester inspects unauthorized/excluded entry points",
          then: "Excluded or unauthorized capability is demonstrably blocked or absent",
        },
      };
    }
    case "permission_restriction": {
      const covered =
        approvedDod.length > 0 && /\b(public|visitor|guest|all\s+users)\b/i.test(combinedDodText);
      return {
        covered,
        suggestedDoD: {
          given: "An unauthenticated visitor opens the feature",
          when: "They execute the primary user action",
          then: "Access succeeds without requiring unnecessary role/login gates",
        },
      };
    }
    case "boundary_condition":
    case "exception_removal": {
      const covered =
        approvedDod.length > 0 &&
        /\b(valid|error|without\s+duplicating|invalid|empty|boundary|confirm)\b/i.test(
          combinedDodText
        );
      return {
        covered,
        suggestedDoD: {
          given: `User triggers "${rec.statement}" with empty, duplicate, or invalid boundary inputs`,
          when: "Submission occurs",
          then: "System rejects invalid input cleanly with clear feedback and no corrupted state",
        },
      };
    }
    case "timing_modification": {
      const covered =
        approvedDod.length > 0 && /\b(date|deadline|schedule|reached|calendar)\b/i.test(combinedDodText);
      return {
        covered,
        suggestedDoD: {
          given: `Agreed target calendar schedule (${rec.statement}) is tracked`,
          when: "Release readiness audit runs on target date",
          then: "Scoped deliverables pass deployment verification on schedule",
        },
      };
    }
    default: {
      const covered = approvedDod.length > 0 && pool.length > 0 && !pool[0].untestableReason;
      return {
        covered,
        suggestedDoD: {
          given: `Verified precondition for "${rec.statement}"`,
          when: "Target stakeholder or system trigger executes",
          then: "Observed behaviour adheres strictly to confirmed scope without unapproved drift",
        },
      };
    }
  }
}

function buildMutationsForRecord(
  rec: RequirementRecord,
  acceptanceConditions: AcceptanceCondition[]
): MutationCaseResult[] {
  const results: MutationCaseResult[] = [];
  const lower = `${rec.statement} ${rec.source_quote ?? ""}`.toLowerCase();
  const linkedDod = findLinkedDoD(rec, acceptanceConditions);
  const evidence = rec.reply_quote ?? rec.source_quote ?? null;
  const isUnclearOrUnverified =
    rec.status !== "confirmed" || Boolean(rec.stale_evidence) || rec.verified === false;

  const pushCase = (
    operator: MutationOperator,
    mutatedInterpretation: string,
    classification: MutationClassification,
    explanation: string,
    clarificationSuggestion?: string
  ) => {
    const dodCheck = evaluateDoDCoverageForOperator(operator, rec, linkedDod);
    const acceptanceCoverageGap = classification === "contradicted" && !dodCheck.covered;

    results.push({
      id: `mut_${rec.id}_${operator}`,
      requirementId: rec.id,
      originalStatement: rec.statement,
      originalStatus: rec.status,
      operator,
      operatorLabel: OPERATOR_LABELS[operator],
      mutatedInterpretation,
      classification,
      acceptanceCoverageGap,
      gapExplanation: acceptanceCoverageGap
        ? "Requirement wording/evidence contradicts this mutation, yet no approved non-stale Acceptance Condition checks this invariant."
        : undefined,
      supportingEvidence: evidence,
      explanation,
      clarificationSuggestion,
      suggestedDoD: acceptanceCoverageGap ? dodCheck.suggestedDoD : undefined,
    });
  };

  // 1. Negation Reversal (for explicit required or excluded records)
  if (rec.polarity === "excluded") {
    pushCase(
      "negation_reversal",
      `Implement and require "${rec.source_quote ?? rec.statement}" as an active feature in v1.`,
      rec.status === "confirmed" ? "contradicted" : "undetermined",
      rec.status === "confirmed"
        ? `Explicit client negation ("${evidence ?? rec.statement}") directly contradicts building this capability.`
        : "Exclusion lacks verified confirmation.",
      rec.status !== "confirmed" ? `Confirm with client whether "${rec.statement}" is strictly excluded.` : undefined
    );
  } else if (rec.polarity === "required") {
    pushCase(
      "negation_reversal",
      `Omit "${rec.statement}" completely from delivery.`,
      isUnclearOrUnverified ? "undetermined" : "contradicted",
      isUnclearOrUnverified
        ? "Requirement is currently unclear or unverified; omitting it might fail expectations or might match unconfirmed intent."
        : `Verbatim verified quote ("${evidence ?? rec.statement}") requires this capability in scope.`,
      isUnclearOrUnverified ? `Verify whether "${rec.statement}" is mandatory for launch.` : undefined
    );
  }

  // 2. Mandatory <-> Optional
  if (rec.polarity === "required" && !isUnclearOrUnverified) {
    pushCase(
      "mandatory_to_optional",
      `Treat "${rec.statement}" as optional nice-to-have that may be dropped before launch.`,
      "contradicted",
      `Confirmed required status grounded in "${evidence ?? rec.statement}" disallows silently treating it as optional.`
    );
  } else if (rec.polarity === "tentative" || rec.flags?.includes("CONDITIONAL")) {
    pushCase(
      "optional_to_mandatory",
      `Promote tentative/conditional "${rec.statement}" into unconditional mandatory v1 scope.`,
      "contradicted",
      `Source phrasing (${rec.flags?.join(", ") || "tentative"}) explicitly holds this outside unconditional MVP commitments.`,
      `Ask client explicitly: include "${rec.statement}" in v1 or defer to Phase 2?`
    );
  }

  // 3. Actor Substitution
  if (rec.category === "content_owner" || /\b(we\s+will|our\s+team|you\s+handle|client|builder)\b/i.test(lower)) {
    const isClient = rec.actor === "client" || /\b(we\s+will|our\s+team|client)\b/i.test(lower);
    const reversedOwner = isClient ? "builder/developer team" : "client team";
    pushCase(
      "actor_substitution",
      `Reassign "${rec.statement}" responsibility to the ${reversedOwner}.`,
      isUnclearOrUnverified ? "undetermined" : "contradicted",
      isUnclearOrUnverified
        ? "Ownership role is not verified cleanly yet."
        : `Actor binding guard anchored original owner in "${evidence ?? rec.statement}"; swapping roles contradicts the agreement.`,
      isUnclearOrUnverified ? `Confirm exact responsible party for "${rec.statement}".` : undefined
    );
  }

  // 4. Permission Expansion / Restriction
  if (/\b(login|account|auth|role|admin|guest|public)\b/i.test(lower)) {
    if (rec.polarity === "excluded") {
      pushCase(
        "permission_expansion",
        `Require visitor accounts / role login authentication despite exclusion.`,
        "contradicted",
        `Verified exclusion ("${evidence ?? rec.statement}") contradicts adding authentication walls.`
      );
    } else {
      pushCase(
        "permission_restriction",
        `Restrict "${rec.statement}" solely to super-admin accounts and block public/standard users.`,
        isUnclearOrUnverified ? "undetermined" : "allowed",
        isUnclearOrUnverified
          ? "Role boundaries are ambiguous until user roles are clarified."
          : "Original statement mentions the capability but does not explicitly rule out finer role restrictions — verify permission matrix.",
        `Specify exact roles allowed to access "${rec.statement}".`
      );
    }
  }

  // 5. Quantity Modification
  const qtyMatch = `${rec.statement} ${evidence ?? ""}`.match(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(pages?|items?|users?|days?|weeks?|rounds?)\b/i
  );
  if (qtyMatch) {
    pushCase(
      "quantity_modification",
      `Deliver an arbitrary different count instead of "${qtyMatch[0]}" (e.g., half or double).`,
      isUnclearOrUnverified ? "undetermined" : "contradicted",
      isUnclearOrUnverified
        ? "Quantity claim lacks verified source support."
        : `Exact quoted quantity ("${qtyMatch[0]}") prohibits silently shrinking or inflating count.`
    );
  }

  // 6. Condition Removal (conditional phrases)
  if (rec.flags?.includes("CONDITIONAL") || /\bif\s+budget\s+permits|\bif\s+time\s+allows/i.test(lower)) {
    pushCase(
      "condition_removal",
      `Execute "${rec.statement}" unconditionally even if the stated budget/time condition fails.`,
      "contradicted",
      `Conditional guard ("${evidence ?? rec.statement}") binds execution to an explicit prerequisite.`,
      `Clarify prerequisite condition before committing "${rec.statement}".`
    );
  }

  // 7. Timing Modification
  if (rec.category === "timeline") {
    const isExact = rec.status === "confirmed" && !rec.flags?.includes("RELATIVE_DATE");
    pushCase(
      "timing_modification",
      isExact
        ? `Treat confirmed date ("${evidence ?? rec.statement}") as an open-ended rolling deadline.`
        : `Fix an unapproved hard calendar deadline despite vague/relative timing ("${evidence ?? rec.statement}").`,
      "contradicted",
      isExact
        ? `Confirmed calendar date ("${evidence}") contradicts treating delivery schedule as unscheduled.`
        : `Relative wording ("${evidence ?? rec.statement}") cannot be mutated into a hard calendar commitment without client approval.`,
      !isExact ? "Ask client for an exact calendar date (YYYY-MM-DD)." : undefined
    );
  }

  // 8. Boundary & Exception Removal on transactional/interactive features
  if (/\b(order|booking|payment|checkout|form|upload|slot|cart)\b/i.test(lower)) {
    pushCase(
      "boundary_condition",
      `Accept empty submissions, duplicate double-submissions, or zero/negative totals cleanly without rejection.`,
      isUnclearOrUnverified ? "undetermined" : "contradicted",
      isUnclearOrUnverified
        ? "Boundary behaviour cannot be confirmed while underlying workflow scope stays unclear."
        : `Deliverable integrity implies invalid/duplicate boundary states must be rejected rather than silently accepted.`
    );
    pushCase(
      "exception_removal",
      `Suppress user confirmation receipts and silent-ignore integration or validation failures.`,
      linkedDod.length > 0 ? "contradicted" : "undetermined",
      linkedDod.length > 0
        ? "Observable acceptance criteria expect explicit error/confirmation handling."
        : "Original brief lacks explicit failure/exception handling rules.",
      "Specify error/failure recovery and user confirmation messaging."
    );
  }

  return results;
}

/**
 * Evaluates mutation operators on either a selected requirement or bounded project-wide slice.
 * Never mutates actual project requirements or acceptance conditions automatically.
 */
export function runMutationLaboratory(
  records: RequirementRecord[],
  acceptanceConditions: AcceptanceCondition[],
  options?: { targetRecordId?: string; maxRecords?: number }
): MutationLabReport {
  const maxRecords = options?.maxRecords ?? 8;
  const nonMissing = records.filter((r) => r.status !== "missing" && !r.superseded_by);

  const scopeSlice = options?.targetRecordId
    ? nonMissing.filter((r) => r.id === options.targetRecordId)
    : nonMissing.slice(0, maxRecords);

  const allCases: MutationCaseResult[] = [];
  for (const rec of scopeSlice) {
    allCases.push(...buildMutationsForRecord(rec, acceptanceConditions));
  }

  const contradictedCount = allCases.filter((c) => c.classification === "contradicted").length;
  const allowedCount = allCases.filter((c) => c.classification === "allowed").length;
  const undeterminedCount = allCases.filter((c) => c.classification === "undetermined").length;
  const coverageGapCount = allCases.filter((c) => c.acceptanceCoverageGap).length;

  const contradictedCoveredCount = contradictedCount - coverageGapCount;
  const evaluatedDetectionRatePct =
    contradictedCount > 0
      ? Math.round((contradictedCoveredCount / contradictedCount) * 100)
      : null;

  const fingerprint = `${scopeSlice.map((r) => `${r.id}:${r.status}:${r.statement}`).join("|")}::${acceptanceConditions.map((a) => `${a.id}:${a.status}:${a.needsReview}`).join("|")}`;

  return {
    fingerprint,
    evaluatedCount: allCases.length,
    contradictedCount,
    allowedCount,
    undeterminedCount,
    coverageGapCount,
    evaluatedDetectionRatePct,
    coverageDisclaimer:
      "Evaluates only the finite generated mutation operators shown below; non-zero coverage does NOT guarantee complete semantic correctness.",
    results: allCases,
  };
}
