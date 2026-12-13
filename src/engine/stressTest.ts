import type { ProjectDependencyGraph } from "./projectGraph.ts";
import type {
  AcceptanceCondition,
  CompatibilityCell,
  DecisionResolution,
  RequirementRecord,
  StressConstraintProfile,
  StressTestFinding,
  StressTestReport,
} from "./types.ts";

export function createDefaultConstraintProfile(
  originalText = "",
  records: RequirementRecord[] = []
): StressConstraintProfile {
  const combined = `${originalText} ${records.map((r) => r.statement).join(" ")}`.toLowerCase();

  let timelineTarget: StressConstraintProfile["timelineTarget"] = "unspecified";
  if (/\b(asap|tomorrow|today|24\s*hours?|48\s*hours?|this\s+week|friday|urgent)\b/i.test(combined)) {
    timelineTarget = "urgent_days";
  } else if (/\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|next\s+month|2\s*weeks?|3\s*weeks?)\b/i.test(combined)) {
    timelineTarget = "weeks_2_4";
  }

  let budgetTier: StressConstraintProfile["budgetTier"] = "unspecified";
  if (/\b(cheap|tight\s+budget|low\s+budget|minimal\s+cost|if\s+budget\s+permits|free)\b/i.test(combined)) {
    budgetTier = "tight";
  }

  let hostingTier: StressConstraintProfile["hostingTier"] = "unspecified";
  if (/\b(static|vercel|netlify|github\s+pages)\b/i.test(combined)) {
    hostingTier = "static_free";
  }

  let complianceNeed: StressConstraintProfile["complianceNeed"] = "unspecified";
  if (
    /\b(clinic|patient|medical|dental|legal|law|payment|upi|stripe|razorpay|checkout|account|login|pii|invoice)\b/i.test(
      combined
    )
  ) {
    complianceNeed = "pii_sensitive";
  }

  return {
    budgetTier,
    timelineTarget,
    teamSize: "unspecified",
    hostingTier,
    complianceNeed,
    concurrencyExpectation: /\b(high\s+traffic|scale|concurrent|real[-\s]*time|fast)\b/i.test(combined)
      ? "high_load"
      : "unspecified",
  };
}

function buildFingerprint(
  records: RequirementRecord[],
  resolutions: Record<string, DecisionResolution>,
  constraints: StressConstraintProfile
): string {
  return `${records.map((r) => `${r.id}:${r.status}:${r.polarity}:${r.statement}`).join("|")}::${Object.keys(resolutions).sort().join(",")}::${JSON.stringify(constraints)}`;
}

/**
 * Deterministic Scope Stress Test engine:
 * Analyses requirement feasibility across budget, deadline, complexity,
 * integrations, team resources, infrastructure, security/privacy, and operations
 * WITHOUT inventing dollar estimates or delivery durations.
 */
