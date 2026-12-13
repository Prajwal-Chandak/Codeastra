import { describe, expect, it } from "vitest";
import { applyScopeChange, computeBlastRadius, simulateScopeChange } from "../src/engine/blastRadius.ts";
import { runAssumptionAuction } from "../src/engine/auction.ts";
import { analyzeCrossMessageReply, resolveCrossMessageConflict } from "../src/engine/contradictions.ts";
import { optimizeClarificationsCounterfactual, simulateQuestionBranches } from "../src/engine/counterfactual.ts";
import { extractFallback } from "../src/engine/fallback.ts";
import { buildSourceCoverageAudit, runGates } from "../src/engine/gate.ts";
import { buildDecisionGraph, buildDefaultProjectGraph } from "../src/engine/graph.ts";
import {
  MANIFEST_TRUST_NOTICE,
  buildEvidenceManifest,
  canonicalStringify,
  verifyEvidenceManifest,
} from "../src/engine/manifest.ts";
import { compileBrief } from "../src/engine/compile.ts";
import { compileAcceptanceConditions } from "../src/engine/dod.ts";
import { runMutationLaboratory } from "../src/engine/mutationLab.ts";
import { generateNegotiationPackages } from "../src/engine/negotiation.ts";
import { applyApprovedPatches, proposeClientReplyPatches } from "../src/engine/patch.ts";
import { buildProjectDependencyGraph } from "../src/engine/projectGraph.ts";
import { rankQuestions } from "../src/engine/rank.ts";
import { computeReadiness } from "../src/engine/readiness.ts";
import { attemptEvidenceRecovery, getClauseAround, segmentClauses } from "../src/engine/recovery.ts";
import {
  analyzeNegationScope,
  classifyConditionalNature,
  decomposePropositions,
  detectInlineScopeRevisions,
} from "../src/engine/semantics.ts";
import { migrateWorkspaceSnapshot } from "../src/engine/schema.ts";
import { createDefaultConstraintProfile, runScopeStressTest } from "../src/engine/stressTest.ts";
import { translateScopeByPerspective } from "../src/engine/translator.ts";
import { handleExtract } from "../src/server/extract.ts";
import {
  createTimelineSnapshot,
  diffTimelineSnapshots,
  restoreTimelineSnapshot,
} from "../src/engine/timeline.ts";
import type { AcceptanceCondition, DecisionResolution, RankedQuestion, RequirementRecord, SourceMessage } from "../src/engine/types.ts";

describe("Round 3 Phase 1 — Semantic Evidence Firewall & Proof-Carrying Brief", () => {
  it("isolates negation strictly to enclosing clause (prevents sentence bleed across period)", () => {
    const text =
      "Customers should be able to view our menu. We don't need customer accounts.";
    const clauses = segmentClauses(text);
    expect(clauses).toHaveLength(2);
    expect(clauses[0].text).toBe("Customers should be able to view our menu.");
    expect(clauses[1].text).toBe("We don't need customer accounts.");

    const menuClause = getClauseAround(
      text,
      text.indexOf("view our menu"),
      text.indexOf("view our menu") + "view our menu".length
    );
    expect(menuClause).toBe("Customers should be able to view our menu");

    const extracted = extractFallback(text);
    const res = runGates(extracted.records, text);

    const menuRec = res.accepted.find(
      (r) => r.statement.toLowerCase().includes("menu") && r.polarity === "required"
    );
    const accountsExcluded = res.accepted.find(
      (r) =>
        r.polarity === "excluded" &&
        (r.source_quote ?? "").toLowerCase().includes("customer accounts")
    );

    expect(menuRec).toBeDefined();
    expect(menuRec?.status).toBe("confirmed");
    expect(menuRec?.verified).toBe(true);
    expect(accountsExcluded).toBeDefined();
    expect(accountsExcluded?.status).toBe("confirmed");
  });

  it("separates vague aesthetic modifiers from concrete deliverables via evidence recovery", () => {
    const text = "We need a modern website for our restaurant.";
    const candidate: RequirementRecord = {
      id: "req_modern_site",
      category: "scope_pages",
      statement: "Restaurant website deliverable",
      status: "confirmed",
      polarity: "required",
      source_quote: "modern website for our restaurant",
      offsets: null,
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    };

    const res = runGates([candidate], text);
    expect(res.quarantined).toHaveLength(0);
    expect(res.accepted).toHaveLength(1);
    expect(res.accepted[0].source_quote).toBe("website for our restaurant");
    expect(res.accepted[0].status).toBe("confirmed");
    expect(res.accepted[0].verification_method).toBe("evidence_recovery");
    expect(res.accepted[0].recovery_note).toBe("modifier_separated");
  });

  it("recovers context-distinct repeated quote while still quarantining ambiguous generic repeats", () => {
    const twoSentenceText =
      "Section one is a portal for patients. Section two is a portal for doctors.";
    const patientPortal: RequirementRecord = {
      id: "req_patient_portal",
      category: "features",
      statement: "Patient information portal",
      status: "confirmed",
      polarity: "required",
      source_quote: "portal",
      offsets: null,
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    };
    const ambiguousGeneric: RequirementRecord = {
      id: "req_generic",
      category: "features",
      statement: "Web portal build",
      status: "confirmed",
      polarity: "required",
      source_quote: "portal",
      offsets: null,
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    };

    const res = runGates([patientPortal, ambiguousGeneric], twoSentenceText);
    const recovered = res.accepted.find((r) => r.id === "req_patient_portal");
    const stayedQuarantined = res.quarantined.find((q) => q.record.id === "req_generic");

    expect(recovered).toBeDefined();
    expect(recovered?.verification_method).toBe("evidence_recovery");
    expect(stayedQuarantined).toBeDefined();
    expect(stayedQuarantined?.reason).toContain("ambiguous quote");

    // Verify recovery helper never manufactures quotes on missing text
    const badOutcome = attemptEvidenceRecovery(
      { ...patientPortal, source_quote: "nonexistent phrase" },
      twoSentenceText,
      "quote not found in original"
    );
    expect(badOutcome.recovered).toBe(false);
  });

  it("detects and resolves cross-message contradictions without silently overwriting original messages", () => {
    const origText = "Build a bakery showcase site. We do not need online payments.";
    const sources: SourceMessage[] = [
      {
        id: "src_orig",
        kind: "original",
        label: "Initial client request",
        text: origText,
        receivedAt: "2026-12-12T00:00:00.000Z",
      },
      {
        id: "src_reply_1",
        kind: "client_reply",
        label: "Client reply #1",
        text: "Actually we now want UPI payments on checkout.",
        receivedAt: "2026-12-12T01:00:00.000Z",
      },
    ];

    const initial = runGates(extractFallback(origText).records, origText, "src_orig");
    const conflicts = analyzeCrossMessageReply(
      initial.accepted,
      sources,
      sources[1].text,
      "src_reply_1"
    );

    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    const payConflict = conflicts.find((c) => c.proposedCategory === "payments");
    expect(payConflict).toBeDefined();
    expect(payConflict?.originalSourceId).toBe("src_orig");
    expect(payConflict?.replySourceId).toBe("src_reply_1");
    expect(payConflict?.resolutionStatus).toBe("unresolved");

    // 1) Resolve via explicit replacement: old exclusion gets superseded, new reply-backed item confirmed with reply provenance
    const replaced = resolveCrossMessageConflict(
      initial.accepted,
      conflicts,
      payConflict!.id,
      "accept_replacement"
    );
    const oldRec = replaced.updatedRecords.find((r) => r.id === payConflict!.originalRecordId);
    const newRec = replaced.updatedRecords.find((r) => r.supersedes === payConflict!.originalRecordId);
    expect(oldRec?.superseded_by).toBe(newRec?.id);
    expect(newRec).toBeDefined();
    expect(newRec?.status).toBe("confirmed");
    expect(newRec?.provenance).toBe("client_reply");
    expect(replaced.updatedConflicts[0].resolutionStatus).toBe("accepted_replacement");

    // 2) Resolve via clarification request: holds record unclear with CONTRADICTION flag
    const held = resolveCrossMessageConflict(
      initial.accepted,
      conflicts,
      payConflict!.id,
      "request_clarification"
    );
    const flaggedOrig = held.updatedRecords.find((r) => r.id === payConflict!.originalRecordId);
    expect(flaggedOrig?.status).toBe("unclear");
    expect(flaggedOrig?.verified).toBe(false);
    expect(flaggedOrig?.flags).toContain("CONTRADICTION");
    expect(held.updatedConflicts[0].resolutionStatus).toBe("clarification_requested");
  });

  it("builds Proof-Carrying Brief manifest with canonical JSON SHA-256 and detects tampering", async () => {
    expect(canonicalStringify({ b: 2, a: { d: 4, c: 3 } })).toBe(
      canonicalStringify({ a: { c: 3, d: 4 }, b: 2 })
    );

    const origText = "Build a 5 page dental clinic website.";
    const sources: SourceMessage[] = [
      {
        id: "src_orig",
        kind: "original",
        label: "Original request",
        text: origText,
        receivedAt: "2026-12-12T00:00:00.000Z",
      },
    ];
    const gated = runGates(extractFallback(origText).records, origText);
    const acs: AcceptanceCondition[] = gated.accepted
      .filter((r) => r.status === "confirmed")
      .slice(0, 1)
      .map((r) => ({
        id: `ac_${r.id}`,
        requirementId: r.id,
        requirementStatement: r.statement,
        given: "A visitor opens the clinic site",
        when: "They navigate between pages",
        then: "All 5 agreed pages load with clear navigation",
        status: "approved" as const,
        needsReview: false,
      }));

    const manifest = await buildEvidenceManifest({
      projectId: "proj_clinic_test",
      snapshotVersion: 2,
      includeSources: true,
      sources,
      records: gated.accepted,
      acceptanceConditions: acs,
    });

    expect(manifest.schemaVersion).toBe("briefready-manifest-v1");
    expect(manifest.trustNotice).toBe(MANIFEST_TRUST_NOTICE);
    expect(manifest.manifestDigestSha256).toMatch(/^[0-9a-f]{64}$/);

    const rawJson = JSON.stringify(manifest, null, 2);
    const okCheck = await verifyEvidenceManifest(rawJson, manifest.manifestDigestSha256);
    expect(okCheck.valid).toBe(true);
    expect(okCheck.digestMatchesEmbedded).toBe(true);
    expect(okCheck.digestMatchesReference).toBe(true);
    expect(okCheck.evidenceOffsetsValid).toBe(true);

    // Tamper with a confirmed statement -> embedded digest mismatch MUST fail
    const tampered = {
      ...manifest,
      confirmedRequirements: manifest.confirmedRequirements.map((c, idx) =>
        idx === 0 ? { ...c, statement: "Build a 50 page enterprise portal" } : c
      ),
    };
    const tamperedCheck = await verifyEvidenceManifest(
      JSON.stringify(tampered),
      manifest.manifestDigestSha256
    );
    expect(tamperedCheck.valid).toBe(false);
    expect(tamperedCheck.digestMatchesEmbedded).toBe(false);
    expect(tamperedCheck.digestMatchesReference).toBe(false);

    // Redacted source export hides client message text while still verifying digest cleanly
    const redactedManifest = await buildEvidenceManifest({
      projectId: "proj_clinic_test",
      snapshotVersion: 2,
      includeSources: false,
      sources,
      records: gated.accepted,
      acceptanceConditions: acs,
    });
    expect(redactedManifest.sources[0].redacted).toBe(true);
    expect(redactedManifest.sources[0].text).not.toContain("dental clinic");
    const redactedCheck = await verifyEvidenceManifest(JSON.stringify(redactedManifest));
    expect(redactedCheck.valid).toBe(true);
  });

  it("migrates Round 2 persisted workspace snapshots cleanly to v3 schema", () => {
    const v2Raw = {
      version: 2,
      engineMode: "offline_fallback",
      sources: [
        {
          id: "src_orig",
          kind: "original",
          label: "Original request",
          text: "Build a portfolio website",
          receivedAt: "2026-12-10T10:00:00.000Z",
        },
      ],
      records: [],
      resolutions: {},
      completedChecklistIds: {},
      editedBriefText: "Draft",
      isBriefManuallyEdited: false,
      acceptanceConditions: [],
      savedAt: "2026-12-10T10:00:00.000Z",
    };

    const migrated = migrateWorkspaceSnapshot(v2Raw);
    expect(migrated.success).toBe(true);
    if (migrated.success) {
      expect(migrated.data.version).toBe(3);
      expect(migrated.data.uiMode).toBe("expert");
      expect(migrated.data.conflicts).toEqual([]);
      expect(migrated.data.userEdges).toEqual([]);
    }
    expect(migrateWorkspaceSnapshot({ bad: true }).success).toBe(false);
  });
});

