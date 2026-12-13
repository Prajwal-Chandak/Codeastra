import { ensureUniqueRecordIds } from "./gate.ts";
import { MANIFEST_TRUST_NOTICE, canonicalStringify, computeSha256Hex } from "./manifest.ts";
import { HandoverCapsuleV1Schema, migrateWorkspaceSnapshot } from "./schema.ts";
import type {
  AcceptanceCondition,
  CapsuleImportPreview,
  CrossMessageConflict,
  DecisionResolution,
  HandoverCapsuleV1,
  NegotiationPackage,
  ProjectGraphEdge,
  RequirementRecord,
  SourceMessage,
  StressConstraintProfile,
  TimelineSnapshot,
} from "./types.ts";

export const MAX_CAPSULE_BYTES = 1_500_000;

const GOOGLE_KEY_PREFIX = ["AI", "za"].join("");
const AQ_KEY_PREFIX = ["A", "Q\\."].join("");
const GEMINI_ENV_NAME = ["GEMINI", "API", "KEY"].join("_");
const SECRET_PATTERN_RX = new RegExp(
  `\\b(${GOOGLE_KEY_PREFIX}[0-9A-Za-z\\-_]{20,}|${AQ_KEY_PREFIX}[0-9A-Za-z\\-_]{20,}|${GEMINI_ENV_NAME}\\s*[:=]\\s*[^\\s"']+)\\b`
);

export async function buildHandoverCapsule(input: {
  projectId: string;
  projectTitle: string;
  includeSources: boolean;
  uiMode: "guided" | "expert";
  engineMode: "hybrid" | "offline_fallback";
  sources: SourceMessage[];
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  conflicts: CrossMessageConflict[];
  acceptanceConditions: AcceptanceCondition[];
  completedChecklistIds: Record<string, boolean>;
  userEdges: ProjectGraphEdge[];
  editedBriefText: string;
  isBriefManuallyEdited: boolean;
  timeline: TimelineSnapshot[];
  dismissedAssumptionIds: string[];
  negotiationPackages?: NegotiationPackage[];
  stressConstraints?: StressConstraintProfile;
}): Promise<HandoverCapsuleV1> {
  const safeSources: SourceMessage[] = input.sources.map((s) => ({
    ...s,
    text: input.includeSources
      ? s.text
      : "[REDACTED — exported without raw client message consent]",
  }));

  const safeRecords: RequirementRecord[] = input.records.map((r) => ({
    ...r,
    source_quote:
      input.includeSources || !r.source_quote
        ? r.source_quote
        : "[REDACTED SOURCE QUOTE]",
    reply_quote:
      input.includeSources || !r.reply_quote
        ? r.reply_quote
        : "[REDACTED REPLY QUOTE]",
  }));

  const basePayload = {
    schemaVersion: "briefready-capsule-v1" as const,
    projectId: input.projectId || "proj_briefready",
    projectTitle: input.projectTitle.trim() || "BriefReady Scope Project",
    exportedAt: new Date().toISOString(),
    includeSources: input.includeSources,
    privacyRedacted: !input.includeSources,
    uiMode: input.uiMode,
    engineMode: input.engineMode,
    sources: safeSources,
    records: safeRecords,
    resolutions: { ...input.resolutions },
    conflicts: input.conflicts.map((c) => ({ ...c })),
    acceptanceConditions: input.acceptanceConditions.map((a) => ({ ...a })),
    completedChecklistIds: { ...input.completedChecklistIds },
    userEdges: input.userEdges.map((e) => ({ ...e })),
    editedBriefText: input.editedBriefText,
    isBriefManuallyEdited: input.isBriefManuallyEdited,
    timeline: input.timeline.slice(-20),
    dismissedAssumptionIds: [...input.dismissedAssumptionIds],
    negotiationPackages: input.negotiationPackages?.map((p) => ({ ...p })),
    stressConstraints: input.stressConstraints ? { ...input.stressConstraints } : undefined,
    trustNotice: MANIFEST_TRUST_NOTICE,
  };

  const digest = await computeSha256Hex(canonicalStringify(basePayload));
  return {
    ...basePayload,
    integrityDigestSha256: digest,
  };
}

/**
 * Safely validates and previews any imported Handover Capsule file or migrated Workspace Snapshot.
 * Blocks oversized payloads, malformed JSON, schema violations, digest tampering, and credential leaks.
 */