export function runScopeStressTest(input: {
  originalText: string;
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
  resolutions: Record<string, DecisionResolution>;
  projectGraph: ProjectDependencyGraph;
  constraints: StressConstraintProfile;
}): StressTestReport {
  const { records, constraints, resolutions, projectGraph, acceptanceConditions } = input;
  const activeRecords = records.filter((r) => r.status !== "missing" && r.polarity !== "excluded");
  const integrations = projectGraph.nodes.filter((n) => n.nodeType === "integration");
  const openDecisionCount = projectGraph.nodes.filter(
    (n) => n.nodeType === "decision" && n.status === "unresolved"
  ).length;
  const conflictRecords = activeRecords.filter((r) => r.flags?.includes("CONTRADICTION"));

  const findings: StressTestFinding[] = [];
  const toRef = (r: RequirementRecord) => ({
    requirementId: r.id,
    statement: r.statement,
    quote: r.source_quote,
  });

  const complexFeatures = activeRecords.filter((r) =>
    /\b(payment|checkout|upi|stripe|razorpay|booking|slot|calendar|login|account|auth|dashboard|analytics|inventory|tracking|chatbot|sync|role)\b/i.test(
      r.statement
    )
  );
  const statefulFeatures = activeRecords.filter((r) =>
    /\b(payment|checkout|booking|slot|login|account|auth|order|inventory|tracking|role|admin)\b/i.test(
      r.statement
    )
  );
  const timelineMissingOrVague = records.some(
    (r) =>
      r.category === "timeline" &&
      (r.status === "missing" || r.flags?.includes("RELATIVE_DATE") || r.status !== "confirmed")
  );
  const ownerUnclearOrMissing = records.some(
    (r) => r.category === "content_owner" && (r.status === "missing" || r.status !== "confirmed")
  );
  const unverifiedOrProposed = activeRecords.filter(
    (r) => r.status !== "confirmed" || r.provenance === "builder_proposed" || r.stale_evidence
  );

  // 1. Infrastructure conflict: stateful server/database workflows vs static-only hosting
  if (constraints.hostingTier === "static_free" && statefulFeatures.length > 0) {
    findings.push({
      id: "stress_infra_stateful_static",
      kind: "explicit_constraint_conflict",
      severity: "high",
      dimension: "infrastructure",
      title: "Stateful workflow conflicts with static-only hosting assumption",
      explanation: `${statefulFeatures.length} requested capability item(s) require persistent server state or webhooks (e.g., ${statefulFeatures[0].statement}), which cannot run natively on pure static hosting without an added backend or managed third-party service.`,
      evidenceRefs: statefulFeatures.slice(0, 3).map(toRef),
      recommendedAction:
        "Either switch hosting constraint to Managed Cloud / serverless API + DB or simplify flow to client-side enquiry handoff.",
      suggestedQuestion:
        "Should this v1 use managed backend/database hosting, or stay static using external links/forms?",
    });
  }

  // 2. Deadline vs unresolved scope / multi-integration complexity
  if (
    constraints.timelineTarget === "urgent_days" &&
    (complexFeatures.length >= 2 || openDecisionCount >= 3 || conflictRecords.length > 0)
  ) {
    findings.push({
      id: "stress_deadline_complexity",
      kind: "explicit_constraint_conflict",
      severity: "high",
      dimension: "deadline",
      title: "Urgent short deadline collides with unresolved or multi-integration scope",
      explanation: `An urgent timeframe is paired with ${complexFeatures.length} complex capability requirement(s) and ${openDecisionCount} unresolved decision(s). Attempting full build before locking scope creates high rework risk.`,
      evidenceRefs: complexFeatures.slice(0, 3).map(toRef),
      recommendedAction:
        "Use Negotiation Studio to separate Essential Launch scope from deferred integrations, or establish a realistic calendar date.",
      suggestedQuestion:
        "Which 1–2 essential capabilities must launch by the target date if downstream integrations require extra client sign-off?",
    });
  }

  // 3. Budget vs multiple external integrations & tentative/unverified features
  if (
    constraints.budgetTier === "tight" &&
    (integrations.length >= 2 || complexFeatures.length >= 3 || unverifiedOrProposed.length >= 3)
  ) {
    findings.push({
      id: "stress_budget_scope_creep",
      kind: "explicit_constraint_conflict",
      severity: "high",
      dimension: "budget",
      title: "Tight budget constraint is incompatible with broad multi-integration scope",
      explanation: `Current request spans ${integrations.length} implied integration(s) and ${complexFeatures.length} complex workflow area(s) while constrained by a tight budget.`,
      evidenceRefs: complexFeatures.slice(0, 3).map(toRef),
      recommendedAction:
        "Defer optional enhancements (e.g., Phase 2 chatbots or multi-gateway checkout) and freeze MVP boundaries before engineering starts.",
      suggestedQuestion:
        "If the tight budget requires dropping Phase 2/high-effort integrations, which single workflow is top priority?",
    });
  }

  // 4. Security & privacy obligations on PII/payment/health/legal domains
  const handlesSensitiveData =
    constraints.complianceNeed === "pii_sensitive" ||
    activeRecords.some((r) =>
      /\b(clinic|patient|medical|legal|payment|checkout|upi|login|account|contact\s+form)\b/i.test(
        r.statement
      )
    );
  const hasApprovedPrivacyOrSecurityDoD = acceptanceConditions.some(
    (ac) => ac.status === "approved" && /\b(auth|role|valid|charge|https|privacy|consent)\b/i.test(ac.then)
  );
  if (handlesSensitiveData && !hasApprovedPrivacyOrSecurityDoD) {
    findings.push({
      id: "stress_security_pii_unverified",
      kind: "feasibility_risk",
      severity: "medium",
      dimension: "security_privacy",
      title: "Sensitive domain data lacks approved security & privacy handover checks",
      explanation:
        "Requested workflows process user/customer details, bookings, or payments, yet no approved Definition-of-Done security/privacy checks or data-retention owners are recorded.",
      evidenceRefs: activeRecords.slice(0, 2).map(toRef),
      recommendedAction:
        "Specify data storage boundaries, role access constraints, and client privacy policy ownership before launch.",
      suggestedQuestion:
        "Where will customer/form submissions be stored, who has access, and will you supply a privacy notice?",
    });
  }

  // 5. Solo/small team risk vs concurrent complex workflows
  if (
    (constraints.teamSize === "solo" || constraints.teamSize === "small_team") &&
    (integrations.length >= 2 || conflictRecords.length > 0)
  ) {
    findings.push({
      id: "stress_team_concurrency",
      kind: "feasibility_risk",
      severity: "medium",
      dimension: "team_resources",
      title: "Limited team capacity alongside multiple unconfirmed integrations",
      explanation: `${integrations.length} inferred external integration(s) require parallel setup, credential handover, and testing, which increases bottleneck risk for a ${constraints.teamSize.replace("_", " ")} capacity.`,
      evidenceRefs: activeRecords.slice(0, 2).map(toRef),
      recommendedAction:
        "Sequence external integration dependencies after core workflow sign-off and lock content ownership early.",
      suggestedQuestion:
        "Can you appoint one point of contact to test and sign off integrations incrementally?",
    });
  }

  // 6. Performance / high load expectations without caching / SLA specifics
  if (
    constraints.concurrencyExpectation === "high_load" &&
    (activeRecords.some((r) => /\b(fast|real[-\s]*time|slot|checkout)\b/i.test(r.statement)) ||
      constraints.hostingTier === "static_free")
  ) {
    findings.push({
      id: "stress_perf_ambiguous",
      kind: "feasibility_risk",
      severity: "medium",
      dimension: "performance",
      title: "High-concurrency / 'fast' expectation lacks measurable performance target",
      explanation:
        "Client/constraint signals indicate strict responsiveness or high load without concrete throughput thresholds, pagination limits, or caching architecture.",
      evidenceRefs: activeRecords
        .filter((r) => /\b(fast|responsive|slot|booking|checkout)\b/i.test(r.statement))
        .slice(0, 2)
        .map(toRef),
      recommendedAction:
        "Replace subjective 'fast' wording with explicit asset limits, pagination sizes, or hosting tier agreements.",
      suggestedQuestion:
        "Approximately how many concurrent visitors or catalog items must launch day support?",
    });
  }

  // 7. External dependency confirmations (always separated cleanly)
  if (integrations.length > 0 || ownerUnclearOrMissing) {
    findings.push({
      id: "stress_external_confirmations",
      kind: "external_dependency_confirmation",
      severity: ownerUnclearOrMissing ? "high" : "medium",
      dimension: ownerUnclearOrMissing ? "infrastructure" : "security_privacy",
      title: "External accounts, credentials & content assets need pre-build confirmation",
      explanation: `Inferred integration/operational items (${integrations.map((i) => i.label).slice(0, 3).join(", ") || "hosting & assets"}) depend on client-supplied accounts, API keys, domain access, or copy delivery.`,
      evidenceRefs: activeRecords
        .filter((r) => r.category === "content_owner" || r.category === "payments")
        .slice(0, 3)
        .map(toRef),
      recommendedAction:
        "Collect gateway merchant status, domain registrar ownership, and content handover dates prior to coding.",
      suggestedQuestion:
        "Do you already have active merchant/hosting/messaging accounts ready, or must new accounts be provisioned?",
    });
  }

  // 8. Missing Feasibility Information (never pretend feasibility is established when inputs are absent!)
  const missingInputs: string[] = [];
  if (constraints.budgetTier === "unspecified") missingInputs.push("budget envelope");
  if (constraints.timelineTarget === "unspecified" || timelineMissingOrVague) {
    missingInputs.push("confirmed calendar deadline");
  }
  if (constraints.teamSize === "unspecified") missingInputs.push("delivery team capacity");
  if (constraints.hostingTier === "unspecified") missingInputs.push("target infrastructure/hosting");

  if (missingInputs.length > 0) {
    findings.push({
      id: "stress_missing_inputs",
      kind: "missing_feasibility_info",
      severity: missingInputs.length >= 3 ? "high" : "medium",
      dimension: constraints.budgetTier === "unspecified" ? "budget" : "deadline",
      title: `Feasibility cannot yet be fully established — missing ${missingInputs.length} constraint(s)`,
      explanation: `Explicit constraints remain unstated for: ${missingInputs.join(", ")}. BriefReady will not fabricate budgets, hourly estimates, or delivery speeds to fill these gaps.`,
      evidenceRefs: records
        .filter((r) => r.status === "missing" || r.category === "timeline")
        .slice(0, 2)
        .map(toRef),
      recommendedAction:
        "Adjust the hypothetical constraint controls below to test what-if feasibility, or request missing limits from the client.",
      suggestedQuestion:
        "What target calendar date, hosting model, and approximate budget envelope govern v1?",
    });
  }

  const dimStatus = (
    dim: CompatibilityCell["dimension"],
    defaultSummary: string
  ): CompatibilityCell => {
    const dimFindings = findings.filter((f) => f.dimension === dim);
    const hasConflict = dimFindings.some((f) => f.kind === "explicit_constraint_conflict");
    const hasRisk = dimFindings.some(
      (f) => f.kind === "feasibility_risk" || f.kind === "external_dependency_confirmation"
    );
    const missingForDim =
      (dim === "budget" && constraints.budgetTier === "unspecified") ||
      (dim === "deadline" && (constraints.timelineTarget === "unspecified" || timelineMissingOrVague)) ||
      (dim === "team_resources" && constraints.teamSize === "unspecified") ||
      (dim === "infrastructure" && constraints.hostingTier === "unspecified");

    const status: CompatibilityCell["status"] = hasConflict
      ? "conflict"
      : missingForDim && dimFindings.length === 0
      ? "insufficient_info"
      : missingForDim
      ? "insufficient_info"
      : hasRisk
      ? "risk"
      : "compatible";

    const relIds = Array.from(
      new Set(dimFindings.flatMap((f) => f.evidenceRefs.map((e) => e.requirementId)))
    );

    return {
      dimension: dim,
      dimensionLabel:
        dim === "budget"
          ? "Budget Compatibility"
          : dim === "deadline"
          ? "Deadline Compatibility"
          : dim === "team_resources"
          ? "Team Capacity"
          : dim === "infrastructure"
          ? "Infrastructure & Ownership"
          : dim === "security_privacy"
          ? "Security & Privacy"
          : "Performance & Scale",
      status,
      summary: dimFindings[0]?.title ?? defaultSummary,
      relatedRequirementIds: relIds,
    };
  };

  const compatibilityMatrix: CompatibilityCell[] = [
    dimStatus("budget", "Budget matches stated MVP scope."),
    dimStatus("deadline", "Target deadline aligns with locked decisions."),
    dimStatus("team_resources", "Team capacity appears aligned with confirmed workflows."),
    dimStatus("infrastructure", "Hosting assumption matches stateful/static needs."),
    dimStatus("security_privacy", "Security/privacy checks accounted for domain sensitivity."),
    dimStatus("performance", "Expectations appear bounded for current architecture."),
  ];

  const hasExplicitConflict = findings.some((f) => f.kind === "explicit_constraint_conflict");
  const hasMissingCritical =
    missingInputs.length >= 2 || activeRecords.length === 0 || Object.keys(resolutions).length === 0 && openDecisionCount >= 4;

  const feasibilityEstablished = !hasMissingCritical && !hasExplicitConflict;
  const overallStatus: StressTestReport["overallStatus"] = hasExplicitConflict
    ? "conflicts_detected"
    : hasMissingCritical
    ? "insufficient_info"
    : findings.some((f) => f.kind === "feasibility_risk")
    ? "risks_flagged"
    : "feasible_with_caveats";

  const summaryNote = hasExplicitConflict
    ? "One or more explicit constraint conflicts detected — resolve trade-offs before confirming delivery commitments."
    : hasMissingCritical
    ? "Insufficient verified constraint data to declare full feasibility. Adjust hypothetical knobs or ask missing client questions."
    : "No hard constraint conflicts flagged under current inputs, though external dependencies / risks remain tracked.";

  return {
    fingerprint: buildFingerprint(records, resolutions, constraints),
    feasibilityEstablished,
    overallStatus,
    compatibilityMatrix,
    findings,
    summaryNote,
    isHypotheticalOnly: true,
  };
}
