import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  Copy,
  FileText,
  FlaskConical,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  Moon,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AcceptanceSection } from "./components/AcceptanceSection";
import { BriefTab } from "./components/BriefTab";
import { CommandPalette } from "./components/CommandPalette";
import { EvidenceTab } from "./components/EvidenceTab";
import { GuidedStepperBar, GUIDED_STAGES } from "./components/GuidedStepperBar";
import { PaperDocumentPane } from "./components/PaperDocumentPane";
import { ProductTourModal } from "./components/ProductTourModal";
import { QuestionsTab } from "./components/QuestionsTab";
import { ReliabilitySection } from "./components/ReliabilitySection";
import { RightInspectorPane } from "./components/RightInspectorPane";
import { Screen0Intake, type AnalysisStage } from "./components/Screen0Intake";
import { buildQuestionFromAssumption, detectSilentAssumptions } from "./engine/assumptions";
import { runAssumptionAuction } from "./engine/auction";
import { applyScopeChange, type ScopeChangeProposal } from "./engine/blastRadius";
import {
  SIMULATED_HALLUCINATION_RECORD,
  type BreakMePreset,
} from "./engine/breakme";
import { compileBrief } from "./engine/compile";
import {
  analyzeCrossMessageReply,
  resolveCrossMessageConflict,
  type ConflictResolutionAction,
} from "./engine/contradictions";
import { compileAcceptanceConditions } from "./engine/dod";
import { extractFallback } from "./engine/fallback";
import {
  addManualRecord,
  buildSourceCoverageAudit,
  confirmRecord,
  editRecord,
  ensureUniqueRecordIds,
  holdRecord,
  runGates,
} from "./engine/gate";
import { buildDecisionGraph, buildDefaultProjectGraph, findAffectedDecisionIds } from "./engine/graph";
import { applyApprovedPatches, proposeClientReplyPatches } from "./engine/patch";
import { maskPiiBeforeSend, restorePiiTokens } from "./engine/pii";
import { buildHandoverCapsule } from "./engine/capsule";
import { buildProjectDependencyGraph } from "./engine/projectGraph";
import { friendlyQuestionTitle } from "./utils/plainEnglish";
import { runMutationLaboratory } from "./engine/mutationLab";
import {
  generateNegotiationPackages,
  moveRequirementInPackage,
  renameNegotiationPackage,
} from "./engine/negotiation";
import { runVaguenessRadar } from "./engine/radar";
import { recomputeWithResolved } from "./engine/rank";
import { computeReadiness } from "./engine/readiness";
import { LlmExtractionSchema, migrateWorkspaceSnapshot } from "./engine/schema";
import { generateScenarios, proposeFromScenarioChoice } from "./engine/simulator";
import { createDefaultConstraintProfile, runScopeStressTest } from "./engine/stressTest";
import { createTimelineSnapshot, restoreTimelineSnapshot } from "./engine/timeline";
import type {
  AcceptanceCondition,
  AmbiguityCandidate,
  BlastRadiusReport,
  CapsuleImportPreview,
  Category,
  CrossMessageConflict,
  DecisionNode,
  DecisionResolution,
  LlmExtractionResult,
  MutationCaseResult,
  NegotiationPackage,
  ProcessingStateKind,
  ProjectGraphEdge,
  ProposedPatch,
  QuarantinedRecord,
  QuestionTemplate,
  RequirementRecord,
  SilentAssumption,
  SimulatorScenario,
  SourceMessage,
  StressConstraintProfile,
  TimelineSnapshot,
  TimelineTrigger,
} from "./engine/types";

const BreakMePanel = lazy(() =>
  import("./components/BreakMePanel").then((m) => ({ default: m.BreakMePanel }))
);
const OverviewSection = lazy(() =>
  import("./components/OverviewSection").then((m) => ({ default: m.OverviewSection }))
);
const BlastRadiusSection = lazy(() =>
  import("./components/BlastRadiusSection").then((m) => ({ default: m.BlastRadiusSection }))
);
const ScopeLabTab = lazy(() =>
  import("./components/ScopeLabTab").then((m) => ({ default: m.ScopeLabTab }))
);
const StressTestSection = lazy(() =>
  import("./components/StressTestSection").then((m) => ({ default: m.StressTestSection }))
);
const MutationLabSection = lazy(() =>
  import("./components/MutationLabSection").then((m) => ({ default: m.MutationLabSection }))
);
const NegotiationSection = lazy(() =>
  import("./components/NegotiationSection").then((m) => ({ default: m.NegotiationSection }))
);

export type StudioSection =
  | "overview"
  | "evidence"
  | "stress"
  | "mutations"
  | "scope"
  | "questions"
  | "acceptance"
  | "negotiation"
  | "brief"
  | "blast"
  | "reliability";

type MobilePane = "sources" | "workspace" | "inspector";

