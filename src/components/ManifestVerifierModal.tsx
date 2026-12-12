import { CheckCircle2, Copy, Download, ShieldAlert, ShieldCheck, Upload } from "lucide-react";
import { useState } from "react";
import {
  MANIFEST_TRUST_NOTICE,
  buildEvidenceManifest,
  verifyEvidenceManifest,
} from "../engine/manifest";
import type {
  AcceptanceCondition,
  EvidenceManifestV1,
  ManifestVerificationResult,
  RequirementRecord,
  SourceMessage,
} from "../engine/types";

interface ManifestVerifierModalProps {
  sources: SourceMessage[];
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
  snapshotVersion: number;
  onCopyText: (content: string, label: string) => void;
}

export function ManifestVerifierModal({
  sources,
  records,
  acceptanceConditions,
  snapshotVersion,
  onCopyText,
}: ManifestVerifierModalProps) {
  const [includeSources, setIncludeSources] = useState(true);
  const [generated, setGenerated] = useState<EvidenceManifestV1 | null>(null);
  const [importJson, setImportJson] = useState("");
  const [referenceDigest, setReferenceDigest] = useState("");
  const [verifyResult, setVerifyResult] = useState<ManifestVerificationResult | null>(null);
  const [busy, setBusy] = useState(false);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const m = await buildEvidenceManifest({
        projectId: "proj_briefready",
        snapshotVersion,
        includeSources,
        sources,
        records,
        acceptanceConditions,
      });
      setGenerated(m);
      setImportJson(JSON.stringify(m, null, 2));
      setReferenceDigest(m.manifestDigestSha256);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadManifest = async () => {
    const m =
      generated ??
      (await buildEvidenceManifest({
        projectId: "proj_briefready",
        snapshotVersion,
        includeSources,
        sources,
        records,
        acceptanceConditions,
      }));
    if (!generated) setGenerated(m);
    const blob = new Blob([JSON.stringify(m, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `briefready-manifest-v${m.snapshotVersion}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerify = async () => {
    if (!importJson.trim()) return;
    setBusy(true);
    try {
      const res = await verifyEvidenceManifest(importJson, referenceDigest);
      setVerifyResult(res);
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImportJson(reader.result);
        setVerifyResult(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="studio-panel p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Proof-Carrying Brief & Evidence Manifest (SHA-256)
            </h3>
          </div>
          <p className="text-xs mt-1" style={{ color: "var(--ink-muted)" }}>
            Export canonical evidence proofs linking confirmed requirements, verbatim offsets,
            exclusions, and manual approvals — or verify an imported manifest against a reference digest.
          </p>
        </div>
      </div>

      {/* Explicit Cryptographic Scope & Trust Notice */}
      <div
        className="p-2.5 rounded border text-[11px] leading-relaxed"
        style={{ backgroundColor: "var(--amber-soft)", borderColor: "var(--amber)", color: "var(--ink-secondary)" }}
      >
        <strong style={{ color: "var(--amber)" }}>Trust boundary notice:</strong>{" "}
        {MANIFEST_TRUST_NOTICE}
      </div>

      {/* Export Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: "var(--rule)" }}>
        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={includeSources}
            onChange={(e) => {
              setIncludeSources(e.target.checked);
              setGenerated(null);
            }}
            className="w-3.5 h-3.5"
          />
          <span>Include raw client source messages (uncheck to redact before sharing)</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleGenerate}
            className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary interactive-chip"
          >
            {busy ? "Computing SHA-256..." : "Generate Proof Manifest"}
          </button>
          <button
            type="button"
            onClick={handleDownloadManifest}
            className="px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 interactive-chip"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .manifest.json</span>
          </button>
        </div>
      </div>

      {generated && (
        <div
          className="p-3 rounded border space-y-2 text-xs"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--teal)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-code font-semibold" style={{ color: "var(--teal)" }}>
              Canonical SHA-256 Digest
            </span>
            <button
              type="button"
              onClick={() => onCopyText(generated.manifestDigestSha256, "Manifest SHA-256 digest")}
              className="px-2 py-0.5 rounded border text-[11px] flex items-center gap-1"
              style={{ borderColor: "var(--rule)" }}
            >
              <Copy className="w-3 h-3" />
              <span>Copy digest</span>
            </button>
          </div>
          <code className="block font-mono-code text-[11px] break-all" style={{ color: "var(--ink)" }}>
            {generated.manifestDigestSha256}
          </code>
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {generated.confirmedRequirements.length} confirmed &bull;{" "}
            {generated.explicitExclusions.length} excluded &bull;{" "}
            {generated.manualApprovals.length} manual/builder entries &bull; Sources{" "}
            {generated.includeSources ? "included" : "redacted"}
          </div>
        </div>
      )}

      {/* Import & Integrity Verification */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold">Verify Exported Manifest</span>
          <label
            className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1 cursor-pointer interactive-chip"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <Upload className="w-3 h-3" />
            <span>Load .manifest.json</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        <input
          type="text"
          value={referenceDigest}
          onChange={(e) => setReferenceDigest(e.target.value)}
          placeholder="Optional trusted reference SHA-256 digest (64 hex chars)..."
          aria-label="Trusted reference SHA-256 digest"
          className="w-full px-3 py-1.5 rounded border text-xs font-mono-code"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
        />

        <textarea
          rows={5}
          value={importJson}
          onChange={(e) => {
            setImportJson(e.target.value);
            setVerifyResult(null);
          }}
          placeholder="Paste manifest JSON here to check canonical hash, evidence offsets, and schema integrity..."
          aria-label="Manifest JSON to verify"
          className="w-full p-2.5 rounded border text-xs font-mono-code"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
        />

        <button
          type="button"
          disabled={!importJson.trim() || busy}
          onClick={handleVerify}
          className="px-3 py-1.5 rounded border text-xs font-semibold interactive-chip disabled:opacity-50"
          style={{
            borderColor: "var(--teal)",
            backgroundColor: "var(--teal-soft)",
            color: "var(--teal)",
          }}
        >
          Verify Manifest Integrity
        </button>

        {verifyResult && (
          <div
            className="p-3 rounded border space-y-1.5 text-xs"
            style={{
              backgroundColor: verifyResult.valid ? "var(--teal-soft)" : "var(--vermilion-soft)",
              borderColor: verifyResult.valid ? "var(--teal)" : "var(--vermilion)",
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {verifyResult.valid ? (
                <CheckCircle2 className="w-4 h-4" style={{ color: "var(--teal)" }} />
              ) : (
                <ShieldAlert className="w-4 h-4" style={{ color: "var(--vermilion)" }} />
              )}
              <span>{verifyResult.summary}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-code pt-1">
              <div>Schema: {verifyResult.schemaValid ? "PASS" : "FAIL"}</div>
              <div>Payload Hash: {verifyResult.digestMatchesEmbedded ? "PASS" : "FAIL"}</div>
              <div>
                Ref Digest:{" "}
                {verifyResult.digestMatchesReference === null
                  ? "N/A"
                  : verifyResult.digestMatchesReference
                  ? "MATCH"
                  : "MISMATCH"}
              </div>
              <div>Offsets: {verifyResult.evidenceOffsetsValid ? "PASS" : "FAIL"}</div>
            </div>
            {verifyResult.issues.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {verifyResult.issues.map((issue, idx) => (
                  <li key={idx}>{issue}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
