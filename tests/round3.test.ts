import { describe, expect, it } from "vitest";
import { analyzeCrossMessageReply, resolveCrossMessageConflict } from "../src/engine/contradictions.ts";
import { extractFallback } from "../src/engine/fallback.ts";
import { runGates } from "../src/engine/gate.ts";
import {
  MANIFEST_TRUST_NOTICE,
  buildEvidenceManifest,
  canonicalStringify,
  verifyEvidenceManifest,
} from "../src/engine/manifest.ts";
import { attemptEvidenceRecovery, getClauseAround, segmentClauses } from "../src/engine/recovery.ts";
import { migrateWorkspaceSnapshot } from "../src/engine/schema.ts";
import type { AcceptanceCondition, RequirementRecord, SourceMessage } from "../src/engine/types.ts";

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
