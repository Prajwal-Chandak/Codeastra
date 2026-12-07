import {
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  PauseCircle,
  PlusCircle,
  ScanSearch,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
import type {
  AmbiguityCandidate,
  QuarantinedRecord,
  RecordStatus,
  RequirementRecord,
  SilentAssumption,
} from "../engine/types";
import { StatusStamp, type StampKind } from "./StatusStamp";

interface EvidenceTabProps {
  records: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  ambiguities?: AmbiguityCandidate[];
  assumptions: SilentAssumption[];
  readOnly: boolean;
  selectedRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onConfirmRecord: (id: string) => void;
  onHoldRecord: (id: string) => void;
  onEditRecord: (id: string, newStatement: string) => void;
  onDismissAssumption: (id: string) => void;
  onQueueAssumptionQuestion: (assumption: SilentAssumption) => void;
}

type FilterOption = "all" | "confirmed" | "unclear" | "missing" | "excluded";

function getStampKind(rec: RequirementRecord): StampKind {
  if (rec.polarity === "excluded") return "EXCLUDED";
  if (rec.status === "confirmed") return "CONFIRMED";
  if (rec.status === "missing") return "MISSING";
  return "UNCLEAR";
}

function explainReceipt(rec: RequirementRecord): string {
  if (rec.status === "missing") return "No client quote exists; missing decision flagged.";
  if (rec.stale_evidence) return "Original quote invalidated after user edit; re-verification needed.";
  if (rec.flags?.includes("CONTRADICTION")) return "Conflicting requirements detected; held for client clarity.";
  if (rec.polarity === "excluded") return "Negation guard verified client exclusion.";
  if (rec.polarity === "tentative") return "Tentative modality prevents confirmed MVP scope.";
  if (rec.offsets) {
    return `Exact substring verified in ${rec.source_id ?? "src_orig"} [${rec.offsets[0]}..${rec.offsets[1]}] (${rec.semantic_support ?? "verified"}).`;
  }
  if (rec.reply_offsets) {
    return `Verified in follow-up reply ${rec.reply_source_id ?? "src_reply"} [${rec.reply_offsets[0]}..${rec.reply_offsets[1]}].`;
  }
  return "Unverified builder-proposed item.";
}

export function EvidenceTab({
  records,
  quarantined,
  ambiguities = [],
  assumptions,
  readOnly,
  selectedRecordId,
  onSelectRecord,
  onConfirmRecord,
  onHoldRecord,
  onEditRecord,
  onDismissAssumption,
  onQueueAssumptionQuestion,
}: EvidenceTabProps) {
  const [filter, setFilter] = useState<FilterOption>("all");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftStatement, setDraftStatement] = useState("");
  const [expandedReceipts, setExpandedReceipts] = useState<Record<string, boolean>>({});

  const filteredRecords = records.filter((r) => {
    const matchesFilter =
      filter === "all"
        ? true
        : filter === "excluded"
        ? r.polarity === "excluded"
        : r.status === (filter as RecordStatus) && r.polarity !== "excluded";
    const matchesSearch =
      !search.trim() ||
      r.statement.toLowerCase().includes(search.toLowerCase()) ||
      (r.source_quote ?? "").toLowerCase().includes(search.toLowerCase()) ||
      r.category.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    if (filteredRecords.length === 0) return;
    const tag = (document.activeElement?.tagName ?? "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    e.preventDefault();
    const curIdx = filteredRecords.findIndex((r) => r.id === selectedRecordId);
    const nextIdx =
      e.key === "ArrowDown"
        ? (curIdx + 1) % filteredRecords.length
        : (curIdx - 1 + filteredRecords.length) % filteredRecords.length;
    onSelectRecord(filteredRecords[nextIdx].id);
  };

  const visibleAssumptions = assumptions.filter((a) => a.status !== "dismissed");

  return (
    <div className="space-y-5 animate-fade-up" onKeyDown={handleListKeyDown}>
      {/* Filter & Search Bar */}
      <div className="studio-panel p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
            style={{ color: "var(--ink-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter claims, categories, or quotes... (↑/↓ rows)"
            aria-label="Filter evidence requirements"
            className="w-full pl-8 pr-2.5 py-1.5 rounded border text-xs"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule)",
              color: "var(--ink)",
            }}
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {(["all", "confirmed", "unclear", "missing", "excluded"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className="px-2.5 py-1 rounded text-[11px] font-medium capitalize border"
              style={{
                backgroundColor: filter === opt ? "var(--ink)" : "var(--paper-bg)",
                color: filter === opt ? "var(--desk-bg)" : "var(--ink-secondary)",
                borderColor: filter === opt ? "var(--ink)" : "var(--rule)",
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Ambiguity Radar Inline Strip */}
      {ambiguities.length > 0 && (
        <div
          className="px-3.5 py-2.5 rounded border flex flex-wrap items-center gap-1.5 text-xs"
          style={{ borderColor: "var(--amber)", backgroundColor: "var(--amber-soft)" }}
        >
          <span className="font-mono-code text-[11px] font-bold uppercase mr-1" style={{ color: "var(--amber)" }}>
            Ambiguity cues ({ambiguities.length}):
          </span>
          {ambiguities.slice(0, 8).map((a, i) => (
            <span
              key={`${a.phrase}_${i}`}
              className="px-2 py-0.5 rounded border text-[11px]"
              style={{
                backgroundColor: "var(--paper-elevated)",
                borderColor: "var(--rule)",
                color: "var(--ink-secondary)",
              }}
              title={a.reason}
            >
              &ldquo;{a.phrase}&rdquo;
            </span>
          ))}
        </div>
      )}

      {/* Clean Structured Document Rows (Hairline Divided) */}
      <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
        {filteredRecords.length === 0 ? (
          <div className="p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
            No requirement rows match the active filter.
          </div>
        ) : (
          filteredRecords.map((rec) => {
            const isSelected = rec.id === selectedRecordId;
            const isEditing = editingId === rec.id;
            const isExpanded = Boolean(expandedReceipts[rec.id]);
            const canClientConfirm =
              rec.provenance !== "builder_proposed" &&
              !rec.user_edited &&
              rec.evidence_valid !== false &&
              !rec.stale_evidence &&
              Boolean(rec.offsets);

            return (
              <div
                key={rec.id}
                id={`audit-card-${rec.id}`}
                tabIndex={0}
                onClick={() => onSelectRecord(rec.id)}
                className="p-3.5 cursor-pointer studio-row transition-colors"
                style={{
                  backgroundColor: isSelected ? "var(--paper-subtle)" : "transparent",
                  borderLeft: isSelected ? "3px solid var(--teal)" : "3px solid transparent",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusStamp kind={getStampKind(rec)} compact />
                    <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                      {rec.category}
                    </span>
                    {rec.tags?.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] font-mono-code px-1.5 py-0.2 rounded border"
                        style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                    {rec.offsets
                      ? `@${rec.offsets[0]}..${rec.offsets[1]}`
                      : rec.reply_offsets
                      ? `${rec.reply_source_id ?? "reply"} @${rec.reply_offsets[0]}..${rec.reply_offsets[1]}`
                      : "no quote"}
                  </span>
                </div>

                {isEditing ? (
                  <div
                    className="flex flex-col sm:flex-row gap-2 my-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={draftStatement}
                      onChange={(e) => setDraftStatement(e.target.value)}
                      aria-label="Edit requirement statement"
                      className="flex-1 px-2.5 py-1.5 rounded border text-xs"
                      style={{
                        backgroundColor: "var(--paper-bg)",
                        borderColor: "var(--rule-strong)",
                        color: "var(--ink)",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (draftStatement.trim()) {
                          onEditRecord(rec.id, draftStatement.trim());
                        }
                        setEditingId(null);
                      }}
                      className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary"
                    >
                      Save edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded text-xs border"
                      style={{ borderColor: "var(--rule-strong)" }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="text-sm font-medium" style={{ color: "var(--ink)" }}>
                    {rec.statement}
                  </div>
                )}

                {rec.source_quote && (
                  <div
                    className="mt-1 text-xs font-serif-paper italic"
                    style={{
                      color: rec.stale_evidence ? "var(--vermilion)" : "var(--ink-secondary)",
                    }}
                  >
                    &ldquo;{rec.source_quote}&rdquo;
                    {rec.stale_evidence ? " (stale — invalidated after edit)" : ""}
                  </div>
                )}

                {rec.reply_quote && (
                  <div className="mt-0.5 text-xs font-serif-paper italic" style={{ color: "var(--teal)" }}>
                    Reply ({rec.reply_source_id ?? "src_reply"}): &ldquo;{rec.reply_quote}&rdquo;
                  </div>
                )}

                <div
                  className="mt-2 flex flex-wrap items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {!readOnly ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onConfirmRecord(rec.id)}
                        className="px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1 interactive-chip"
                        style={{
                          borderColor: "var(--teal)",
                          color: "var(--teal)",
                          backgroundColor: "var(--teal-soft)",
                        }}
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>{canClientConfirm ? "Confirm" : "Builder Approve [Awaiting Client]"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(rec.id);
                          setDraftStatement(rec.statement);
                        }}
                        className="px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1 interactive-chip"
                        style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
                      >
                        <Edit3 className="w-3 h-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onHoldRecord(rec.id)}
                        className="px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1 interactive-chip"
                        style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
                      >
                        <PauseCircle className="w-3 h-3" aria-hidden="true" />
                        <span>Hold</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                      Read-only snapshot view
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedReceipts((prev) => ({ ...prev, [rec.id]: !prev[rec.id] }))
                    }
                    className="px-2 py-1 rounded text-[11px] font-mono-code flex items-center gap-1"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <span>Receipt</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                {isExpanded && (
                  <div
                    className="mt-2 p-2.5 rounded border text-[11px] font-mono-code animate-fade-in"
                    style={{
                      backgroundColor: "var(--paper-bg)",
                      borderColor: "var(--rule)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    {explainReceipt(rec)}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Silent Assumption Detector */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ScanSearch className="w-4 h-4" style={{ color: "var(--amber)" }} aria-hidden="true" />
            <div>
              <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
                Silent Assumption Detector ({visibleAssumptions.length} active)
              </h3>
              <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                Unstated implementation expectations detected from context — isolated from Confirmed Scope.
              </p>
            </div>
          </div>
        </div>

        {visibleAssumptions.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
            No unstated silent assumptions currently flagged for this request.
          </p>
        ) : (
          <div className="divide-y border rounded" style={{ borderColor: "var(--rule)" }}>
            {visibleAssumptions.map((assump) => (
              <div key={assump.id} className="p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color: "var(--ink)" }}>
                    {assump.title}
                  </span>
                  <span
                    className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border uppercase"
                    style={{
                      borderColor:
                        assump.status === "queued" ? "var(--teal)" : "var(--amber)",
                      color: assump.status === "queued" ? "var(--teal)" : "var(--amber)",
                    }}
                  >
                    {assump.status === "queued" ? "Queued Question" : "Unverified Assumption"}
                  </span>
                </div>

                <p style={{ color: "var(--ink-secondary)" }}>{assump.whyArises}</p>
                <div className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  Evidence: {assump.evidenceNote}
                  {assump.relatedDecisionId ? ` • Decision: ${assump.relatedDecisionId}` : ""}
                </div>

                {!readOnly && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {assump.status === "active" && (
                      <button
                        type="button"
                        onClick={() => onQueueAssumptionQuestion(assump)}
                        className="px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 interactive-chip"
                        style={{
                          borderColor: "var(--teal)",
                          color: "var(--teal)",
                          backgroundColor: "var(--teal-soft)",
                        }}
                      >
                        <PlusCircle className="w-3 h-3" />
                        <span>Convert to clarification</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismissAssumption(assump.id)}
                      className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1 interactive-chip"
                      style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
                    >
                      <X className="w-3 h-3" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quarantined Claims Note */}
      {quarantined.length > 0 && (
        <div
          className="p-3 rounded border text-xs flex items-center justify-between gap-2"
          style={{
            backgroundColor: "var(--vermilion-soft)",
            borderColor: "var(--vermilion)",
            color: "var(--vermilion)",
          }}
        >
          <span>
            <strong>{quarantined.length} claim(s)</strong> were blocked by Evidence Gates and excluded from scope. Inspect details in Reliability Lab or right Inspector.
          </span>
        </div>
      )}
    </div>
  );
}
