import { AlertTriangle, Archive, CheckCircle2, Copy, Download, ShieldAlert, Upload } from "lucide-react";
import { useState } from "react";
import { buildHandoverCapsule, inspectAndValidateCapsuleImport } from "../engine/capsule";
import type {
  AcceptanceCondition,
  CapsuleImportPreview,
  CrossMessageConflict,
  DecisionResolution,
  NegotiationPackage,
  ProjectGraphEdge,
  RequirementRecord,
  SourceMessage,
  StressConstraintProfile,
  TimelineSnapshot,
} from "../engine/types";

interface CapsulePanelProps {
  mode: "full" | "import_only";
  projectHasActiveData: boolean;
  uiMode?: "guided" | "expert";
  engineMode?: "hybrid" | "offline_fallback";
  sources?: SourceMessage[];
  records?: RequirementRecord[];
  resolutions?: Record<string, DecisionResolution>;
  conflicts?: CrossMessageConflict[];
  acceptanceConditions?: AcceptanceCondition[];
  completedChecklistIds?: Record<string, boolean>;
  userEdges?: ProjectGraphEdge[];
  editedBriefText?: string;
  isBriefManuallyEdited?: boolean;
  timeline?: TimelineSnapshot[];
  dismissedAssumptionIds?: string[];
  negotiationPackages?: NegotiationPackage[];
  stressConstraints?: StressConstraintProfile;
  onImportCapsule: (preview: CapsuleImportPreview, stashCurrentFirst: boolean) => void;
  onNotify?: (msg: string) => void;
}

