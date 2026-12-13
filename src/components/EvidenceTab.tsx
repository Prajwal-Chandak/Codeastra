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
import type { ConflictResolutionAction } from "../engine/contradictions";
import type {
  AcceptanceCondition,
  AmbiguityCandidate,
  CrossMessageConflict,
  QuarantinedRecord,
  RecordStatus,
  RequirementRecord,
  SilentAssumption,
  SourceCoverageAudit,
} from "../engine/types";
import { ConflictResolutionPanel } from "./ConflictResolutionPanel";
import { EvidencePassportPanel } from "./EvidencePassportPanel";
import { StatusStamp, type StampKind } from "./StatusStamp";
import { friendlyCategoryLabel } from "../utils/plainEnglish";

interface EvidenceTabProps {
  uiMode?: "guided" | "expert";
  records: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  sourceCoverage?: SourceCoverageAudit;
  acceptanceConditions: AcceptanceCondition[];
  conflicts: CrossMessageConflict[];
  onResolveConflict: (conflictId: string, action: ConflictResolutionAction) => void;
  followUpDraft: string;
  onChangeFollowUpDraft: (val: string) => void;
  onAnalyzeFollowUp: () => void;
  ambiguities?: AmbiguityCandidate[];
  assumptions: SilentAssumption[];
  readOnly: boolean;
  selectedRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onConfirmRecord: (id: string) => void;
  onBulkConfirmVerified?: (ids: string[]) => void;
  onCaptureUnprocessedClause?: (clauseText: string) => void;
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

export function EvidenceTab({
  uiMode = "guided",
  records,
  quarantined,
  sourceCoverage,
  acceptanceConditions,
  conflicts,
  onResolveConflict,
  followUpDraft,
  onChangeFollowUpDraft,
  onAnalyzeFollowUp,
  ambiguities = [],
  assumptions,
  readOnly,
  selectedRecordId,
  onSelectRecord,
  onConfirmRecord,
  onBulkConfirmVerified,
  onCaptureUnprocessedClause,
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
  const [showFollowUpInput, setShowFollowUpInput] = useState(conflicts.length > 0);
  const [compactDensity, setCompactDensity] = useState(false);
  const [groupByCategory, setGroupByCategory] = useState(true);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const isGuided = uiMode === "guided";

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

  const groupedByCategory = useMemoFallbackGroup(filteredRecords);

  function useMemoFallbackGroup(items: RequirementRecord[]) {
    const order = new Map<string, RequirementRecord[]>();
    for (const r of items) {
      const arr = order.get(r.category) ?? [];
      arr.push(r);
      order.set(r.category, arr);
    }
    return Array.from(order.entries());
  }

  const renderRequirementRow = (rec: RequirementRecord) => {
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
        className={`${compactDensity ? "p-2.5" : "p-4"} cursor-pointer studio-row transition-all`}
        style={{
          backgroundColor: isSelected ? "var(--paper-subtle)" : "transparent",
          borderLeft: isSelected ? "3px solid var(--teal)" : "3px solid transparent",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusStamp kind={getStampKind(rec)} compact />
            {rec.superseded_by && (
              <span
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded border"
                style={{ borderColor: "var(--rule-strong)", color: "var(--ink-muted)" }}
              >
                Superseded
              </span>
            )}
            {rec.polarity === "tentative" && !rec.superseded_by && (
              <span
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded border"
                style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
              >
                Optional / Deferred
              </span>
            )}
            <span className="text-xs font-medium" style={{ color: "var(--ink-muted)" }}>
              {isGuided ? friendlyCategoryLabel(rec.category) : rec.category}
            </span>
            {isSelected && (rec.offsets || rec.reply_offsets) && (
              <span
                className="text-[10px] font-medium px-2 py-0.5 rounded border animate-fade-in"
                style={{
                  borderColor: "var(--teal)",
                  backgroundColor: "var(--teal-soft)",
                  color: "var(--teal)",
                }}
              >
                Highlighted in source
              </span>
            )}
            {(!isGuided || isExpanded) &&
              rec.tags?.map((t) => (
                <span
                  key={t}
                  className="text-[10px] font-mono-code px-1.5 py-0.2 rounded border"
                  style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
                >
                  {t}
                </span>
              ))}
          </div>

          {(!isGuided || isExpanded) && (
            <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
              {rec.offsets
                ? `@${rec.offsets[0]}..${rec.offsets[1]}`
                : rec.reply_offsets
                ? `${rec.reply_source_id ?? "reply"} @${rec.reply_offsets[0]}..${rec.reply_offsets[1]}`
                : "no quote"}
            </span>
          )}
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
          <div className="text-sm font-medium leading-relaxed" style={{ color: "var(--ink)" }}>
            {rec.statement}
          </div>
        )}

        {rec.source_quote && (
          <div
            className="mt-1 text-xs font-serif-paper italic leading-relaxed"
            style={{
              color: rec.stale_evidence ? "var(--vermilion)" : "var(--ink-secondary)",
            }}
          >
            &ldquo;{rec.source_quote}&rdquo;
            {rec.stale_evidence ? " (stale — invalidated after edit)" : ""}
          </div>
        )}

        {rec.reply_quote && (
          <div className="mt-0.5 text-xs font-serif-paper italic leading-relaxed" style={{ color: "var(--teal)" }}>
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
            <span>{isGuided ? (isExpanded ? "Hide Details" : "Details") : "Receipt"}</span>
            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        <div className="collapsible-body" data-open={isExpanded}>
          <div className="collapsible-inner" onClick={(e) => e.stopPropagation()}>
            {isExpanded && (
              <div className="mt-2.5">
                <EvidencePassportPanel
                  record={rec}
                  acceptanceConditions={acceptanceConditions}
                  compact
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-up" onKeyDown={handleListKeyDown}>
      {/* Cross-Message Conflicts Banner & Resolution UI */}
      <ConflictResolutionPanel
        conflicts={conflicts}
        readOnly={readOnly}
        onResolveConflict={onResolveConflict}
      />

      {/* Follow-Up Client Message Contradiction Checker */}
      {!readOnly && (
        <div className="studio-panel p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-xs font-semibold ${isGuided ? "" : "font-mono-code"}`}
              style={{ color: "var(--ink-secondary)" }}
            >
              {isGuided ? "Compare a Client Follow-Up Message" : "Multi-Message Continuity Check"}
            </span>
            <button
              type="button"
              onClick={() => setShowFollowUpInput((v) => !v)}
              className="text-[11px] font-mono-code hover:underline"
              style={{ color: "var(--teal)" }}
            >
              {showFollowUpInput ? "Hide follow-up box" : "+ Check follow-up client message"}
            </button>
          </div>
          {showFollowUpInput && (
            <div className="space-y-2 pt-1">
              <textarea
                rows={2}
                value={followUpDraft}
                onChange={(e) => onChangeFollowUpDraft(e.target.value)}
                placeholder='Paste a later WhatsApp/email reply (e.g., "Actually we now want UPI payments on checkout.")...'
                aria-label="Follow-up client message"
                className="w-full p-2 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
              />
              <button
                type="button"
                disabled={!followUpDraft.trim()}
                onClick={onAnalyzeFollowUp}
                className="px-3 py-1 rounded border text-xs font-semibold interactive-chip disabled:opacity-45"
                style={{ borderColor: "var(--teal)", backgroundColor: "var(--teal-soft)", color: "var(--teal)" }}
              >
                Scan Follow-Up for Contradictions
              </button>
            </div>
          )}
        </div>
      )}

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

        <div className="flex flex-wrap items-center gap-1">
          {(["all", "confirmed", "unclear", "missing", "excluded"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className="px-2.5 py-1 rounded text-[11px] font-medium capitalize border interactive-chip"
              style={{
                backgroundColor: filter === opt ? "var(--ink)" : "var(--paper-bg)",
                color: filter === opt ? "var(--desk-bg)" : "var(--ink-secondary)",
                borderColor: filter === opt ? "var(--ink)" : "var(--rule)",
              }}
            >
              {opt}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCompactDensity((d) => !d)}
            className="px-2 py-1 rounded text-[11px] font-medium border interactive-chip ml-1"
            style={{
              borderColor: compactDensity ? "var(--teal)" : "var(--rule)",
              color: compactDensity ? "var(--teal)" : "var(--ink-muted)",
              backgroundColor: "var(--paper-bg)",
            }}
            title="Switch between comfortable reading cards and compact rows"
          >
            {compactDensity ? "Compact" : "Comfortable"}
          </button>
          {filteredRecords.length > 5 && (
            <button
              type="button"
              onClick={() => setGroupByCategory((g) => !g)}
              className="px-2 py-1 rounded text-[11px] font-medium border interactive-chip"
              style={{
                borderColor: groupByCategory ? "var(--teal)" : "var(--rule)",
                color: groupByCategory ? "var(--teal)" : "var(--ink-muted)",
                backgroundColor: "var(--paper-bg)",
              }}
              title="Group long lists into expandable categories"
            >
              {groupByCategory ? "By Area" : "All Rows"}
            </button>
          )}
          {!readOnly &&
            onBulkConfirmVerified &&
            (() => {
              const eligibleIds = filteredRecords
                .filter(
                  (r) =>
                    r.status === "unclear" &&
                    r.provenance !== "builder_proposed" &&
                    !r.user_edited &&
                    r.evidence_valid !== false &&
                    !r.stale_evidence &&
                    Boolean(r.offsets) &&
                    !r.superseded_by &&
                    r.polarity !== "tentative" &&
                    !r.flags?.includes("CONTRADICTION") &&
                    !r.flags?.includes("ALTERNATIVE") &&
                    !r.flags?.includes("VAGUE_NFR")
                )
                .map((r) => r.id);
              if (eligibleIds.length === 0) return null;
              return (
                <button
                  type="button"
                  onClick={() => onBulkConfirmVerified(eligibleIds)}
                  className="px-2.5 py-1 rounded text-[11px] font-semibold border interactive-chip"
                  style={{
                    borderColor: "var(--teal)",
                    color: "var(--teal)",
                    backgroundColor: "var(--teal-soft)",
                  }}
                  title="Bulk-confirm ONLY unblocked rows backed by valid client quotes (never bypasses Evidence Gates)"
                >
                  Confirm Quote-Verified ({eligibleIds.length})
                </button>
              );
            })()}
        </div>
      </div>

      {/* Phase 1 Source Coverage Audit Strip */}
      {sourceCoverage && sourceCoverage.totalClauses > 0 && (
        <div
          className="px-3.5 py-2.5 rounded border text-xs space-y-2"
          style={{
            borderColor: sourceCoverage.unprocessedCount > 0 ? "var(--amber)" : "var(--rule)",
            backgroundColor: "var(--paper-bg)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium" style={{ color: "var(--ink)" }}>
              Source Coverage Audit:{" "}
              <strong style={{ color: "var(--teal)" }}>
                {sourceCoverage.coveredCount} / {sourceCoverage.totalClauses}
              </strong>{" "}
              source clause(s) accounted
            </span>
            {sourceCoverage.unprocessedCount > 0 ? (
              <span className="text-[11px] font-medium" style={{ color: "var(--amber)" }}>
                {sourceCoverage.unprocessedCount} unprocessed clause(s) flagged below
              </span>
            ) : (
              <span className="text-[11px]" style={{ color: "var(--teal)" }}>
                All meaningful clauses traced
              </span>
            )}
          </div>
          {sourceCoverage.unprocessedCount > 0 && (
            <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: "var(--rule)" }}>
              {sourceCoverage.clauses
                .filter((c) => c.status === "unprocessed")
                .map((c) => (
                  <div
                    key={c.clauseId}
                    className="flex flex-wrap items-center justify-between gap-2 p-2 rounded border"
                    style={{ borderColor: "var(--amber)", backgroundColor: "var(--amber-soft)" }}
                  >
                    <span className="text-xs font-serif-paper italic" style={{ color: "var(--ink)" }}>
                      &ldquo;{c.text}&rdquo;
                    </span>
                    {!readOnly && onCaptureUnprocessedClause && (
                      <button
                        type="button"
                        onClick={() => onCaptureUnprocessedClause(c.text)}
                        className="px-2 py-1 rounded border text-[11px] font-semibold interactive-chip shrink-0"
                        style={{
                          borderColor: "var(--amber)",
                          color: "var(--amber)",
                          backgroundColor: "var(--paper-elevated)",
                        }}
                      >
                        Capture Draft [Unconfirmed]
                      </button>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Ambiguity Radar Inline Strip */}
      {ambiguities.length > 0 && (
        <div
          className="px-3.5 py-2.5 rounded border flex flex-wrap items-center gap-1.5 text-xs"
          style={{ borderColor: "var(--amber)", backgroundColor: "var(--amber-soft)" }}
        >
          <span
            className={`text-[11px] font-bold mr-1 ${isGuided ? "" : "font-mono-code uppercase"}`}
            style={{ color: "var(--amber)" }}
          >
            {isGuided ? `Unclear wording spotted (${ambiguities.length}):` : `Ambiguity cues (${ambiguities.length}):`}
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

      {/* Expandable Category Accordions for Long Lists or Flat Divided List */}
      {filteredRecords.length === 0 ? (
        <div className="studio-panel p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
          No requirement rows match the active filter.
        </div>
      ) : filteredRecords.length > 5 && groupByCategory ? (
        <div className="space-y-2.5">
          {groupedByCategory.map(([cat, items]) => {
            const catConfirmed = items.filter((i) => i.status === "confirmed" && i.polarity !== "excluded").length;
            const catOpen = items.filter((i) => i.status !== "confirmed").length;
            const isCollapsed = Boolean(collapsedCategories[cat]);

            return (
              <section key={cat} className="studio-panel overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
                  }
                  aria-expanded={!isCollapsed}
                  className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left border-b transition-colors"
                  style={{
                    backgroundColor: "var(--paper-bg)",
                    borderColor: isCollapsed ? "transparent" : "var(--rule)",
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4 shrink-0" style={{ color: "var(--ink-muted)" }} />
                    ) : (
                      <ChevronUp className="w-4 h-4 shrink-0" style={{ color: "var(--teal)" }} />
                    )}
                    <span className="text-xs font-semibold" style={{ color: "var(--ink)" }}>
                      {friendlyCategoryLabel(cat as RequirementRecord["category"])}
                    </span>
                    <span
                      className="text-[11px] px-1.5 py-0.5 rounded border"
                      style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
                    >
                      {items.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {catConfirmed > 0 && (
                      <span style={{ color: "var(--teal)" }}>{catConfirmed} confirmed</span>
                    )}
                    {catOpen > 0 && (
                      <span style={{ color: "var(--amber)" }}>{catOpen} needs decision</span>
                    )}
                  </div>
                </button>
                {!isCollapsed && (
                  <div className="divide-y" style={{ borderColor: "var(--rule)" }}>
                    {items.map((rec) => renderRequirementRow(rec))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
          {filteredRecords.map((rec) => renderRequirementRow(rec))}
        </div>
      )}

      {/* Silent Assumption Detector */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ScanSearch className="w-4 h-4" style={{ color: "var(--amber)" }} aria-hidden="true" />
            <div>
              <h3 className={`text-xs font-bold ${isGuided ? "" : "font-mono-code uppercase tracking-wider"}`}>
                {isGuided
                  ? `Hidden Assumptions Flagged (${visibleAssumptions.length})`
                  : `Silent Assumption Detector (${visibleAssumptions.length} active)`}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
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
