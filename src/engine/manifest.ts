import { isEligibleForConfirmedBrief } from "./compile.ts";
import { EvidenceManifestSchema } from "./schema.ts";
import type {
  AcceptanceCondition,
  EvidenceManifestPayload,
  EvidenceManifestV1,
  ManifestVerificationResult,
  RequirementRecord,
  SourceMessage,
} from "./types.ts";

/**
 * Deterministic canonical JSON serialization: recursively sorts object keys
 * while preserving array order so SHA-256 digests are completely reproducible.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(",")}}`;
}

/**
 * Computes lowercase 64-char hex SHA-256 digest using standard Web Crypto (`crypto.subtle`).
 */
export async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const MANIFEST_TRUST_NOTICE =
  "SHA-256 integrity detects accidental or unauthorized edits to this manifest relative to a trusted reference digest. " +
  "It is NOT proof of legal client approval, human authorship, semantic correctness, or cryptographic signing — " +
  "an attacker who replaces both the manifest and its reference digest cannot be detected by hashing alone.";

export async function buildEvidenceManifest(input: {
  projectId: string;
  snapshotVersion: number;
  includeSources: boolean;
  sources: SourceMessage[];
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
}): Promise<EvidenceManifestV1> {
  const dodByReqId = new Map<string, string[]>();
  for (const ac of input.acceptanceConditions) {
    const arr = dodByReqId.get(ac.requirementId) ?? [];
    arr.push(ac.id);
    dodByReqId.set(ac.requirementId, arr);
  }

  const normalizedSources = input.sources.map((s) => ({
    id: s.id,
    kind: s.kind,
    label: s.label,
    text: input.includeSources
      ? s.text
      : "[REDACTED — exported without raw client message consent]",
    redacted: !input.includeSources,
  }));

  const confirmedRequirements = input.records
    .filter((r) => r.polarity !== "excluded" && isEligibleForConfirmedBrief(r))
    .map((r) => ({
      id: r.id,
      category: r.category,
      statement: r.statement,
      sourceId: r.source_id ?? "src_orig",
      quote: r.source_quote,
      offsets: r.offsets,
      replySourceId: r.reply_source_id ?? null,
      replyQuote: r.reply_quote ?? null,
      replyOffsets: r.reply_offsets ?? null,
      verificationMethod: r.verification_method ?? ("deterministic_gate" as const),
      verificationExplanation:
        r.verification_explanation ??
        "Verified against exact verbatim quote offsets and conservative semantic checks.",
      approvalState: r.approval_state ?? ("client_confirmed" as const),
      acceptanceIds: dodByReqId.get(r.id) ?? [],
    }));

  const explicitExclusions = input.records
    .filter((r) => r.polarity === "excluded" && isEligibleForConfirmedBrief(r))
    .map((r) => ({
      id: r.id,
      category: r.category,
      statement: r.statement,
      quote: r.source_quote,
      offsets: r.offsets,
    }));

  const unclearOrPending = input.records
    .filter(
      (r) =>
        r.status !== "confirmed" ||
        !isEligibleForConfirmedBrief(r)
    )
    .map((r) => ({
      id: r.id,
      category: r.category,
      statement: r.statement,
      status: r.status,
      approvalState: r.approval_state ?? ("unreviewed" as const),
      flags: r.flags ?? [],
    }));

  const manualApprovals = input.records
    .filter(
      (r) =>
        r.provenance === "builder_proposed" ||
        r.approval_state === "builder_approved" ||
        Boolean(r.user_edited)
    )
    .map((r) => ({
      id: r.id,
      statement: r.statement,
      approvalState: r.approval_state ?? ("unreviewed" as const),
      provenance: r.provenance,
    }));

  const revisionHistory = input.records.map((r) => ({
    requirementId: r.id,
    versions: r.edit_history ?? [],
  }));

  const acceptanceConditions = input.acceptanceConditions.map((ac) => ({
    id: ac.id,
    requirementId: ac.requirementId,
    status: ac.status,
    given: ac.given,
    when: ac.when,
    then: ac.then,
  }));

  const payload: EvidenceManifestPayload = {
    schemaVersion: "briefready-manifest-v1",
    projectId: input.projectId,
    snapshotVersion: Math.max(1, input.snapshotVersion),
    generatedAt: new Date().toISOString(),
    includeSources: input.includeSources,
    sources: normalizedSources,
    confirmedRequirements,
    explicitExclusions,
    unclearOrPending,
    manualApprovals,
    revisionHistory,
    acceptanceConditions,
    trustNotice: MANIFEST_TRUST_NOTICE,
  };

  const digest = await computeSha256Hex(canonicalStringify(payload));
  return {
    ...payload,
    manifestDigestSha256: digest,
  };
}

