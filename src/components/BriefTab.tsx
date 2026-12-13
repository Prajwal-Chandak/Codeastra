import {
  AlertTriangle,
  Copy,
  Download,
  Eye,
  FileEdit,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  Undo2,
} from "lucide-react";
import { useState } from "react";
import {
  CATEGORIES,
  type AcceptanceCondition,
  type CapsuleImportPreview,
  type Category,
  type CompiledBriefOutput,
  type CrossMessageConflict,
  type DecisionResolution,
  type NegotiationPackage,
  type ProjectGraphEdge,
  type RequirementRecord,
  type SourceMessage,
  type StressConstraintProfile,
  type TimelineSnapshot,
} from "../engine/types";
import { BriefDocumentView } from "./BriefDocumentView";
import { CapsulePanel } from "./CapsulePanel";
import { ManifestVerifierModal } from "./ManifestVerifierModal";
import { PerspectiveTranslatorPanel } from "./PerspectiveTranslatorPanel";
import { StatusStamp, type StampKind } from "./StatusStamp";

interface BriefTabProps {
  sources: SourceMessage[];
  snapshotVersion: number;
  uiMode: "guided" | "expert";
  engineMode: "hybrid" | "offline_fallback";
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  conflicts: CrossMessageConflict[];
  userEdges: ProjectGraphEdge[];
  isBriefManuallyEdited: boolean;
  timeline: TimelineSnapshot[];
  dismissedAssumptionIds: string[];
  negotiationPackages: NegotiationPackage[];
  stressConstraints: StressConstraintProfile;
  compiled: CompiledBriefOutput;
  editedBriefText: string;
  onChangeEditedBriefText: (val: string) => void;
  hasBriefConflict: boolean;
  onResolveBriefConflict: (action: "keep_mine" | "regenerate") => void;
  completedChecklistIds: Record<string, boolean>;
  onToggleChecklistItem: (id: string) => void;
  acceptanceConditions: AcceptanceCondition[];
  acceptedFocus?: boolean;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  showSourcePanel?: boolean;
  onToggleSourcePanel?: () => void;
  readOnly: boolean;
  onOpenAcceptanceSection: () => void;
  onUpdateRecordStatement: (id: string, statement: string) => void;
  onAddManualRequirement: (category: Category, statement: string) => void;
  onRemoveRequirement: (id: string) => void;
  lastDeletedRecord: RequirementRecord | null;
  onUndoDelete: () => void;
  onImportCapsule: (preview: CapsuleImportPreview, stashCurrentFirst: boolean) => void;
  onNotify: (message: string) => void;
  onCopyText: (text: string, label: string) => void;
}

function stampFor(r: RequirementRecord): StampKind {
  if (r.polarity === "excluded") return "EXCLUDED";
  if (r.status === "confirmed") return "CONFIRMED";
  if (r.status === "missing") return "MISSING";
  return "UNCLEAR";
}