export async function inspectAndValidateCapsuleImport(
  rawJsonText: string
): Promise<CapsuleImportPreview> {
  const emptySummary = {
    sourceCount: 0,
    recordCount: 0,
    confirmedCount: 0,
    exclusionCount: 0,
    acceptanceCount: 0,
    conflictCount: 0,
    timelineCount: 0,
    packageCount: 0,
    redactedSources: false,
  };

  const byteLen = new TextEncoder().encode(rawJsonText).length;
  if (byteLen === 0 || byteLen > MAX_CAPSULE_BYTES) {
    return {
      valid: false,
      schemaVersionDetected: null,
      compatible: false,
      issues: [
        byteLen === 0
          ? "Capsule file is empty."
          : `Capsule exceeds maximum safe size (${MAX_CAPSULE_BYTES.toLocaleString()} bytes).`,
      ],
      warnings: [],
      digestStatus: "not_present",
      summary: emptySummary,
      capsule: null,
    };
  }

  if (SECRET_PATTERN_RX.test(rawJsonText)) {
    return {
      valid: false,
      schemaVersionDetected: null,
      compatible: false,
      issues: [
        "Rejected file containing API credential-like token pattern. Never import files holding secrets.",
      ],
      warnings: [],
      digestStatus: "not_present",
      summary: emptySummary,
      capsule: null,
    };
  }

  let rawObj: unknown;
  try {
    rawObj = JSON.parse(rawJsonText);
  } catch {
    return {
      valid: false,
      schemaVersionDetected: null,
      compatible: false,
      issues: ["Malformed JSON: file could not be parsed."],
      warnings: [],
      digestStatus: "not_present",
      summary: emptySummary,
      capsule: null,
    };
  }

  const detectedVer =
    typeof rawObj === "object" && rawObj !== null && "schemaVersion" in rawObj
      ? String((rawObj as { schemaVersion?: unknown }).schemaVersion)
      : typeof rawObj === "object" && rawObj !== null && "version" in rawObj
      ? `workspace-v${String((rawObj as { version?: unknown }).version)}`
      : null;

  const warnings: string[] = [];
  let capsule: HandoverCapsuleV1 | null = null;
  let digestStatus: CapsuleImportPreview["digestStatus"] = "not_present";

  const v1 = HandoverCapsuleV1Schema.safeParse(rawObj);
  if (v1.success) {
    capsule = v1.data;
    if (capsule.integrityDigestSha256) {
      const { integrityDigestSha256, ...rest } = capsule;
      const recomputed = await computeSha256Hex(canonicalStringify(rest));
      if (recomputed === integrityDigestSha256) {
        digestStatus = "verified";
      } else {
        digestStatus = "mismatch";
        return {
          valid: false,
          schemaVersionDetected: detectedVer,
          compatible: false,
          issues: [
            "Capsule integrity digest mismatch: content was edited after export or corrupted.",
          ],
          warnings,
          digestStatus,
          summary: emptySummary,
          capsule: null,
        };
      }
    } else {
      warnings.push("No SHA-256 digest present in capsule; structural schema verified only.");
    }
  } else {
    // Attempt safe migration from legacy WorkspaceSnapshot v2 / v3 exports
    const migrated = migrateWorkspaceSnapshot(rawObj);
    if (!migrated.success) {
      return {
        valid: false,
        schemaVersionDetected: detectedVer,
        compatible: false,
        issues: v1.error.issues.map(
          (iss) => `Schema error at ${iss.path.join(".") || "root"}: ${iss.message}`
        ),
        warnings: [],
        digestStatus: "not_present",
        summary: emptySummary,
        capsule: null,
      };
    }

    const snap = migrated.data;
    warnings.push(
      `Migrated legacy workspace snapshot (${detectedVer ?? "v2/v3"}) cleanly to briefready-capsule-v1.`
    );
    capsule = {
      schemaVersion: "briefready-capsule-v1",
      projectId: "proj_migrated",
      projectTitle: "Migrated BriefReady Workspace",
      exportedAt: snap.savedAt,
      includeSources: true,
      privacyRedacted: false,
      uiMode: snap.uiMode ?? "guided",
      engineMode: snap.engineMode,
      sources: snap.sources,
      records: ensureUniqueRecordIds(snap.records),
      resolutions: snap.resolutions,
      conflicts: snap.conflicts ?? [],
      acceptanceConditions: snap.acceptanceConditions,
      completedChecklistIds: snap.completedChecklistIds,
      userEdges: snap.userEdges ?? [],
      editedBriefText: snap.editedBriefText,
      isBriefManuallyEdited: snap.isBriefManuallyEdited,
      timeline: snap.timeline ?? [],
      dismissedAssumptionIds: snap.dismissedAssumptionIds ?? [],
      trustNotice: MANIFEST_TRUST_NOTICE,
    };
  }

  capsule.records = ensureUniqueRecordIds(capsule.records);
  if (capsule.privacyRedacted) {
    warnings.push(
      "Source messages in this capsule were exported redacted; quotation highlighting uses redacted markers."
    );
  }

  return {
    valid: true,
    schemaVersionDetected: detectedVer,
    compatible: true,
    issues: [],
    warnings,
    digestStatus,
    summary: {
      sourceCount: capsule.sources.length,
      recordCount: capsule.records.length,
      confirmedCount: capsule.records.filter((r) => r.status === "confirmed" && r.polarity === "required").length,
      exclusionCount: capsule.records.filter((r) => r.polarity === "excluded").length,
      acceptanceCount: capsule.acceptanceConditions.length,
      conflictCount: capsule.conflicts.length,
      timelineCount: capsule.timeline.length,
      packageCount: capsule.negotiationPackages?.length ?? 0,
      redactedSources: capsule.privacyRedacted,
    },
    capsule,
  };
}
