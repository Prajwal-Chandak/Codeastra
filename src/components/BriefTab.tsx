import {
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Plus,
  Printer,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import { useState } from "react";
import { CATEGORIES, type Category, type CompiledBriefOutput, type RecordStatus, type RequirementRecord } from "../engine/types";
import { StatusStamp, type StampKind } from "./StatusStamp";

interface BriefTabProps {
  records: RequirementRecord[];
  compiled: CompiledBriefOutput;
  editedBriefText: string;
  onChangeEditedBriefText: (val: string) => void;
  checkedChecklistIds: Record<string, boolean>;
  onToggleChecklistItem: (id: string) => void;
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
  checkedChecklistIds,
  onToggleChecklistItem,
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
    .filter((r) => r.status === "confirmed" && r.polarity === "required")
    .map((r) => `- ${r.statement}`)
    .join("\n");

  const tbcSectionText = records
    .filter((r) => r.status !== "confirmed")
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
        className="no-print rounded-lg border p-3 flex flex-wrap items-center gap-2"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule-strong)",
        }}
      >
        <button
          type="button"
          onClick={() => onCopyText(editedBriefText, "Brief")}
          className="touch-target px-3 py-1.5 rounded text-xs font-semibold text-white flex items-center gap-1"
          style={{ backgroundColor: "var(--teal)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Brief</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(compiled.checklistMarkdown, "Checklist")}
          className="touch-target px-3 py-1.5 rounded text-xs font-semibold border flex items-center gap-1"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Checklist</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(compiled.questionsByTone.whatsapp, "Questions")}
          className="touch-target px-3 py-1.5 rounded text-xs font-semibold border flex items-center gap-1"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Questions</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(fullExportBundle, "All outputs")}
          className="touch-target px-3 py-1.5 rounded text-xs font-semibold text-white flex items-center gap-1"
          style={{ backgroundColor: "var(--vermilion)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy All</span>
        </button>

        <div className="ml-auto flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => downloadFile("briefready-brief.md", fullExportBundle, "text/markdown")}
            className="touch-target px-2.5 py-1.5 rounded text-xs font-medium border flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>
          <button
            type="button"
            onClick={() => downloadFile("briefready-brief.txt", fullExportBundle, "text/plain")}
            className="touch-target px-2.5 py-1.5 rounded text-xs font-medium border flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.txt</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="touch-target px-2.5 py-1.5 rounded text-xs font-medium border flex items-center gap-1"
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
          className="no-print p-2.5 rounded border flex items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: "var(--amber-soft)",
            borderColor: "var(--amber)",
          }}
        >
          <span>Removed &ldquo;{lastDeletedRecord.statement}&rdquo;</span>
          <button
            type="button"
            onClick={onUndoDelete}
            className="touch-target px-2.5 py-1 rounded font-semibold border flex items-center gap-1"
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
      <div
        className="no-print rounded-lg border p-3 space-y-2.5"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule)",
        }}
      >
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
              className="w-full pl-8 pr-3 py-2 rounded border text-xs"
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
                className="touch-target px-2.5 py-1 rounded text-xs font-semibold capitalize border"
                style={{
                  backgroundColor: filter === opt ? "var(--ink)" : "var(--paper-bg)",
                  color: filter === opt ? "var(--paper-bg)" : "var(--ink)",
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
            className="px-2.5 py-2 rounded border text-xs"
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
            className="flex-1 px-3 py-2 rounded border text-xs"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule-strong)",
              color: "var(--ink)",
            }}
          />
          <button
            type="submit"
            disabled={!newStmt.trim()}
            className="touch-target px-3 py-2 rounded text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-50"
            style={{ backgroundColor: "var(--teal)" }}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Editable Requirements & [To be confirmed] Slots */}
      <div
        className="rounded-lg border p-3.5 space-y-2.5 print-container"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule-strong)",
        }}
      >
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
            const isTbc = rec.status !== "confirmed";
            const isExp = Boolean(expandedEvidence[rec.id]);
            return (
              <div
                key={rec.id}
                className="p-2.5 rounded border space-y-1.5"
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

                {/* Contenteditable-free input */}
                <input
                  type="text"
                  value={rec.statement}
                  onChange={(e) => onUpdateRecordStatement(rec.id, e.target.value)}
                  aria-label={`Statement for ${rec.id}`}
                  className="w-full px-2.5 py-1.5 rounded border text-xs font-medium"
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
                      {rec.source_quote ? `"${rec.source_quote}"` : "None (missing field)"}
                    </div>
                    {rec.reply_quote && <div>Reply quote: &ldquo;{rec.reply_quote}&rdquo;</div>}
                    <div>
                      Provenance:{" "}
                      {rec.user_edited
                        ? "User-edited"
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

      {/* Interactive Deliverables Checklist */}
      <div
        className="rounded-lg border p-3.5 print-container"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule-strong)",
        }}
      >
        <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider mb-2">
          Deliverables Checklist
        </h3>
        <ul className="space-y-1.5">
          {compiled.checklistItems.map((item) => {
            const checked = checkedChecklistIds[item.id] ?? item.checked;
            return (
              <li key={item.id}>
                <label className="flex items-start gap-2.5 text-xs cursor-pointer p-1.5 rounded">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleChecklistItem(item.id)}
                    className="mt-0.5 w-4 h-4 accent-teal-700"
                  />
                  <span
                    style={{
                      color: item.tbc ? "var(--amber)" : "var(--ink)",
                      fontWeight: item.tbc ? 600 : 400,
                    }}
                  >
                    {item.text}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Editable Full Brief Textarea (contenteditable-free) */}
      <div
        className="rounded-lg border p-3.5 print-container"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule-strong)",
        }}
      >
        <label
          htmlFor="editable-brief-textarea"
          className="block text-xs font-mono-code font-bold uppercase tracking-wider mb-2"
        >
          Compiled Editable Brief (Markdown / Plain Text)
        </label>
        <textarea
          id="editable-brief-textarea"
          rows={12}
          value={editedBriefText}
          onChange={(e) => onChangeEditedBriefText(e.target.value)}
          className="w-full rounded border p-3 font-mono-code text-xs leading-relaxed"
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