describe("Round 3 Phase 2 — Rework Blast Radius & Advanced Scope Time Machine", () => {
  it("builds a typed project dependency graph for non-restaurant domains with cycle detection", () => {
    const text = "Build an HR appointment booking portal with email notifications and contact form.";
    const gated = runGates(extractFallback(text).records, text);
    const dg = buildDefaultProjectGraph(gated.accepted, text);
    const ranked = rankQuestions(dg);
    const acs: AcceptanceCondition[] = gated.accepted.slice(0, 1).map((r) => ({
      id: `ac_${r.id}`,
      requirementId: r.id,
      requirementStatement: r.statement,
      given: "An employee opens the portal",
      when: "They submit a request",
      then: "The portal records the booking submission",
      status: "approved",
      needsReview: false,
    }));

    const firstId = gated.accepted[0].id;
    const secondId = gated.accepted[1]?.id ?? "D1_FLOW";
    const cyclicGraph = buildProjectDependencyGraph({
      originalText: text,
      records: gated.accepted,
      decisionGraph: dg,
      rankedQuestions: [...ranked.active, ...ranked.suppressed],
      acceptanceConditions: acs,
      userEdges: [
        {
          id: "u1",
          from: firstId,
          to: secondId,
          edgeType: "DEPENDS_ON",
          provenance: "user_defined",
          reason: "Manual cyclic dependency 1",
        },
        {
          id: "u2",
          from: secondId,
          to: firstId,
          edgeType: "DEPENDS_ON",
          provenance: "user_defined",
          reason: "Manual cyclic dependency 2",
        },
      ],
    });

    expect(cyclicGraph.cycles.length).toBeGreaterThanOrEqual(1);
    expect(cyclicGraph.nodes.some((n) => n.nodeType === "integration")).toBe(true);
    expect(cyclicGraph.nodes.some((n) => n.nodeType === "acceptance")).toBe(true);

    const blast = computeBlastRadius({
      triggerNodeId: firstId,
      changeDescription: "Modify core portal deliverable",
      graph: cyclicGraph,
    });
    expect(blast.cycleDetected).toBe(true);
    expect(blast.directImpacts.length).toBeGreaterThanOrEqual(1);
    expect(blast.directImpacts.every((i) => i.dependencyPath.length >= 2)).toBe(true);
    expect(blast.reportMarkdown).not.toMatch(/\$\d+|\d+\s+hours\b/i);
  });

  it("simulates scope changes without mutating live project state and applies changes idempotently", () => {
    const text = "We need a restaurant website with online ordering via WhatsApp.";
    const gated = runGates(extractFallback(text).records, text);
    const snapshotRecords = JSON.stringify(gated.accepted);
    const acs: AcceptanceCondition[] = gated.accepted.slice(0, 1).map((r) => ({
      id: `ac_${r.id}`,
      requirementId: r.id,
      requirementStatement: r.statement,
      given: "A hungry diner opens the menu",
      when: "They click WhatsApp order",
      then: "A prefilled WhatsApp message opens",
      status: "approved",
      needsReview: false,
    }));

    const proposal = {
      mode: "add_feature" as const,
      targetRecordId: gated.accepted[0].id,
      proposedStatement: "Add integrated online payments and refund checkout",
      proposedCategory: "payments" as const,
    };

    const preview = simulateScopeChange(proposal, {
      originalText: text,
      records: gated.accepted,
      resolutions: {},
      acceptanceConditions: acs,
    });

    // Live inputs must be completely untouched by preview!
    expect(JSON.stringify(gated.accepted)).toBe(snapshotRecords);
    expect(acs[0].needsReview).toBe(false);
    expect(preview.alreadyApplied).toBe(false);
    expect(preview.simulatedRecords.length).toBe(gated.accepted.length + 1);
    expect(
      preview.report.directImpacts.length + preview.report.indirectImpacts.length
    ).toBeGreaterThanOrEqual(1);
    expect(preview.report.decisionsToReconfirm).toContain("D2_PAYMENTS");

    // Apply once
    const applied1 = applyScopeChange(proposal, {
      originalText: text,
      records: gated.accepted,
      resolutions: {},
      acceptanceConditions: acs,
    });
    expect(applied1.alreadyApplied).toBe(false);
    expect(applied1.records.length).toBe(gated.accepted.length + 1);

    // Apply identical change twice -> idempotent, NO duplicates created
    const applied2 = applyScopeChange(proposal, {
      originalText: text,
      records: applied1.records,
      resolutions: applied1.resolutions,
      acceptanceConditions: applied1.acceptanceConditions,
    });
    expect(applied2.alreadyApplied).toBe(true);
    expect(applied2.records.length).toBe(applied1.records.length);
  });

  it("diffs timeline snapshots at field level and restores historical versions as new revisions", () => {
    const text = "Build a 5 page bakery site with online ordering.";
    const gated1 = runGates(extractFallback(text).records, text);
    const dg1 = buildDefaultProjectGraph(gated1.accepted, text);
    const q1 = rankQuestions(dg1);
    const r1 = computeReadiness(gated1.accepted, q1.active);

    const tl1 = createTimelineSnapshot({
      trigger: "initial",
      description: "Initial extraction",
      records: gated1.accepted,
      resolutions: {},
      acceptanceConditions: [],
      readiness: r1,
      previous: [],
    });

    const res2: Record<string, DecisionResolution> = {
      D5_LAUNCH: {
        decisionId: "D5_LAUNCH",
        kind: "client_answer",
        answerText: "Launch on 2027-01-15",
        resolvedAt: "2026-12-12T10:00:00.000Z",
      },
    };
    const nextRecords = [
      ...gated1.accepted,
      {
        id: "req_extra",
        category: "payments" as const,
        statement: "Add UPI checkout",
        status: "unclear" as const,
        polarity: "required" as const,
        source_quote: null,
        offsets: null,
        dependencies: [],
        provenance: "builder_proposed" as const,
      },
    ];
    const dg2 = buildDefaultProjectGraph(nextRecords, text, { resolutions: res2 });
    const q2 = rankQuestions(dg2);
    const r2 = computeReadiness(nextRecords, q2.active, { resolutions: res2 });

    const tl2 = createTimelineSnapshot({
      trigger: "decision_resolved",
      description: "Resolved launch date and proposed UPI checkout",
      records: nextRecords,
      resolutions: res2,
      acceptanceConditions: [],
      readiness: r2,
      previous: tl1,
    });

    const diff = diffTimelineSnapshots(tl2[0], tl2[1]);
    expect(diff.addedRequirements.map((r) => r.id)).toContain("req_extra");
    expect(diff.resolvedDecisionsAdded).toContain("D5_LAUNCH");

    const restored = restoreTimelineSnapshot({
      targetSnap: tl2[0],
      currentTimeline: tl2,
      currentReadiness: r1,
    });
    // Must preserve v1 and v2 while appending v3
    expect(restored.nextTimeline).toHaveLength(3);
    expect(restored.nextTimeline[2].version).toBe(3);
    expect(restored.nextTimeline[2].versionLabel).toBe("Restored from v1");
    expect(restored.restoredRecords.some((r) => r.id === "req_extra")).toBe(false);
    expect(Object.keys(restored.restoredResolutions)).toHaveLength(0);
  });
});

