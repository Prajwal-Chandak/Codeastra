import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  CATEGORIES,
  type AcceptanceCondition,
  type Category,
  type CompiledBriefOutput,
  type RecordStatus,
  type RequirementRecord,
} from "../engine/types";
import { StatusStamp, type StampKind } from "./StatusStamp";

interface BriefTabProps {
  records: RequirementRecord[];
  compiled: CompiledBriefOutput;
  editedBriefText: string;
  onChangeEditedBriefText: (val: string) => void;
  hasBriefConflict: boolean;
  onResolveBriefConflict: (action: "keep_mine" | "regenerate") => void;
  completedChecklistIds: Record<string, boolean>;
  onToggleChecklistItem: (id: string) => void;
  acceptanceConditions: AcceptanceCondition[];
  onApproveDoD: (id: string) => void;
  onRejectDoD: (id: string) => void;
  onEditDoD: (id: string, given: string, when: string, thenText: string) => void;
  onUpdateRecordStatement: (id: string, statement: string) => void;
  onAddManualRequirement: (category: Category, statement: string) => void;
  onRemoveRequirement: (id: string) => void;
  lastDeletedRecord: RequirementRecord | null;
  onUndoDelete: () => void;
  onCopyText: (text: string, label: string) => void;
}

type FilterOption = "all" | "confirmed" | "unclear" | "missing" | "excluded";

function stampFor(r: RequirementRecord): StampKind {
  if (r.polarity === "excluded") return "EXCLUDED";
  if (r.status === "confirmed") return "CONFIRMED";
  if (r.status === "missing") return "MISSING";
  return "UNCLEAR";
}

