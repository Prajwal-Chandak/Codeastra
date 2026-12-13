import { describe, expect, it } from "vitest";
import { buildHandoverCapsule, inspectAndValidateCapsuleImport, MAX_CAPSULE_BYTES } from "../src/engine/capsule.ts";
import { compileAcceptanceConditions } from "../src/engine/dod.ts";
import { extractFallback } from "../src/engine/fallback.ts";
import { editRecord, runGates } from "../src/engine/gate.ts";
import { buildDefaultProjectGraph } from "../src/engine/graph.ts";
import { runMutationLaboratory } from "../src/engine/mutationLab.ts";
import { generateNegotiationPackages, moveRequirementInPackage } from "../src/engine/negotiation.ts";
import { maskPiiBeforeSend, restorePiiTokens } from "../src/engine/pii.ts";
import { buildProjectDependencyGraph } from "../src/engine/projectGraph.ts";
import { rankQuestions } from "../src/engine/rank.ts";
import { computeReadiness } from "../src/engine/readiness.ts";
import { createDefaultConstraintProfile, runScopeStressTest } from "../src/engine/stressTest.ts";
import { createTimelineSnapshot, restoreTimelineSnapshot } from "../src/engine/timeline.ts";
import { translateScopeByPerspective } from "../src/engine/translator.ts";
import type { AcceptanceCondition, CrossMessageConflict, SourceMessage } from "../src/engine/types.ts";

describe("Phase 1 Audit Fixes — Regression Checks", () => {
  it("downgrades approved Acceptance Condition to proposed if requirement becomes untestable after edit", () => {
    const text = "Build a 5 page bakery website with contact form.";
    const gated = runGates(extractFallback(text).records, text);
    const contactRec = gated.accepted.find((r) => /contact/i.test(r.statement))!;

    const initDod = compileAcceptanceConditions(gated.accepted);
    const approvedDod: AcceptanceCondition[] = initDod.map((d) =>
      d.requirementId === contactRec.id ? { ...d, status: "approved" as const } : d
    );

    const editedRecords = gated.accepted.map((r) =>
      r.id === contactRec.id ? editRecord(r, { statement: "Add UPI checkout flow" }) : r
    );
    const nextDod = compileAcceptanceConditions(editedRecords, approvedDod);
    const updatedTarget = nextDod.find((d) => d.requirementId === contactRec.id);

    expect(updatedTarget?.status).toBe("proposed");
    expect(updatedTarget?.untestableReason).toBeDefined();
    expect(updatedTarget?.needsReview).toBe(true);
  });

  it("preserves and restores cross-message conflicts in Scope Time Machine snapshots", () => {
    const text = "Build a static clinic showcase.";
    const gated = runGates(extractFallback(text).records, text);
    const dg = buildDefaultProjectGraph(gated.accepted, text);
    const rk = rankQuestions(dg);
    const rd = computeReadiness(gated.accepted, rk.active);

    const c1: CrossMessageConflict = {
      id: "c_1",
      originalRecordId: gated.accepted[0].id,
      originalSourceId: "src_orig",
      originalQuote: "clinic",
      originalStatement: "Clinic site",
      replySourceId: "src_reply_1",
      replyQuote: "Add booking",
      replyOffsets: [0, 11],
      proposedStatement: "Add booking",
      proposedCategory: "features",
      proposedPolarity: "required",
      relationKind: "new_requirement",
      explanation: "Test conflict preservation",
      resolutionStatus: "unresolved",
    };

    const tl1 = createTimelineSnapshot({
      trigger: "initial",
      description: "v1 with open conflict",
      records: gated.accepted,
      resolutions: {},
      acceptanceConditions: [],
      conflicts: [c1],
      readiness: rd,
      previous: [],
    });
    const tl2 = createTimelineSnapshot({
      trigger: "reply_patched",
      description: "v2 cleared",
      records: gated.accepted,
      resolutions: {},
      acceptanceConditions: [],
      conflicts: [],
      readiness: rd,
      previous: tl1,
    });

    const restored = restoreTimelineSnapshot({
      targetSnap: tl2[0],
      currentTimeline: tl2,
      currentReadiness: rd,
    });
    expect(restored.restoredConflicts).toHaveLength(1);
    expect(restored.restoredConflicts[0].id).toBe("c_1");
  });
});