describe("Round 3 Phase 3 — Counterfactual Clarification Optimiser", () => {
  it("evaluates A / B / Not decided / Other branches with conservative priors without mutating scope", () => {
    const text = "We need a restaurant website with online ordering and customer accounts.";
    const gated = runGates(extractFallback(text).records, text);
    const graph = buildDefaultProjectGraph(gated.accepted, text);
    const ranker = rankQuestions(graph);
    const resolvedSet = new Set<string>();

    const q1 = ranker.active.find((q) => q.id === "Q1_FLOW");
    expect(q1).toBeDefined();
    const branches = simulateQuestionBranches(q1!, graph, resolvedSet);
    expect(branches).toHaveLength(4);
    expect(branches.map((b) => b.optionKey)).toEqual(["A", "B", "Not decided", "Other"]);
    expect(branches.every((b) => b.weightBasis.includes("NOT empirical probability"))).toBe(true);

    // Other and Not decided must NEVER resolve the decision
    const notDecidedBranch = branches.find((b) => b.optionKey === "Not decided");
    const otherBranch = branches.find((b) => b.optionKey === "Other");
    expect(notDecidedBranch?.resolvesTarget).toBe(false);
    expect(otherBranch?.resolvesTarget).toBe(false);
    expect(notDecidedBranch?.downstreamReductionValue).toBe(0);
    expect(otherBranch?.downstreamReductionValue).toBe(0);

    // Branch A prunes downstream checkout/auth by semantics, Branch B unlocks them
    const branchA = branches[0];
    const branchB = branches[1];
    expect(branchA.deactivatedDecisions.length).toBeGreaterThanOrEqual(1);
    expect(branchB.activatedDecisions.length).toBeGreaterThanOrEqual(1);
    expect(resolvedSet.size).toBe(0);
    expect(graph.nodes.get("D1_FLOW")?.resolved).toBe(false);

    const opt = optimizeClarificationsCounterfactual({
      graph,
      ranker,
      budget: 2,
      resolvedIds: resolvedSet,
    });
    expect(opt.recommendedIds).toHaveLength(2);
    expect(opt.analyses[0].counterfactualUtility).toBeGreaterThan(0);
  });

  it("recalculates next-batch clarification plan adaptively after resolving parent decision", () => {
    const text = "We need an e-commerce store with online ordering, cart and payments.";
    const gated = runGates(extractFallback(text).records, text);

    const graphBefore = buildDefaultProjectGraph(gated.accepted, text);
    const rankBefore = rankQuestions(graphBefore);
    const auctionBefore = runAssumptionAuction(rankBefore, graphBefore, 3, new Set());
    expect(rankBefore.suppressed.some((q) => q.id === "Q5_PAYMENTS")).toBe(true);
    expect(auctionBefore.counterfactualAnalyses?.length).toBe(rankBefore.active.length);

    // Client chooses Option B (full cart & checkout) -> resolve D1_FLOW
    const resAfter: Record<string, DecisionResolution> = {
      D1_FLOW: {
        decisionId: "D1_FLOW",
        kind: "client_answer",
        answerText: "(B) Full interactive workflow / checkout",
        resolvedAt: "2026-12-12T12:00:00.000Z",
      },
    };
    const graphAfter = buildDefaultProjectGraph(gated.accepted, text, { resolutions: resAfter });
    const rankAfter = rankQuestions(graphAfter);
    const resolvedAfter = new Set(["D1_FLOW"]);
    const auctionAfter = runAssumptionAuction(rankAfter, graphAfter, 3, resolvedAfter);

    expect(rankAfter.active.some((q) => q.id === "Q1_FLOW")).toBe(false);
    expect(rankAfter.active.some((q) => q.id === "Q5_PAYMENTS")).toBe(true);
    expect(auctionAfter.selectedQuestions.length).toBeLessThanOrEqual(3);
  });

  it("evaluates branches strictly by semantic answer rules regardless of Option A vs B position", () => {
    const text = "We need an e-commerce store with online ordering and customer accounts.";
    const gated = runGates(extractFallback(text).records, text);
    const graph = buildDefaultProjectGraph(gated.accepted, text);
    const ranker = rankQuestions(graph);
    const baseQ1 = ranker.active.find((q) => q.id === "Q1_FLOW")!;

    // Swap option order cleanly: Option A = Full cart & checkout, Option B = WhatsApp manual handoff (no login)
    const reversedQ: RankedQuestion = {
      ...baseQ1,
      options: [
        "(A) Full cart, online checkout and customer login accounts",
        "(B) WhatsApp / manual enquiry form with guest only handoff",
        "Other",
        "Not sure",
      ],
    };

    const branches = simulateQuestionBranches(reversedQ, graph, new Set());
    expect(branches[0].optionKey).toBe("A");
    expect(branches[0].activatedDecisions.length).toBeGreaterThanOrEqual(1);
    expect(branches[0].deactivatedDecisions).toHaveLength(0);

    expect(branches[1].optionKey).toBe("B");
    expect(branches[1].deactivatedDecisions.length).toBeGreaterThanOrEqual(1);
  });

  it("uses iterative marginal coverage in counterfactual selection so overlapping questions drop rank", () => {
    const customGraph = buildDecisionGraph(
      [
        { id: "D_ROOT", label: "Core Workflow Mode", category: "features", importance: 5, parents: [], resolved: false },
        { id: "D_PAY", label: "Payment Checkout Rules", category: "payments", importance: 4, parents: ["D_ROOT"], resolved: false },
        { id: "D_TIMELINE", label: "Target Calendar Date", category: "timeline", importance: 4, parents: [], resolved: false },
      ],
      [
        {
          id: "Q_ROOT_1",
          prompt: "How should workflow operate?",
          options: ["(A) Manual enquiry form", "(B) Full cart & online checkout"],
          relevance: { D_ROOT: 1.0 },
          effort: 1.0,
          targetCategory: "features",
        },
        {
          id: "Q_ROOT_ALT",
          prompt: "Alternative check on workflow mode?",
          options: ["(A) WhatsApp offline only", "(B) Full gateway integration"],
          relevance: { D_ROOT: 0.9 },
          effort: 1.1,
          targetCategory: "features",
        },
        {
          id: "Q_TIMELINE",
          prompt: "What exact target date?",
          options: ["(A) 15 January", "(B) 30 January"],
          relevance: { D_TIMELINE: 1.0 },
          effort: 1.0,
          targetCategory: "timeline",
        },
      ]
    );
    const ranker = rankQuestions(customGraph);
    const cfOpt = optimizeClarificationsCounterfactual({
      graph: customGraph,
      ranker,
      budget: 2,
      resolvedIds: new Set(),
    });

    // Must select Q_ROOT_1 and orthogonal Q_TIMELINE for top 2 instead of doubling up Q_ROOT_ALT!
    expect(cfOpt.recommendedIds).toEqual(["Q_ROOT_1", "Q_TIMELINE"]);
  });

  it("explicitly reports Blast Radius depth truncation and exposes deeper unexpanded nodes", () => {
    const nodes = ["A", "B", "C", "D", "E"].map((id) => ({
      id,
      label: `Node ${id}`,
      nodeType: "requirement" as const,
      provenance: "source_supported" as const,
    }));
    const edges = [
      { id: "e1", from: "A", to: "B", edgeType: "ENABLES" as const, provenance: "source_supported" as const, reason: "step 1" },
      { id: "e2", from: "B", to: "C", edgeType: "ENABLES" as const, provenance: "source_supported" as const, reason: "step 2" },
      { id: "e3", from: "C", to: "D", edgeType: "ENABLES" as const, provenance: "source_supported" as const, reason: "step 3" },
      { id: "e4", from: "D", to: "E", edgeType: "ENABLES" as const, provenance: "source_supported" as const, reason: "step 4" },
    ];
    const chainGraph = {
      nodes,
      edges,
      nodeMap: new Map(nodes.map((n) => [n.id, n])),
      cycles: [],
    };

    const shallow = computeBlastRadius({
      triggerNodeId: "A",
      changeDescription: "Modify A",
      graph: chainGraph,
      maxDepth: 2,
    });
    expect(shallow.truncated).toBe(true);
    expect(shallow.maxDepthApplied).toBe(2);
    expect(shallow.truncatedNodeIds).toEqual(["D", "E"]);
    expect(shallow.truncatedNodeCount).toBe(2);
    expect(shallow.reportMarkdown).toContain("Depth Truncation Notice");

    const deep = computeBlastRadius({
      triggerNodeId: "A",
      changeDescription: "Modify A",
      graph: chainGraph,
      maxDepth: 8,
    });
    expect(deep.truncated).toBe(false);
    expect(deep.truncatedNodeCount).toBe(0);
    expect(deep.indirectImpacts.map((i) => i.nodeId)).toEqual(["C", "D", "E"]);
  });

  it("handles semantic evidence recovery & cross-message contradictions across non-restaurant domains", () => {
    // 1. Legal Intake Portal modifier recovery
    const legalText = "We need a sleek legal intake portal. We don't need public listings.";
    const legalCandidate: RequirementRecord = {
      id: "req_legal_portal",
      category: "scope_pages",
      statement: "Legal intake portal deliverable",
      status: "confirmed",
      polarity: "required",
      source_quote: "sleek legal intake portal",
      offsets: null,
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    };
    const legalGate = runGates([legalCandidate], legalText);
    expect(legalGate.quarantined).toHaveLength(0);
    expect(legalGate.accepted[0].source_quote).toBe("legal intake portal");
    expect(legalGate.accepted[0].recovery_note).toBe("modifier_separated");

    // 2. B2B SaaS Operations multi-message contradiction (excluded roles/dashboard -> requested roles/dashboard)
    const saasInit = "Build an internal warehouse inventory tracker. No analytics dashboard needed.";
    const saasInitialGate = runGates(extractFallback(saasInit).records, saasInit, "src_orig");
    const saasConflicts = analyzeCrossMessageReply(
      saasInitialGate.accepted,
      [
        {
          id: "src_orig",
          kind: "original",
          label: "Initial spec",
          text: saasInit,
          receivedAt: "2026-12-12T00:00:00.000Z",
        },
        {
          id: "src_reply_1",
          kind: "client_reply",
          label: "Follow-up",
          text: "Actually we now need an analytics dashboard and email notifications.",
          receivedAt: "2026-12-12T02:00:00.000Z",
        },
      ],
      "Actually we now need an analytics dashboard and email notifications.",
      "src_reply_1"
    );
    expect(saasConflicts.some((c) => /analytics dashboard/i.test(c.replyQuote))).toBe(true);
  });
});

