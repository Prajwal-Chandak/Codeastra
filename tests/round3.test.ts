import { describe, expect, it } from "vitest";
import { applyScopeChange, computeBlastRadius, simulateScopeChange } from "../src/engine/blastRadius.ts";
import { runAssumptionAuction } from "../src/engine/auction.ts";
import { analyzeCrossMessageReply, resolveCrossMessageConflict } from "../src/engine/contradictions.ts";
import { optimizeClarificationsCounterfactual, simulateQuestionBranches } from "../src/engine/counterfactual.ts";
import { extractFallback } from "../src/engine/fallback.ts";
import { runGates } from "../src/engine/gate.ts";
import { buildDefaultProjectGraph } from "../src/engine/graph.ts";
import {
  MANIFEST_TRUST_NOTICE,
  buildEvidenceManifest,
  canonicalStringify,
  verifyEvidenceManifest,
} from "../src/engine/manifest.ts";
import { buildProjectDependencyGraph } from "../src/engine/projectGraph.ts";
import { rankQuestions } from "../src/engine/rank.ts";
import { computeReadiness } from "../src/engine/readiness.ts";
import { attemptEvidenceRecovery, getClauseAround, segmentClauses } from "../src/engine/recovery.ts";
import { migrateWorkspaceSnapshot } from "../src/engine/schema.ts";
import {
  createTimelineSnapshot,
  diffTimelineSnapshots,
  restoreTimelineSnapshot,
} from "../src/engine/timeline.ts";
import type { AcceptanceCondition, DecisionResolution, RequirementRecord, SourceMessage } from "../src/engine/types.ts";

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
    expect(branches.every((b) => b.weightBasis.includes("NOT measured probability"))).toBe(true);

    // Branch A prunes downstream checkout/auth, Branch B unlocks them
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
});