export function CapsulePanel({
  mode,
  projectHasActiveData,
  uiMode = "guided",
  engineMode = "offline_fallback",
  sources = [],
  records = [],
  resolutions = {},
  conflicts = [],
  acceptanceConditions = [],
  completedChecklistIds = {},
  userEdges = [],
  editedBriefText = "",
  isBriefManuallyEdited = false,
  timeline = [],
  dismissedAssumptionIds = [],
  negotiationPackages,
  stressConstraints,
  onImportCapsule,
  onNotify,
}: CapsulePanelProps) {
  const [projectTitle, setProjectTitle] = useState("BriefReady Project Capsule");
  const [includeSources, setIncludeSources] = useState(true);
  const [importJson, setImportJson] = useState("");
  const [importPreview, setImportPreview] = useState<CapsuleImportPreview | null>(null);
  const [exportedPreviewJson, setExportedPreviewJson] = useState("");
  const [busy, setBusy] = useState(false);

  const packageCurrentCapsule = () =>
    buildHandoverCapsule({
      projectId: `proj_${Date.now().toString(36)}`,
      projectTitle,
      includeSources,
      uiMode,
      engineMode,
      sources,
      records,
      resolutions,
      conflicts,
      acceptanceConditions,
      completedChecklistIds,
      userEdges,
      editedBriefText,
      isBriefManuallyEdited,
      timeline,
      dismissedAssumptionIds,
      negotiationPackages,
      stressConstraints,
    });

  const handleExportCapsule = async () => {
    setBusy(true);
    try {
      const cap = await packageCurrentCapsule();
      const jsonText = JSON.stringify(cap, null, 2);
      setExportedPreviewJson(jsonText);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `briefready-handover.capsule.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify?.(
        includeSources
          ? "Exported complete Project Handover Capsule (.capsule.json)"
          : "Exported privacy-redacted Project Handover Capsule"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCapsuleJson = async () => {
    setBusy(true);
    try {
      const cap = await packageCurrentCapsule();
      const jsonText = JSON.stringify(cap, null, 2);
      setExportedPreviewJson(jsonText);
      await navigator.clipboard?.writeText(jsonText).catch(() => {});
      onNotify?.("Copied signed Project Handover Capsule JSON");
    } finally {
      setBusy(false);
    }
  };

  const handleInspectImport = async (raw: string) => {
    setImportJson(raw);
    if (!raw.trim()) {
      setImportPreview(null);
      return;
    }
    setBusy(true);
    try {
      const res = await inspectAndValidateCapsuleImport(raw);
      setImportPreview(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="studio-panel p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Archive className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Project Handover Capsule (Export &amp; Safe Import)
            </h3>
          </div>
          <p className="text-xs mt-1" style={{ color: "var(--ink-muted)" }}>
            Versioned portable archive containing requirements, offsets, conflicts, decisions, DoD criteria, dependencies, negotiation tiers, and revision history. Never includes API keys or browser secrets.
          </p>
        </div>
      </div>

      {mode === "full" && (
        <div
          className="p-3 rounded border space-y-2.5 text-xs"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
        >
          <div className="font-semibold">Export Portable Capsule</div>
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="Project title..."
            aria-label="Project title for capsule export"
            className="w-full px-2.5 py-1.5 rounded border text-xs"
            style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)", color: "var(--ink)" }}
          />
          <label className="flex items-start gap-2 cursor-pointer text-[11px]">
            <input
              type="checkbox"
              checked={includeSources}
              onChange={(e) => setIncludeSources(e.target.checked)}
              className="mt-0.5 w-3.5 h-3.5"
            />
            <span>
              Include raw client source messages &amp; quotes{" "}
              <span style={{ color: includeSources ? "var(--amber)" : "var(--teal)" }}>
                ({includeSources ? "Warning: contains raw client text — uncheck to redact" : "Privacy redacted"})
              </span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || records.length === 0}
              onClick={handleExportCapsule}
              className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1.5 disabled:opacity-45"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busy ? "Packaging..." : "Export Handover Capsule (.capsule.json)"}</span>
            </button>
            <button
              type="button"
              disabled={busy || records.length === 0}
              onClick={handleCopyCapsuleJson}
              className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 interactive-chip disabled:opacity-45"
              style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Capsule JSON</span>
            </button>
          </div>
          {exportedPreviewJson && (
            <details className="pt-1">
              <summary className="cursor-pointer text-[11px] font-mono-code" style={{ color: "var(--teal)" }}>
                Show exported capsule JSON ({exportedPreviewJson.length.toLocaleString()} chars)
              </summary>
              <textarea
                readOnly
                rows={4}
                value={exportedPreviewJson}
                aria-label="Exported handover capsule JSON preview"
                className="mt-1.5 w-full p-2 rounded border text-[10px] font-mono-code"
                style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
              />
            </details>
          )}
        </div>
      )}

      {/* Import Capsule with Overwrite Protection & Compatibility Validation */}
      <div className="space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">Import Existing Project Capsule</span>
          <label
            className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1 cursor-pointer interactive-chip"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <Upload className="w-3 h-3" />
            <span>Choose .capsule.json</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") handleInspectImport(reader.result);
                };
                reader.readAsText(f);
              }}
            />
          </label>
        </div>

        <textarea
          rows={3}
          value={importJson}
          onChange={(e) => handleInspectImport(e.target.value)}
          placeholder="Paste .capsule.json content here to inspect compatibility, integrity digest, and summary before loading..."
          aria-label="Handover capsule JSON input"
          className="w-full p-2.5 rounded border text-xs font-mono-code"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
        />

        {importPreview && (
          <div
            className="p-3 rounded border space-y-2 text-xs"
            style={{
              borderColor: importPreview.valid ? "var(--teal)" : "var(--vermilion)",
              backgroundColor: importPreview.valid ? "var(--teal-soft)" : "var(--vermilion-soft)",
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {importPreview.valid ? (
                <CheckCircle2 className="w-4 h-4" style={{ color: "var(--teal)" }} />
              ) : (
                <ShieldAlert className="w-4 h-4" style={{ color: "var(--vermilion)" }} />
              )}
              <span>
                {importPreview.valid
                  ? `Valid Capsule (${importPreview.schemaVersionDetected ?? "migrated"}) · Digest: ${importPreview.digestStatus}`
                  : "Capsule Validation Failed"}
              </span>
            </div>

            {importPreview.valid ? (
              <>
                <div className="text-[11px] font-mono-code">
                  {importPreview.summary.recordCount} requirements ({importPreview.summary.confirmedCount} confirmed,{" "}
                  {importPreview.summary.exclusionCount} excluded) &bull; {importPreview.summary.acceptanceCount} DoD &bull;{" "}
                  {importPreview.summary.timelineCount} snapshots &bull; {importPreview.summary.packageCount} packages
                </div>
                {importPreview.warnings.map((w, idx) => (
                  <div key={idx} className="text-[11px] flex items-center gap-1" style={{ color: "var(--amber)" }}>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}

                <div className="flex flex-wrap gap-2 pt-1">
                  {projectHasActiveData ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onImportCapsule(importPreview, true);
                          setImportJson("");
                          setImportPreview(null);
                        }}
                        className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary"
                      >
                        Download Current Backup &amp; Open Separately
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onImportCapsule(importPreview, false);
                          setImportJson("");
                          setImportPreview(null);
                        }}
                        className="px-3 py-1.5 rounded border text-xs font-semibold"
                        style={{ borderColor: "var(--vermilion)", color: "var(--vermilion)", backgroundColor: "var(--paper-elevated)" }}
                      >
                        Confirm Overwrite Active Project
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onImportCapsule(importPreview, false);
                        setImportJson("");
                        setImportPreview(null);
                      }}
                      className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary"
                    >
                      Open Imported Project
                    </button>
                  )}
                </div>
              </>
            ) : (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {importPreview.issues.map((iss, idx) => (
                  <li key={idx}>{iss}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
