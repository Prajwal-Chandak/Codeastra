import { AlertTriangle, CheckCircle2, FileCheck2, GitBranch, Shield } from "lucide-react";
import type { AcceptanceCondition, RequirementRecord } from "../engine/types";

interface EvidencePassportPanelProps {
  record: RequirementRecord;
  acceptanceConditions: AcceptanceCondition[];
  compact?: boolean;
}

const METHOD_LABELS: Record<string, string> = {
  deterministic_gate: "Deterministic Verbatim Gate",
  evidence_recovery: "7-Step Evidence Recovery",
  hybrid_semantic: "Hybrid Semantic Verification",
  reply_patch: "Client Reply Patch",
  human_edit: "Human Modification",
  builder_proposal: "Builder Proposal",
};

export function EvidencePassportPanel({
  record,
  acceptanceConditions,
  compact = false,
}: EvidencePassportPanelProps) {
  const linkedDod = acceptanceConditions.filter((ac) => ac.requirementId === record.id);
  const methodLabel =
    METHOD_LABELS[record.verification_method ?? "deterministic_gate"] ??
    "Deterministic Gate";

  return (
    <div
      className={`rounded border space-y-2.5 text-xs ${compact ? "p-2.5" : "p-3"}`}
      style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
      aria-label={`Evidence Passport for ${record.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono-code text-[11px] font-semibold">
          <Shield className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <span>Evidence Passport</span>
          <span style={{ color: "var(--ink-muted)" }}>&bull; {record.id}</span>
        </div>
        <span
          className="px-1.5 py-0.5 rounded border text-[10px] font-mono-code"
          style={{
            borderColor: record.verified ? "var(--teal)" : "var(--amber)",
            color: record.verified ? "var(--teal)" : "var(--amber)",
          }}
        >
          {methodLabel}
        </span>
      </div>

      {/* Plain-English Verification Summary */}
      <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
        {record.verification_explanation ??
          (record.source_quote
            ? `Anchored in ${record.source_id ?? "src_orig"} [${record.offsets?.[0] ?? 0}..${record.offsets?.[1] ?? 0}].`
            : "No direct quotation (missing or proposed requirement).")}
      </p>

      {/* Source Provenance & Offsets */}
      <div
        className="p-2 rounded border space-y-1 text-[11px]"
        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-code" style={{ color: "var(--ink-muted)" }}>
          <span>Source: {record.source_id ?? "src_orig"}</span>
          <span>
            Offsets: {record.offsets ? `[${record.offsets[0]}..${record.offsets[1]}]` : "none"}
          </span>
        </div>
        {record.source_quote && (
          <div className="font-serif-paper italic" style={{ color: "var(--ink)" }}>
            "{record.source_quote}"
          </div>
        )}
        {record.condition_text && (
          <div className="pt-1 border-t font-mono-code text-[11px]" style={{ borderColor: "var(--rule)", color: "var(--amber)" }}>
            Condition / Scope: {record.condition_text}
          </div>
        )}
        {record.reply_quote && (
          <div className="pt-1 border-t font-mono-code" style={{ borderColor: "var(--rule)", color: "var(--teal)" }}>
            Follow-up ({record.reply_source_id}): "{record.reply_quote}"
          </div>
        )}
      </div>

      {/* Contradiction / Supersession Status */}
      {(record.superseded_by || record.supersedes || record.flags?.includes("CONTRADICTION")) && (
        <div
          className="p-2 rounded border text-[11px] flex items-start gap-1.5"
          style={{
            backgroundColor: "var(--vermilion-soft)",
            borderColor: "var(--vermilion)",
            color: "var(--vermilion)",
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            {record.superseded_by && <div>Superseded by: {record.superseded_by}</div>}
            {record.supersedes && <div>Supersedes prior claim: {record.supersedes}</div>}
            {record.flags?.includes("CONTRADICTION") && (
              <div>Flagged contradiction across client statements — requires review.</div>
            )}
          </div>
        </div>
      )}

      {/* Human Approval & Acceptance Links */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          Approval: {record.approval_state ?? "unreviewed"}
        </span>
        <span className="inline-flex items-center gap-1">
          <FileCheck2 className="w-3 h-3" />
          Acceptance: {linkedDod.length} condition(s)
        </span>
        {record.dependencies.length > 0 && (
          <span className="inline-flex items-center gap-1">
            <GitBranch className="w-3 h-3" />
            Deps: {record.dependencies.length}
          </span>
        )}
      </div>
    </div>
  );
}