describe("Phase 2 — Scope Stress Test Engine", () => {
  it("reports insufficient feasibility when critical constraints remain unspecified and detects static vs stateful conflicts", () => {
    const text =
      "Build a healthcare patient appointment booking portal with user accounts and online payments ASAP.";
    const gated = runGates(extractFallback(text).records, text);
    const dg = buildDefaultProjectGraph(gated.accepted, text);
    const rk = rankQuestions(dg);
    const pg = buildProjectDependencyGraph({
      originalText: text,
      records: gated.accepted,
      decisionGraph: dg,
      rankedQuestions: rk.active,
      acceptanceConditions: [],
    });

    const baseConstraints = createDefaultConstraintProfile(text, gated.accepted);
    const baseReport = runScopeStressTest({
      originalText: text,
      records: gated.accepted,
      acceptanceConditions: [],
      resolutions: {},
      projectGraph: pg,
      constraints: baseConstraints,
    });

    expect(baseReport.isHypotheticalOnly).toBe(true);
    expect(baseReport.findings.some((f) => f.kind === "missing_feasibility_info")).toBe(true);
    expect(JSON.stringify(baseReport)).not.toMatch(/\$\d+|\d+\s+hours\b/i);

    // Explicitly switch hostingTier -> static_free on stateful portal
    const conflictReport = runScopeStressTest({
      originalText: text,
      records: gated.accepted,
      acceptanceConditions: [],
      resolutions: {},
      projectGraph: pg,
      constraints: {
        ...baseConstraints,
        budgetTier: "tight",
        hostingTier: "static_free",
        teamSize: "solo",
      },
    });

    expect(conflictReport.overallStatus).toBe("conflicts_detected");
    expect(
      conflictReport.findings.some(
        (f) => f.kind === "explicit_constraint_conflict" && f.dimension === "infrastructure"
      )
    ).toBe(true);
    expect(
      conflictReport.compatibilityMatrix.some((c) => c.dimension === "budget" && c.status === "conflict")
    ).toBe(true);
  });
});

describe("Phase 5 — Requirement Mutation Laboratory", () => {
  it("detects negation reversals, quantity bounds, actor swaps, conditionals, and DoD coverage gaps without modifying scope", () => {
    const text =
      "Build a 5 pages legal portal. We will write the copy. Visitors should browse services; no login required. Add analytics if budget permits.";
    const gated = runGates(extractFallback(text).records, text);
    const snapshotBefore = JSON.stringify(gated.accepted);
    const acs = compileAcceptanceConditions(gated.accepted);

    const labReport = runMutationLaboratory(gated.accepted, acs, { maxRecords: 12 });
    expect(JSON.stringify(gated.accepted)).toBe(snapshotBefore); // NEVER mutates scope
    expect(labReport.evaluatedCount).toBeGreaterThanOrEqual(5);
    expect(labReport.coverageDisclaimer).toContain("does NOT guarantee");

    const loginExclusionMutation = labReport.results.find(
      (r) => r.operator === "permission_expansion" || (r.operator === "negation_reversal" && /login/i.test(r.originalStatement))
    );
    expect(loginExclusionMutation?.classification).toBe("contradicted");
    expect(loginExclusionMutation?.acceptanceCoverageGap).toBe(true);
    expect(loginExclusionMutation?.suggestedDoD).toBeDefined();

    const pageQtyMutation = labReport.results.find((r) => r.operator === "quantity_modification");
    expect(pageQtyMutation?.classification).toBe("contradicted");
    expect(pageQtyMutation?.acceptanceCoverageGap).toBe(true);

    // Approving a DoD covering "5" closes the quantity coverage gap!
    const approvedPageDod = acs.map((ac) =>
      /5\s*pages?/i.test(ac.requirementStatement)
        ? { ...ac, status: "approved" as const, then: "All 5 agreed pages load cleanly." }
        : ac
    );
    const labAfter = runMutationLaboratory(gated.accepted, approvedPageDod, { maxRecords: 12 });
    const qtyAfter = labAfter.results.find((r) => r.operator === "quantity_modification");
    expect(qtyAfter?.acceptanceCoverageGap).toBe(false);
  });
});

