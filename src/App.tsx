import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileText,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BreakMePanel } from "./components/BreakMePanel";
import { BriefTab } from "./components/BriefTab";
import { EvidenceTab } from "./components/EvidenceTab";
import { GateReceiptDrawer } from "./components/GateReceiptDrawer";
import { PaperDocumentPane } from "./components/PaperDocumentPane";
import { QuestionsTab } from "./components/QuestionsTab";
import { ScopeLabTab } from "./components/ScopeLabTab";
import { Screen0Intake } from "./components/Screen0Intake";
import {
  SIMULATED_HALLUCINATION_RECORD,
  type BreakMePreset,
} from "./engine/breakme";
import { compileBrief } from "./engine/compile";
import { extractFallback } from "./engine/fallback";
import {
  addManualRecord,
  confirmRecord,
  editRecord,
  holdRecord,
  runGates,
} from "./engine/gate";
import { buildDefaultProjectGraph } from "./engine/graph";
import { applyApprovedPatches, proposeClientReplyPatches } from "./engine/patch";
import { maskPiiBeforeSend, restorePiiTokens } from "./engine/pii";
import { runVaguenessRadar } from "./engine/radar";
import { recomputeWithResolved } from "./engine/rank";
import { computeReadiness } from "./engine/readiness";
import { LlmExtractionSchema } from "./engine/schema";
import { generateScenarios, proposeFromScenarioChoice } from "./engine/simulator";
import type {
  Category,
  LlmExtractionResult,
  ProposedPatch,
  QuarantinedRecord,
  RequirementRecord,
  SimulatorScenario,
} from "./engine/types";

type WorkbenchTab = "evidence" | "scope" | "questions" | "brief";
type MobilePane = "request" | "results";

const STORAGE_KEY = "briefready_workspace_v1";