export function BriefTab({
  sources,
  snapshotVersion,
  uiMode,
  engineMode,
  records,
  resolutions,
  conflicts,
  userEdges,
  isBriefManuallyEdited,
  timeline,
  dismissedAssumptionIds,
  negotiationPackages,
  stressConstraints,
  compiled,
  editedBriefText,
  onChangeEditedBriefText,
  hasBriefConflict,
  onResolveBriefConflict,
  completedChecklistIds,
  onToggleChecklistItem,
  acceptanceConditions,
  focusMode,
  onToggleFocusMode,
  showSourcePanel,
  onToggleSourcePanel,
  readOnly,
  onOpenAcceptanceSection,
  onUpdateRecordStatement,
  onAddManualRequirement,
  onRemoveRequirement,
  lastDeletedRecord,
  onUndoDelete,
  onImportCapsule,
  onNotify,
  onCopyText,
}: BriefTabProps) {
  const [editorMode, setEditorMode] = useState<"edit" | "preview">("preview");
  const [newCat, setNewCat] = useState<Category>("features");
  const [newStmt, setNewStmt] = useState("");

  const fullExportBundle = `${editedBriefText}\n\n${compiled.checklistMarkdown}\n\n${compiled.questionsByTone.markdown}`;
  const approvedDoDCount = acceptanceConditions.filter((a) => a.status === "approved").length;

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
    <div
      className={`space-y-4 animate-fade-up ${
        focusMode || editorMode === "preview" ? "max-w-5xl mx-auto" : ""
      }`}
    >
      {/* Compact Notion-Style Export & Mode Toolbar */}
      <div className="no-print studio-panel p-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCopyText(editedBriefText, "Brief")}
          className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Brief</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(compiled.checklistMarkdown, "Checklist")}
          className="px-3 py-1.5 rounded text-xs font-medium border flex items-center gap-1 interactive-chip"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy Checklist</span>
        </button>
        <button
          type="button"
          onClick={() => onCopyText(fullExportBundle, "All outputs")}
          className="px-3 py-1.5 rounded text-xs font-medium border flex items-center gap-1 interactive-chip"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy All</span>
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {onToggleSourcePanel && !focusMode && (
            <button
              type="button"
              onClick={onToggleSourcePanel}
              className="hidden lg:inline-flex px-2.5 py-1.5 rounded text-xs font-medium border items-center gap-1 interactive-chip"
              style={{
                borderColor: showSourcePanel ? "var(--teal)" : "var(--rule)",
                color: showSourcePanel ? "var(--teal)" : "var(--ink-secondary)",
                backgroundColor: showSourcePanel ? "var(--teal-soft)" : "transparent",
              }}
            >
              <span>{showSourcePanel ? "Hide Original Message" : "Compare Original Message"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFocusMode}
            className="px-2.5 py-1.5 rounded text-xs font-medium border flex items-center gap-1 interactive-chip"
            style={{
              borderColor: focusMode ? "var(--teal)" : "var(--rule)",
              color: focusMode ? "var(--teal)" : "var(--ink-secondary)",
              backgroundColor: focusMode ? "var(--teal-soft)" : "transparent",
            }}
          >
            {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{focusMode ? "Exit Focus" : "Focus Mode"}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadFile("briefready-brief.md", fullExportBundle, "text/markdown")}
            className="px-2 py-1.5 rounded text-xs border flex items-center gap-1"
            style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>.md</span>
          </button>
          <button
            type="button"
            onClick={() => downloadFile("briefready-brief.txt", fullExportBundle, "text/plain")}
            className="px-2 py-1.5 rounded text-xs border flex items-center gap-1"
            style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>.txt</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-2.5 py-1.5 rounded text-xs border flex items-center gap-1"
            style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Undo Banner */}
      {lastDeletedRecord && !readOnly && (
        <div
          className="no-print p-2.5 rounded border flex items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: "var(--amber-soft)", borderColor: "var(--amber)" }}
        >
          <span>Removed &ldquo;{lastDeletedRecord.statement}&rdquo;</span>
          <button
            type="button"
            onClick={onUndoDelete}
            className="px-2.5 py-1 rounded font-semibold border flex items-center gap-1"
            style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
        </div>
      )}

      {/* Document Outline & Quick DoD Status */}
      <div className="no-print studio-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
          <span>Outline:</span>
          <a href="#doc-items" className="hover:underline" style={{ color: "var(--ink-secondary)" }}>Structured Items ({records.length})</a>
          <span>&bull;</span>
          <a href="#doc-checklist" className="hover:underline" style={{ color: "var(--ink-secondary)" }}>Checklist ({compiled.checklistItems.length})</a>
          <span>&bull;</span>
          <a href="#doc-editor" className="hover:underline" style={{ color: "var(--ink-secondary)" }}>Document</a>
        </div>

        <button
          type="button"
          onClick={onOpenAcceptanceSection}
          className="text-[11px] font-mono-code hover:underline"
          style={{ color: "var(--teal)" }}
        >
          Acceptance Criteria: {approvedDoDCount}/{acceptanceConditions.length} Approved &rarr;
        </button>
      </div>

      {/* Final Brief Document Editor / Client Preview */}
      <div id="doc-editor" className="studio-panel p-5 space-y-3 print-container">
        {hasBriefConflict && !readOnly && (
          <div
            className="no-print p-3 rounded border flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ backgroundColor: "var(--amber-soft)", borderColor: "var(--amber)" }}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: "var(--amber)" }} />
              <span>Scope updated while preserving your manual edits.</span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onResolveBriefConflict("keep_mine")}
                className="px-2.5 py-1 rounded border font-semibold"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                Keep mine
              </button>
              <button
                type="button"
                onClick={() => onResolveBriefConflict("regenerate")}
                className="px-2.5 py-1 rounded font-semibold btn-mint-primary flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Regenerate</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="editable-brief-textarea"
            className="text-xs font-mono-code font-bold uppercase tracking-wider"
          >
            Compiled Project Brief
          </label>

          <div className="no-print flex rounded border overflow-hidden text-[11px]" style={{ borderColor: "var(--rule)" }}>
            <button
              type="button"
              onClick={() => setEditorMode("edit")}
              className="px-2.5 py-1 flex items-center gap-1"
              style={{
                backgroundColor: editorMode === "edit" ? "var(--ink)" : "var(--paper-bg)",
                color: editorMode === "edit" ? "var(--desk-bg)" : "var(--ink-secondary)",
              }}
            >
              <FileEdit className="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("preview")}
              className="px-2.5 py-1 flex items-center gap-1"
              style={{
                backgroundColor: editorMode === "preview" ? "var(--ink)" : "var(--paper-bg)",
                color: editorMode === "preview" ? "var(--desk-bg)" : "var(--ink-secondary)",
              }}
            >
              <Eye className="w-3 h-3" />
              <span>Client View</span>
            </button>
          </div>
        </div>

        {editorMode === "edit" ? (
          <textarea
            id="editable-brief-textarea"
            rows={14}
            value={editedBriefText}
            readOnly={readOnly}
            onChange={(e) => onChangeEditedBriefText(e.target.value)}
            className="w-full rounded border p-4 font-mono-code text-xs leading-relaxed"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule)",
              color: "var(--ink)",
            }}
          />
        ) : (
          <BriefDocumentView
            uiMode={uiMode}
            records={records}
            compiled={compiled}
            acceptanceConditions={acceptanceConditions}
            editedBriefText={editedBriefText}
            isBriefManuallyEdited={isBriefManuallyEdited}
            originalText={sources[0]?.text ?? ""}
          />
        )}
      </div>

      {/* Deliverables Checklist (Scope Confirmed vs Implementation Completed) */}
      <div id="doc-checklist" className="studio-panel p-4 space-y-2.5 print-container">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Deliverables Checklist
          </h3>
          <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
            Tracks implementation completion separately from scope confirmation
          </span>
        </div>
        <ul className="divide-y" style={{ borderColor: "var(--rule)" }}>
          {compiled.checklistItems.map((item) => {
            const done = Boolean(completedChecklistIds[item.id]);
            return (
              <li key={item.id} className="py-2">
                <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={done}
                    disabled={readOnly}
                    onChange={() => onToggleChecklistItem(item.id)}
                    className="mt-0.5 w-4 h-4 accent-emerald-500"
                  />
                  <span className="flex-1 flex flex-wrap items-center justify-between gap-2">
                    <span
                      style={{
                        color: item.tbc ? "var(--amber)" : "var(--ink)",
                        textDecoration: done ? "line-through" : "none",
                      }}
                    >
                      {item.text}
                    </span>
                    <span
                      className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border"
                      style={{
                        borderColor: item.scopeConfirmed ? "var(--teal)" : "var(--amber)",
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

      {/* Inline Structured Items + Manual Builder Proposal */}
      <div id="doc-items" className="no-print studio-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Structured Brief Items ({records.length})
          </h3>
        </div>

        {!readOnly && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newStmt.trim()) return;
              onAddManualRequirement(newCat, newStmt.trim());
              setNewStmt("");
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as Category)}
              aria-label="New requirement category"
              className="px-2.5 py-1.5 rounded border text-xs"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)", color: "var(--ink)" }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              value={newStmt}
              onChange={(e) => setNewStmt(e.target.value)}
              placeholder="Propose additional deliverable (tagged [Unconfirmed])..."
              aria-label="New builder-proposed requirement"
              className="flex-1 px-2.5 py-1.5 rounded border text-xs"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)", color: "var(--ink)" }}
            />
            <button
              type="submit"
              disabled={!newStmt.trim()}
              className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1 disabled:opacity-45"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        )}

        <div className="divide-y border rounded" style={{ borderColor: "var(--rule)" }}>
          {records.map((rec) => (
            <div key={rec.id} className="p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
              <StatusStamp kind={stampFor(rec)} compact />
              <input
                type="text"
                value={rec.statement}
                readOnly={readOnly}
                onChange={(e) => onUpdateRecordStatement(rec.id, e.target.value)}
                aria-label={`Statement for ${rec.id}`}
                className="flex-1 px-2 py-1 rounded border text-xs"
                style={{
                  backgroundColor: "var(--paper-bg)",
                  borderColor: "var(--rule)",
                  color: "var(--ink)",
                }}
              />
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => onRemoveRequirement(rec.id)}
                  aria-label={`Remove ${rec.statement}`}
                  className="p-1 rounded border self-start sm:self-center"
                  style={{ borderColor: "var(--rule)", color: "var(--vermilion)" }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stakeholder Perspective Translator (5 Role Views) */}
      <PerspectiveTranslatorPanel
        records={records}
        acceptanceConditions={acceptanceConditions}
        onCopyText={onCopyText}
      />

      {/* Proof-Carrying Brief & Manifest Integrity Verifier */}
      <ManifestVerifierModal
        sources={sources}
        records={records}
        acceptanceConditions={acceptanceConditions}
        snapshotVersion={snapshotVersion}
        onCopyText={onCopyText}
      />

      {/* Portable Project Handover Capsule */}
      <CapsulePanel
        mode="full"
        projectHasActiveData={records.length > 0}
        uiMode={uiMode}
        engineMode={engineMode}
        sources={sources}
        records={records}
        resolutions={resolutions}
        conflicts={conflicts}
        acceptanceConditions={acceptanceConditions}
        completedChecklistIds={completedChecklistIds}
        userEdges={userEdges}
        editedBriefText={editedBriefText}
        isBriefManuallyEdited={isBriefManuallyEdited}
        timeline={timeline}
        dismissedAssumptionIds={dismissedAssumptionIds}
        negotiationPackages={negotiationPackages}
        stressConstraints={stressConstraints}
        onImportCapsule={onImportCapsule}
        onNotify={onNotify}
      />
    </div>
  );
}