describe("Phase 6 — Project Handover Capsule Export/Import & Corruption Handling", () => {
  it("round-trips complete project capsule with integrity digest and rejects malformed, oversized, redacted-tampered, or secret-containing imports", async () => {
    const text = "Build a 4 pages physiotherapy clinic website with appointment booking. No login required.";
    const gated = runGates(extractFallback(text).records, text);
    const acs = compileAcceptanceConditions(gated.accepted);
    const sources: SourceMessage[] = [
      {
        id: "src_orig",
        kind: "original",
        label: "Initial Client Brief",
        text,
        receivedAt: "2026-12-13T00:00:00.000Z",
      },
    ];

    const capsule = await buildHandoverCapsule({
      projectId: "proj_physio",
      projectTitle: "Physiotherapy Clinic Site",
      includeSources: true,
      uiMode: "guided",
      engineMode: "offline_fallback",
      sources,
      records: gated.accepted,
      resolutions: {},
      conflicts: [],
      acceptanceConditions: acs,
      completedChecklistIds: {},
      userEdges: [],
      editedBriefText: "Draft",
      isBriefManuallyEdited: false,
      timeline: [],
      dismissedAssumptionIds: [],
    });

    const preview = await inspectAndValidateCapsuleImport(JSON.stringify(capsule));
    expect(preview.valid).toBe(true);
    expect(preview.digestStatus).toBe("verified");
    expect(preview.summary.recordCount).toBe(gated.accepted.length);
    expect(preview.capsule?.records.map((r) => r.id)).toEqual(gated.accepted.map((r) => r.id));

    // Redacted export hides raw messages & quotes
    const redacted = await buildHandoverCapsule({
      projectId: "proj_physio",
      projectTitle: "Physiotherapy Clinic Site",
      includeSources: false,
      uiMode: "guided",
      engineMode: "offline_fallback",
      sources,
      records: gated.accepted,
      resolutions: {},
      conflicts: [],
      acceptanceConditions: acs,
      completedChecklistIds: {},
      userEdges: [],
      editedBriefText: "Draft",
      isBriefManuallyEdited: false,
      timeline: [],
      dismissedAssumptionIds: [],
    });
    expect(redacted.sources[0].text).not.toContain("physiotherapy");
    const redactedPreview = await inspectAndValidateCapsuleImport(JSON.stringify(redacted));
    expect(redactedPreview.valid).toBe(true);
    expect(redactedPreview.summary.redactedSources).toBe(true);

    // Tampered capsule must fail digest verification
    const tampered = { ...capsule, projectTitle: "Tampered Title" };
    const tamperedRes = await inspectAndValidateCapsuleImport(JSON.stringify(tampered));
    expect(tamperedRes.valid).toBe(false);
    expect(tamperedRes.digestStatus).toBe("mismatch");

    // Malformed, oversized, and API-key-containing imports rejected safely
    expect((await inspectAndValidateCapsuleImport("{broken")).valid).toBe(false);
    expect((await inspectAndValidateCapsuleImport("x".repeat(MAX_CAPSULE_BYTES + 10))).valid).toBe(false);
    expect(
      (await inspectAndValidateCapsuleImport(JSON.stringify({ ...capsule, editedBriefText: "AIzaSyDummySecretToken1234567890123456" }))).valid
    ).toBe(false);
  });
});

describe("Phases 3 & 4 — Scope Negotiation Studio & Perspective Translator", () => {
  it("builds dependency-aware packages, flags mandatory deferral for approval, and translates across 5 perspectives keeping stable IDs", () => {
    const text =
      "We need a restaurant website with menu viewing and online ordering. Maybe add AI chatbot later. No customer accounts needed.";
    const gated = runGates(extractFallback(text).records, text);
    const acs = compileAcceptanceConditions(gated.accepted);
    const dg = buildDefaultProjectGraph(gated.accepted, text);
    const rk = rankQuestions(dg);
    const pg = buildProjectDependencyGraph({
      originalText: text,
      records: gated.accepted,
      decisionGraph: dg,
      rankedQuestions: rk.active,
      acceptanceConditions: acs,
    });

    const packages = generateNegotiationPackages({
      records: gated.accepted,
      acceptanceConditions: acs,
      decisionGraph: dg,
      projectGraph: pg,
    });
    expect(packages).toHaveLength(3);
    expect(packages.map((p) => p.id)).toEqual([
      "essential_launch",
      "balanced_delivery",
      "complete_vision",
    ]);

    // Exclusions must not appear in Essential Launch included scope
    const excludedIds = gated.accepted.filter((r) => r.polarity === "excluded").map((r) => r.id);
    for (const exId of excludedIds) {
      expect(packages[0].includedIds).not.toContain(exId);
    }

    // Deferring a confirmed mandatory requirement triggers explicit client approval warning
    const confirmedId = gated.accepted.find((r) => r.status === "confirmed" && r.polarity === "required")!.id;
    const updatedPkgs = moveRequirementInPackage({
      packages,
      packageId: "essential_launch",
      requirementId: confirmedId,
      targetBucket: "deferred",
      records: gated.accepted,
      acceptanceConditions: acs,
      decisionGraph: dg,
      projectGraph: pg,
    });
    const essentialUpdated = updatedPkgs.find((p) => p.id === "essential_launch")!;
    expect(essentialUpdated.requiresClientApproval).toBe(true);
    expect(essentialUpdated.mandatoryDependencyWarnings.some((w) => w.deferredId === confirmedId)).toBe(true);

    // Perspective Translator preserves identical stable requirement IDs across all 5 views
    const activeIds = gated.accepted.map((r) => r.id);
    for (const role of ["client", "developer", "designer", "tester", "pm"] as const) {
      const report = translateScopeByPerspective({
        perspective: role,
        records: gated.accepted,
        acceptanceConditions: acs,
      });
      expect(report.items.map((i) => i.requirementId)).toEqual(activeIds);
    }
  });
});