export default function App() {
  const [screen, setScreen] = useState<"intake" | "workbench">("intake");
  const [inputText, setInputText] = useState("");
  const [maskPii, setMaskPii] = useState(true);
  const [saveLocallyOptIn, setSaveLocallyOptIn] = useState(false);
  const [hasLocalSavedData, setHasLocalSavedData] = useState(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });

  // Async API state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("Running local Vagueness Radar...");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Workbench core state
  const [engineMode, setEngineMode] = useState<"hybrid" | "offline_fallback">("offline_fallback");
  const [baseCandidates, setBaseCandidates] = useState<RequirementRecord[]>([]);
  const [records, setRecords] = useState<RequirementRecord[]>([]);
  const [quarantined, setQuarantined] = useState<QuarantinedRecord[]>([]);
  const [resolvedDecisionIds, setResolvedDecisionIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("evidence");
  const [mobilePane, setMobilePane] = useState<MobilePane>("results");

  // Interactive workbench helpers
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [pulsedSpanId, setPulsedSpanId] = useState<string | null>(null);
  const [simulateHallucination, setSimulateHallucination] = useState(false);
  const [gateDrawerOpen, setGateDrawerOpen] = useState(false);
  const [breakMeOpen, setBreakMeOpen] = useState(false);
  const [confirmStartOver, setConfirmStartOver] = useState(false);

  // Brief / Delta-Patcher / Undo state
  const [editedBriefText, setEditedBriefText] = useState("");
  const [checkedChecklistIds, setCheckedChecklistIds] = useState<Record<string, boolean>>({});
  const [lastDeletedRecord, setLastDeletedRecord] = useState<RequirementRecord | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [proposedPatches, setProposedPatches] = useState<ProposedPatch[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Opt-in localStorage persistence
  useEffect(() => {
    if (!saveLocallyOptIn || screen !== "workbench") return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ inputText, records, engineMode })
      );
      setHasLocalSavedData(true);
    } catch {
      // Ignore storage quota errors
    }
  }, [saveLocallyOptIn, screen, inputText, records, engineMode]);

  const handleDeleteLocalData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setHasLocalSavedData(false);
    setSaveLocallyOptIn(false);
    showToast("Local workspace data deleted");
  };

  // Derived deterministic artifacts (zero LLM calls)
  const radar = useMemo(() => runVaguenessRadar(inputText), [inputText]);
  const scenarios = useMemo(() => generateScenarios(inputText), [inputText]);
  const graph = useMemo(
    () => buildDefaultProjectGraph(records, inputText),
    [records, inputText]
  );
  const ranker = useMemo(
    () => recomputeWithResolved(graph, resolvedDecisionIds),
    [graph, resolvedDecisionIds]
  );
  const readiness = useMemo(
    () => computeReadiness(records, ranker.active),
    [records, ranker.active]
  );
  const compiled = useMemo(
    () => compileBrief(inputText, records, ranker.active),
    [inputText, records, ranker.active]
  );

  // Keep editable brief textarea synced when compiled brief updates
  useEffect(() => {
    setEditedBriefText(compiled.briefText);
  }, [compiled.briefText]);

  // Keyboard shortcuts 1-4 for tabs
  useEffect(() => {
    if (screen !== "workbench") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (document.activeElement?.tagName ?? "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "1") setActiveTab("evidence");
      if (e.key === "2") setActiveTab("scope");
      if (e.key === "3") setActiveTab("questions");
      if (e.key === "4") setActiveTab("brief");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen]);

  const applyPipelineCandidates = useCallback(
    (
      rawText: string,
      candidates: RequirementRecord[],
      mode: "hybrid" | "offline_fallback",
      injectHallucination: boolean
    ) => {
      const combinedCandidates = injectHallucination
        ? [
            ...candidates,
            {
              ...SIMULATED_HALLUCINATION_RECORD,
              offsets: null,
              provenance: "client_quote" as const,
            },
          ]
        : candidates;

      const gate = runGates(combinedCandidates, rawText);
      setBaseCandidates(candidates);
      setRecords(gate.accepted);
      setQuarantined(gate.quarantined);
      setEngineMode(mode);
      setResolvedDecisionIds(new Set());
      setProposedPatches([]);
      setReplyDraft("");
      setCheckedChecklistIds({});
      setLastDeletedRecord(null);
      setSelectedRecordId(gate.accepted[0]?.id ?? null);
      setActiveTab("evidence");
      setMobilePane("results");
      setScreen("workbench");
    },
    []
  );

  const runLocalOnly = useCallback(
    (overrideText?: string, injectedLlm?: LlmExtractionResult) => {
      const raw = overrideText ?? inputText;
      setErrorBanner(null);

      if (injectedLlm) {
        const cands: RequirementRecord[] = injectedLlm.records.map((r) => ({
          ...r,
          offsets: null,
          provenance: "client_quote",
        }));
        applyPipelineCandidates(raw, cands, "hybrid", simulateHallucination);
        return;
      }

      const fb = extractFallback(raw);
      applyPipelineCandidates(raw, fb.records, "offline_fallback", simulateHallucination);
    },
    [inputText, applyPipelineCandidates, simulateHallucination]
  );

  const runOnlineAnalysis = useCallback(
    async (overrideText?: string) => {
      const raw = overrideText ?? inputText;
      if (!raw.trim()) return;
      if (raw.length > 8000) {
        setErrorBanner("Request exceeds 8,000 characters. Please shorten it first.");
        return;
      }

      setErrorBanner(null);
      setIsAnalyzing(true);
      setProgressLabel("Running local Vagueness Radar...");

      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), 12_000);

      try {
        const pii = maskPii ? maskPiiBeforeSend(raw) : { maskedText: raw, redactions: [] };
        setProgressLabel("Extracting candidate claims via /api/extract...");

        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ text: pii.maskedText }),
        });

        if (!res.ok) {
          throw new Error(`API status ${res.status}`);
        }

        const json = (await res.json()) as {
          fallback: boolean;
          reason?: string;
          data?: LlmExtractionResult;
        };

        if (json.fallback || !json.data) {
          setProgressLabel("Switching to offline deterministic engine...");
          runLocalOnly(raw);
          if (json.reason && json.reason !== "no_api_key") {
            setErrorBanner(
              `Online extraction unavailable (${json.reason}). Completed safely with the Offline engine.`
            );
          }
          return;
        }

        const valid = LlmExtractionSchema.safeParse(json.data);
        if (!valid.success) {
          runLocalOnly(raw);
          setErrorBanner("Received unexpected model output; fell back to Offline engine.");
          return;
        }

        setProgressLabel("Running deterministic Evidence Gates...");
        const restoredCandidates: RequirementRecord[] = valid.data.records.map((r) => ({
          ...r,
          statement: restorePiiTokens(r.statement, pii.redactions),
          source_quote: r.source_quote ? restorePiiTokens(r.source_quote, pii.redactions) : null,
          offsets: null,
          provenance: "client_quote",
        }));

        applyPipelineCandidates(raw, restoredCandidates, "hybrid", simulateHallucination);
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === "AbortError";
        runLocalOnly(raw);
        setErrorBanner(
          aborted
            ? "Request timed out or was cancelled (12s budget). Completed safely with the Offline engine."
            : "Could not reach /api/extract. Completed safely with the Offline engine."
        );
      } finally {
        clearTimeout(timeoutId);
        abortRef.current = null;
        setIsAnalyzing(false);
      }
    },
    [inputText, maskPii, runLocalOnly, applyPipelineCandidates, simulateHallucination]
  );

  // Re-run gates live if Simulate AI Hallucination toggle changes inside workbench
  const handleToggleHallucination = (val: boolean) => {
    setSimulateHallucination(val);
    if (screen === "workbench") {
      const combined = val
        ? [
            ...baseCandidates,
            {
              ...SIMULATED_HALLUCINATION_RECORD,
              offsets: null,
              provenance: "client_quote" as const,
            },
          ]
        : baseCandidates;
      const gate = runGates(combined, inputText);
      setQuarantined(gate.quarantined);
      showToast(
        val
          ? "Simulated AI hallucination injected & blocked by Gate 1"
          : "Simulated AI hallucination removed"
      );
    }
  };

  const handleRunBreakMePreset = (preset: BreakMePreset) => {
    setInputText(preset.text);
    setBreakMeOpen(false);
    runLocalOnly(preset.text, preset.injectedLlm);
    setGateDrawerOpen(true);
    showToast(`Ran attack preset: ${preset.title}`);
  };

  const handleSelectRecordFromPaper = (id: string) => {
    setSelectedRecordId(id);
    setActiveTab("evidence");
    setMobilePane("results");
    setTimeout(() => {
      document.getElementById(`audit-card-${id}`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  };

  const handleSelectRecordFromAudit = (id: string) => {
    setSelectedRecordId(id);
    setPulsedSpanId(id);
    setTimeout(() => setPulsedSpanId(null), 2200);
    document.getElementById(`paper-span-${id}`)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const handleConfirmRecord = (id: string) => {
    setRecords((prev) => prev.map((r) => (r.id === id ? confirmRecord(r) : r)));
    showToast("Requirement confirmed");
  };

  const handleHoldRecord = (id: string) => {
    setRecords((prev) => prev.map((r) => (r.id === id ? holdRecord(r) : r)));
    showToast("Requirement placed on hold [TBC]");
  };

  const handleEditRecord = (id: string, statement: string) => {
    setRecords((prev) => prev.map((r) => (r.id === id ? editRecord(r, { statement }) : r)));
    showToast("Requirement edited (tagged User-edited)");
  };

  const handleResolveSimulatorChoice = (
    scenario: SimulatorScenario,
    choice: "A" | "B" | "Other" | "Not sure"
  ) => {
    if (choice === "A" || choice === "B") {
      const proposed = proposeFromScenarioChoice(scenario, choice);
      setRecords((prev) => {
        const filtered = prev.filter((r) => r.id !== proposed.id);
        return [...filtered, proposed];
      });
      showToast(`Proposed Option ${choice} queued [Unconfirmed] — not added to Confirmed brief`);
    } else {
      showToast(`Marked "${choice}" — question stays active in Questions tab`);
    }
    setActiveTab("questions");
  };

  const handleToggleResolveDecision = (decisionId: string) => {
    setResolvedDecisionIds((prev) => {
      const next = new Set(prev);
      if (next.has(decisionId)) next.delete(decisionId);
      else next.add(decisionId);
      return next;
    });
  };

  const handleGeneratePatchProposals = () => {
    const proposals = proposeClientReplyPatches(records, ranker.active, replyDraft);
    setProposedPatches(proposals);
    if (proposals.length === 0) {
      showToast("No matching answers detected in reply (try e.g. '5 pages, Dec 20, Option A')");
    } else {
      showToast(`${proposals.length} proposed change(s) ready for approval`);
    }
  };

  const handleApprovePatch = (patchId: string) => {
    const target = proposedPatches.find((p) => p.patchId === patchId);
    if (!target) return;
    const approvedOne: ProposedPatch = { ...target, decisionState: "approved" };
    const result = applyApprovedPatches(records, [approvedOne]);
    setRecords(result.updatedRecords);
    if (result.resolvedDecisionIds.length > 0) {
      setResolvedDecisionIds((prev) => {
        const next = new Set(prev);
        result.resolvedDecisionIds.forEach((id) => next.add(id));
        return next;
      });
    }
    setProposedPatches((prev) =>
      prev.map((p) => (p.patchId === patchId ? { ...p, decisionState: "approved" } : p))
    );
    showToast("Change approved & applied (v2)");
  };

  const handleRejectPatch = (patchId: string) => {
    setProposedPatches((prev) =>
      prev.map((p) => (p.patchId === patchId ? { ...p, decisionState: "rejected" } : p))
    );
    showToast("Proposed change rejected");
  };

  const handleAddManualRequirement = (category: Category, statement: string) => {
    const rec = addManualRecord({
      id: `manual_${Date.now()}`,
      category,
      statement,
    });
    setRecords((prev) => [...prev, rec]);
    showToast("Added as Builder-Proposed [Unconfirmed]");
  };

  const handleRemoveRequirement = (id: string) => {
    const target = records.find((r) => r.id === id);
    if (!target) return;
    setLastDeletedRecord(target);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUndoDelete = () => {
    if (!lastDeletedRecord) return;
    setRecords((prev) => [...prev, lastDeletedRecord]);
    setLastDeletedRecord(null);
    showToast("Requirement restored");
  };

  const handleCopyText = async (content: string, label: string) => {
    try {
      await navigator.clipboard.writeText(content);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Prepared ${label} (clipboard permission blocked in this context)`);
    }
  };

  const handleClearWorkspace = () => {
    setInputText("");
    setBaseCandidates([]);
    setRecords([]);
    setQuarantined([]);
    setResolvedDecisionIds(new Set());
    setProposedPatches([]);
    setReplyDraft("");
    setErrorBanner(null);
    setConfirmStartOver(false);
    setScreen("intake");
    showToast("Workspace cleared");
  };

  const openDecisionsCount = Array.from(graph.nodes.values()).filter(
    (n) => !n.resolved && !resolvedDecisionIds.has(n.id)
  ).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Global aria-live Toast */}
      <div aria-live="polite" className="fixed bottom-16 sm:bottom-5 right-4 z-50 no-print">
        {toastMsg && (
          <div
            className="px-4 py-2.5 rounded-md shadow-lg border text-xs font-semibold flex items-center gap-2"
            style={{
              backgroundColor: "var(--ink)",
              color: "var(--paper-bg)",
              borderColor: "var(--teal)",
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--teal)" }} />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>

      {/* Drawers & Modals */}
      <GateReceiptDrawer
        open={gateDrawerOpen}
        onClose={() => setGateDrawerOpen(false)}
        quarantined={quarantined}
        simulateHallucination={simulateHallucination}
        onToggleSimulateHallucination={handleToggleHallucination}
      />
      <BreakMePanel
        open={breakMeOpen}
        onClose={() => setBreakMeOpen(false)}
        onRunPreset={handleRunBreakMePreset}
      />

      {screen === "intake" ? (
        <main className="flex-1">
          <Screen0Intake
            text={inputText}
            onChangeText={setInputText}
            maskPii={maskPii}
            onToggleMaskPii={setMaskPii}
            isAnalyzing={isAnalyzing}
            progressLabel={progressLabel}
            errorBanner={errorBanner}
            onDismissError={() => setErrorBanner(null)}
            onCancelAnalyze={() => abortRef.current?.abort()}
            onRunOnline={runOnlineAnalysis}
            onRunLocalOnly={(txt) => runLocalOnly(txt)}
            onOpenBreakMe={() => setBreakMeOpen(true)}
            hasLocalSavedData={hasLocalSavedData}
            onDeleteLocalData={handleDeleteLocalData}
          />
        </main>
      ) : (
        <>
          {/* Workbench Top Header + Decision Debt Meter */}
          <header
            className="no-print border-b sticky top-0 z-30"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule-strong)",
            }}
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-paper text-lg font-bold tracking-tight">
                    BriefReady
                  </span>
                  <span
                    className="text-[11px] font-mono-code px-2 py-0.5 rounded border font-semibold"
                    style={{
                      backgroundColor:
                        engineMode === "hybrid" ? "var(--teal-soft)" : "var(--paper-subtle)",
                      borderColor:
                        engineMode === "hybrid" ? "var(--teal)" : "var(--rule-strong)",
                      color: engineMode === "hybrid" ? "var(--teal)" : "var(--ink-secondary)",
                    }}
                  >
                    {engineMode === "hybrid" ? "Gemini + Gate" : "Offline engine"}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGateDrawerOpen(true)}
                    className="touch-target px-2.5 py-1.5 rounded text-xs font-semibold border flex items-center gap-1.5"
                    style={{
                      backgroundColor:
                        quarantined.length > 0
                          ? "var(--vermilion-soft)"
                          : "var(--paper-elevated)",
                      borderColor:
                        quarantined.length > 0 ? "var(--vermilion)" : "var(--rule-strong)",
                      color:
                        quarantined.length > 0 ? "var(--vermilion)" : "var(--ink)",
                    }}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Gate Receipt</span>
                    <span
                      className="font-mono-code text-[10px] px-1.5 py-0.2 rounded-full font-bold text-white"
                      style={{
                        backgroundColor:
                          quarantined.length > 0 ? "var(--vermilion)" : "var(--ink-muted)",
                      }}
                    >
                      {quarantined.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBreakMeOpen(true)}
                    className="touch-target px-2.5 py-1.5 rounded text-xs font-semibold border"
                    style={{
                      backgroundColor: "var(--paper-elevated)",
                      borderColor: "var(--vermilion)",
                      color: "var(--vermilion)",
                    }}
                  >
                    Break Me
                  </button>

                  <label className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveLocallyOptIn}
                      onChange={(e) => setSaveLocallyOptIn(e.target.checked)}
                      className="w-3.5 h-3.5 accent-teal-700"
                    />
                    <span style={{ color: "var(--ink-muted)" }}>Save draft locally</span>
                  </label>

                  {hasLocalSavedData && (
                    <button
                      type="button"
                      onClick={handleDeleteLocalData}
                      className="touch-target px-2 py-1.5 rounded text-xs border flex items-center gap-1"
                      style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
                      title="Delete local data"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Delete local data</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleClearWorkspace}
                    className="touch-target px-2.5 py-1.5 rounded text-xs border"
                    style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                  >
                    Clear workspace
                  </button>

                  {confirmStartOver ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleClearWorkspace}
                        className="touch-target px-2.5 py-1.5 rounded text-xs font-semibold text-white"
                        style={{ backgroundColor: "var(--vermilion)" }}
                      >
                        Confirm start over
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmStartOver(false)}
                        className="touch-target px-2 py-1.5 rounded text-xs border"
                        style={{ borderColor: "var(--rule-strong)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmStartOver(true)}
                      className="touch-target px-2.5 py-1.5 rounded text-xs font-medium border flex items-center gap-1"
                      style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start over</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Decision Debt Meter */}
              <div
                className="p-2.5 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--rule)",
                }}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="shrink-0">
                    <div className="text-[10px] font-mono-code uppercase font-bold" style={{ color: "var(--ink-muted)" }}>
                      Decision Debt Meter (Heuristic)
                    </div>
                    <div className="text-sm font-mono-code font-bold">
                      {readiness.score}% Readiness &bull; {openDecisionsCount} open decision(s)
                    </div>
                  </div>
                  <div
                    className="flex-1 h-2.5 rounded-full overflow-hidden border"
                    style={{
                      backgroundColor: "var(--paper-subtle)",
                      borderColor: "var(--rule)",
                    }}
                    role="progressbar"
                    aria-valuenow={readiness.score}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Heuristic scope readiness percentage"
                  >
                    <div
                      className="h-full transition-all duration-500"
                      style={{
                        width: `${readiness.score}%`,
                        backgroundColor:
                          readiness.unresolvedP0Count > 0 ? "var(--vermilion)" : "var(--teal)",
                      }}
                    />
                  </div>
                </div>
                <div className="text-[11px] font-mono-code shrink-0" style={{ color: "var(--ink-secondary)" }}>
                  {readiness.label}
                </div>
              </div>

              {errorBanner && (
                <div
                  role="alert"
                  className="p-2.5 rounded border flex items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: "var(--vermilion-soft)",
                    borderColor: "var(--vermilion)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" style={{ color: "var(--vermilion)" }} />
                    <span>{errorBanner}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    aria-label="Dismiss error"
                    className="p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Mobile Segmented Control (< lg) */}
              <div
                className="lg:hidden grid grid-cols-2 rounded border p-0.5"
                style={{
                  backgroundColor: "var(--paper-subtle)",
                  borderColor: "var(--rule-strong)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setMobilePane("request")}
                  className="touch-target py-1.5 rounded text-xs font-semibold"
                  style={{
                    backgroundColor:
                      mobilePane === "request" ? "var(--paper-elevated)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  Request
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane("results")}
                  className="touch-target py-1.5 rounded text-xs font-semibold"
                  style={{
                    backgroundColor:
                      mobilePane === "results" ? "var(--paper-elevated)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  Results
                </button>
              </div>
            </div>
          </header>

          {/* Split Workbench */}
          <main className="max-w-7xl mx-auto w-full px-3 sm:px-5 py-4 pb-20 lg:pb-8 flex-1">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT PANE */}
              <div
                className={`lg:col-span-5 ${
                  mobilePane === "request" ? "block" : "hidden lg:block"
                } no-print`}
              >
                <PaperDocumentPane
                  originalText={inputText}
                  records={records}
                  radar={radar}
                  selectedRecordId={selectedRecordId}
                  pulsedSpanId={pulsedSpanId}
                  onSelectRecord={handleSelectRecordFromPaper}
                />
              </div>

              {/* RIGHT PANE */}
              <div
                className={`lg:col-span-7 min-w-0 ${
                  mobilePane === "results" ? "block" : "hidden lg:block"
                }`}
              >
                {/* Horizontally Scrollable 4-Tab Bar with Keyboard Hints 1-4 */}
                <nav
                  className="no-print flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 border-b"
                  style={{ borderColor: "var(--rule-strong)" }}
                  aria-label="Workbench sections"
                >
                  {[
                    { id: "evidence" as const, label: "Evidence", key: "1", Icon: Sparkles, count: records.length },
                    { id: "scope" as const, label: "Scope Lab", key: "2", Icon: FlaskConical, count: scenarios.length },
                    { id: "questions" as const, label: "Questions", key: "3", Icon: HelpCircle, count: ranker.active.length },
                    { id: "brief" as const, label: "Brief", key: "4", Icon: FileText, count: undefined },
                  ].map(({ id, label, key, Icon, count }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className="touch-target shrink-0 px-3.5 py-2 rounded-md text-xs font-semibold border flex items-center gap-1.5"
                        style={{
                          backgroundColor: active ? "var(--ink)" : "var(--paper-elevated)",
                          color: active ? "var(--paper-bg)" : "var(--ink)",
                          borderColor: active ? "var(--ink)" : "var(--rule-strong)",
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{label}</span>
                        {typeof count === "number" && (
                          <span className="font-mono-code text-[10px] opacity-80">({count})</span>
                        )}
                        <kbd
                          className="ml-1 text-[10px] font-mono-code px-1 rounded border opacity-75"
                          style={{ borderColor: "currentColor" }}
                        >
                          {key}
                        </kbd>
                      </button>
                    );
                  })}
                </nav>

                {activeTab === "evidence" && (
                  <EvidenceTab
                    records={records}
                    quarantined={quarantined}
                    selectedRecordId={selectedRecordId}
                    onSelectRecord={handleSelectRecordFromAudit}
                    onConfirmRecord={handleConfirmRecord}
                    onHoldRecord={handleHoldRecord}
                    onEditRecord={handleEditRecord}
                  />
                )}

                {activeTab === "scope" && (
                  <ScopeLabTab
                    scenarios={scenarios}
                    onResolveWithChoice={handleResolveSimulatorChoice}
                  />
                )}

                {activeTab === "questions" && (
                  <QuestionsTab
                    graph={graph}
                    ranker={ranker}
                    resolvedDecisionIds={resolvedDecisionIds}
                    onToggleResolveDecision={handleToggleResolveDecision}
                    questionsByTone={compiled.questionsByTone}
                    onCopyText={handleCopyText}
                    replyDraft={replyDraft}
                    onChangeReplyDraft={setReplyDraft}
                    proposedPatches={proposedPatches}
                    onGeneratePatchProposals={handleGeneratePatchProposals}
                    onApprovePatch={handleApprovePatch}
                    onRejectPatch={handleRejectPatch}
                  />
                )}

                {activeTab === "brief" && (
                  <BriefTab
                    records={records}
                    compiled={compiled}
                    editedBriefText={editedBriefText}
                    onChangeEditedBriefText={setEditedBriefText}
                    checkedChecklistIds={checkedChecklistIds}
                    onToggleChecklistItem={(id) =>
                      setCheckedChecklistIds((prev) => ({
                        ...prev,
                        [id]: !(prev[id] ?? false),
                      }))
                    }
                    onUpdateRecordStatement={handleEditRecord}
                    onAddManualRequirement={handleAddManualRequirement}
                    onRemoveRequirement={handleRemoveRequirement}
                    lastDeletedRecord={lastDeletedRecord}
                    onUndoDelete={handleUndoDelete}
                    onCopyText={handleCopyText}
                  />
                )}
              </div>
            </div>
          </main>

          {/* Sticky Mobile Copy Bar (< lg) */}
          <div
            className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t px-3 py-2 flex items-center justify-around gap-2"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule-strong)",
            }}
          >
            <button
              type="button"
              onClick={() => handleCopyText(editedBriefText, "Brief")}
              className="touch-target flex-1 py-2 rounded text-xs font-semibold text-white flex items-center justify-center gap-1"
              style={{ backgroundColor: "var(--teal)" }}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Brief</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyText(compiled.questionsByTone.whatsapp, "Ping")}
              className="touch-target flex-1 py-2 rounded text-xs font-semibold border flex items-center justify-center gap-1"
              style={{
                backgroundColor: "var(--paper-elevated)",
                borderColor: "var(--rule-strong)",
                color: "var(--ink)",
              }}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Ping</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