/**
 * Verifies an imported Proof-Carrying Brief manifest JSON string:
 * 1) Strict Zod schema validation
 * 2) Recomputed canonical SHA-256 digest vs embedded digest
 * 3) Optional comparison against a trusted external reference digest
 * 4) Source quote & offset consistency check when raw sources are included
 */
export async function verifyEvidenceManifest(
  rawJsonText: string,
  expectedReferenceDigest?: string
): Promise<ManifestVerificationResult> {
  const cleanRef = expectedReferenceDigest?.trim().toLowerCase() || null;

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJsonText);
  } catch {
    return {
      valid: false,
      schemaValid: false,
      digestMatchesEmbedded: false,
      digestMatchesReference: cleanRef ? false : null,
      evidenceOffsetsValid: false,
      computedDigestSha256: null,
      embeddedDigestSha256: null,
      issues: ["Malformed JSON: manifest file could not be parsed."],
      summary: "Manifest verification failed (invalid JSON).",
    };
  }

  const parsed = EvidenceManifestSchema.safeParse(parsedRaw);
  if (!parsed.success) {
    return {
      valid: false,
      schemaValid: false,
      digestMatchesEmbedded: false,
      digestMatchesReference: cleanRef ? false : null,
      evidenceOffsetsValid: false,
      computedDigestSha256: null,
      embeddedDigestSha256: null,
      issues: parsed.error.issues.map(
        (i) => `Schema error at ${i.path.join(".") || "root"}: ${i.message}`
      ),
      summary: "Manifest verification failed (schema validation rejected).",
    };
  }

  const manifest = parsed.data;
  const { manifestDigestSha256, ...payloadWithoutDigest } = manifest;
  const recomputed = await computeSha256Hex(canonicalStringify(payloadWithoutDigest));

  const issues: string[] = [];
  const digestMatchesEmbedded = recomputed === manifestDigestSha256;
  if (!digestMatchesEmbedded) {
    issues.push(
      `Content mismatch: recomputed SHA-256 (${recomputed.slice(0, 12)}...) differs from embedded digest (${manifestDigestSha256.slice(0, 12)}...).`
    );
  }

  let digestMatchesReference: boolean | null = null;
  if (cleanRef) {
    digestMatchesReference = recomputed === cleanRef && manifestDigestSha256 === cleanRef;
    if (!digestMatchesReference) {
      issues.push(
        `Reference digest mismatch: trusted reference digest (${cleanRef.slice(0, 12)}...) does not match recomputed digest (${recomputed.slice(0, 12)}...).`
      );
    }
  }

  let evidenceOffsetsValid = true;
  if (manifest.includeSources) {
    const srcById = new Map(manifest.sources.map((s) => [s.id, s]));
    for (const req of manifest.confirmedRequirements) {
      if (req.replySourceId && req.replyQuote && req.replyOffsets) {
        const rep = srcById.get(req.replySourceId);
        const [rs, re] = req.replyOffsets;
        if (!rep || rep.text.slice(rs, re) !== req.replyQuote) {
          evidenceOffsetsValid = false;
          issues.push(
            `Reply offset mismatch on ${req.id}: quote "${req.replyQuote}" does not match ${req.replySourceId}[${rs}..${re}].`
          );
        }
      } else if (req.quote && req.offsets) {
        const src = srcById.get(req.sourceId);
        const [s, e] = req.offsets;
        if (!src || src.text.slice(s, e) !== req.quote) {
          evidenceOffsetsValid = false;
          issues.push(
            `Source offset mismatch on ${req.id}: quote "${req.quote}" does not match ${req.sourceId}[${s}..${e}].`
          );
        }
      }
    }
  }

  const valid =
    digestMatchesEmbedded &&
    evidenceOffsetsValid &&
    (digestMatchesReference === null || digestMatchesReference);

  return {
    valid,
    schemaValid: true,
    digestMatchesEmbedded,
    digestMatchesReference,
    evidenceOffsetsValid,
    computedDigestSha256: recomputed,
    embeddedDigestSha256: manifestDigestSha256,
    issues,
    summary: valid
      ? cleanRef
        ? "Manifest intact: schema, source offsets, and SHA-256 digest match trusted reference."
        : "Manifest internally consistent: schema, offsets, and embedded SHA-256 match (supply a trusted reference digest to guard against full replacement)."
      : `Verification failed (${issues.length} issue${issues.length === 1 ? "" : "s"}).`,
  };
}