export function BriefTab({
  records,
  compiled,
  editedBriefText,
  onChangeEditedBriefText,
  hasBriefConflict,
  onResolveBriefConflict,
  completedChecklistIds,
  onToggleChecklistItem,
  acceptanceConditions,
  onApproveDoD,
  onRejectDoD,
  onEditDoD,
  onUpdateRecordStatement,
  onAddManualRequirement,
  onRemoveRequirement,
  lastDeletedRecord,
  onUndoDelete,
  onCopyText,
}: BriefTabProps) {
  const [filter, setFilter] = useState<FilterOption>("all");
  const [search, setSearch] = useState("");
  const [newCat, setNewCat] = useState<Category>("features");
  const [newStmt, setNewStmt] = useState("");
  const [expandedEvidence, setExpandedEvidence] = useState<Record<string, boolean>>({});
  const [editingDodId, setEditingDodId] = useState<string | null>(null);
  const [dodDraft, setDodDraft] = useState({ given: "", when: "", then: "" });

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
      (r.source_quote ?? "").toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const confirmedSectionText = records
    .filter((r) => r.status === "confirmed" && r.polarity === "required" && !r.stale_evidence)
    .map((r) => `- ${r.statement}`)
    .join("\n");

  const tbcSectionText = records
    .filter((r) => r.status !== "confirmed" || r.stale_evidence)
    .map((r) => `- [To be confirmed] ${r.statement}`)
    .join("\n");

  const fullExportBundle = `${editedBriefText}\n\n${compiled.checklistMarkdown}\n\n${compiled.questionsByTone.markdown}`;

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Export & Action Toolbar */}
      <div
        className="no-print studio-card rounded-2xl p-3.5 flex flex-wrap items-center gap-2"
        style={{ borderColor: "var(--rule)" }}
      >
        <button
          type="button"
          onClick={() => onCopyText(editedBriefText, "Brief")}
          className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1"
          style={{ backgroundColor: "var(--teal)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Brief</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(compiled.checklistMarkdown, "Checklist")}
          className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Checklist</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(compiled.questionsByTone.whatsapp, "Questions")}
          className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Questions</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(fullExportBundle, "All outputs")}
          className="touch-target btn-primary-redline px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy All</span>
        </button>

        <div className="ml-auto flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => downloadFile("briefready-brief.md", fullExportBundle, "text/markdown")}
            className="touch-target px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>
          <button
            type="button"
            onClick={() => downloadFile("briefready-brief.txt", fullExportBundle, "text/plain")}
            className="touch-target px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.txt</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="touch-target px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Undo Delete Banner */}
      {lastDeletedRecord && (
        <div
          className="no-print p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: "var(--amber-soft)",
            borderColor: "var(--amber)",
          }}
        >
          <span>Removed &ldquo;{lastDeletedRecord.statement}&rdquo;</span>
          <button
            type="button"
            onClick={onUndoDelete}
            className="touch-target px-2.5 py-1 rounded-lg font-semibold border flex items-center gap-1"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--amber)",
              color: "var(--amber)",
            }}
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>
        </div>
      )}

      {/* Search + Status Filter + Manual Add */}
      <div className="no-print studio-card rounded-2xl p-3.5 space-y-2.5" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--ink-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search requirements or quotes..."
              aria-label="Search requirements"
              className="w-full pl-8 pr-3 py-2 rounded-lg border text-xs"
              style={{
                backgroundColor: "var(--paper-bg)",
                borderColor: "var(--rule-strong)",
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
                className="touch-target px-2.5 py-1 rounded-lg text-xs font-semibold capitalize border"
                style={{
                  backgroundColor: filter === opt ? "var(--ink)" : "var(--paper-bg)",
                  color: filter === opt ? "var(--paper-elevated)" : "var(--ink)",
                  borderColor: "var(--rule-strong)",
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* Add Requirement */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newStmt.trim()) return;
            onAddManualRequirement(newCat, newStmt.trim());
            setNewStmt("");
          }}
          className="flex flex-col sm:flex-row gap-2 pt-2 border-t"
          style={{ borderColor: "var(--rule)" }}
        >
          <select
            value={newCat}
            onChange={(e) => setNewCat(e.target.value as Category)}
            aria-label="New requirement category"
            className="px-2.5 py-2 rounded-lg border text-xs"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule-strong)",
              color: "var(--ink)",
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newStmt}
            onChange={(e) => setNewStmt(e.target.value)}
            placeholder="Add builder-proposed requirement (tagged [Unconfirmed])..."
            aria-label="New builder-proposed requirement"
            className="flex-1 px-3 py-2 rounded-lg border text-xs"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule-strong)",
              color: "var(--ink)",
            }}
          />
          <button
            type="submit"
            disabled={!newStmt.trim()}
            className="touch-target px-3 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-50"
            style={{ backgroundColor: "var(--teal)" }}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Editable Requirements & [To be confirmed] Slots */}
      <div className="studio-card rounded-2xl p-4 space-y-2.5 print-container" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Structured Brief Items ({filteredRecords.length})
          </h3>
          <div className="no-print flex gap-1.5">
            <button
              type="button"
              onClick={() => onCopyText(confirmedSectionText || "None", "Confirmed section")}
              className="px-2 py-1 rounded text-[11px] border"
              style={{ borderColor: "var(--rule)", color: "var(--teal)" }}
            >
              Copy Confirmed
            </button>
            <button
              type="button"
              onClick={() => onCopyText(tbcSectionText || "None", "To-be-confirmed section")}
              className="px-2 py-1 rounded text-[11px] border"
              style={{ borderColor: "var(--rule)", color: "var(--vermilion)" }}
            >
              Copy [TBC]
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {filteredRecords.map((rec) => {
            const isTbc = rec.status !== "confirmed" || rec.stale_evidence || rec.provenance === "builder_proposed";
            const isExp = Boolean(expandedEvidence[rec.id]);
            return (
              <div
                key={rec.id}
                className="p-2.5 rounded-xl border space-y-1.5"
                style={{
                  backgroundColor: isTbc ? "var(--amber-soft)" : "var(--paper-bg)",
                  borderColor: isTbc ? "var(--amber)" : "var(--rule)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusStamp kind={stampFor(rec)} compact />
                    {isTbc && (
                      <span
                        className="text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: "var(--paper-elevated)",
                          color: "var(--vermilion)",
                        }}
                      >
                        [To be confirmed]
                      </span>
                    )}
                    {rec.tags?.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border"
                        style={{ borderColor: "var(--rule-strong)" }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="no-print flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedEvidence((prev) => ({ ...prev, [rec.id]: !prev[rec.id] }))
                      }
                      className="px-2 py-1 rounded text-[11px] border flex items-center gap-0.5"
                      style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                    >
                      <span>Evidence</span>
                      {isExp ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveRequirement(rec.id)}
                      aria-label={`Remove ${rec.statement}`}
                      className="p-1.5 rounded border"
                      style={{ borderColor: "var(--rule)", color: "var(--vermilion)" }}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={rec.statement}
                  onChange={(e) => onUpdateRecordStatement(rec.id, e.target.value)}
                  aria-label={`Statement for ${rec.id}`}
                  className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-medium"
                  style={{
                    backgroundColor: "var(--paper-elevated)",
                    borderColor: "var(--rule-strong)",
                    color: "var(--ink)",
                  }}
                />

                {isExp && (
                  <div className="text-[11px] font-mono-code pt-1 space-y-0.5" style={{ color: "var(--ink-secondary)" }}>
                    <div>
                      Original quote:{" "}
                      {rec.source_quote ? `"${rec.source_quote}"` : "None"}
                      {rec.stale_evidence ? " (invalidated after edit)" : ""}
                    </div>
                    {rec.reply_quote && <div>Reply quote: &ldquo;{rec.reply_quote}&rdquo;</div>}
                    <div>
                      Provenance:{" "}
                      {rec.user_edited
                        ? `User-edited (${rec.approval_state ?? "unreviewed"})`
                        : rec.provenance === "builder_proposed"
                        ? "Builder-Proposed [Unconfirmed]"
                        : "Client Quote"}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Definition-of-Done (Given-When-Then) Compiler */}
      <div className="studio-card rounded-2xl p-4 space-y-3 print-container" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Definition-of-Done Compiler (Given–When–Then)
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              onCopyText(
                acceptanceConditions
                  .filter((ac) => ac.status !== "rejected")
                  .map(
                    (ac) =>
                      `[${ac.status.toUpperCase()}] ${ac.requirementStatement}\nGiven ${ac.given}\nWhen ${ac.when}\nThen ${ac.then}`
                  )
                  .join("\n\n"),
                "Acceptance Conditions"
              )
            }
            className="no-print px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          >
            <Copy className="w-3 h-3" />
            <span>Copy DoD</span>
          </button>
        </div>

        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
          Proposed observable acceptance criteria linked to requirement IDs. Only{" "}
          <strong>Approved</strong> conditions appear in the exported brief.
        </p>

        {acceptanceConditions.length === 0 ? (
          <p className="text-xs italic" style={{ color: "var(--ink-muted)" }}>
            No testable non-missing requirements extracted yet.
          </p>
        ) : (
          <div className="space-y-2">
            {acceptanceConditions.map((ac) => {
              const isEditing = editingDodId === ac.id;
              return (
                <div
                  key={ac.id}
                  className="p-3 rounded-xl border text-xs space-y-1.5"
                  style={{
                    backgroundColor:
                      ac.status === "approved"
                        ? "var(--teal-soft)"
                        : ac.status === "rejected"
                        ? "var(--paper-subtle)"
                        : "var(--paper-bg)",
                    borderColor: ac.needsReview
                      ? "var(--vermilion)"
                      : ac.status === "approved"
                      ? "var(--teal)"
                      : "var(--rule)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{ac.requirementStatement}</span>
                    <div className="flex items-center gap-1.5 font-mono-code text-[10px]">
                      {ac.needsReview && (
                        <span
                          className="px-1.5 py-0.5 rounded font-bold"
                          style={{ backgroundColor: "var(--vermilion-soft)", color: "var(--vermilion)" }}
                        >
                          REQUIRES REVIEW
                        </span>
                      )}
                      <span
                        className="px-1.5 py-0.5 rounded uppercase font-bold"
                        style={{
                          backgroundColor: "var(--paper-elevated)",
                          color:
                            ac.status === "approved"
                              ? "var(--teal)"
                              : ac.status === "rejected"
                              ? "var(--ink-muted)"
                              : "var(--amber)",
                        }}
                      >
                        {ac.status}
                      </span>
                    </div>
                  </div>

                  {ac.untestableReason && (
                    <div className="text-[11px] font-mono-code" style={{ color: "var(--amber)" }}>
                      Note: {ac.untestableReason}
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-1.5 pt-1">
                      <input
                        type="text"
                        value={dodDraft.given}
                        onChange={(e) => setDodDraft((d) => ({ ...d, given: e.target.value }))}
                        aria-label="Given condition"
                        className="w-full px-2 py-1 rounded border text-xs"
                        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule-strong)" }}
                      />
                      <input
                        type="text"
                        value={dodDraft.when}
                        onChange={(e) => setDodDraft((d) => ({ ...d, when: e.target.value }))}
                        aria-label="When action"
                        className="w-full px-2 py-1 rounded border text-xs"
                        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule-strong)" }}
                      />
                      <input
                        type="text"
                        value={dodDraft.then}
                        onChange={(e) => setDodDraft((d) => ({ ...d, then: e.target.value }))}
                        aria-label="Then outcome"
                        className="w-full px-2 py-1 rounded border text-xs"
                        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule-strong)" }}
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onEditDoD(ac.id, dodDraft.given, dodDraft.when, dodDraft.then);
                            setEditingDodId(null);
                          }}
                          className="px-2.5 py-1 rounded text-[11px] font-semibold text-white"
                          style={{ backgroundColor: "var(--teal)" }}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDodId(null)}
                          className="px-2.5 py-1 rounded text-[11px] border"
                          style={{ borderColor: "var(--rule-strong)" }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0.5 font-mono-code text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                      <div>
                        <strong>Given:</strong> {ac.given}
                      </div>
                      <div>
                        <strong>When:</strong> {ac.when}
                      </div>
                      <div>
                        <strong>Then:</strong> {ac.then}
                      </div>
                    </div>
                  )}

                  <div className="no-print flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onApproveDoD(ac.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1"
                      style={{ borderColor: "var(--teal)", color: "var(--teal)" }}
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDodId(ac.id);
                        setDodDraft({ given: ac.given, when: ac.when, then: ac.then });
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium border"
                      style={{ borderColor: "var(--rule-strong)" }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectDoD(ac.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1"
                      style={{ borderColor: "var(--vermilion)", color: "var(--vermilion)" }}
                    >
                      <X className="w-3 h-3" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Deliverables Checklist (Separates Scope Confirmed from Implementation Completed) */}
      <div className="studio-card rounded-2xl p-4 print-container" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Deliverables Checklist (Scope vs Implementation Completion)
          </h3>
          <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
            Checkboxes track build completion (live synced to Copy Checklist)
          </span>
        </div>
        <ul className="space-y-1.5">
          {compiled.checklistItems.map((item) => {
            const done = Boolean(completedChecklistIds[item.id]);
            return (
              <li key={item.id}>
                <label className="flex items-start gap-2.5 text-xs cursor-pointer p-1.5 rounded-lg hover:opacity-90">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => onToggleChecklistItem(item.id)}
                    className="mt-0.5 w-4 h-4 accent-teal-700"
                  />
                  <span className="flex-1">
                    <span
                      style={{
                        color: item.tbc ? "var(--amber)" : "var(--ink)",
                        fontWeight: item.tbc ? 600 : 400,
                        textDecoration: done ? "line-through" : "none",
                      }}
                    >
                      {item.text}
                    </span>
                    <span
                      className="ml-2 text-[10px] font-mono-code px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: item.scopeConfirmed ? "var(--teal-soft)" : "var(--amber-soft)",
                        color: item.scopeConfirmed ? "var(--teal)" : "var(--amber)",
                      }}
                    >
                      {item.scopeConfirmed ? "Scope Confirmed" : "Scope Pending"}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Editable Full Brief Textarea with Conflict-Aware Regeneration */}
      <div className="studio-card rounded-2xl p-4 space-y-2.5 print-container" style={{ borderColor: "var(--rule)" }}>
        {hasBriefConflict && (
          <div
            className="no-print p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: "var(--amber-soft)",
              borderColor: "var(--amber)",
            }}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: "var(--amber)" }} />
              <span>
                <strong>Scope changed after your manual brief edits.</strong> Your custom text is
                preserved.
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onResolveBriefConflict("keep_mine")}
                className="px-2.5 py-1 rounded-lg border font-semibold"
                style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule-strong)" }}
              >
                Keep my edits
              </button>
              <button
                type="button"
                onClick={() => onResolveBriefConflict("regenerate")}
                className="px-2.5 py-1 rounded-lg font-semibold text-white flex items-center gap-1"
                style={{ backgroundColor: "var(--teal)" }}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Regenerate brief</span>
              </button>
            </div>
          </div>
        )}

        <label
          htmlFor="editable-brief-textarea"
          className="block text-xs font-mono-code font-bold uppercase tracking-wider"
        >
          Compiled Editable Brief (Markdown / Plain Text)
        </label>
        <textarea
          id="editable-brief-textarea"
          rows={12}
          value={editedBriefText}
          onChange={(e) => onChangeEditedBriefText(e.target.value)}
          className="w-full rounded-xl border p-3 font-mono-code text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--paper-bg)",
            borderColor: "var(--rule-strong)",
            color: "var(--ink)",
          }}
        />
      </div>
    </div>
  );
}