const STORAGE_KEY = "briefready_workspace_v2";

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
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

  // Studio Chrome & Layout State
  const [uiMode, setUiMode] = useState<"guided" | "expert">("guided");
  const [activeSection, setActiveSection] = useState<StudioSection>("evidence");
  const [intakeFollowUpText, setIntakeFollowUpText] = useState("");
  const [followUpDraft, setFollowUpDraft] = useState("");
  const [conflicts, setConflicts] = useState<CrossMessageConflict[]>([]);
  const [userEdges, setUserEdges] = useState<ProjectGraphEdge[]>([]);
  const [stressConstraints, setStressConstraints] = useState<StressConstraintProfile>(() =>
    createDefaultConstraintProfile("")
  );
  const [mutationTargetId, setMutationTargetId] = useState<string>("all");
  const [customNegotiationState, setCustomNegotiationState] = useState<{
    fingerprint: string;
    packages: NegotiationPackage[];
  } | null>(null);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [showLeftSource, setShowLeftSource] = useState(true);
  const [wideSourcePane, setWideSourcePane] = useState(false);
  const [showRightInspector, setShowRightInspector] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>("workspace");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [breakMeModalOpen, setBreakMeModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [showTourPrompt, setShowTourPrompt] = useState(true);

  // Async Extraction State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>("received");
  const [progressLabel, setProgressLabel] = useState("Running local Vagueness Radar...");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const analysisSeqRef = useRef(0);

  // Canonical Sources & Live Engine State
  const [engineMode, setEngineMode] = useState<"hybrid" | "offline_fallback">("offline_fallback");
  const [processingState, setProcessingState] = useState<ProcessingStateKind>("idle");
  const [extractTelemetry, setExtractTelemetry] = useState<{ modelUsed?: string; durationMs?: number }>({});
  const [sources, setSources] = useState<SourceMessage[]>([
    {
      id: "src_orig",
      kind: "original",
      label: "Original Request",
      text: "",
      receivedAt: "",
    },
  ]);
  const [activeSourceId, setActiveSourceId] = useState("src_orig");
  const [baseCandidates, setBaseCandidates] = useState<RequirementRecord[]>([]);
  const [aiExtraction, setAiExtraction] = useState<LlmExtractionResult | null>(null);
  const [ambiguities, setAmbiguities] = useState<AmbiguityCandidate[]>([]);
  const [records, setRecords] = useState<RequirementRecord[]>([]);
  const [quarantined, setQuarantined] = useState<QuarantinedRecord[]>([]);
  const [resolutions, setResolutions] = useState<Record<string, DecisionResolution>>({});

  // Studio Features State (Auction, Assumptions, Time Machine)
  const [auctionBudget, setAuctionBudget] = useState(3);
  const [dismissedAssumptionIds, setDismissedAssumptionIds] = useState<Set<string>>(new Set());
  const [queuedAssumptionIds, setQueuedAssumptionIds] = useState<Set<string>>(new Set());
  const [extraAssumptionNodes, setExtraAssumptionNodes] = useState<DecisionNode[]>([]);
  const [extraAssumptionQuestions, setExtraAssumptionQuestions] = useState<QuestionTemplate[]>([]);
  const [timeline, setTimeline] = useState<TimelineSnapshot[]>([]);
  const [inspectingSnapshotVersion, setInspectingSnapshotVersion] = useState<number | null>(null);

  // Workbench Editing & Interactions State
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [pulsedSpanId, setPulsedSpanId] = useState<string | null>(null);
  const [simulateHallucination, setSimulateHallucination] = useState(false);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const [editedBriefText, setEditedBriefText] = useState("");
  const [isBriefManuallyEdited, setIsBriefManuallyEdited] = useState(false);
  const [hasBriefConflict, setHasBriefConflict] = useState(false);
  const lastAutoBriefRef = useRef("");
  const [completedChecklistIds, setCompletedChecklistIds] = useState<Record<string, boolean>>({});
  const [acceptanceConditions, setAcceptanceConditions] = useState<AcceptanceCondition[]>([]);
  const [lastDeletedRecord, setLastDeletedRecord] = useState<RequirementRecord | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [proposedPatches, setProposedPatches] = useState<ProposedPatch[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Global Keyboard Shortcuts (Ctrl/Cmd + K and 1-7 section hotkeys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        setCommandPaletteOpen(false);
        setBreakMeModalOpen(false);
        return;
      }
      if (screen !== "workbench" || commandPaletteOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (document.activeElement?.tagName ?? "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "1") setActiveSection("overview");
      if (e.key === "2") setActiveSection("evidence");
      if (e.key === "3") setActiveSection("scope");
      if (e.key === "4") setActiveSection("questions");
      if (e.key === "5") setActiveSection("acceptance");
      if (e.key === "6") setActiveSection("blast");
      if (e.key === "7") setActiveSection("brief");
      if (e.key === "8") setActiveSection("reliability");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, commandPaletteOpen]);

  // Opt-in localStorage persistence (v3 schema)
  useEffect(() => {
    if (!saveLocallyOptIn || screen !== "workbench") return;
    try {
      const payload = {
        version: 3 as const,
        uiMode,
        engineMode,
        sources,
        records,
        resolutions,
        conflicts,
        userEdges,
        completedChecklistIds,
        editedBriefText,
        isBriefManuallyEdited,
        acceptanceConditions,
        timeline,
        dismissedAssumptionIds: Array.from(dismissedAssumptionIds),
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setHasLocalSavedData(true);
    } catch {
      // Ignore storage quota errors
    }
  }, [
    saveLocallyOptIn,
    screen,
    uiMode,
    engineMode,
    sources,
    records,
    resolutions,
    conflicts,
    userEdges,
    completedChecklistIds,
    editedBriefText,
    isBriefManuallyEdited,
    acceptanceConditions,
    timeline,
    dismissedAssumptionIds,
  ]);

  const handleRestoreLocalDraft = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = migrateWorkspaceSnapshot(JSON.parse(raw));
      if (!parsed.success) {
        localStorage.removeItem(STORAGE_KEY);
        setHasLocalSavedData(false);
        setErrorBanner("Saved local draft had an invalid format and was cleared safely.");
        return;
      }
      const snap = parsed.data;
      setUiMode(snap.uiMode ?? "guided");
      setEngineMode(snap.engineMode);
      setSources(snap.sources);
      setActiveSourceId(snap.sources[0]?.id ?? "src_orig");
      setInputText(snap.sources[0]?.text ?? "");
      setRecords(ensureUniqueRecordIds(snap.records));
      setResolutions(snap.resolutions);
      setConflicts(snap.conflicts ?? []);
      setUserEdges(snap.userEdges ?? []);
      setCompletedChecklistIds(snap.completedChecklistIds);
      setEditedBriefText(snap.editedBriefText);
      setIsBriefManuallyEdited(snap.isBriefManuallyEdited);
      lastAutoBriefRef.current = snap.editedBriefText;
      setHasBriefConflict(false);
      setAcceptanceConditions(snap.acceptanceConditions);
      setTimeline(snap.timeline ?? []);
      setDismissedAssumptionIds(new Set(snap.dismissedAssumptionIds ?? []));
      setInspectingSnapshotVersion(null);
      setSaveLocallyOptIn(true);
      setScreen("workbench");
      setActiveSection(snap.uiMode === "expert" ? "overview" : "evidence");
      showToast("Restored validated local workspace");
    } catch {
      setErrorBanner("Could not restore saved draft.");
    }
  };

  const handleDeleteLocalData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem("briefready_workspace_v1");
    } catch {
      // Ignore
    }
    setHasLocalSavedData(false);
    setSaveLocallyOptIn(false);
    showToast("Local workspace data deleted");
  };

  // Active vs Read-Only Inspected Snapshot Data
  const inspectedSnapshot = useMemo(
    () =>
      inspectingSnapshotVersion !== null
        ? timeline.find((s) => s.version === inspectingSnapshotVersion) ?? null
        : null,
    [inspectingSnapshotVersion, timeline]
  );
  const isReadOnlySnapshot = inspectedSnapshot !== null;
  const displayRecords = inspectedSnapshot ? inspectedSnapshot.records : records;
  const displayResolutions = inspectedSnapshot ? inspectedSnapshot.resolutions : resolutions;
  const displayAcceptance = inspectedSnapshot
    ? inspectedSnapshot.acceptanceConditions
    : acceptanceConditions;

  const originalSourceText = sources[0]?.text ?? inputText;
  const radar = useMemo(() => runVaguenessRadar(originalSourceText), [originalSourceText]);
  const scenarios = useMemo(
    () => generateScenarios(originalSourceText, aiExtraction?.hypothetical_branches),
    [originalSourceText, aiExtraction]
  );

  // Merge adaptive graph + any queued silent-assumption nodes/questions cleanly
  const graph = useMemo(() => {
    const baseGraph = buildDefaultProjectGraph(displayRecords, originalSourceText, {
      aiExtraction,
      resolutions: displayResolutions,
    });
    if (extraAssumptionNodes.length === 0 && extraAssumptionQuestions.length === 0) {
      return baseGraph;
    }
    const mergedNodes = Array.from(baseGraph.nodes.values());
    for (const en of extraAssumptionNodes) {
      if (!mergedNodes.some((n) => n.id === en.id)) {
        mergedNodes.push({
          ...en,
          resolved: Boolean(displayResolutions[en.id]),
        });
      }
    }
    const mergedQs = [...baseGraph.questions];
    for (const eq of extraAssumptionQuestions) {
      if (!mergedQs.some((q) => q.id === eq.id)) {
        mergedQs.push(eq);
      }
    }
    return buildDecisionGraph(mergedNodes, mergedQs);
  }, [
    displayRecords,
    originalSourceText,
    aiExtraction,
    displayResolutions,
    extraAssumptionNodes,
    extraAssumptionQuestions,
  ]);

  const resolvedDecisionIdSet = useMemo(() => {
    const ids = new Set<string>(Object.keys(displayResolutions));
    for (const n of graph.nodes.values()) {
      if (n.resolved) ids.add(n.id);
    }
    return ids;
  }, [graph, displayResolutions]);

  const ranker = useMemo(
    () => recomputeWithResolved(graph, resolvedDecisionIdSet),
    [graph, resolvedDecisionIdSet]
  );

  const readiness = useMemo(
    () =>
      computeReadiness(displayRecords, ranker.active, {
        suppressedQuestions: ranker.suppressed,
        resolutions: displayResolutions,
        nodes: Array.from(graph.nodes.values()),
      }),
    [displayRecords, ranker.active, ranker.suppressed, displayResolutions, graph]
  );

  const silentAssumptions = useMemo(
    () =>
      detectSilentAssumptions(
        originalSourceText,
        displayRecords,
        scenarios,
        graph,
        dismissedAssumptionIds,
        queuedAssumptionIds
      ),
    [originalSourceText, displayRecords, scenarios, graph, dismissedAssumptionIds, queuedAssumptionIds]
  );

  const projectGraph = useMemo(
    () =>
      buildProjectDependencyGraph({
        originalText: originalSourceText,
        records: displayRecords,
        decisionGraph: graph,
        rankedQuestions: [...ranker.active, ...ranker.suppressed],
        acceptanceConditions: displayAcceptance,
        userEdges,
      }),
    [originalSourceText, displayRecords, graph, ranker.active, ranker.suppressed, displayAcceptance, userEdges]
  );

  const sourceCoverageAudit = useMemo(
    () => buildSourceCoverageAudit(originalSourceText, displayRecords, quarantined),
    [originalSourceText, displayRecords, quarantined]
  );

  const auctionSummary = useMemo(
    () => runAssumptionAuction(ranker, graph, auctionBudget, resolvedDecisionIdSet),
    [ranker, graph, auctionBudget, resolvedDecisionIdSet]
  );

  const stressReport = useMemo(
    () =>
      runScopeStressTest({
        originalText: originalSourceText,
        records: displayRecords,
        acceptanceConditions: displayAcceptance,
        resolutions: displayResolutions,
        projectGraph,
        constraints: stressConstraints,
      }),
    [originalSourceText, displayRecords, displayAcceptance, displayResolutions, projectGraph, stressConstraints]
  );

  const mutationReport = useMemo(
    () =>
      runMutationLaboratory(displayRecords, displayAcceptance, {
        targetRecordId: mutationTargetId === "all" ? undefined : mutationTargetId,
        maxRecords: 8,
      }),
    [displayRecords, displayAcceptance, mutationTargetId]
  );

  const scopePackageFingerprint = useMemo(
    () =>
      `${displayRecords.map((r) => `${r.id}:${r.status}:${r.polarity}:${r.statement}`).join("|")}::${displayAcceptance.map((a) => `${a.id}:${a.status}`).join("|")}`,
    [displayRecords, displayAcceptance]
  );

  const autoNegotiationPackages = useMemo(
    () =>
      generateNegotiationPackages({
        records: displayRecords,
        acceptanceConditions: displayAcceptance,
        decisionGraph: graph,
        projectGraph,
        stressReport,
      }),
    [displayRecords, displayAcceptance, graph, projectGraph, stressReport]
  );

  const negotiationPackages =
    customNegotiationState && customNegotiationState.fingerprint === scopePackageFingerprint
      ? customNegotiationState.packages
      : autoNegotiationPackages;

  const nextBestAction = useMemo(() => {
    const openConflicts = conflicts.filter((c) => c.resolutionStatus === "unresolved").length;
    if (openConflicts > 0) {
      return {
        label: `Resolve ${openConflicts} cross-message conflict${openConflicts > 1 ? "s" : ""}`,
        section: "evidence" as const,
      };
    }
    if (quarantined.length > 0) {
      return {
        label: `Review ${quarantined.length} blocked claim${quarantined.length > 1 ? "s" : ""}`,
        section: "reliability" as const,
      };
    }
    const openP0 = ranker.active.find((q) => q.tier === "P0");
    if (openP0) {
      return {
        label:
          uiMode === "guided"
            ? `Answer: ${friendlyQuestionTitle(openP0.id, openP0.targetCategory)}`
            : `Answer ${openP0.id} (${openP0.tier})`,
        section: "questions" as const,
      };
    }
    const highStress = stressReport.findings.filter((f) => f.kind === "explicit_constraint_conflict").length;
    if (highStress > 0) {
      return {
        label: `Check ${highStress} feasibility conflict${highStress > 1 ? "s" : ""}`,
        section: "stress" as const,
      };
    }
    if (scenarios.length > 0 && ranker.active.length > 0) {
      return {
        label: "Compare scope paths in Lab",
        section: "scope" as const,
      };
    }
    if (mutationReport.coverageGapCount > 0) {
      return {
        label: `Close ${mutationReport.coverageGapCount} DoD test gap(s)`,
        section: "mutations" as const,
      };
    }
    const pendingDod = displayAcceptance.filter((a) => a.status === "proposed" || a.needsReview).length;
    if (pendingDod > 0) {
      return {
        label: `Approve ${pendingDod} acceptance condition${pendingDod > 1 ? "s" : ""}`,
        section: "acceptance" as const,
      };
    }
    return {
      label: "Verify & export final brief",
      section: "brief" as const,
    };
  }, [conflicts, quarantined.length, ranker.active, stressReport.findings, scenarios.length, mutationReport.coverageGapCount, displayAcceptance]);

  // Sync live DoD acceptance conditions on live record edits
  useEffect(() => {
    setAcceptanceConditions((prev) => compileAcceptanceConditions(records, prev));
  }, [records]);

  const compiled = useMemo(
    () =>
      compileBrief(originalSourceText, displayRecords, ranker.active, {
        acceptanceConditions: displayAcceptance,
        completedChecklistIds,
      }),
    [originalSourceText, displayRecords, ranker.active, displayAcceptance, completedChecklistIds]
  );

  // Conflict-aware brief preservation
  useEffect(() => {
    if (isReadOnlySnapshot) return;
    if (compiled.briefText === lastAutoBriefRef.current) return;
    if (!isBriefManuallyEdited) {
      setEditedBriefText(compiled.briefText);
      lastAutoBriefRef.current = compiled.briefText;
      setHasBriefConflict(false);
    } else {
      setHasBriefConflict(true);
    }
  }, [compiled.briefText, isBriefManuallyEdited, isReadOnlySnapshot]);

  const recordSnapshot = useCallback(
    (
      trigger: TimelineTrigger,
      description: string,
      nextRecords: RequirementRecord[],
      nextResolutions: Record<string, DecisionResolution>,
      nextAcceptance: AcceptanceCondition[],
      rawTextForGraph: string,
      nextConflicts?: CrossMessageConflict[]
    ) => {
      const g = buildDefaultProjectGraph(nextRecords, rawTextForGraph, {
        aiExtraction,
        resolutions: nextResolutions,
      });
      const rIds = new Set<string>(Object.keys(nextResolutions));
      for (const n of g.nodes.values()) if (n.resolved) rIds.add(n.id);
      const rk = recomputeWithResolved(g, rIds);
      const rd = computeReadiness(nextRecords, rk.active, {
        suppressedQuestions: rk.suppressed,
        resolutions: nextResolutions,
        nodes: Array.from(g.nodes.values()),
      });
      setTimeline((prev) =>
        createTimelineSnapshot({
          trigger,
          description,
          records: nextRecords,
          resolutions: nextResolutions,
          acceptanceConditions: nextAcceptance,
          conflicts: nextConflicts ?? conflicts,
          readiness: rd,
          previous: prev,
        })
      );
    },
    [aiExtraction, conflicts]
  );

  const applyPipelineCandidates = useCallback(
    (
      rawText: string,
      candidates: RequirementRecord[],
      mode: "hybrid" | "offline_fallback",
      injectHallucination: boolean,
      llmMeta?: LlmExtractionResult | null,
      ambiguityList: AmbiguityCandidate[] = []
    ) => {
      const combinedCandidates = injectHallucination
        ? [
            ...candidates,
            {
              ...SIMULATED_HALLUCINATION_RECORD,
              source_id: "src_orig",
              offsets: null,
              provenance: "client_quote" as const,
            },
          ]
        : candidates;

      const gate = runGates(combinedCandidates, rawText, "src_orig");
      const origSrc: SourceMessage = {
        id: "src_orig",
        kind: "original",
        label: "Original Request",
        text: rawText,
        receivedAt: new Date().toISOString(),
      };
      const initDod = compileAcceptanceConditions(gate.accepted);

      const initialSources: SourceMessage[] = [origSrc];
      let initialConflicts: CrossMessageConflict[] = [];
      if (intakeFollowUpText.trim()) {
        const replySrc: SourceMessage = {
          id: "src_reply_1",
          kind: "client_reply",
          label: "Follow-Up Client Reply",
          text: intakeFollowUpText.trim(),
          receivedAt: new Date().toISOString(),
        };
        initialSources.push(replySrc);
        initialConflicts = analyzeCrossMessageReply(
          gate.accepted,
          initialSources,
          replySrc.text,
          replySrc.id
        );
      }

      setSources(initialSources);
      setActiveSourceId("src_orig");
      setBaseCandidates(candidates);
      setAiExtraction(llmMeta ?? null);
      setAmbiguities(ambiguityList);
      setRecords(gate.accepted);
      setQuarantined(gate.quarantined);
      setConflicts(initialConflicts);
      setUserEdges([]);
      setStressConstraints(createDefaultConstraintProfile(rawText, gate.accepted));
      setMutationTargetId("all");
      setCustomNegotiationState(null);
      setFollowUpDraft("");
      setEngineMode(mode);
      setResolutions({});
      setExtraAssumptionNodes([]);
      setExtraAssumptionQuestions([]);
      setDismissedAssumptionIds(new Set());
      setQueuedAssumptionIds(new Set());
      setProposedPatches([]);
      setReplyDraft("");
      setCompletedChecklistIds({});
      setAcceptanceConditions(initDod);
      setIsBriefManuallyEdited(false);
      setHasBriefConflict(false);
      lastAutoBriefRef.current = "";
      setLastDeletedRecord(null);
      setInspectingSnapshotVersion(null);
      setSelectedRecordId(gate.accepted[0]?.id ?? null);
      setFocusMode(false);
      setShowRightInspector(uiMode === "expert");
      setActiveSection("evidence");
      setMobilePane("workspace");
      setScreen("workbench");

      // Record baseline v1 Time Machine snapshot
      const g = buildDefaultProjectGraph(gate.accepted, rawText, { aiExtraction: llmMeta ?? null });
      const rk = recomputeWithResolved(g, new Set());
      const rd = computeReadiness(gate.accepted, rk.active, {
        suppressedQuestions: rk.suppressed,
        nodes: Array.from(g.nodes.values()),
      });
      setTimeline(
        createTimelineSnapshot({
          trigger: "initial",
          description: mode === "hybrid" ? "Initial Gemini + Evidence Gate analysis" : "Initial local deterministic analysis",
          records: gate.accepted,
          resolutions: {},
          acceptanceConditions: initDod,
          conflicts: initialConflicts,
          readiness: rd,
          previous: [],
        })
      );
    },
    [intakeFollowUpText]
  );

  const runLocalOnly = useCallback(
    (overrideText?: string, injectedLlm?: LlmExtractionResult) => {
      const raw = overrideText ?? inputText;
      setErrorBanner(null);

      if (injectedLlm) {
        const cands: RequirementRecord[] = injectedLlm.records.map((r) => ({
          ...r,
          source_id: "src_orig",
          offsets: null,
          provenance: "client_quote",
        }));
        applyPipelineCandidates(
          raw,
          cands,
          "hybrid",
          simulateHallucination,
          injectedLlm,
          injectedLlm.ambiguity_candidates
        );
        return;
      }

      const fb = extractFallback(raw);
      setExtractTelemetry({});
      applyPipelineCandidates(
        raw,
        fb.records,
        "offline_fallback",
        simulateHallucination,
        null,
        fb.ambiguity_candidates
      );
      const fbGate = runGates(fb.records, raw, "src_orig");
      setProcessingState(
        fbGate.quarantined.length > 0 || (fbGate.sourceCoverage?.unprocessedCount ?? 0) > 0
          ? "needs_review"
          : "offline_completed"
      );
    },
    [inputText, applyPipelineCandidates, simulateHallucination]
  );

  const runOnlineAnalysis = useCallback(
    async (overrideText?: string) => {
      const raw = overrideText ?? inputText;
      if (!raw.trim()) return;
      if (raw.length > 8000) {
        setErrorBanner("Request exceeds 8,000 characters. Shorten before online extraction.");
        return;
      }

      const reqSeq = ++analysisSeqRef.current;
      setErrorBanner(null);
      setIsAnalyzing(true);
      setProcessingState("ai_in_progress");
      setExtractTelemetry({});
      setAnalysisStage("received");
      setProgressLabel("Request received — running local Vagueness Radar...");

      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), 12_000);

      try {
        const pii = maskPii ? maskPiiBeforeSend(raw) : { maskedText: raw, redactions: [] };
        setAnalysisStage("extracting");
        setProgressLabel("Extracting candidate claims via /api/extract...");

        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ text: pii.maskedText }),
        });

        if (reqSeq !== analysisSeqRef.current) return;
        if (!res.ok) throw new Error(`API status ${res.status}`);

        const json = (await res.json()) as {
          fallback: boolean;
          reason?: string;
          modelUsed?: string;
          durationMs?: number;
          data?: LlmExtractionResult;
        };

        if (reqSeq !== analysisSeqRef.current) return;
        setExtractTelemetry({ modelUsed: json.modelUsed, durationMs: json.durationMs });

        if (json.fallback || !json.data) {
          setAnalysisStage("verifying");
          setProgressLabel("Switching to offline deterministic compiler...");
          runLocalOnly(raw);
          setProcessingState(json.reason === "timeout" ? "timed_out" : "ai_unavailable");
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
          setProcessingState("needs_review");
          setErrorBanner("Unexpected model output; completed safely with the Offline engine.");
          return;
        }

        setAnalysisStage("verifying");
        setProgressLabel("Verifying quotes against source offsets...");
        const restoredCandidates: RequirementRecord[] = valid.data.records.map((r) => ({
          ...r,
          source_id: "src_orig",
          statement: restorePiiTokens(r.statement, pii.redactions),
          source_quote: r.source_quote ? restorePiiTokens(r.source_quote, pii.redactions) : null,
          offsets: null,
          provenance: "client_quote",
        }));

        const restoredAmbiguities = valid.data.ambiguity_candidates.map((a) => ({
          ...a,
          phrase: restorePiiTokens(a.phrase, pii.redactions),
          reason: restorePiiTokens(a.reason, pii.redactions),
        }));

        setAnalysisStage("mapping");
        setProgressLabel("Mapping decision dependencies & compiling brief...");
        setAnalysisStage("compiling");
        applyPipelineCandidates(
          raw,
          restoredCandidates,
          "hybrid",
          simulateHallucination,
          valid.data,
          restoredAmbiguities
        );
        const aiGateCheck = runGates(restoredCandidates, raw, "src_orig");
        setProcessingState(
          aiGateCheck.quarantined.length > 0 ? "needs_review" : "ai_completed"
        );
      } catch (err) {
        if (reqSeq !== analysisSeqRef.current) return;
        const aborted = err instanceof DOMException && err.name === "AbortError";
        runLocalOnly(raw);
        setProcessingState(aborted ? "timed_out" : "ai_unavailable");
        setErrorBanner(
          aborted
            ? "Request timed out or cancelled (12s budget). Completed safely with the Offline engine."
            : "Could not reach /api/extract. Completed safely with the Offline engine."
        );
      } finally {
        clearTimeout(timeoutId);
        if (reqSeq === analysisSeqRef.current) {
          abortRef.current = null;
          setIsAnalyzing(false);
        }
      }
    },
    [inputText, maskPii, runLocalOnly, applyPipelineCandidates, simulateHallucination]
  );

  const handleToggleHallucination = (val: boolean) => {
    setSimulateHallucination(val);
    if (screen === "workbench") {
      const combined = val
        ? [
            ...baseCandidates,
            {
              ...SIMULATED_HALLUCINATION_RECORD,
              source_id: "src_orig",
              offsets: null,
              provenance: "client_quote" as const,
            },
          ]
        : baseCandidates;
      const gate = runGates(combined, originalSourceText, "src_orig");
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
    setBreakMeModalOpen(false);
    runLocalOnly(preset.text, preset.injectedLlm);
    setActiveSection("reliability");
    showToast(`Executed adversarial test: ${preset.title}`);
  };

  const handleSelectRecordFromPaper = (id: string) => {
    setSelectedRecordId(id);
    setActiveSection("evidence");
    setMobilePane("workspace");
    setTimeout(() => {
      document.getElementById(`audit-card-${id}`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  };

  const handleSelectRecordFromList = (id: string) => {
    const rec = displayRecords.find((r) => r.id === id);
    if (rec) {
      const targetSrc =
        rec.offsets && !rec.stale_evidence
          ? rec.source_id ?? "src_orig"
          : rec.reply_source_id ?? rec.source_id ?? "src_orig";
      if (sources.some((s) => s.id === targetSrc)) {
        setActiveSourceId(targetSrc);
      }
    }
    setSelectedRecordId(id);
    setPulsedSpanId(id);
    setTimeout(() => setPulsedSpanId(null), 1900);
    setTimeout(() => {
      document.getElementById(`paper-span-${id}`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 40);
  };

  const reopenAffectedDecisions = useCallback(
    (changedRec: RequirementRecord, currentResolutions: Record<string, DecisionResolution>) => {
      const affected = findAffectedDecisionIds(changedRec, Array.from(graph.nodes.values()));
      const next = { ...currentResolutions };
      let reopenedCount = 0;
      for (const id of affected) {
        if (next[id]) {
          delete next[id];
          reopenedCount++;
        }
      }
      return { nextResolutions: next, reopenedCount };
    },
    [graph]
  );

  const handleConfirmRecord = (id: string) => {
    if (isReadOnlySnapshot) return;
    const target = records.find((r) => r.id === id);
    const nextRecords = records.map((r) => (r.id === id ? confirmRecord(r) : r));
    setRecords(nextRecords);
    const nextDod = compileAcceptanceConditions(nextRecords, acceptanceConditions);
    recordSnapshot(
      "requirement_confirmed",
      `Confirmed/approved: ${target?.statement ?? id}`,
      nextRecords,
      resolutions,
      nextDod,
      originalSourceText
    );
    if (target && (target.user_edited || target.provenance === "builder_proposed" || !target.evidence_valid)) {
      showToast("Marked Builder-Approved [Awaiting Client] — not client-confirmed");
    } else {
      showToast("Requirement confirmed with verified client quote");
    }
  };

  const handleBulkConfirmVerified = () => {
    if (isReadOnlySnapshot) return;
    let promoted = 0;
    const nextRecords = records.map((r) => {
      const eligible =
        r.status === "unclear" &&
        r.provenance !== "builder_proposed" &&
        r.evidence_valid !== false &&
        r.stale_evidence !== true &&
        !r.user_edited &&
        r.semantic_support !== "mismatch" &&
        !r.flags?.includes("AMBIGUOUS_QUOTE") &&
        Boolean(r.source_quote && r.offsets);
      if (!eligible) return r;
      promoted++;
      return confirmRecord(r);
    });
    if (promoted === 0) {
      showToast("No unconfirmed records pass strict client-quote evidence gates");
      return;
    }
    setRecords(nextRecords);
    const nextDod = compileAcceptanceConditions(nextRecords, acceptanceConditions);
    recordSnapshot(
      "requirement_confirmed",
      `Confirmed ${promoted} quote-verified item(s)`,
      nextRecords,
      resolutions,
      nextDod,
      originalSourceText
    );
    showToast(`Confirmed ${promoted} quote-verified requirement(s)`);
  };

  const handleHoldRecord = (id: string) => {
    if (isReadOnlySnapshot) return;
    const rec = records.find((r) => r.id === id);
    const nextRecords = records.map((r) => (r.id === id ? holdRecord(r) : r));
    const nextRes = rec ? reopenAffectedDecisions(rec, resolutions).nextResolutions : resolutions;
    setRecords(nextRecords);
    setResolutions(nextRes);
    const nextDod = compileAcceptanceConditions(nextRecords, acceptanceConditions);
    recordSnapshot(
      "requirement_held",
      `Held as [To be confirmed]: ${rec?.statement ?? id}`,
      nextRecords,
      nextRes,
      nextDod,
      originalSourceText
    );
    showToast("Requirement placed on hold [TBC]");
  };

  const handleEditRecord = (id: string, statement: string) => {
    if (isReadOnlySnapshot) return;
    const rec = records.find((r) => r.id === id);
    const nextRecords = records.map((r) => (r.id === id ? editRecord(r, { statement }) : r));
    const { nextResolutions, reopenedCount } = rec
      ? reopenAffectedDecisions(rec, resolutions)
      : { nextResolutions: resolutions, reopenedCount: 0 };
    setRecords(nextRecords);
    setResolutions(nextResolutions);
    const nextDod = compileAcceptanceConditions(nextRecords, acceptanceConditions);
    recordSnapshot(
      "requirement_edited",
      `Edited "${rec?.statement ?? id}" -> "${statement}"`,
      nextRecords,
      nextResolutions,
      nextDod,
      originalSourceText
    );
    showToast(
      reopenedCount > 0
        ? `Edited (quote invalidated, ${reopenedCount} linked decision(s) reopened)`
        : "Requirement edited — prior quote invalidated until re-verified"
    );
  };

  const handleDismissAssumption = (id: string) => {
    setDismissedAssumptionIds((prev) => new Set([...prev, id]));
    showToast("Assumption dismissed");
  };

  const handleQueueAssumptionQuestion = (assumption: SilentAssumption) => {
    const built = buildQuestionFromAssumption(assumption, graph);
    if (!built) {
      setQueuedAssumptionIds((prev) => new Set([...prev, assumption.id]));
      showToast("Related clarification question is already in Clarifications");
      return;
    }
    if (!graph.nodes.has(built.decisionNodeId)) {
      setExtraAssumptionNodes((prev) => [
        ...prev,
        {
          id: built.decisionNodeId,
          label: assumption.title,
          category: assumption.category,
          importance: 3,
          parents: [],
          resolved: false,
          supportingCategories: [assumption.category],
        },
      ]);
    }
    setExtraAssumptionQuestions((prev) => [...prev, built.question]);
    setQueuedAssumptionIds((prev) => new Set([...prev, assumption.id]));
    showToast("Converted assumption into ranked clarification question");
  };

  const handleResolveSimulatorChoice = (
    scenario: SimulatorScenario,
    choice: "A" | "B" | "Other" | "Not sure"
  ) => {
    if (isReadOnlySnapshot) return;
    if (choice === "A" || choice === "B") {
      const proposed = proposeFromScenarioChoice(scenario, choice);
      const nextRecords = ensureUniqueRecordIds([
        ...records.filter((r) => r.id !== proposed.id),
        proposed,
      ]);
      setRecords(nextRecords);
      showToast(`Proposed Option ${choice} queued [Unconfirmed] — not added to Confirmed scope`);
    } else {
      showToast(`Marked "${choice}" — question remains active in Clarifications`);
    }
    setActiveSection("questions");
  };

  const handleSaveDecisionResolution = (resolution: DecisionResolution) => {
    if (isReadOnlySnapshot) return;
    const trimmedAns = resolution.answerText.trim();
    if (
      !trimmedAns ||
      /^(not\s+sure|not\s+decided|unsure|other|tbd)$/i.test(trimmedAns)
    ) {
      showToast(
        `"${trimmedAns || "Empty"}" does not resolve a decision — enter concrete scope or N/A reason.`
      );
      return;
    }
    const nextRes = { ...resolutions, [resolution.decisionId]: resolution };
    setResolutions(nextRes);
    recordSnapshot(
      "decision_resolved",
      `Answered ${resolution.decisionId}: ${resolution.answerText}`,
      records,
      nextRes,
      acceptanceConditions,
      originalSourceText
    );
    showToast(`Decision ${resolution.decisionId} recorded`);
  };

  const handleReopenDecision = (decisionId: string) => {
    if (isReadOnlySnapshot) return;
    const nextRes = { ...resolutions };
    delete nextRes[decisionId];
    setResolutions(nextRes);
    recordSnapshot(
      "decision_reopened",
      `Reopened decision ${decisionId}`,
      records,
      nextRes,
      acceptanceConditions,
      originalSourceText
    );
    showToast(`Reopened decision ${decisionId}`);
  };

  const handleGeneratePatchProposals = () => {
    const replyNum = sources.filter((s) => s.kind === "client_reply").length + 1;
    const replySourceId = `src_reply_${replyNum}`;
    const proposals = proposeClientReplyPatches(records, ranker.active, replyDraft, replySourceId);
    setProposedPatches(proposals);
    if (proposals.length === 0) {
      showToast("No matching answers detected in reply (try e.g. '5 pages, Dec 20, Option A')");
    } else {
      showToast(`${proposals.length} proposed change(s) ready for approval`);
    }
  };

  const handleApprovePatch = (patchId: string) => {
    if (isReadOnlySnapshot) return;
    const target = proposedPatches.find((p) => p.patchId === patchId);
    if (!target) return;

    if (replyDraft.trim()) {
      setSources((prev) => {
        if (prev.some((s) => s.id === target.replySourceId)) return prev;
        const replyIndex = prev.filter((s) => s.kind === "client_reply").length + 1;
        return [
          ...prev,
          {
            id: target.replySourceId,
            kind: "client_reply",
            label: `Client Reply #${replyIndex}`,
            text: replyDraft.trim(),
            receivedAt: new Date().toISOString(),
          },
        ];
      });
    }

    const result = applyApprovedPatches(records, [{ ...target, decisionState: "approved" }]);
    const nextRes = { ...resolutions };
    for (const dId of result.resolvedDecisionIds) {
      nextRes[dId] = {
        decisionId: dId,
        kind: "client_answer",
        answerText: target.replyQuote,
        sourceId: target.replySourceId,
        resolvedAt: new Date().toISOString(),
      };
    }

    setRecords(result.updatedRecords);
    setResolutions(nextRes);
    setProposedPatches((prev) =>
      prev.map((p) => (p.patchId === patchId ? { ...p, decisionState: "approved" } : p))
    );
    const nextDod = compileAcceptanceConditions(result.updatedRecords, acceptanceConditions);
    recordSnapshot(
      "reply_patched",
      `Accepted client reply: "${target.replyQuote}"`,
      result.updatedRecords,
      nextRes,
      nextDod,
      originalSourceText
    );
    showToast("Reply change approved & anchored to reply source");
  };

  const handleRejectPatch = (patchId: string) => {
    setProposedPatches((prev) =>
      prev.map((p) => (p.patchId === patchId ? { ...p, decisionState: "rejected" } : p))
    );
    showToast("Proposed change rejected");
  };

  const handleAddManualRequirement = (category: Category, statement: string) => {
    if (isReadOnlySnapshot) return;
    const rec = addManualRecord({ id: `manual_${Date.now()}`, category, statement });
    const nextRecords = ensureUniqueRecordIds([...records, rec]);
    setRecords(nextRecords);
    const nextDod = compileAcceptanceConditions(nextRecords, acceptanceConditions);
    recordSnapshot(
      "manual_added",
      `Proposed deliverable: ${statement}`,
      nextRecords,
      resolutions,
      nextDod,
      originalSourceText
    );
    showToast("Added as Builder-Proposed [Unconfirmed]");
  };

  const handleRemoveRequirement = (id: string) => {
    if (isReadOnlySnapshot) return;
    const target = records.find((r) => r.id === id);
    if (!target) return;
    setLastDeletedRecord(target);
    const nextRecords = records.filter((r) => r.id !== id);
    const { nextResolutions } = reopenAffectedDecisions(target, resolutions);
    setRecords(nextRecords);
    setResolutions(nextResolutions);
  };

  const handleUndoDelete = () => {
    if (!lastDeletedRecord || isReadOnlySnapshot) return;
    setRecords((prev) => ensureUniqueRecordIds([...prev, lastDeletedRecord]));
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

  const handleAnalyzeFollowUp = () => {
    if (isReadOnlySnapshot || !followUpDraft.trim()) return;
    const replyNum = sources.filter((s) => s.kind === "client_reply").length + 1;
    const replyId = `src_reply_${replyNum}`;
    const replySrc: SourceMessage = {
      id: replyId,
      kind: "client_reply",
      label: `Client Reply #${replyNum}`,
      text: followUpDraft.trim(),
      receivedAt: new Date().toISOString(),
    };
    const nextSources = [...sources, replySrc];
    const detected = analyzeCrossMessageReply(records, nextSources, replySrc.text, replyId);
    setSources(nextSources);
    setActiveSourceId(replyId);
    setFollowUpDraft("");
    if (detected.length > 0) {
      setConflicts((prev) => [...prev, ...detected]);
      showToast(`Detected ${detected.length} cross-message change/contradiction(s)`);
    } else {
      showToast("Saved follow-up reply (no direct contradiction found)");
    }
  };

  const handleResolveConflict = (conflictId: string, action: ConflictResolutionAction) => {
    if (isReadOnlySnapshot) return;
    const resolvedOut = resolveCrossMessageConflict(records, conflicts, conflictId, action);
    setRecords(resolvedOut.updatedRecords);
    setConflicts(resolvedOut.updatedConflicts);
    const nextDod = compileAcceptanceConditions(resolvedOut.updatedRecords, acceptanceConditions);
    recordSnapshot(
      "reply_patched",
      `Conflict resolution (${action.replace(/_/g, " ")}) for ${conflictId}`,
      resolvedOut.updatedRecords,
      resolutions,
      nextDod,
      originalSourceText
    );
    showToast(`Conflict resolved: ${action.replace(/_/g, " ")}`);
  };

  const handleApplyScopeChange = (proposal: ScopeChangeProposal, report: BlastRadiusReport) => {
    if (isReadOnlySnapshot) return;
    const res = applyScopeChange(proposal, {
      originalText: originalSourceText,
      records,
      resolutions,
      acceptanceConditions,
      userEdges,
    });
    if (res.alreadyApplied) {
      showToast("Change is already reflected in workspace (no duplicate created)");
      return;
    }
    setRecords(res.records);
    setResolutions(res.resolutions);
    setAcceptanceConditions(res.acceptanceConditions);
    recordSnapshot(
      "requirement_edited",
      `Blast Radius applied (${report.triggerLabel}): ${proposal.proposedStatement}`,
      res.records,
      res.resolutions,
      res.acceptanceConditions,
      originalSourceText
    );
    showToast(
      `Applied change (${report.directImpacts.length} direct, ${report.invalidatedAcceptanceIds.length} DoD flagged for review)`
    );
  };

  const handleAddUserEdge = (edge: ProjectGraphEdge) => {
    setUserEdges((prev) => [...prev, edge]);
    showToast(`Added dependency edge: ${edge.from} -> ${edge.to}`);
  };

  const handleRestoreSnapshot = (version: number) => {
    const target = timeline.find((s) => s.version === version);
    if (!target) return;
    const restored = restoreTimelineSnapshot({
      targetSnap: target,
      currentTimeline: timeline,
      currentReadiness: readiness,
    });
    setRecords(restored.restoredRecords);
    setResolutions(restored.restoredResolutions);
    setAcceptanceConditions(restored.restoredAcceptance);
    setConflicts(restored.restoredConflicts);
    setIsBriefManuallyEdited(false);
    setTimeline(restored.nextTimeline);
    setInspectingSnapshotVersion(null);
    showToast(`Restored state from v${version} as v${restored.nextTimeline[restored.nextTimeline.length - 1].version}`);
  };

  const handleClearWorkspace = () => {
    setInputText("");
    setIntakeFollowUpText("");
    setFollowUpDraft("");
    setConflicts([]);
    setUserEdges([]);
    setStressConstraints(createDefaultConstraintProfile(""));
    setMutationTargetId("all");
    setCustomNegotiationState(null);
    setSources([
      { id: "src_orig", kind: "original", label: "Original Request", text: "", receivedAt: "" },
    ]);
    setActiveSourceId("src_orig");
    setBaseCandidates([]);
    setAiExtraction(null);
    setAmbiguities([]);
    setRecords([]);
    setQuarantined([]);
    setResolutions({});
    setConflicts([]);
    setUserEdges([]);
    setStressConstraints(createDefaultConstraintProfile(""));
    setMutationTargetId("all");
    setCustomNegotiationState(null);
    setTimeline([]);
    setInspectingSnapshotVersion(null);
    setProposedPatches([]);
    setReplyDraft("");
    setAcceptanceConditions([]);
    setCompletedChecklistIds({});
    setIsBriefManuallyEdited(false);
    setHasBriefConflict(false);
    setErrorBanner(null);
    setConfirmStartOver(false);
    setFocusMode(false);
    setShowLeftSource(true);
    setShowRightInspector(true);
    setMobilePane("workspace");
    setScreen("intake");
    showToast("Workspace cleared");
  };

  const handleAddSuggestedDoDFromMutation = (item: MutationCaseResult) => {
    if (isReadOnlySnapshot || !item.suggestedDoD) return;
    const newAc: AcceptanceCondition = {
      id: `dod_${item.id}`,
      requirementId: item.requirementId,
      requirementStatement: item.originalStatement,
      given: item.suggestedDoD.given,
      when: item.suggestedDoD.when,
      then: item.suggestedDoD.then,
      status: "proposed",
      needsReview: false,
      editedByUser: true,
    };
    setAcceptanceConditions((prev) => {
      if (prev.some((a) => a.id === newAc.id)) return prev;
      return [...prev, newAc];
    });
    showToast("Proposed guarding Acceptance Condition in Acceptance tab (not approved yet)");
  };

  const handleImportCapsule = async (
    preview: CapsuleImportPreview,
    stashCurrentFirst: boolean
  ) => {
    const cap = preview.capsule;
    if (!cap) return;

    if (stashCurrentFirst && records.length > 0) {
      const backup = await buildHandoverCapsule({
        projectId: "proj_stashed_backup",
        projectTitle: "Stashed Before Import",
        includeSources: true,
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
        dismissedAssumptionIds: Array.from(dismissedAssumptionIds),
        negotiationPackages,
        stressConstraints,
      });
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "briefready-stashed-backup.capsule.json";
      a.click();
      URL.revokeObjectURL(url);
    }

    setUiMode(cap.uiMode);
    setEngineMode(cap.engineMode);
    setSources(cap.sources);
    setActiveSourceId(cap.sources[0]?.id ?? "src_orig");
    setInputText(cap.sources[0]?.text ?? "");
    setRecords(cap.records);
    setQuarantined([]);
    setResolutions(cap.resolutions);
    setConflicts(cap.conflicts);
    setAcceptanceConditions(cap.acceptanceConditions);
    setCompletedChecklistIds(cap.completedChecklistIds);
    setUserEdges(cap.userEdges);
    setEditedBriefText(cap.editedBriefText);
    setIsBriefManuallyEdited(cap.isBriefManuallyEdited);
    lastAutoBriefRef.current = cap.editedBriefText;
    setHasBriefConflict(false);
    setTimeline(cap.timeline);
    setDismissedAssumptionIds(new Set(cap.dismissedAssumptionIds));
    setInspectingSnapshotVersion(null);
    if (cap.stressConstraints) {
      setStressConstraints(cap.stressConstraints);
    } else {
      setStressConstraints(createDefaultConstraintProfile(cap.sources[0]?.text ?? "", cap.records));
    }
    if (cap.negotiationPackages?.length) {
      const importedFp = `${cap.records.map((r) => `${r.id}:${r.status}:${r.polarity}:${r.statement}`).join("|")}::${cap.acceptanceConditions.map((a) => `${a.id}:${a.status}`).join("|")}`;
      setCustomNegotiationState({ fingerprint: importedFp, packages: cap.negotiationPackages });
    } else {
      setCustomNegotiationState(null);
    }
    setSelectedRecordId(cap.records[0]?.id ?? null);
    setScreen("workbench");
    setActiveSection(cap.uiMode === "expert" ? "overview" : "evidence");
    showToast(
      `Loaded "${cap.projectTitle}" (${cap.records.length} requirements preserved)`
    );
  };

  const selectedRecord = useMemo(
    () => displayRecords.find((r) => r.id === selectedRecordId) ?? displayRecords[0] ?? null,
    [displayRecords, selectedRecordId]
  );

  const navItems: Array<{
    id: StudioSection;
    group: "Understand" | "Validate" | "Clarify" | "Plan" | "Deliver";
    label: string;
    key?: string;
    Icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: "overview", group: "Understand", label: "Overview", key: "1", Icon: LayoutDashboard },
    { id: "evidence", group: "Understand", label: "Evidence Review", key: "2", Icon: Sparkles, count: displayRecords.length },
    { id: "stress", group: "Validate", label: "Scope Stress Test", Icon: SlidersHorizontal, count: stressReport.findings.length },
    { id: "mutations", group: "Validate", label: "Mutation Lab", Icon: FlaskConical, count: mutationReport.coverageGapCount || undefined },
    { id: "reliability", group: "Validate", label: "Reliability Lab", key: "8", Icon: ShieldAlert, count: quarantined.length },
    { id: "scope", group: "Clarify", label: "Scope Lab", key: "3", Icon: FlaskConical, count: scenarios.length },
    { id: "questions", group: "Clarify", label: "Clarifications", key: "4", Icon: HelpCircle, count: ranker.active.length },
    { id: "blast", group: "Plan", label: "Blast Radius", key: "6", Icon: GitBranch, count: projectGraph.edges.length },
    { id: "negotiation", group: "Plan", label: "Negotiation", Icon: Scale, count: negotiationPackages.length },
    { id: "acceptance", group: "Plan", label: "Acceptance", key: "5", Icon: CheckSquare, count: displayAcceptance.length },
    { id: "brief", group: "Deliver", label: "Final Brief", key: "7", Icon: FileText },
  ];

  const selectStudioSection = (sec: typeof activeSection) => {
    setActiveSection(sec);
    setMobilePane("workspace");
    if (sec === "brief") {
      setShowLeftSource(false);
      setShowRightInspector(false);
    } else {
      setShowLeftSource(true);
      setShowRightInspector(uiMode === "expert");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Global aria-live Toast */}
      <div aria-live="polite" className="fixed bottom-16 lg:bottom-5 right-4 z-50 no-print">
        {toastMsg && (
          <div
            className="px-3.5 py-2 rounded border text-xs font-medium flex items-center gap-2 animate-fade-up"
            style={{
              backgroundColor: "var(--paper-elevated)",
              color: "var(--ink)",
              borderColor: "var(--teal)",
              boxShadow: "var(--shadow-modal)",
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>

      {/* Command Palette (Ctrl/Cmd + K) */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        inWorkbench={screen === "workbench"}
        theme={theme}
        records={displayRecords}
        onNavigateSection={(sec) => {
          setActiveSection(sec);
          setMobilePane("workspace");
        }}
        onSelectRecord={(id) => {
          handleSelectRecordFromList(id);
          setActiveSection("evidence");
        }}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onToggleSourcePane={() => setShowLeftSource((v) => !v)}
        onToggleInspectorPane={() => setShowRightInspector((v) => !v)}
        onToggleFocusMode={() => {
          setActiveSection("brief");
          setFocusMode((v) => !v);
        }}
        onCopyBrief={() => handleCopyText(editedBriefText, "Brief")}
        onCopyChecklist={() => handleCopyText(compiled.checklistMarkdown, "Checklist")}
        onCopySelectedAuction={() =>
          handleCopyText(
            auctionSummary.copyBatchText,
            `Selected ${auctionSummary.selectedQuestions.length} question(s)`
          )
        }
      />

      {/* Lazy-Loaded Break Me Modal from Screen 0 */}
      <Suspense fallback={null}>
        {breakMeModalOpen && (
          <BreakMePanel
            open={breakMeModalOpen}
            onClose={() => setBreakMeModalOpen(false)}
            onRunPreset={handleRunBreakMePreset}
          />
        )}
      </Suspense>

      <ProductTourModal
        open={tourOpen}
        onClose={() => {
          setTourOpen(false);
          setShowTourPrompt(false);
        }}
        onJumpSection={(sec) => {
          setActiveSection(sec);
          setMobilePane("workspace");
        }}
      />

      {screen === "intake" ? (
        <>
          {/* Compact Top Studio Brand Bar */}
          <header
            className="no-print border-b"
            style={{ borderColor: "var(--rule)", backgroundColor: "var(--desk-bg)" }}
          >
            <div className="max-w-5xl mx-auto px-4 h-12 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-6 h-6 rounded flex items-center justify-center font-mono-code text-xs font-bold"
                  style={{
                    backgroundColor: "var(--teal-soft)",
                    border: "1px solid var(--teal)",
                    color: "var(--teal)",
                  }}
                >
                  [=]
                </div>
                <span className="font-semibold tracking-tight text-sm" style={{ color: "var(--ink)" }}>
                  briefready.
                </span>
                <span
                  className="hidden sm:inline text-[11px] font-mono-code"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Intelligence Studio
                </span>
              </div>

              <div className="flex items-center gap-2">
                {hasLocalSavedData && (
                  <button
                    type="button"
                    onClick={handleRestoreLocalDraft}
                    className="px-2.5 py-1 rounded border text-xs font-medium flex items-center gap-1 interactive-chip"
                    style={{
                      borderColor: "var(--teal)",
                      backgroundColor: "var(--teal-soft)",
                      color: "var(--teal)",
                    }}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Restore saved draft</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs interactive-chip"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
                  title="Open command palette (Ctrl/Cmd+K)"
                >
                  <Command className="w-3 h-3" />
                  <span>Menu</span>
                  <kbd className="text-[10px] font-mono-code opacity-80">Ctrl+K</kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
                  className="p-1.5 rounded border interactive-chip"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                  aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                  title={`Switch to ${theme === "dark" ? "Warm Paper Light" : "Obsidian Dark"} theme`}
                >
                  {theme === "dark" ? (
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1">
            <Screen0Intake
              text={inputText}
              onChangeText={setInputText}
              followUpText={intakeFollowUpText}
              onChangeFollowUpText={setIntakeFollowUpText}
              maskPii={maskPii}
              onToggleMaskPii={setMaskPii}
              isAnalyzing={isAnalyzing}
              analysisStage={analysisStage}
              progressLabel={progressLabel}
              errorBanner={errorBanner}
              onDismissError={() => setErrorBanner(null)}
              onCancelAnalyze={() => {
                analysisSeqRef.current += 1;
                abortRef.current?.abort();
                setIsAnalyzing(false);
              }}
              onRunOnline={runOnlineAnalysis}
              onRunLocalOnly={(txt) => runLocalOnly(txt)}
              onOpenBreakMe={() => setBreakMeModalOpen(true)}
              hasLocalSavedData={hasLocalSavedData}
              onDeleteLocalData={handleDeleteLocalData}
              onImportCapsule={handleImportCapsule}
              onNotify={showToast}
            />
          </main>
        </>
      ) : (
        <>
          {/* Responsive Top Studio Bar */}
          <header
            className="no-print border-b sticky top-0 z-30"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
          >
            <div className="max-w-[1600px] mx-auto px-3 sm:px-4 min-h-12 py-1.5 flex flex-wrap items-center justify-between gap-2">
              {/* Brand + Engine Mode + Heuristic Readiness */}
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center gap-2 shrink-0">
                  <div
                    className="w-6 h-6 rounded flex items-center justify-center font-mono-code text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--teal-soft)",
                      border: "1px solid var(--teal)",
                      color: "var(--teal)",
                    }}
                  >
                    [=]
                  </div>
                  <span className="font-semibold tracking-tight text-sm hidden sm:inline">
                    briefready.
                  </span>
                </div>

                <span
                  className="text-[11px] font-mono-code px-2 py-0.5 rounded border shrink-0"
                  style={{
                    borderColor:
                      processingState === "timed_out" || processingState === "ai_unavailable"
                        ? "var(--amber)"
                        : processingState === "needs_review"
                        ? "var(--vermilion)"
                        : engineMode === "hybrid"
                        ? "var(--teal)"
                        : "var(--rule)",
                    color:
                      processingState === "timed_out" || processingState === "ai_unavailable"
                        ? "var(--amber)"
                        : processingState === "needs_review"
                        ? "var(--vermilion)"
                        : engineMode === "hybrid"
                        ? "var(--teal)"
                        : "var(--ink-muted)",
                  }}
                  title={
                    extractTelemetry.modelUsed
                      ? `${extractTelemetry.modelUsed}${
                          extractTelemetry.durationMs ? ` (${extractTelemetry.durationMs}ms)` : ""
                        }`
                      : undefined
                  }
                >
                  {processingState === "ai_in_progress"
                    ? "AI analysis in progress"
                    : processingState === "ai_completed"
                    ? "AI analysis completed"
                    : processingState === "timed_out"
                    ? "Request timed out -> Offline"
                    : processingState === "ai_unavailable"
                    ? "AI unavailable -> Offline"
                    : processingState === "needs_review"
                    ? engineMode === "hybrid"
                      ? "Gemini + Review needed"
                      : "Offline · Review needed"
                    : engineMode === "hybrid"
                    ? "Gemini + Gate"
                    : "Offline analysis completed"}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveSection("overview")}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono-code shrink-0"
                  style={{
                    borderColor:
                      readiness.unresolvedP0Count > 0 || readiness.unresolvedConflictCount > 0
                        ? "var(--vermilion)"
                        : "var(--teal)",
                    backgroundColor:
                      readiness.unresolvedP0Count > 0 || readiness.unresolvedConflictCount > 0
                        ? "var(--vermilion-soft)"
                        : "var(--teal-soft)",
                    color:
                      readiness.unresolvedP0Count > 0 || readiness.unresolvedConflictCount > 0
                        ? "var(--vermilion)"
                        : "var(--teal)",
                  }}
                  title={readiness.label}
                >
                  <span className="font-bold">{readiness.score}%</span>
                  <span className="hidden md:inline">
                    Readiness (Heuristic)
                    {readiness.unresolvedP0Count > 0 ? ` • ${readiness.unresolvedP0Count} P0` : ""}
                  </span>
                </button>
              </div>

              {/* Studio Bar Controls */}
              <div className="flex items-center gap-1.5">
                {/* Guided vs Expert Mode Toggle */}
                <div
                  className="inline-flex rounded border p-0.5 text-[11px]"
                  style={{ borderColor: "var(--rule)", backgroundColor: "var(--desk-bg)" }}
                  role="group"
                  aria-label="Workspace mode"
                >
                  {(["guided", "expert"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setUiMode(m);
                        setShowRightInspector(m === "expert");
                      }}
                      className="px-2 py-0.5 rounded font-semibold capitalize transition-colors"
                      style={{
                        backgroundColor: uiMode === m ? "var(--teal-soft)" : "transparent",
                        color: uiMode === m ? "var(--teal)" : "var(--ink-muted)",
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setTourOpen(true)}
                  className="px-2 py-1 rounded border text-xs flex items-center gap-1 interactive-chip"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                  title="Open quick 4-step product tour"
                  aria-label="Open product tour"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Tour</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  className="px-2.5 py-1 rounded border text-xs flex items-center gap-1.5 interactive-chip"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                  title="Command Palette (Ctrl/Cmd+K)"
                >
                  <Command className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Search</span>
                  <kbd className="hidden sm:inline text-[10px] font-mono-code opacity-75">⌘K</kbd>
                </button>

                {!focusMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowLeftSource((v) => !v)}
                      className="hidden lg:inline-flex p-1.5 rounded border interactive-chip"
                      style={{
                        borderColor: showLeftSource ? "var(--teal)" : "var(--rule)",
                        color: showLeftSource ? "var(--teal)" : "var(--ink-muted)",
                      }}
                      title="Toggle Source Document panel"
                      aria-label="Toggle Source Document panel"
                    >
                      <PanelLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRightInspector((v) => !v)}
                      className="hidden lg:inline-flex p-1.5 rounded border interactive-chip"
                      style={{
                        borderColor: showRightInspector ? "var(--teal)" : "var(--rule)",
                        color: showRightInspector ? "var(--teal)" : "var(--ink-muted)",
                      }}
                      title="Toggle Right Inspector panel"
                      aria-label="Toggle Right Inspector panel"
                    >
                      <PanelRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <label className="hidden xl:inline-flex items-center gap-1.5 px-2 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveLocallyOptIn}
                    onChange={(e) => setSaveLocallyOptIn(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-500"
                  />
                  <span style={{ color: "var(--ink-muted)" }}>Save locally</span>
                </label>

                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
                  className="p-1.5 rounded border interactive-chip"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                  aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                >
                  {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>

                {confirmStartOver ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleClearWorkspace}
                      className="px-2 py-1 rounded text-[11px] font-semibold text-white"
                      style={{ backgroundColor: "var(--vermilion-solid)" }}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmStartOver(false)}
                      className="px-2 py-1 rounded text-[11px] border"
                      style={{ borderColor: "var(--rule)" }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmStartOver(true)}
                    className="px-2.5 py-1 rounded border text-xs flex items-center gap-1 interactive-chip"
                    style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Start over</span>
                  </button>
                )}
              </div>
            </div>

            {/* Read-Only Snapshot Banner */}
            {inspectedSnapshot && (
              <div
                className="px-4 py-1.5 border-t text-xs flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: "var(--amber-soft)",
                  borderColor: "var(--amber)",
                  color: "var(--ink)",
                }}
              >
                <span>
                  <strong>Time Machine Read-Only Preview:</strong> Inspecting{" "}
                  <code>v{inspectedSnapshot.version}</code> ({inspectedSnapshot.description} &bull; Readiness{" "}
                  {inspectedSnapshot.readinessScore}%). Live workspace is untouched.
                </span>
                <button
                  type="button"
                  onClick={() => setInspectingSnapshotVersion(null)}
                  className="px-2.5 py-0.5 rounded border text-xs font-semibold"
                  style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--amber)" }}
                >
                  Return to Live
                </button>
              </div>
            )}

            {errorBanner && (
              <div
                role="alert"
                className="px-4 py-1.5 border-t flex items-center justify-between gap-2 text-xs"
                style={{ backgroundColor: "var(--vermilion-soft)", borderColor: "var(--vermilion)" }}
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--vermilion)" }} />
                  <span>{errorBanner}</span>
                </div>
                <button type="button" onClick={() => setErrorBanner(null)} aria-label="Dismiss error">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Mobile Region & Section Controls (< lg) */}
            <div
              className="lg:hidden px-3 py-1.5 border-t space-y-1.5"
              style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}
            >
              <div className="grid grid-cols-3 rounded border p-0.5 text-xs" style={{ borderColor: "var(--rule)" }}>
                {(["sources", "workspace", "inspector"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setMobilePane(p)}
                    className="py-1 rounded font-semibold capitalize"
                    style={{
                      backgroundColor: mobilePane === p ? "var(--ink)" : "transparent",
                      color: mobilePane === p ? "var(--desk-bg)" : "var(--ink-secondary)",
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {mobilePane === "workspace" && uiMode === "expert" && (
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {navItems.map(({ id, label, count }) => {
                    const active = activeSection === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectStudioSection(id)}
                        className="shrink-0 px-2.5 py-1 rounded border text-[11px] font-medium"
                        style={{
                          backgroundColor: active ? "var(--teal-soft)" : "var(--paper-bg)",
                          borderColor: active ? "var(--teal)" : "var(--rule)",
                          color: active ? "var(--teal)" : "var(--ink-secondary)",
                        }}
                      >
                        {label}
                        {typeof count === "number" ? ` (${count})` : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </header>

          {/* Guided Mode 6-Stage Progression Bar + Next Best Action */}
          {uiMode === "guided" && !focusMode && (
            <GuidedStepperBar
              activeSection={activeSection}
              nextBestAction={nextBestAction}
              unresolvedConflictCount={conflicts.filter((c) => c.resolutionStatus === "unresolved").length}
              quarantinedCount={quarantined.length}
              openQuestionsCount={ranker.active.length}
              pendingDoDCount={displayAcceptance.filter((a) => a.status === "proposed" || a.needsReview).length}
              showTourPrompt={showTourPrompt}
              onStartTour={() => {
                setShowTourPrompt(false);
                setTourOpen(true);
              }}
              onDismissTourPrompt={() => setShowTourPrompt(false)}
              onSelectSection={(sec) => {
                setActiveSection(sec);
                setMobilePane("workspace");
              }}
            />
          )}

          {/* Fluid Adaptive Studio Shell */}
          <div className="flex-1 flex max-w-[1600px] mx-auto w-full pb-16 lg:pb-0">
            {/* Collapsible Left Navigation Rail (Desktop lg+) */}
            {!focusMode && uiMode === "expert" && (
              <nav
                className={`no-print hidden lg:flex flex-col border-r shrink-0 transition-all duration-150 ${
                  railCollapsed ? "w-14" : "w-52"
                }`}
                style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
                aria-label="Studio workspace navigation"
              >
                <div className="p-2 flex-1 space-y-2 overflow-y-auto">
                  {(["Understand", "Validate", "Clarify", "Plan", "Deliver"] as const).map((groupName) => {
                    const groupItems = navItems.filter((item) => item.group === groupName);
                    if (groupItems.length === 0) return null;
                    return (
                      <div key={groupName} className="space-y-0.5">
                        {!railCollapsed && (
                          <div
                            className="px-2.5 pt-1 pb-0.5 text-[10px] font-mono-code uppercase tracking-wider"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {groupName}
                          </div>
                        )}
                        {groupItems.map(({ id, label, key, Icon, count }) => {
                          const active = activeSection === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => selectStudioSection(id)}
                              title={key ? `${label} (${key})` : label}
                              className="w-full px-2.5 py-1.5 rounded text-xs font-medium flex items-center justify-between gap-2 transition-colors"
                              style={{
                                backgroundColor: active ? "var(--paper-subtle)" : "transparent",
                                color: active ? "var(--ink)" : "var(--ink-secondary)",
                                borderLeft: active ? "2px solid var(--teal)" : "2px solid transparent",
                              }}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Icon
                                  className="w-3.5 h-3.5 shrink-0"
                                  style={{ color: active ? "var(--teal)" : "var(--ink-muted)" }}
                                  aria-hidden="true"
                                />
                                {!railCollapsed && <span className="truncate">{label}</span>}
                              </div>
                              {!railCollapsed && typeof count === "number" && (
                                <span className="text-[10px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                                  {count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                <div className="p-2 border-t flex items-center justify-between" style={{ borderColor: "var(--rule)" }}>
                  {!railCollapsed && hasLocalSavedData && (
                    <button
                      type="button"
                      onClick={handleDeleteLocalData}
                      className="px-2 py-1 rounded text-[11px] flex items-center gap-1"
                      style={{ color: "var(--ink-muted)" }}
                      title="Delete saved local data"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear saved</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRailCollapsed((c) => !c)}
                    className="p-1.5 rounded ml-auto hover:opacity-80"
                    style={{ color: "var(--ink-muted)" }}
                    aria-label={railCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
                  >
                    {railCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </nav>
            )}

            {/* 3-Region Main Content */}
            <main className="flex-1 min-w-0 p-3 sm:p-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* LEFT REGION: Source Document & Client Messages */}
                {showLeftSource && !focusMode && (
                  <div
                    className={`no-print ${
                      wideSourcePane ? "lg:col-span-5" : "lg:col-span-4"
                    } ${mobilePane === "sources" ? "block" : "hidden lg:block"}`}
                  >
                    <div className="hidden lg:flex items-center justify-between mb-1.5 px-1">
                      <span className="text-[10px] font-mono-code uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                        Source Panel
                      </span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setWideSourcePane((w) => !w)}
                          className="text-[10px] font-mono-code hover:underline"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {wideSourcePane ? "Narrow" : "Widen"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLeftSource(false)}
                          className="text-[10px] font-mono-code hover:underline"
                          style={{ color: "var(--ink-muted)" }}
                          aria-label="Collapse Source panel"
                        >
                          Hide
                        </button>
                      </div>
                    </div>
                    <PaperDocumentPane
                      sources={sources}
                      activeSourceId={activeSourceId}
                      onChangeActiveSourceId={setActiveSourceId}
                      records={displayRecords}
                      radar={radar}
                      ambiguities={ambiguities}
                      selectedRecordId={selectedRecordId}
                      pulsedSpanId={pulsedSpanId}
                      onSelectRecord={handleSelectRecordFromPaper}
                    />
                  </div>
                )}

                {/* CENTER REGION: Active Workspace Section */}
                <div
                  className={`min-w-0 ${
                    focusMode
                      ? "lg:col-span-12"
                      : showLeftSource && showRightInspector
                      ? wideSourcePane
                        ? "lg:col-span-4"
                        : "lg:col-span-5"
                      : showLeftSource
                      ? wideSourcePane
                        ? "lg:col-span-7"
                        : "lg:col-span-8"
                      : showRightInspector
                      ? "lg:col-span-9"
                      : "lg:col-span-12"
                  } ${mobilePane === "workspace" ? "block" : "hidden lg:block"}`}
                >
                  {activeSection === "overview" && (
                    <Suspense fallback={<div className="studio-panel p-4 text-xs">Loading Overview...</div>}>
                      <OverviewSection
                        uiMode={uiMode}
                        readiness={readiness}
                        records={displayRecords}
                        quarantined={quarantined}
                        acceptanceConditions={displayAcceptance}
                        ranker={ranker}
                        nextBestAction={nextBestAction}
                        timeline={timeline}
                        inspectingSnapshotVersion={inspectingSnapshotVersion}
                        onInspectSnapshot={setInspectingSnapshotVersion}
                        onRestoreSnapshot={handleRestoreSnapshot}
                        onClearHistory={() => {
                          setInspectingSnapshotVersion(null);
                          setTimeline(
                            createTimelineSnapshot({
                              trigger: "initial",
                              description: "Cleared history — current live baseline",
                              records,
                              resolutions,
                              acceptanceConditions,
                              readiness,
                              previous: [],
                            })
                          );
                          showToast("Timeline history cleared");
                        }}
                        onNavigate={(sec) => setActiveSection(sec)}
                      />
                    </Suspense>
                  )}

                  {activeSection === "evidence" && (
                    <EvidenceTab
                      uiMode={uiMode}
                      records={displayRecords}
                      quarantined={quarantined}
                      acceptanceConditions={displayAcceptance}
                      conflicts={conflicts}
                      onResolveConflict={handleResolveConflict}
                      followUpDraft={followUpDraft}
                      onChangeFollowUpDraft={setFollowUpDraft}
                      onAnalyzeFollowUp={handleAnalyzeFollowUp}
                      ambiguities={ambiguities}
                      assumptions={silentAssumptions}
                      sourceCoverage={sourceCoverageAudit}
                      readOnly={isReadOnlySnapshot}
                      selectedRecordId={selectedRecordId}
                      onSelectRecord={handleSelectRecordFromList}
                      onConfirmRecord={handleConfirmRecord}
                      onBulkConfirmVerified={handleBulkConfirmVerified}
                      onCaptureUnprocessedClause={(clauseText) =>
                        handleAddManualRequirement("features", clauseText)
                      }
                      onHoldRecord={handleHoldRecord}
                      onEditRecord={handleEditRecord}
                      onDismissAssumption={handleDismissAssumption}
                      onQueueAssumptionQuestion={handleQueueAssumptionQuestion}
                    />
                  )}

                  {activeSection === "scope" && (
                    <Suspense fallback={<div className="studio-panel p-4 text-xs">Loading Scope Collision Lab...</div>}>
                      <ScopeLabTab
                        scenarios={scenarios}
                        readOnly={isReadOnlySnapshot}
                        onResolveWithChoice={handleResolveSimulatorChoice}
                      />
                    </Suspense>
                  )}

                  {activeSection === "questions" && (
                    <QuestionsTab
                      uiMode={uiMode}
                      graph={graph}
                      ranker={ranker}
                      resolutions={displayResolutions}
                      resolvedDecisionIdSet={resolvedDecisionIdSet}
                      auctionBudget={auctionBudget}
                      onChangeAuctionBudget={setAuctionBudget}
                      readOnly={isReadOnlySnapshot}
                      onSaveDecisionResolution={handleSaveDecisionResolution}
                      onReopenDecision={handleReopenDecision}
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

                  {activeSection === "acceptance" && (
                    <AcceptanceSection
                      acceptanceConditions={displayAcceptance}
                      readOnly={isReadOnlySnapshot}
                      onApproveDoD={(id) => {
                        const targetDod = acceptanceConditions.find((ac) => ac.id === id);
                        if (targetDod?.untestableReason) {
                          showToast(`Blocked: ${targetDod.untestableReason}`);
                          return;
                        }
                        setAcceptanceConditions((prev) =>
                          prev.map((ac) => (ac.id === id ? { ...ac, status: "approved", needsReview: false } : ac))
                        );
                        showToast("Acceptance condition approved");
                      }}
                      onRejectDoD={(id) => {
                        setAcceptanceConditions((prev) =>
                          prev.map((ac) => (ac.id === id ? { ...ac, status: "rejected", needsReview: false } : ac))
                        );
                        showToast("Acceptance condition rejected");
                      }}
                      onEditDoD={(id, given, when, thenText) => {
                        setAcceptanceConditions((prev) =>
                          prev.map((ac) =>
                            ac.id === id
                              ? { ...ac, given, when, then: thenText, needsReview: false, editedByUser: true }
                              : ac
                          )
                        );
                        showToast("Acceptance condition updated");
                      }}
                      onCopyText={handleCopyText}
                    />
                  )}

                  {activeSection === "stress" && (
                    <Suspense fallback={<div className="studio-panel p-4 text-xs">Loading Scope Stress Test...</div>}>
                      <StressTestSection
                        report={stressReport}
                        constraints={stressConstraints}
                        onChangeConstraints={(next) => {
                          if (!isReadOnlySnapshot) setStressConstraints(next);
                        }}
                        onResetConstraints={() => {
                          setStressConstraints(
                            createDefaultConstraintProfile(originalSourceText, displayRecords)
                          );
                          showToast("Reset hypothetical stress constraints to detected defaults");
                        }}
                        onCopyText={handleCopyText}
                      />
                    </Suspense>
                  )}

                  {activeSection === "mutations" && (
                    <Suspense fallback={<div className="studio-panel p-4 text-xs">Loading Requirement Mutation Lab...</div>}>
                      <MutationLabSection
                        records={displayRecords}
                        selectedTargetId={mutationTargetId}
                        onChangeSelectedTargetId={setMutationTargetId}
                        report={mutationReport}
                        readOnly={isReadOnlySnapshot}
                        onAddSuggestedDoD={handleAddSuggestedDoDFromMutation}
                        onCopyText={handleCopyText}
                      />
                    </Suspense>
                  )}

                  {activeSection === "blast" && (
                    <Suspense fallback={<div className="studio-panel p-4 text-xs">Loading Blast Radius & Graph...</div>}>
                      <BlastRadiusSection
                        uiMode={uiMode}
                        originalText={originalSourceText}
                        records={displayRecords}
                        resolutions={displayResolutions}
                        acceptanceConditions={displayAcceptance}
                        projectGraph={projectGraph}
                        userEdges={userEdges}
                        readOnly={isReadOnlySnapshot}
                        onApplyScopeChange={handleApplyScopeChange}
                        onAddUserEdge={handleAddUserEdge}
                        onCopyText={handleCopyText}
                      />
                    </Suspense>
                  )}

                  {activeSection === "negotiation" && (
                    <Suspense fallback={<div className="studio-panel p-4 text-xs">Loading Scope Negotiation Studio...</div>}>
                      <NegotiationSection
                        packages={negotiationPackages}
                        records={displayRecords}
                        readOnly={isReadOnlySnapshot}
                        onMoveRequirement={(packageId, requirementId, targetBucket) => {
                          if (isReadOnlySnapshot) return;
                          const nextPackages = moveRequirementInPackage({
                            packages: negotiationPackages,
                            packageId,
                            requirementId,
                            targetBucket,
                            records: displayRecords,
                            acceptanceConditions: displayAcceptance,
                            decisionGraph: graph,
                            projectGraph,
                            stressReport,
                          });
                          setCustomNegotiationState({
                            fingerprint: scopePackageFingerprint,
                            packages: nextPackages,
                          });
                        }}
                        onRenamePackage={(packageId, newName) => {
                          if (isReadOnlySnapshot) return;
                          setCustomNegotiationState({
                            fingerprint: scopePackageFingerprint,
                            packages: renameNegotiationPackage({
                              packages: negotiationPackages,
                              packageId,
                              newName,
                              records: displayRecords,
                            }),
                          });
                        }}
                        onToggleApprovePackage={(packageId) => {
                          if (isReadOnlySnapshot) return;
                          setCustomNegotiationState({
                            fingerprint: scopePackageFingerprint,
                            packages: negotiationPackages.map((pkg) =>
                              pkg.id === packageId
                                ? { ...pkg, approvalRecorded: !pkg.approvalRecorded }
                                : pkg
                            ),
                          });
                          showToast("Updated package proposal recording state");
                        }}
                        onCopyText={handleCopyText}
                      />
                    </Suspense>
                  )}

                  {activeSection === "brief" && (
                    <BriefTab
                      sources={sources}
                      snapshotVersion={timeline[timeline.length - 1]?.version ?? 1}
                      uiMode={uiMode}
                      engineMode={engineMode}
                      records={displayRecords}
                      resolutions={displayResolutions}
                      conflicts={conflicts}
                      userEdges={userEdges}
                      isBriefManuallyEdited={isBriefManuallyEdited}
                      timeline={timeline}
                      dismissedAssumptionIds={Array.from(dismissedAssumptionIds)}
                      negotiationPackages={negotiationPackages}
                      stressConstraints={stressConstraints}
                      compiled={compiled}
                      editedBriefText={editedBriefText}
                      onChangeEditedBriefText={(val) => {
                        setEditedBriefText(val);
                        setIsBriefManuallyEdited(true);
                      }}
                      hasBriefConflict={hasBriefConflict}
                      onResolveBriefConflict={(action) => {
                        if (action === "regenerate") {
                          setEditedBriefText(compiled.briefText);
                          lastAutoBriefRef.current = compiled.briefText;
                          setIsBriefManuallyEdited(false);
                          setHasBriefConflict(false);
                          showToast("Regenerated brief from updated scope");
                        } else {
                          lastAutoBriefRef.current = compiled.briefText;
                          setHasBriefConflict(false);
                          showToast("Preserved manual brief edits");
                        }
                      }}
                      completedChecklistIds={completedChecklistIds}
                      onToggleChecklistItem={(id) =>
                        setCompletedChecklistIds((prev) => ({ ...prev, [id]: !(prev[id] ?? false) }))
                      }
                      acceptanceConditions={displayAcceptance}
                      focusMode={focusMode}
                      onToggleFocusMode={() => setFocusMode((f) => !f)}
                      showSourcePanel={showLeftSource}
                      onToggleSourcePanel={() => setShowLeftSource((v) => !v)}
                      readOnly={isReadOnlySnapshot}
                      onOpenAcceptanceSection={() => setActiveSection("acceptance")}
                      onUpdateRecordStatement={handleEditRecord}
                      onAddManualRequirement={handleAddManualRequirement}
                      onRemoveRequirement={handleRemoveRequirement}
                      lastDeletedRecord={lastDeletedRecord}
                      onUndoDelete={handleUndoDelete}
                      onImportCapsule={handleImportCapsule}
                      onNotify={showToast}
                      onCopyText={handleCopyText}
                    />
                  )}

                  {activeSection === "reliability" && (
                    <ReliabilitySection
                      quarantined={quarantined}
                      simulateHallucination={simulateHallucination}
                      onToggleSimulateHallucination={handleToggleHallucination}
                      onRunPreset={handleRunBreakMePreset}
                    />
                  )}

                  {/* Guided Mode Friendly 6-Stage Bottom Footer */}
                  {uiMode === "guided" && !focusMode && (
                    <div
                      className="no-print mt-5 studio-panel p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      aria-label="Guided step navigation footer"
                    >
                      {(() => {
                        const cur = GUIDED_STAGES.findIndex((st) => st.sections.includes(activeSection));
                        const prevStep = cur > 0 ? GUIDED_STAGES[cur - 1] : null;
                        const nextStep = cur >= 0 && cur < GUIDED_STAGES.length - 1 ? GUIDED_STAGES[cur + 1] : null;
                        return (
                          <>
                            <div className="flex items-center gap-2">
                              {prevStep && (
                                <button
                                  type="button"
                                  onClick={() => selectStudioSection(prevStep.primarySection)}
                                  className="px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 interactive-chip"
                                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                  <span>Back: {prevStep.shortLabel}</span>
                                </button>
                              )}
                              <span style={{ color: "var(--ink-muted)" }}>
                                {cur >= 0
                                  ? `Stage ${cur + 1} of ${GUIDED_STAGES.length}`
                                  : "Viewing detail workspace"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {nextStep && (
                                <button
                                  type="button"
                                  onClick={() => setActiveSection(nextStep.primarySection)}
                                  className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1 interactive-chip"
                                >
                                  <span>Continue: {nextStep.shortLabel.replace(/^\d+\.\s*/, "")}</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* RIGHT REGION: Collapsible Contextual Inspector */}
                {((showRightInspector && !focusMode) || mobilePane === "inspector") && (
                  <div
                    className={`no-print lg:col-span-3 ${
                      mobilePane === "inspector"
                        ? showRightInspector && !focusMode
                          ? "block"
                          : "block lg:hidden"
                        : "hidden lg:block"
                    }`}
                  >
                    <RightInspectorPane
                      selectedRecord={selectedRecord}
                      quarantined={quarantined}
                      acceptanceConditions={displayAcceptance}
                      readOnly={isReadOnlySnapshot}
                      onConfirmRecord={handleConfirmRecord}
                      onHoldRecord={handleHoldRecord}
                      onClose={() => {
                        setShowRightInspector(false);
                        setMobilePane("workspace");
                      }}
                    />
                  </div>
                )}
              </div>
            </main>
          </div>

          {/* Sticky Mobile Copy Bar (< lg) */}
          <div
            className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t px-3 py-2 flex items-center gap-2"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
          >
            <button
              type="button"
              onClick={() => handleCopyText(editedBriefText, "Brief")}
              className="touch-target flex-1 py-2 rounded text-xs font-semibold btn-mint-primary flex items-center justify-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Brief</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopyText(
                  auctionSummary.copyBatchText,
                  `Selected ${auctionSummary.selectedQuestions.length} question(s)`
                )
              }
              className="touch-target flex-1 py-2 rounded text-xs font-semibold border flex items-center justify-center gap-1"
              style={{
                backgroundColor: "var(--paper-elevated)",
                borderColor: "var(--rule-strong)",
                color: "var(--ink)",
              }}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Batch ({auctionSummary.selectedQuestions.length})</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