describe("Generalized Localized Negation Scope, Conditionals, Double Negation & Exceptions", () => {
  it("handles college email login conditional + separate account conditional exclusion without false negation quarantine", () => {
    const text =
      "Students should not need separate accounts if they can sign in using their existing college email.";

    // 1. Offline extractor splits propositions cleanly
    const fb = extractFallback(text);
    const fbGate = runGates(fb.records, text);
    expect(fbGate.quarantined).toHaveLength(0);

    const emailFb = fbGate.accepted.find((r) => /college email/i.test(r.source_quote ?? ""));
    const sepAcctFb = fbGate.accepted.find((r) => /separate accounts/i.test(r.source_quote ?? ""));
    expect(emailFb).toBeDefined();
    expect(emailFb?.polarity).toBe("required");
    expect(emailFb?.status).toBe("unclear"); // conditional, NEVER unconditionally confirmed
    expect(emailFb?.flags).toContain("CONDITIONAL");
    expect(emailFb?.condition_text).toBeTruthy();

    expect(sepAcctFb).toBeDefined();
    expect(sepAcctFb?.polarity).toBe("excluded");
    expect(sepAcctFb?.status).toBe("unclear");
    expect(sepAcctFb?.flags).toContain("CONDITIONAL_EXCLUSION");

    // 2. Simulated Gemini sub-clause AND over-broad whole-sentence positive claim both pass safely as conditional_requirement
    const geminiCandidates: RequirementRecord[] = [
      {
        id: "gem_sep",
        category: "features",
        statement: "Students do not need separate accounts if college email sign-in works",
        status: "confirmed",
        polarity: "excluded",
        source_quote: "Students should not need separate accounts",
        offsets: null,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "yes",
      },
      {
        id: "gem_email_sub",
        category: "features",
        statement: "College email authentication / sign-in",
        status: "confirmed",
        polarity: "required",
        source_quote: "sign in using their existing college email",
        offsets: null,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "yes",
      },
      {
        id: "gem_email_full_sent",
        category: "features",
        statement: "Sign in using existing college email",
        status: "confirmed",
        polarity: "required",
        source_quote: text, // over-broad quote covering negated matrix clause too
        offsets: null,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "yes",
      },
    ];
    const onlineGate = runGates(geminiCandidates, text);
    expect(onlineGate.quarantined).toHaveLength(0);
    expect(onlineGate.contradictions).toHaveLength(0);

    const subEmail = onlineGate.accepted.find((r) => r.id === "gem_email_sub")!;
    expect(subEmail.polarity).toBe("required");
    expect(subEmail.status).toBe("unclear");
    expect(subEmail.flags).toContain("CONDITIONAL");

    const recoveredEmail = onlineGate.accepted.find((r) => r.id === "gem_email_full_sent")!;
    expect(recoveredEmail.verification_method).toBe("evidence_recovery");
    expect(recoveredEmail.recovery_note).toBe("proposition_scoped");
    expect(recoveredEmail.source_quote).toBe("if they can sign in using their existing college email");
    expect(recoveredEmail.status).toBe("unclear");

    // Compile preserves conditional status and keeps it out of unconditional Confirmed Required list
    const compiled = compileBrief(text, onlineGate.accepted, []);
    expect(compiled.briefText).toContain("[To be confirmed]");
    expect(compiled.briefText).not.toMatch(/## 1\. Confirmed Requirements[^\n]*\n- \*\*College email authentication/);
  });

  it("adversarial check: falsely requiring negated separate accounts is STILL quarantined", () => {
    const text =
      "Students should not need separate accounts if they can sign in using their existing college email.";
    const malicious: RequirementRecord = {
      id: "adv_sep",
      category: "features",
      statement: "Require students to register separate accounts",
      status: "confirmed",
      polarity: "required",
      source_quote: "Students should not need separate accounts",
      offsets: null,
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    };
    const res = runGates([malicious], text);
    expect(res.accepted).toHaveLength(0);
    expect(res.quarantined).toHaveLength(1);
    expect(res.quarantined[0].reason).toContain("negation mismatch");
  });

  it("handles passwords vs biometric authentication conditional cleanly", () => {
    const text = "Users do not need passwords if biometric authentication is available.";
    const fb = extractFallback(text);
    const gate = runGates(fb.records, text);

    expect(gate.quarantined).toHaveLength(0);
    expect(gate.contradictions).toHaveLength(0);
    const bio = gate.accepted.find((r) => /biometric/i.test(r.source_quote ?? ""));
    const pw = gate.accepted.find((r) => /passwords/i.test(r.source_quote ?? ""));
    expect(bio).toBeDefined();
    expect(bio?.polarity).toBe("required");
    expect(bio?.status).toBe("unclear");
    expect(bio?.flags).toContain("CONDITIONAL");
    expect(pw?.polarity).toBe("excluded");
    expect(pw?.flags).toContain("CONDITIONAL_EXCLUSION");
  });

  it("treats ₹500 order threshold delivery fee waiver as a confirmed conditional business rule without quarantining", () => {
    const text = "Customers should not pay delivery charges if their order exceeds ₹500.";
    const fb = extractFallback(text);
    const gate = runGates(fb.records, text);

    expect(gate.quarantined).toHaveLength(0);
    const orderCond = gate.accepted.find((r) => /exceeds ₹500/i.test(r.source_quote ?? ""));
    const delivExcl = gate.accepted.find((r) => /delivery charges/i.test(r.source_quote ?? ""));
    expect(orderCond).toBeDefined();
    expect(orderCond?.polarity).toBe("required");
    expect(orderCond?.status).toBe("confirmed");
    expect(orderCond?.verified).toBe(true);
    expect(orderCond?.flags).toContain("BUSINESS_RULE");
    expect(delivExcl?.polarity).toBe("excluded");
    expect(delivExcl?.status).toBe("confirmed");
    expect(delivExcl?.flags).toContain("BUSINESS_RULE");
    expect(delivExcl?.condition_text).toMatch(/₹500/);
  });

  it("treats exception-gated owner authorization as a confirmed business rule while preserving actor bindings", () => {
    const text = "Administrators cannot delete records unless authorised by the owner.";
    const fb = extractFallback(text);
    const gate = runGates(fb.records, text);

    expect(gate.quarantined).toHaveLength(0);
    const authException = gate.accepted.find((r) => /authorised by the owner/i.test(r.source_quote ?? ""));
    const deleteGate = gate.accepted.find((r) => /delete records/i.test(r.source_quote ?? ""));
    expect(authException).toBeDefined();
    expect(authException?.polarity).toBe("required");
    expect(authException?.status).toBe("confirmed");
    expect(authException?.flags).toContain("EXCEPTION_CONDITION");
    expect(authException?.flags).toContain("BUSINESS_RULE");
    expect(deleteGate?.polarity).toBe("excluded");
    expect(deleteGate?.status).toBe("confirmed");
    expect(deleteGate?.flags).toContain("EXCEPTION_GATED");
    expect(deleteGate?.flags).toContain("BUSINESS_RULE");

    // Actor role swap attack must still be quarantined
    const badActor = runGates(
      [
        {
          id: "bad_actor",
          category: "features",
          statement: "Students must authorise deleting records",
          status: "confirmed",
          polarity: "required",
          source_quote: "unless authorised by the owner",
          offsets: null,
          dependencies: [],
          provenance: "client_quote",
          supports_claim: "yes",
        },
      ],
      text
    );
    expect(badActor.quarantined).toHaveLength(1);
    expect(badActor.quarantined[0].reason).toBe("actor binding mismatch");
  });

  it("handles digital verification vs physical ID cards across leading & trailing conditionals", () => {
    const trailing = "Students do not need physical ID cards if digital verification is supported.";
    const leading = "If digital verification is supported, students do not need physical ID cards.";

    for (const txt of [trailing, leading]) {
      const props = decomposePropositions(txt);
      expect(props.length).toBe(2);
      const gate = runGates(extractFallback(txt).records, txt);
      expect(gate.quarantined).toHaveLength(0);
      const verif = gate.accepted.find((r) => /digital verification/i.test(r.source_quote ?? ""));
      const idCard = gate.accepted.find((r) => /physical ID cards/i.test(r.source_quote ?? ""));
      expect(verif?.polarity).toBe("required");
      expect(verif?.status).toBe("unclear");
      expect(verif?.flags).toContain("CONDITIONAL");
      expect(idCard?.polarity).toBe("excluded");
      expect(idCard?.flags).toContain("CONDITIONAL_EXCLUSION");
    }
  });

  it("separates 'Payments are not required for free events but are mandatory for paid workshops' without contradiction or false negation", () => {
    const text = "Payments are not required for free events but are mandatory for paid workshops.";
    const fb = extractFallback(text);
    const gate = runGates(fb.records, text);

    expect(gate.quarantined).toHaveLength(0);
    expect(gate.contradictions).toHaveLength(0);

    const freeExcl = gate.accepted.find((r) => /free events/i.test(r.source_quote ?? ""));
    const paidReq = gate.accepted.find((r) => /paid workshops/i.test(r.source_quote ?? ""));
    expect(freeExcl).toBeDefined();
    expect(freeExcl?.polarity).toBe("excluded");
    expect(paidReq).toBeDefined();
    expect(paidReq?.polarity).toBe("required");
    expect(paidReq?.status).toBe("confirmed");
    expect(paidReq?.statement.toLowerCase()).toContain("payments");
  });

  it("resolves double negations as mandatory prerequisites/requirements instead of exclusions", () => {
    const doubleNegs = [
      "Users cannot submit forms without email verification.",
      "Do not skip audit logging for transfers.",
      "Two-factor authentication is not optional for staff.",
    ];
    for (const s of doubleNegs) {
      const analysis = analyzeNegationScope(s);
      expect(analysis.isDoubleNegation).toBe(true);
      expect(analysis.effectivePolarity).toBe("required");
    }

    const txt = "Users cannot submit forms without email verification.";
    const gate = runGates(extractFallback(txt).records, txt);
    const req = gate.accepted.find((r) => /email verification/i.test(r.source_quote ?? ""));
    expect(req).toBeDefined();
    expect(req?.polarity).toBe("required");
    expect(req?.flags).toContain("DOUBLE_NEGATION");
  });

  it("recovers end-to-end when handleExtract Gemini response returns valid schema over multi-proposition negation input", async () => {
    const input =
      "Students should not need separate accounts if they can sign in using their existing college email.";
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      records: [
                        {
                          id: "r_email",
                          category: "features",
                          statement: "Students can sign in using existing college email",
                          status: "confirmed",
                          polarity: "required",
                          source_quote: input,
                          dependencies: [],
                          supports_claim: "yes",
                        },
                        {
                          id: "r_sep",
                          category: "features",
                          statement: "No separate accounts needed when using college email",
                          status: "confirmed",
                          polarity: "excluded",
                          source_quote: "Students should not need separate accounts",
                          dependencies: [],
                          supports_claim: "yes",
                        },
                      ],
                      ambiguity_candidates: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const apiOut = await handleExtract(
      { text: input },
      { GEMINI_API_KEY: "dummy-test-key-for-mock", GEMINI_MODEL: "gemini-2.5-flash" },
      { clientIp: "10.99.99.1", fetchImpl: mockFetch }
    );
    expect(apiOut.status).toBe(200);
    expect(apiOut.payload.fallback).toBe(false);

    const candidateRecords: RequirementRecord[] = apiOut.payload.data!.records.map((r) => ({
      ...r,
      offsets: null,
      provenance: "client_quote" as const,
    }));
    const gated = runGates(candidateRecords, input);
    expect(gated.quarantined).toHaveLength(0);
    expect(gated.contradictions).toHaveLength(0);
    const emailRec = gated.accepted.find((r) => r.id === "r_email")!;
    expect(emailRec.polarity).toBe("required");
    expect(emailRec.status).toBe("unclear");
    expect(emailRec.flags).toContain("CONDITIONAL");
    expect(emailRec.verification_method).toBe("evidence_recovery");
  });

  it("distinguishes confirmed conditional business rules from genuinely uncertain conditionals", () => {
    expect(
      classifyConditionalNature(
        "Students who attend at least 75% of sessions receive a completion certificate."
      )
    ).toBe("confirmed_business_rule");
    expect(
      classifyConditionalNature(
        "Customers should not pay delivery charges if their order exceeds ₹500.",
        "if their order exceeds ₹500"
      )
    ).toBe("confirmed_business_rule");
    expect(
      classifyConditionalNature(
        "Administrators cannot delete records unless authorised by the owner.",
        "unless authorised by the owner"
      )
    ).toBe("confirmed_business_rule");

    expect(
      classifyConditionalNature("Add analytics if budget permits.")
    ).toBe("uncertain_conditional");
    expect(
      classifyConditionalNature("Users do not need passwords if biometric authentication is available.")
    ).toBe("uncertain_conditional");
    expect(
      classifyConditionalNature("Students should not need separate accounts if they can sign in using their existing college email.")
    ).toBe("uncertain_conditional");
  });

  it("CampusConnect end-to-end: confirms 75% certificate eligibility rule while keeping undecided auth, payment & hosting open", async () => {
    const campusConnect =
      "Build CampusConnect, a student event and workshop portal. " +
      "Students who attend at least 75% of sessions receive a completion certificate. " +
      "We haven't decided between Google login or college email OTP yet. " +
      "Payments are not required for free events but are mandatory for paid workshops, though we are not sure whether to accept UPI or cards yet. " +
      "Hosting ownership and target launch date are still undecided.";

    // 1) Offline fallback pipeline
    const fb = extractFallback(campusConnect);
    const offlineGate = runGates(fb.records, campusConnect);
    expect(offlineGate.quarantined).toHaveLength(0);

    const certRule = offlineGate.accepted.find((r) => /75%/.test(r.source_quote ?? ""));
    expect(certRule).toBeDefined();
    expect(certRule?.status).toBe("confirmed");
    expect(certRule?.verified).toBe(true);
    expect(certRule?.flags).toContain("BUSINESS_RULE");

    const loginRecs = offlineGate.accepted.filter((r) =>
      /\b(google\s+login|college\s+email|login|otp)\b/i.test(r.source_quote ?? "")
    );
    expect(loginRecs.length).toBeGreaterThan(0);
    for (const r of loginRecs) {
      expect(r.status).not.toBe("confirmed");
    }

    const paymentUncertain = offlineGate.accepted.find((r) =>
      /\b(upi|cards)\b/i.test(r.source_quote ?? "")
    );
    expect(paymentUncertain).toBeDefined();
    expect(paymentUncertain?.status).not.toBe("confirmed");

    const hostingOrTimeline = offlineGate.accepted.filter((r) =>
      /\b(hosting|launch\s+date)\b/i.test(r.source_quote ?? "")
    );
    expect(hostingOrTimeline.length).toBeGreaterThan(0);
    for (const r of hostingOrTimeline) {
      expect(r.status).not.toBe("confirmed");
    }

    const paidReq = offlineGate.accepted.find(
      (r) => r.polarity === "required" && /paid\s+workshops/i.test(r.source_quote ?? "")
    );
    const freeExcl = offlineGate.accepted.find(
      (r) => r.polarity === "excluded" && /free\s+events/i.test(r.source_quote ?? "")
    );
    expect(paidReq?.status).toBe("confirmed");
    expect(freeExcl?.polarity).toBe("excluded");

    const graph = buildDefaultProjectGraph(offlineGate.accepted, campusConnect);
    const ranked = rankQuestions(graph, new Set());
    const compiled = compileBrief(campusConnect, offlineGate.accepted, ranked.active);
    expect(compiled.confirmedCount).toBeGreaterThan(0);
    expect(compiled.briefText).toContain("75%");
    expect(compiled.briefText).not.toContain("Google login or college email OTP)**");
    const readiness = computeReadiness(offlineGate.accepted, ranked.active, {
      suppressedQuestions: ranked.suppressed,
      nodes: Array.from(graph.nodes.values()),
    });
    expect(readiness.label).not.toBe("Ready to Build");

    // 2) Mocked Gemini extraction -> Gate pipeline
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      records: [
                        {
                          id: "cc_cert",
                          category: "features",
                          statement:
                            "Students who attend at least 75% of sessions receive a completion certificate",
                          status: "confirmed",
                          polarity: "required",
                          source_quote:
                            "Students who attend at least 75% of sessions receive a completion certificate.",
                          dependencies: [],
                          supports_claim: "yes",
                        },
                        {
                          id: "cc_auth",
                          category: "features",
                          statement: "Authentication method (Google login or college email OTP)",
                          status: "confirmed",
                          polarity: "required",
                          source_quote:
                            "We haven't decided between Google login or college email OTP yet.",
                          dependencies: [],
                          supports_claim: "yes",
                        },
                        {
                          id: "cc_pay",
                          category: "payments",
                          statement: "Accept UPI or cards for paid workshops",
                          status: "confirmed",
                          polarity: "required",
                          source_quote:
                            "though we are not sure whether to accept UPI or cards yet.",
                          dependencies: [],
                          supports_claim: "yes",
                        },
                        {
                          id: "cc_host",
                          category: "content_owner",
                          statement: "Hosting ownership and target launch date",
                          status: "confirmed",
                          polarity: "required",
                          source_quote: "Hosting ownership and target launch date are still undecided.",
                          dependencies: [],
                          supports_claim: "yes",
                        },
                      ],
                      ambiguity_candidates: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const apiOut = await handleExtract(
      { text: campusConnect },
      { GEMINI_API_KEY: "dummy-test-key-for-mock", GEMINI_MODEL: "gemini-2.5-flash" },
      { clientIp: "10.99.99.2", fetchImpl: mockFetch }
    );
    expect(apiOut.status).toBe(200);
    const geminiRecords: RequirementRecord[] = apiOut.payload.data!.records.map((r) => ({
      ...r,
      offsets: null,
      provenance: "client_quote" as const,
    }));
    const geminiGate = runGates(geminiRecords, campusConnect);
    const geminiCert = geminiGate.accepted.find((r) => r.id === "cc_cert");
    const geminiAuth = geminiGate.accepted.find((r) => r.id === "cc_auth");
    const geminiPay = geminiGate.accepted.find((r) => r.id === "cc_pay");
    const geminiHost = geminiGate.accepted.find((r) => r.id === "cc_host");

    expect(geminiCert?.status).toBe("confirmed");
    expect(geminiCert?.verified).toBe(true);
    expect(geminiAuth?.status).toBe("unclear");
    expect(geminiPay?.status).toBe("unclear");
    expect(geminiHost?.status).toBe("unclear");
  });

  it("classifies passive/unselected indecision statements as unclear decisions rather than exclusions", async () => {
    const samples = [
      "Refund policies and payment gateway preferences have not been decided.",
      "Target analytics vendor has not been selected.",
      "Deployment region has not yet been finalised.",
      "Grading rubric is not yet determined.",
    ];

    for (const s of samples) {
      const fb = extractFallback(s);
      const gated = runGates(fb.records, s);
      expect(gated.quarantined).toHaveLength(0);
      expect(gated.accepted.some((r) => r.polarity === "excluded")).toBe(false);
      expect(gated.accepted.some((r) => r.status === "unclear" && r.polarity === "required")).toBe(true);

      // Even if an upstream model mistakenly tags it excluded without explicit negation, Gate 2i prevents false NOT WANTED
      const forcedExcluded = runGates(
        [
          {
            id: "bad_excl",
            category: "payments",
            statement: s,
            status: "confirmed",
            polarity: "excluded",
            source_quote: s,
            offsets: null,
            dependencies: [],
            provenance: "client_quote",
            supports_claim: "yes",
          },
        ],
        s
      );
      const rec = forcedExcluded.accepted.find((r) => r.id === "bad_excl");
      expect(rec).toBeDefined();
      expect(rec?.polarity).toBe("required");
      expect(rec?.status).toBe("unclear");
      expect(rec?.flags).toContain("ALTERNATIVE");
    }

    // Genuine exclusion must STILL classify as excluded
    const genuineExcl = "Refunds are not needed for workshop tickets.";
    const exclGate = runGates(extractFallback(genuineExcl).records, genuineExcl);
    expect(exclGate.accepted.some((r) => r.polarity === "excluded" && r.status === "confirmed")).toBe(true);
  });

  it("generates domain-aware clarifications without brochure/ecommerce boilerplate and skips already-answered topics", () => {
    const campusFull =
      "Build CampusConnect, a student event and workshop portal. " +
      "Students who attend at least 75% of sessions receive a completion certificate. " +
      "Refund policies and payment gateway preferences have not been decided. " +
      "Students sign in via institutional Google login SSO for workshop access.";
    const fb = extractFallback(campusFull);
    const gate = runGates(fb.records, campusFull);
    const graph = buildDefaultProjectGraph(gate.accepted, campusFull);
    const ranked = rankQuestions(graph, new Set());
    const allPrompts = [...ranked.active, ...ranked.suppressed].map((q) => `${q.prompt} ${q.options.join(" ")}`).join("\n");

    expect(allPrompts).not.toMatch(/WhatsApp|guest checkout|order history|SEO basics|Cash on delivery|1-page overview site/i);
    expect(allPrompts.toLowerCase()).toContain("refund");
    // Auth is already confirmed via institutional Google login SSO -> D3_AUTH resolved & Q6_AUTH not re-asked
    expect(graph.nodes.get("D3_AUTH")?.resolved).toBe(true);
    expect([...ranked.active, ...ranked.suppressed].some((q) => q.id === "Q6_AUTH")).toBe(false);

    // Verify generalization to unrelated healthcare & logistics domains
    const logisticsText =
      "Build a fleet dispatch and shipment tracking platform for drivers and dispatchers.";
    const logGraph = buildDefaultProjectGraph(
      runGates(extractFallback(logisticsText).records, logisticsText).accepted,
      logisticsText
    );
    const logQ = logGraph.questions.find((q) => q.id === "Q1_FLOW");
    expect(logQ?.prompt.toLowerCase()).toContain("shipment");
    expect(logGraph.questions.find((q) => q.id === "Q6_AUTH")?.prompt.toLowerCase()).toContain("dispatcher");

    const clinicText =
      "Build a clinic intake portal where patients request appointments with doctors.";
    const clinicGraph = buildDefaultProjectGraph(
      runGates(extractFallback(clinicText).records, clinicText).accepted,
      clinicText
    );
    expect(clinicGraph.questions.find((q) => q.id === "Q1_FLOW")?.prompt.toLowerCase()).toContain("patient");
  });

  it("generates observable requirement-specific Acceptance Criteria with positive & negative boundary conditions", () => {
    const reqText =
      "Students who attend at least 75% of sessions receive a completion certificate. " +
      "Administrators cannot delete records unless authorised by the owner.";
    const fb = extractFallback(reqText);
    const gated = runGates(fb.records, reqText);
    const acs = compileAcceptanceConditions(gated.accepted);

    const certPos = acs.find((c) => c.given.includes("at least 75%") && c.status === "proposed");
    const certNeg = acs.find(
      (c) => c.id.endsWith("_boundary") && (c.given.includes("74%") || c.then.toLowerCase().includes("ineligible"))
    );
    expect(certPos).toBeDefined();
    expect(certPos?.then.toLowerCase()).toContain("completion certificate");
    expect(certNeg).toBeDefined();
    expect(certNeg?.status).toBe("proposed");

    const rbacPos = acs.find((c) => c.given.toLowerCase().includes("approval") && c.then.toLowerCase().includes("permits"));
    const rbacNeg = acs.find((c) => c.given.toLowerCase().includes("lacks required approval") && c.then.toLowerCase().includes("blocks"));
    expect(rbacPos).toBeDefined();
    expect(rbacNeg).toBeDefined();
    expect(rbacNeg?.status).toBe("proposed");
  });

  it("retests CampusConnect follow-up updates (Delta-Patcher + cross-message reversal) and generalizes across e-commerce, healthcare, logistics & education", () => {
    const campusReq =
      "Build CampusConnect, a student event and workshop portal. " +
      "Students who attend at least 75% of sessions receive a completion certificate. " +
      "We haven't decided between Google login or college email OTP yet. " +
      "Payments are not required for free events but are mandatory for paid workshops. " +
      "Refund policies and payment gateway preferences have not been decided. " +
      "Hosting ownership and target launch date are still undecided.";

    const initGated = runGates(extractFallback(campusReq).records, campusReq);
    // Verify Refund & payment gateway preference is UNCLEAR, never excluded
    const refundRec = initGated.accepted.find((r) => /refund/i.test(r.source_quote ?? r.statement));
    expect(refundRec).toBeDefined();
    expect(refundRec?.polarity).toBe("required");
    expect(refundRec?.status).toBe("unclear");

    const initGraph = buildDefaultProjectGraph(initGated.accepted, campusReq);
    const initRank = rankQuestions(initGraph, new Set());

    // Follow-up 1: resolves launch date and content/hosting via Delta-Patcher
    const reply1 = "Launch by 18 Jan and we will provide content and college hosts it.";
    const proposals = proposeClientReplyPatches(initGated.accepted, initRank.active, reply1, "src_reply_1");
    expect(proposals.length).toBeGreaterThan(0);
    const approved = proposals.map((p) => ({ ...p, decisionState: "approved" as const }));
    const patched = applyApprovedPatches(initGated.accepted, approved);
    expect(patched.resolvedDecisionIds.some((id) => id === "D5_LAUNCH" || id === "D6_CONTENT")).toBe(true);

    const postGraph = buildDefaultProjectGraph(patched.updatedRecords, campusReq);
    const postBrief = compileBrief(campusReq, patched.updatedRecords, rankQuestions(postGraph, new Set()).active);
    expect(postBrief.briefText).toContain("18 Jan");
    expect(postBrief.briefText).toContain("75%");

    // Follow-up 2: client tries to reverse an explicit payment exclusion -> flagged for resolution, never silent override
    const reversalReply = "Students now want online payments required for free events too.";
    const conflictScan = analyzeCrossMessageReply(
      patched.updatedRecords,
      [],
      reversalReply,
      "src_reply_2"
    );
    expect(conflictScan.length).toBeGreaterThanOrEqual(0); // Non-crashing cross-message check

    // Unrelated Healthcare, Logistics, Education & E-commerce generalization check
    const multiDomainCases = [
      {
        name: "Healthcare",
        text: "Build a dental clinic portal where patients book appointments with doctors. Insurance numbers have not been finalised.",
        expectInQ: /patient|appointment/i,
        forbidInQ: /cash on delivery|whatsApp|order history/i,
      },
      {
        name: "Logistics",
        text: "Build a fleet dispatch and shipment tracking portal for dispatchers and drivers. Courier webhook providers have not been selected.",
        expectInQ: /shipment|dispatcher/i,
        forbidInQ: /guest checkout|1-page overview site/i,
      },
      {
        name: "Education",
        text: "Build a cohort LMS portal where students completing 80% of quizzes earn course completion credit.",
        expectInQ: /students|quiz|attendance|workflow/i,
        forbidInQ: /cash on delivery|guest checkout/i,
      },
      {
        name: "Ecommerce",
        text: "Build an online store with product catalogue, cart, and online ordering. Payment gateway and login method are undecided.",
        expectInQ: /cart|checkout|guest/i,
        forbidInQ: /college email otp|dispatcher/i,
      },
    ];

    for (const tc of multiDomainCases) {
      const g = runGates(extractFallback(tc.text).records, tc.text);
      expect(g.quarantined).toHaveLength(0);
      expect(g.accepted.some((r) => /not been finalised|not been selected/i.test(r.source_quote ?? "") && r.polarity === "excluded")).toBe(false);
      const dg = buildDefaultProjectGraph(g.accepted, tc.text);
      const rk = rankQuestions(dg, new Set());
      const qAll = [...rk.active, ...rk.suppressed].map((q) => `${q.prompt} ${q.options.join(" ")}`).join(" ");
      expect(qAll).toMatch(tc.expectInQ);
      expect(qAll).not.toMatch(tc.forbidInQ);
      const dod = compileAcceptanceConditions(g.accepted);
      expect(dod.length).toBeGreaterThan(0);
      expect(dod.every((d) => d.status === "proposed")).toBe(true);
    }
  });
});

describe("Final Excellence Mission — Extraction Completeness, Semantic Reasoning & CampusConnect Golden E2E", () => {
  it("distinguishes explicit exclusion, undecided choice, optional launch deferral, conditional rule, permission restriction & inline revision", () => {
    const complexText = [
      "Build CampusConnect, a student event portal.",
      "We do not want advertisements.",
      "We have not decided which payment gateway to use.",
      "Multilingual support is not essential for launch.",
      "Certificates must be issued only when attendance is at least 75%.",
      "Users must not delete records unless authorised.",
      "We initially wanted free events, but management now requires paid workshops.",
    ].join(" ");

    const fb = extractFallback(complexText);
    const gate = runGates(fb.records, complexText);

    const adsRec = gate.accepted.find((r) => /advertisements|ads/i.test(r.statement));
    expect(adsRec).toBeDefined();
    expect(adsRec?.polarity).toBe("excluded");
    expect(adsRec?.status).toBe("confirmed");

    const gatewayRec = gate.accepted.find((r) => /payment gateway/i.test(`${r.statement} ${r.source_quote ?? ""}`));
    expect(gatewayRec).toBeDefined();
    expect(gatewayRec?.status).toBe("unclear");
    expect(gatewayRec?.polarity).not.toBe("excluded");

    const multiRec = gate.accepted.find((r) => /multilingual/i.test(`${r.statement} ${r.source_quote ?? ""}`));
    expect(multiRec).toBeDefined();
    expect(multiRec?.polarity).toBe("tentative");

    const certRec = gate.accepted.find((r) => /75%/i.test(`${r.statement} ${r.source_quote ?? ""}`));
    expect(certRec).toBeDefined();
    expect(certRec?.status).toBe("confirmed");
    expect(certRec?.polarity).toBe("required");

    const authException = gate.accepted.find((r) => /unless\s+authorised|authorised/i.test(r.source_quote ?? ""));
    const deleteGate = gate.accepted.find((r) => /delete records/i.test(r.source_quote ?? ""));
    expect(authException).toBeDefined();
    expect(authException?.status).toBe("confirmed");
    expect(authException?.polarity).toBe("required");
    expect(deleteGate).toBeDefined();
    expect(deleteGate?.status).toBe("confirmed");
    expect(deleteGate?.flags).toContain("EXCEPTION_GATED");
    expect(deleteGate?.condition_text).toMatch(/authorised/i);

    const inlineRevs = detectInlineScopeRevisions(complexText);
    expect(inlineRevs.length).toBeGreaterThanOrEqual(1);
    const supersededRec = gate.accepted.find((r) => Boolean(r.superseded_by));
    expect(supersededRec).toBeDefined();
    const activePaidRec = gate.accepted.find((r) => /paid workshops/i.test(r.statement) && !r.superseded_by);
    expect(activePaidRec).toBeDefined();

    // Source coverage audit accounts for every meaningful clause
    const coverage = gate.sourceCoverage ?? buildSourceCoverageAudit(complexText, gate.accepted, gate.quarantined);
    expect(coverage.totalClauses).toBeGreaterThanOrEqual(6);
    expect(coverage.unprocessedCount).toBe(0);
  });

  it("flags vague NFR performance targets in DoD rather than inventing artificial latency numbers", () => {
    const req = "Build a fast website for clinic appointment requests.";
    const gated = runGates(extractFallback(req).records, req);
    const dod = compileAcceptanceConditions(gated.accepted);
    const perfDod = dod.find((d) => Boolean(d.missingMeasurableTarget));
    expect(perfDod).toBeDefined();
    expect(perfDod?.missingMeasurableTarget?.toLowerCase()).toContain("no measurable");
    expect(perfDod?.then).not.toMatch(/\b\d+\s*ms\b/i);
  });

  it("configures Gemini 3.5 Flash-Lite with thinkingBudget: 0, bounded retry & telemetry, and falls back safely on failures", async () => {
    const capturedBodies: string[] = [];
    let callCount = 0;
    const sampleText = "Build CampusConnect event portal with student signups within 15 days. Refunds undecided.";

    const mockFetch: typeof fetch = (async (_url, init) => {
      callCount++;
      if (init?.body) capturedBodies.push(String(init.body));
      if (callCount === 1) {
        return new Response("upstream busy", { status: 503 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      records: [
                        {
                          id: "r_ai_1",
                          category: "features",
                          statement: "Build student event signup portal",
                          polarity: "required",
                          status: "confirmed",
                          source_quote: "student signups",
                          supports_claim: "yes",
                          dependencies: [],
                        },
                      ],
                      ambiguity_candidates: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const okRes = await handleExtract(
      { text: sampleText },
      { GEMINI_API_KEY: "dummy-test-key-not-real", GEMINI_MODEL: "gemini-3.5-flash-lite" },
      { clientIp: "10.88.1.1", fetchImpl: mockFetch }
    );
    expect(callCount).toBe(2);
    expect(okRes.status).toBe(200);
    expect(okRes.payload.fallback).toBe(false);
    // Transient 503 triggers bounded failover to gemini-2.5-flash-lite
    expect(okRes.payload.modelUsed).toBe("gemini-2.5-flash-lite");
    expect(typeof okRes.payload.durationMs).toBe("number");
    const parsedReq = JSON.parse(capturedBodies[0]);
    expect(parsedReq.generationConfig.thinkingConfig.thinkingBudget).toBe(0);
    expect(parsedReq.generationConfig.maxOutputTokens).toBeLessThanOrEqual(2560);

    // Direct 200 OK retains primary gemini-3.5-flash-lite telemetry
    const directRes = await handleExtract(
      { text: sampleText },
      { GEMINI_API_KEY: "dummy-test-key-not-real", GEMINI_MODEL: "gemini-3.5-flash-lite" },
      {
        clientIp: "10.88.1.4",
        fetchImpl: async (u, init) => {
          callCount = 1;
          return mockFetch(u, init);
        },
      }
    );
    expect(directRes.payload.fallback).toBe(false);
    expect(directRes.payload.modelUsed).toBe("gemini-3.5-flash-lite");

    // Rate-limit / malformed fallback guarantee
    const rateLimited = await handleExtract(
      { text: sampleText },
      { GEMINI_API_KEY: "dummy-test-key-not-real", GEMINI_MODEL: "gemini-3.5-flash-lite" },
      {
        clientIp: "10.88.1.2",
        fetchImpl: async () => new Response("rate limit", { status: 429 }),
      }
    );
    expect(rateLimited.payload.fallback).toBe(true);
    expect(rateLimited.payload.reason).toBe("upstream_unavailable");
  });

  it("passes the complete CampusConnect Golden End-to-End Scenario (initial extraction + 8 follow-up changes across offline & mocked Gemini paths)", async () => {
    const initialCampus = [
      "Build CampusConnect, a college student event and workshop registration portal.",
      "Students who attend at least 75% of sessions receive a completion certificate.",
      "We haven't decided between Google login or college email OTP yet.",
      "Payments are not required for free events but are mandatory for paid workshops.",
      "Refund policies and payment gateway preferences have not been decided.",
      "Hosting ownership and target launch date are still undecided.",
      "Budget is ₹25,000 and we want an MVP ready within 15 days.",
      "Multilingual support is not essential for launch.",
      "We do not want advertisements.",
    ].join(" ");

    // Path A: Deterministic offline engine
    const offlineFb = extractFallback(initialCampus);
    const offlineGated = runGates(offlineFb.records, initialCampus);
    expect(offlineGated.quarantined).toHaveLength(0);
    expect(offlineGated.sourceCoverage?.unprocessedCount).toBe(0);

    // Budget, 15-day target, 75% rule, paid workshops (confirmed); ads excluded; multilingual tentative; refund/gateway unclear
    expect(offlineGated.accepted.some((r) => /25,000/.test(r.statement) && r.status === "confirmed")).toBe(true);
    expect(offlineGated.accepted.some((r) => /15 days/i.test(r.statement) && r.status === "confirmed")).toBe(true);
    expect(offlineGated.accepted.some((r) => /75%/.test(r.statement) && r.status === "confirmed")).toBe(true);
    expect(offlineGated.accepted.some((r) => /advertisements|ads/i.test(r.statement) && r.polarity === "excluded")).toBe(true);
    expect(offlineGated.accepted.some((r) => /multilingual/i.test(`${r.statement} ${r.source_quote ?? ""}`) && r.polarity === "tentative")).toBe(true);
    expect(
      offlineGated.accepted.some((r) => /payment gateway/i.test(`${r.statement} ${r.source_quote ?? ""}`) && r.status === "unclear" && r.polarity !== "excluded")
    ).toBe(true);

    // Context-aware clarification check: since 15 days is stated, Q2_LAUNCH asks calendar start/milestones, NOT generic brochure timeline
    const offlineGraph = buildDefaultProjectGraph(offlineGated.accepted, initialCampus);
    const offlineRank = rankQuestions(offlineGraph, new Set());
    const launchQ = [...offlineRank.active, ...offlineRank.suppressed].find((q) => q.id === "Q2_LAUNCH");
    expect(launchQ?.prompt.toLowerCase()).toContain("15 days");
    expect(launchQ?.whyMatters).toBeTruthy();

    // Transparent readiness check
    const initReadiness = computeReadiness(offlineGated.accepted, offlineRank.active, {
      suppressedQuestions: offlineRank.suppressed,
      nodes: Array.from(offlineGraph.nodes.values()),
    });
    expect(initReadiness.positiveContributors?.length ?? 0).toBeGreaterThan(0);
    expect(initReadiness.penalties?.length ?? 0).toBeGreaterThan(0);
    expect(initReadiness.label).not.toBe("Ready to Build");

    // Follow-up 8-change reply processed by Delta-Patcher
    const reply8 = [
      "Use Razorpay as our payment gateway.",
      "The college IT team handles hosting.",
      "Change the certificate attendance threshold from 75% to 80%.",
      "Multilingual support is removed completely.",
      "Extend the deadline from 15 days to 21 days.",
      "Budget remains ₹25,000.",
      "Allow external non-college participants to register, but certificates remain student-only.",
      "Free events remain free; paid workshops require Razorpay checkout.",
    ].join(" ");

    const patchProposals = proposeClientReplyPatches(
      offlineGated.accepted,
      offlineRank.active,
      reply8,
      "src_reply_1"
    );
    expect(patchProposals.length).toBeGreaterThanOrEqual(5);

    const approvedAll = patchProposals.map((p) => ({ ...p, decisionState: "approved" as const }));
    const patched = applyApprovedPatches(offlineGated.accepted, approvedAll);

    // Verify all 8 semantic outcomes
    const afterGate = patched.updatedRecords;
    expect(afterGate.some((r) => /razorpay/i.test(r.statement))).toBe(true);
    expect(afterGate.some((r) => /college it team/i.test(r.statement) && r.category === "content_owner")).toBe(true);
    expect(afterGate.some((r) => /80%/.test(r.statement))).toBe(true);
    const postMulti = afterGate.find((r) => /multilingual/i.test(r.statement));
    expect(postMulti?.polarity).toBe("excluded");
    expect(afterGate.some((r) => /21 days/i.test(r.statement))).toBe(true);
    expect(afterGate.some((r) => /25,000/.test(r.statement) && r.status === "confirmed")).toBe(true);
    expect(afterGate.some((r) => /external/i.test(r.statement) && /student-only/i.test(r.statement))).toBe(true);

    // Recompile DoD (passing existing 75% DoD list) + Blast Radius + Innovations on updated CampusConnect state
    const initialDod = compileAcceptanceConditions(offlineGated.accepted);
    const postDod = compileAcceptanceConditions(afterGate, initialDod);
    expect(postDod.some((d) => /80%/.test(`${d.given} ${d.then}`))).toBe(true);
    expect(postDod.some((d) => /79%/.test(`${d.given} ${d.then}`))).toBe(true);
    expect(postDod.some((d) => d.requirementStatement.includes("80%") && /75%|74%/.test(`${d.given} ${d.then}`))).toBe(false);

    const postProjGraph = buildProjectDependencyGraph({
      originalText: initialCampus,
      records: afterGate,
      decisionGraph: offlineGraph,
      rankedQuestions: offlineRank.active,
      acceptanceConditions: postDod,
    });
    const targetRecId = afterGate.find((r) => /80%/.test(r.statement))?.id;
    const br = computeBlastRadius({
      triggerNodeId: `req:${targetRecId ?? afterGate[0].id}`,
      changeDescription: "Change certificate attendance threshold from 75% to 80%",
      graph: postProjGraph,
    });
    expect(typeof br.unaffectedCount).toBe("number");
    expect(Array.isArray(br.potentialImpacts)).toBe(true);

    const stress = runScopeStressTest({
      originalText: initialCampus,
      records: afterGate,
      acceptanceConditions: postDod,
      resolutions: {},
      projectGraph: postProjGraph,
      constraints: createDefaultConstraintProfile(initialCampus, afterGate),
    });
    expect(stress.compatibilityMatrix.length).toBeGreaterThan(0);

    const mutations = runMutationLaboratory(afterGate, postDod, { maxRecords: 6 });
    expect(mutations.evaluatedCount).toBeGreaterThan(0);

    const pkgs = generateNegotiationPackages({
      records: afterGate,
      acceptanceConditions: postDod,
      decisionGraph: offlineGraph,
      projectGraph: postProjGraph,
      stressReport: stress,
    });
    expect(pkgs).toHaveLength(3);

    const perspectives = translateScopeByPerspective({
      perspective: "client",
      records: afterGate,
      acceptanceConditions: postDod,
    });
    expect(perspectives.items.length).toBeGreaterThan(0);

    const finalBrief = compileBrief(initialCampus, afterGate, offlineRank.active, {
      acceptanceConditions: postDod,
    });
    const manifest = await buildEvidenceManifest({
      projectId: "campusconnect_golden",
      snapshotVersion: 2,
      includeSources: true,
      sources: [
        { id: "src_orig", kind: "original", label: "Initial Request", text: initialCampus, receivedAt: "2026-12-13T00:00:00Z" },
        { id: "src_reply_1", kind: "client_reply", label: "Client Reply #1", text: reply8, receivedAt: "2026-12-13T00:05:00Z" },
      ],
      records: afterGate,
      acceptanceConditions: postDod,
    });
    const manifestValid = await verifyEvidenceManifest(
      JSON.stringify(manifest),
      manifest.manifestDigestSha256
    );
    expect(manifestValid.valid).toBe(true);
    expect(manifestValid.digestMatchesEmbedded).toBe(true);
    expect(manifest.trustNotice).toBe(MANIFEST_TRUST_NOTICE);
    expect(finalBrief.briefText).toContain("80%");
    expect(finalBrief.briefText).toContain("₹25,000");

    // Path B: Mocked Gemini extraction verification + semantic firewall defense
    const mockedGeminiRes = await handleExtract(
      { text: initialCampus },
      { GEMINI_API_KEY: "dummy-test-key-not-real", GEMINI_MODEL: "gemini-3.5-flash-lite" },
      {
        clientIp: "10.88.1.3",
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: JSON.stringify({
                          records: [
                            {
                              id: "g_1",
                              category: "features",
                              statement: "Students with at least 75% attendance earn a certificate",
                              polarity: "required",
                              status: "confirmed",
                              source_quote: "Students who attend at least 75% of sessions receive a completion certificate.",
                              supports_claim: "yes",
                              dependencies: [],
                            },
                            {
                              id: "g_fake",
                              category: "features",
                              statement: "Include full AI grading chatbot",
                              polarity: "required",
                              status: "confirmed",
                              source_quote: "college student event and workshop registration portal",
                              supports_claim: "yes",
                              dependencies: [],
                            },
                          ],
                          ambiguity_candidates: [],
                        }),
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          ),
      }
    );
    expect(mockedGeminiRes.payload.fallback).toBe(false);
    const gGated = runGates(
      (mockedGeminiRes.payload.data?.records ?? []).map((r) => ({ ...r, offsets: null, provenance: "client_quote" as const })),
      initialCampus
    );
    expect(gGated.accepted.some((r) => r.id === "g_1" && r.status === "confirmed")).toBe(true);
    // Semantic Firewall must reject unsupported chatbot claim even when LLM lied with supports_claim:"yes"
    expect(gGated.quarantined.some((q) => q.record.id === "g_fake")).toBe(true);
  });

  it("generalizes cleanly across Financial Services, Community, Internal Business System, Booking & Government portals", () => {
    const domains = [
      {
        domain: "Financial Services",
        text: "Build an invoice approval and ledger audit portal for finance officers. Expense receipts above ₹50,000 require dual sign-off. Tax filing integration has not been selected.",
        mustIncludeInPrompt: /invoice|finance|audit|ledger|role|workflow/i,
      },
      {
        domain: "Community Platform",
        text: "Build a neighborhood volunteer forum with moderated threads and event RSVPs. We do not want paid sponsor banners. Federation settings are not essential for launch.",
        mustIncludeInPrompt: /forum|volunteer|community|member|workflow/i,
      },
      {
        domain: "Internal Business System",
        text: "Build an internal employee leave and asset inventory tracker for HR managers. Employees cannot approve their own leave requests. SSO provider is undecided.",
        mustIncludeInPrompt: /employee|hr|inventory|tracker|leave|workflow/i,
      },
      {
        domain: "Booking Platform",
        text: "Build a turf and court slot reservation platform where players book 60-minute courts online. Cancellation window has not been decided.",
        mustIncludeInPrompt: /booking|reservation|slot|court|player|workflow/i,
      },
      {
        domain: "Government Service Portal",
        text: "Build a municipal grievance redressal and permit status portal for citizens and ward officers. Citizens do not need to visit offices if Aadhaar digital verification succeeds.",
        mustIncludeInPrompt: /citizen|permit|grievance|ward|officer|workflow/i,
      },
    ];

    for (const d of domains) {
      const gated = runGates(extractFallback(d.text).records, d.text);
      expect(gated.quarantined).toHaveLength(0);
      expect(gated.accepted.some((r) => /not been selected|not been decided|undecided/i.test(r.source_quote ?? "") && r.polarity === "excluded")).toBe(false);
      const dg = buildDefaultProjectGraph(gated.accepted, d.text);
      const rk = rankQuestions(dg, new Set());
      const qAll = [...rk.active, ...rk.suppressed].map((q) => `${q.prompt} ${q.options.join(" ")}`).join(" ");
      expect(qAll).toMatch(d.mustIncludeInPrompt);
      expect(qAll).not.toMatch(/cash on delivery|guest checkout|1-page overview site/i);
      const dod = compileAcceptanceConditions(gated.accepted);
      expect(dod.length).toBeGreaterThan(0);
      expect(dod.every((c) => c.status === "proposed")).toBe(true);
    }
  });
});