describe("Comprehensive Edge-Case & Integration Guards (Phase 9)", () => {
  it("evaluates timing, condition removal, and actor-binding mutations with strict count conservation", () => {
    const text =
      "Build a B2B logistics portal by 20 March 2027. We will write copy; you handle hosting. Add webhook alerts if budget permits. Do not store card numbers.";
    const gated = runGates(extractFallback(text).records, text);
    const acs = compileAcceptanceConditions(gated.accepted);
    const lab = runMutationLaboratory(gated.accepted, acs, { maxRecords: 12 });

    expect(lab.evaluatedCount).toBe(lab.contradictedCount + lab.allowedCount + lab.undeterminedCount);
    expect(lab.results.some((r) => r.operator === "timing_modification")).toBe(true);
    expect(lab.results.some((r) => r.operator === "condition_removal")).toBe(true);
    expect(lab.results.some((r) => r.operator === "actor_substitution")).toBe(true);
    expect(lab.results.some((r) => /exception_removal|negation_reversal/.test(r.operator))).toBe(true);
  });

  it("stress-tests complex SaaS/B2B domain with tight timeline + compliance without inventing prices", () => {
    const text =
      "Build a multi-tenant SaaS analytics dashboard with OAuth login, webhook sync to Salesforce, GDPR audit logs, and CSV export urgently.";
    const gated = runGates(extractFallback(text).records, text);
    const dg = buildDefaultProjectGraph(gated.accepted, text);
    const rk = rankQuestions(dg);
    const pg = buildProjectDependencyGraph({
      originalText: text,
      records: gated.accepted,
      decisionGraph: dg,
      rankedQuestions: rk.active,
      acceptanceConditions: [],
    });

    const base = createDefaultConstraintProfile(text, gated.accepted);
    const stressed = runScopeStressTest({
      originalText: text,
      records: gated.accepted,
      acceptanceConditions: [],
      resolutions: {},
      projectGraph: pg,
      constraints: {
        ...base,
        timelineTarget: "urgent_days",
        complianceNeed: "pii_sensitive",
        hostingTier: "static_free",
        teamSize: "solo",
      },
    });

    expect(stressed.overallStatus).toBe("conflicts_detected");
    expect(stressed.compatibilityMatrix.length).toBeGreaterThanOrEqual(6);
    expect(stressed.findings.some((f) => f.dimension === "security_privacy")).toBe(true);
    expect(JSON.stringify(stressed)).not.toMatch(/\$\d+|\d+\s*(hours|days)\s+to\s+build/i);
  });

  it("preserves PII restoration for ambiguity candidates and negotiates/persists capsule constraints", async () => {
    const raw = "Email client@clinic.in or call +91 9876543210 about urgent portal.";
    const masked = maskPiiBeforeSend(raw);
    expect(masked.maskedText).not.toContain("client@clinic.in");
    expect(restorePiiTokens(`Clarify quote from ${masked.maskedText}`, masked.redactions)).toContain("client@clinic.in");

    const text = "Build a 3 pages portfolio website with contact form. No login required.";
    const gated = runGates(extractFallback(text).records, text);
    const acs = compileAcceptanceConditions(gated.accepted);
    const dg = buildDefaultProjectGraph(gated.accepted, text);
    const rk = rankQuestions(dg);
    const pg = buildProjectDependencyGraph({
      originalText: text,
      records: gated.accepted,
      decisionGraph: dg,
      rankedQuestions: rk.active,
      acceptanceConditions: acs,
    });
    const packages = generateNegotiationPackages({
      records: gated.accepted,
      acceptanceConditions: acs,
      decisionGraph: dg,
      projectGraph: pg,
    });
    const constraints = createDefaultConstraintProfile(text, gated.accepted);
    const cap = await buildHandoverCapsule({
      projectId: "proj_p9",
      projectTitle: "Portfolio Capsule",
      includeSources: true,
      uiMode: "expert",
      engineMode: "offline_fallback",
      sources: [{ id: "src_orig", kind: "original", label: "Orig", text, receivedAt: "2026-12-13T00:00:00Z" }],
      records: gated.accepted,
      resolutions: {},
      conflicts: [],
      acceptanceConditions: acs,
      completedChecklistIds: {},
      userEdges: [],
      editedBriefText: "Brief text",
      isBriefManuallyEdited: false,
      timeline: [],
      dismissedAssumptionIds: [],
      negotiationPackages: packages,
      stressConstraints: { ...constraints, budgetTier: "tight" },
    });

    const preview = await inspectAndValidateCapsuleImport(JSON.stringify(cap));
    expect(preview.valid).toBe(true);
    expect(preview.capsule?.stressConstraints?.budgetTier).toBe("tight");
    expect(preview.capsule?.negotiationPackages).toHaveLength(3);
  });
});
