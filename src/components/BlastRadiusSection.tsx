import {
  AlertTriangle,
  Copy,
  Download,
  GitBranch,
  Layers,
  List,
  Plus,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  simulateScopeChange,
  type ScopeChangeProposal,
} from "../engine/blastRadius";
import type { ProjectDependencyGraph } from "../engine/projectGraph";
import type {
  AcceptanceCondition,
  BlastRadiusReport,
  Category,
  DecisionResolution,
  ProjectGraphEdge,
  ProjectNodeType,
  RequirementRecord,
} from "../engine/types";

interface BlastRadiusSectionProps {
  uiMode?: "guided" | "expert";
  originalText: string;
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  acceptanceConditions: AcceptanceCondition[];
  projectGraph: ProjectDependencyGraph;
  userEdges: ProjectGraphEdge[];
  readOnly: boolean;
  onApplyScopeChange: (proposal: ScopeChangeProposal, report: BlastRadiusReport) => void;
  onAddUserEdge: (edge: ProjectGraphEdge) => void;
  onCopyText: (content: string, label: string) => void;
}

const LAYER_ORDER: Record<ProjectNodeType, number> = {
  deliverable: 0,
  requirement: 0,
  feature: 1,
  constraint: 1,
  responsibility: 1,
  integration: 2,
  decision: 3,
  question: 4,
  acceptance: 4,
};

const NODE_COLORS: Record<ProjectNodeType, string> = {
  deliverable: "var(--teal)",
  requirement: "var(--teal)",
  feature: "var(--ink)",
  constraint: "var(--vermilion)",
  responsibility: "var(--amber)",
  integration: "#60a5fa",
  decision: "var(--amber)",
  question: "#a78bfa",
  acceptance: "var(--teal)",
};

export function BlastRadiusSection({
  uiMode = "guided",
  originalText,
  records,
  resolutions,
  acceptanceConditions,
  projectGraph,
  readOnly,
  onApplyScopeChange,
  onAddUserEdge,
  onCopyText,
}: BlastRadiusSectionProps) {
  const [filterType, setFilterType] = useState<"all" | ProjectNodeType>("all");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    projectGraph.nodes[0]?.id ?? null
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [viewMode, setViewMode] = useState<"graph" | "list">("graph");
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const isGuided = uiMode === "guided";

  // Simulator Controls
  const [simMode, setSimMode] = useState<ScopeChangeProposal["mode"]>("add_feature");
  const [targetRecordId, setTargetRecordId] = useState<string>(
    records.find((r) => r.status !== "missing")?.id ?? ""
  );
  const [proposedStatement, setProposedStatement] = useState(
    "Add integrated online payments and refund checkout"
  );
  const [proposedCategory, setProposedCategory] = useState<Category>("payments");
  const [expandFullDepth, setExpandFullDepth] = useState(false);
  const [showAllNodes, setShowAllNodes] = useState(false);
  const [previewResult, setPreviewResult] = useState<ReturnType<typeof simulateScopeChange> | null>(
    null
  );

  // Optional Manual Edge Creator
  const [edgeFrom, setEdgeFrom] = useState(projectGraph.nodes[0]?.id ?? "");
  const [edgeTo, setEdgeTo] = useState(projectGraph.nodes[1]?.id ?? "");
  const [edgeType, setEdgeType] = useState<ProjectGraphEdge["edgeType"]>("DEPENDS_ON");

  const activeGraph = previewResult ? previewResult.simulatedGraph : projectGraph;

  const { directImpactIds, indirectImpactIds } = useMemo(() => {
    if (!previewResult) {
      return { directImpactIds: new Set<string>(), indirectImpactIds: new Set<string>() };
    }
    return {
      directImpactIds: new Set(previewResult.report.directImpacts.map((i) => i.nodeId)),
      indirectImpactIds: new Set(previewResult.report.indirectImpacts.map((i) => i.nodeId)),
    };
  }, [previewResult]);

  const { visibleNodes, totalMatchingNodes, isNodeListTruncated } = useMemo(() => {
    const base =
      filterType === "all"
        ? activeGraph.nodes
        : activeGraph.nodes.filter((n) => n.nodeType === filterType);
    const limit = showAllNodes ? base.length : 26;
    return {
      visibleNodes: base.slice(0, limit),
      totalMatchingNodes: base.length,
      isNodeListTruncated: !showAllNodes && base.length > 26,
    };
  }, [activeGraph.nodes, filterType, showAllNodes]);

  const layoutPositions = useMemo(() => {
    const colBuckets = new Map<number, typeof visibleNodes>();
    for (const n of visibleNodes) {
      const col = LAYER_ORDER[n.nodeType] ?? 1;
      const arr = colBuckets.get(col) ?? [];
      arr.push(n);
      colBuckets.set(col, arr);
    }

    const pos = new Map<string, { x: number; y: number }>();
    for (const [col, nodesInCol] of colBuckets.entries()) {
      nodesInCol.forEach((n, idx) => {
        pos.set(n.id, {
          x: 24 + col * 195,
          y: 26 + idx * 66,
        });
      });
    }
    return pos;
  }, [visibleNodes]);

  const svgHeight = useMemo(() => {
    let maxY = 260;
    for (const p of layoutPositions.values()) {
      if (p.y + 80 > maxY) maxY = p.y + 80;
    }
    return maxY;
  }, [layoutPositions]);

  const visibleEdges = useMemo(
    () => activeGraph.edges.filter((e) => layoutPositions.has(e.from) && layoutPositions.has(e.to)),
    [activeGraph.edges, layoutPositions]
  );

  const handlePreview = (depthOverride?: number) => {
    if (!proposedStatement.trim()) return;
    const sim = simulateScopeChange(
      {
        mode: simMode,
        targetRecordId: simMode === "add_feature" ? targetRecordId || undefined : targetRecordId,
        proposedStatement,
        proposedCategory,
      },
      {
        originalText,
        records,
        resolutions,
        acceptanceConditions,
        maxDepth: depthOverride ?? (expandFullDepth ? 12 : 4),
      }
    );
    setPreviewResult(sim);
    setSelectedNodeId(sim.report.triggerNodeId);
  };

  const handleApply = () => {
    if (readOnly || !proposedStatement.trim()) return;
    const proposal: ScopeChangeProposal = {
      mode: simMode,
      targetRecordId: simMode === "add_feature" ? targetRecordId || undefined : targetRecordId,
      proposedStatement,
      proposedCategory,
    };
    const sim =
      previewResult ??
      simulateScopeChange(proposal, {
        originalText,
        records,
        resolutions,
        acceptanceConditions,
      });
    onApplyScopeChange(proposal, sim.report);
    setPreviewResult(null);
  };

  const selectedNode = activeGraph.nodeMap.get(selectedNodeId ?? "");
  const relatedEdges = activeGraph.edges.filter(
    (e) => e.from === selectedNodeId || e.to === selectedNodeId
  );

  const downloadReportMd = (md: string) => {
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "briefready-change-intelligence-report.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header + Interactive Scope Change Simulator */}
      <div className="studio-panel p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <GitBranch className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
              <h2 className="text-sm font-bold tracking-tight">
                {isGuided ? "See What a Change Affects" : "Rework Blast Radius & Scope Change Simulator"}
              </h2>
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--ink-muted)" }}>
              Preview direct &amp; indirect rework consequences across requirements, decisions,
              integrations, and acceptance criteria before modifying confirmed scope.
            </p>
          </div>
          {activeGraph.cycles.length > 0 && (
            <span
              className="px-2 py-0.5 rounded border text-[10px] font-mono-code"
              style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
            >
              Cycle guard active ({activeGraph.cycles.length} loop(s) contained)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div>
            <label className="block text-[11px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
              Change Type
            </label>
            <select
              value={simMode}
              onChange={(e) => {
                setSimMode(e.target.value as ScopeChangeProposal["mode"]);
                setPreviewResult(null);
              }}
              className="w-full px-2.5 py-1.5 rounded border text-xs"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
            >
              <option value="add_feature">Add Proposed Feature</option>
              <option value="edit_requirement">Modify Existing Requirement</option>
              <option value="exclude_requirement">Exclude / Remove Requirement</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
              {simMode === "add_feature" ? "Linked Parent Requirement (optional)" : "Target Requirement"}
            </label>
            <select
              value={targetRecordId}
              onChange={(e) => {
                setTargetRecordId(e.target.value);
                setPreviewResult(null);
              }}
              className="w-full px-2.5 py-1.5 rounded border text-xs"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
            >
              {simMode === "add_feature" && <option value="">Standalone addition</option>}
              {records
                .filter((r) => r.status !== "missing")
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id}: {r.statement.slice(0, 48)}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
              Affected Axis
            </label>
            <select
              value={proposedCategory}
              onChange={(e) => {
                setProposedCategory(e.target.value as Category);
                setPreviewResult(null);
              }}
              className="w-full px-2.5 py-1.5 rounded border text-xs"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
            >
              <option value="features">features</option>
              <option value="payments">payments</option>
              <option value="scope_pages">scope_pages</option>
              <option value="timeline">timeline</option>
              <option value="content_owner">content_owner</option>
              <option value="design">design</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <input
            type="text"
            value={proposedStatement}
            onChange={(e) => {
              setProposedStatement(e.target.value);
              setPreviewResult(null);
            }}
            placeholder="Describe proposed scope change (e.g., Add integrated UPI/card checkout)..."
            className="w-full px-3 py-1.5 rounded border text-xs"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handlePreview()}
              className="px-3 py-1.5 rounded border text-xs font-semibold interactive-chip"
              style={{
                borderColor: "var(--teal)",
                backgroundColor: "var(--teal-soft)",
                color: "var(--teal)",
              }}
            >
              Preview Change (Non-Mutating)
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={handleApply}
                className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary interactive-chip"
              >
                Apply Scope Change
              </button>
            )}
            {previewResult && (
              <button
                type="button"
                onClick={() => setPreviewResult(null)}
                className="px-2.5 py-1.5 rounded border text-xs flex items-center gap-1"
                style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Cancel Preview</span>
              </button>
            )}
          </div>
        </div>

        {/* Simulation Report Preview */}
        {previewResult && (
          <div
            className="p-3 rounded border space-y-3 text-xs animate-fade-up"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--amber)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono-code font-semibold" style={{ color: "var(--amber)" }}>
                <AlertTriangle className="w-4 h-4" />
                <span>
                  PREVIEW ONLY — {previewResult.report.directImpacts.length} direct &bull;{" "}
                  {previewResult.report.indirectImpacts.length} indirect impacts (depth &le;{" "}
                  {previewResult.report.maxDepthApplied})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(previewResult.report.reportMarkdown, "Change Intelligence Report")
                  }
                  className="px-2 py-1 rounded border text-[11px] flex items-center gap-1"
                  style={{ borderColor: "var(--rule)" }}
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadReportMd(previewResult.report.reportMarkdown)}
                  className="px-2 py-1 rounded border text-[11px] flex items-center gap-1"
                  style={{ borderColor: "var(--rule)" }}
                >
                  <Download className="w-3 h-3" />
                  <span>.md</span>
                </button>
              </div>
            </div>

            {/* Before vs After Scope Change Comparison Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="p-2 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}>
                <div style={{ color: "var(--ink-muted)" }}>Direct Impact (Hop 1)</div>
                <div className="text-sm font-bold" style={{ color: "var(--vermilion)" }}>
                  +{previewResult.report.directImpacts.length} item(s)
                </div>
              </div>
              <div className="p-2 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}>
                <div style={{ color: "var(--ink-muted)" }}>Ripple Impact (Hop 2+)</div>
                <div className="text-sm font-bold" style={{ color: "var(--amber)" }}>
                  +{previewResult.report.indirectImpacts.length} item(s)
                </div>
              </div>
              <div className="p-2 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}>
                <div style={{ color: "var(--ink-muted)" }}>Decisions to Re-Check</div>
                <div className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                  {previewResult.report.decisionsToReconfirm.length}
                </div>
              </div>
              <div className="p-2 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}>
                <div style={{ color: "var(--ink-muted)" }}>Launch Checks Affected</div>
                <div className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                  {previewResult.report.invalidatedAcceptanceIds.length}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs px-2.5 py-2 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}>
              <span>
                <strong>Directly impacted:</strong> {previewResult.report.directImpacts.length}
              </span>
              <span>
                <strong>Indirect ripple:</strong> {previewResult.report.indirectImpacts.length}
              </span>
              {typeof previewResult.report.unaffectedCount === "number" && (
                <span style={{ color: "var(--teal)" }}>
                  <strong>Unaffected nodes:</strong> {previewResult.report.unaffectedCount}
                </span>
              )}
              {(previewResult.report.potentialImpacts?.length ?? 0) > 0 && (
                <span style={{ color: "var(--amber)" }}>
                  <strong>Potentially affected:</strong> {previewResult.report.potentialImpacts!.length}
                </span>
              )}
            </div>

            {previewResult.report.truncated && (
              <div
                className="p-2.5 rounded border flex flex-wrap items-center justify-between gap-2 text-[11px]"
                style={{ backgroundColor: "var(--amber-soft)", borderColor: "var(--amber)" }}
              >
                <span>
                  <strong>Depth truncation notice:</strong> Stopped at hop {previewResult.report.maxDepthApplied};{" "}
                  {previewResult.report.truncatedNodeCount} deeper reachable node(s) exist (
                  {previewResult.report.truncatedNodeIds.slice(0, 6).join(", ")}
                  {previewResult.report.truncatedNodeCount > 6 ? ", ..." : ""}).
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setExpandFullDepth(true);
                    handlePreview(12);
                  }}
                  className="px-2 py-1 rounded border font-semibold"
                  style={{ borderColor: "var(--amber)", backgroundColor: "var(--paper-elevated)" }}
                >
                  Expand full depth (12 hops)
                </button>
              </div>
            )}

            {previewResult.report.directImpacts.length === 0 &&
            previewResult.report.indirectImpacts.length === 0 ? (
              <p style={{ color: "var(--ink-muted)" }}>
                No downstream rework dependencies detected for this isolated change.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono-code uppercase font-semibold">
                    Direct & Indirect Impact Paths
                  </div>
                  {[...previewResult.report.directImpacts, ...previewResult.report.indirectImpacts].map(
                    (imp) => (
                      <div
                        key={imp.nodeId}
                        className="p-2 rounded border space-y-0.5 text-[11px]"
                        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                      >
                        <div className="flex items-center justify-between gap-1 font-medium">
                          <span>
                            [{imp.nodeType}] {imp.label}
                          </span>
                          <span className="font-mono-code text-[10px]" style={{ color: "var(--amber)" }}>
                            hop {imp.hopDistance}
                          </span>
                        </div>
                        <div className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                          Path: {imp.dependencyPath.join(" -> ")}
                        </div>
                        <div className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                          {imp.reason}
                        </div>
                      </div>
                    )
                  )}
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="text-[11px] font-mono-code uppercase font-semibold">
                    Required Reconfirmations
                  </div>
                  <div
                    className="p-2.5 rounded border space-y-1.5"
                    style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                  >
                    <div>
                      <strong>Decisions to reconfirm ({previewResult.report.decisionsToReconfirm.length}):</strong>{" "}
                      {previewResult.report.decisionsToReconfirm.join(", ") || "None"}
                    </div>
                    <div>
                      <strong>DoD criteria needing review ({previewResult.report.invalidatedAcceptanceIds.length}):</strong>{" "}
                      {previewResult.report.invalidatedAcceptanceIds.join(", ") || "None"}
                    </div>
                    <div>
                      <strong>Surfaced questions ({previewResult.report.newlyRelevantQuestionIds.length}):</strong>{" "}
                      {previewResult.report.newlyRelevantQuestionIds.join(", ") || "None"}
                    </div>
                    {previewResult.report.potentialConflicts.length > 0 && (
                      <div style={{ color: "var(--vermilion)" }}>
                        <strong>Conflicts:</strong> {previewResult.report.potentialConflicts.join("; ")}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive SVG Project Dependency Graph */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Layers className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Dynamic Project Dependency Graph ({activeGraph.nodes.length} nodes &bull;{" "}
              {activeGraph.edges.length} typed edges)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(["all", "deliverable", "feature", "integration", "decision", "acceptance"] as const).map(
              (ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => setFilterType(ft)}
                  className="px-2 py-0.5 rounded border text-[11px] capitalize"
                  style={{
                    borderColor: filterType === ft ? "var(--teal)" : "var(--rule)",
                    backgroundColor: filterType === ft ? "var(--teal-soft)" : "transparent",
                    color: filterType === ft ? "var(--teal)" : "var(--ink-secondary)",
                  }}
                >
                  {ft}
                </button>
              )
            )}
            <div className="inline-flex rounded border overflow-hidden ml-1" style={{ borderColor: "var(--rule)" }}>
              <button
                type="button"
                onClick={() => setViewMode("graph")}
                className="px-2 py-0.5 text-[11px] flex items-center gap-1"
                style={{
                  backgroundColor: viewMode === "graph" ? "var(--ink)" : "transparent",
                  color: viewMode === "graph" ? "var(--desk-bg)" : "var(--ink-secondary)",
                }}
              >
                <Layers className="w-3 h-3" />
                <span>Graph</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className="px-2 py-0.5 text-[11px] flex items-center gap-1"
                style={{
                  backgroundColor: viewMode === "list" ? "var(--ink)" : "transparent",
                  color: viewMode === "list" ? "var(--desk-bg)" : "var(--ink-secondary)",
                }}
              >
                <List className="w-3 h-3" />
                <span>List</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out graph"
              className="p-1 rounded border ml-1"
              style={{ borderColor: "var(--rule)" }}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in graph"
              className="p-1 rounded border"
              style={{ borderColor: "var(--rule)" }}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset graph zoom and pan"
              title="Reset zoom & pan"
              className="p-1 rounded border"
              style={{ borderColor: "var(--rule)" }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {(isNodeListTruncated || showAllNodes) && (
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
            <span>
              Showing {visibleNodes.length} of {totalMatchingNodes} graph nodes
              {isNodeListTruncated ? " (capped at 26 for readability)" : ""}.
            </span>
            <button
              type="button"
              onClick={() => setShowAllNodes((v) => !v)}
              className="underline"
              style={{ color: "var(--teal)" }}
            >
              {showAllNodes ? "Show compact view (26 nodes)" : `Show all ${totalMatchingNodes} nodes`}
            </button>
          </div>
        )}

        {viewMode === "list" ? (
          <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
            {visibleNodes.map((n) => {
              const isSel = n.id === selectedNodeId;
              const isDirect = directImpactIds.has(n.id);
              const isIndirect = indirectImpactIds.has(n.id);
              const accent = NODE_COLORS[n.nodeType] ?? "var(--ink-muted)";
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedNodeId(n.id)}
                  className="w-full px-3 py-2 rounded border flex items-center justify-between gap-2 text-left text-xs studio-row"
                  style={{
                    borderColor: isSel
                      ? "var(--teal)"
                      : isDirect
                      ? "var(--vermilion)"
                      : isIndirect
                      ? "var(--amber)"
                      : "var(--rule)",
                    backgroundColor: isSel ? "var(--paper-subtle)" : "var(--paper-bg)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate" style={{ color: "var(--ink)" }}>
                      {n.label}
                    </div>
                    <div className="text-[10px] font-mono-code" style={{ color: accent }}>
                      {n.nodeType.toUpperCase()} &bull; {n.provenance.replace("_", " ")}
                    </div>
                  </div>
                  {(isDirect || isIndirect) && (
                    <span
                      className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border shrink-0"
                      style={{
                        borderColor: isDirect ? "var(--vermilion)" : "var(--amber)",
                        color: isDirect ? "var(--vermilion)" : "var(--amber)",
                      }}
                    >
                      {isDirect ? "DIRECT IMPACT" : "RIPPLE IMPACT"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className="overflow-auto rounded border p-2 select-none"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule)",
              cursor: dragRef.current ? "grabbing" : "grab",
              maxHeight: "420px",
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("g")) return;
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.startX;
              const dy = e.clientY - dragRef.current.startY;
              setPan({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerLeave={() => {
              dragRef.current = null;
            }}
          >
            <svg
              width={Math.round(980 * zoom)}
              height={Math.round(svgHeight * zoom)}
              viewBox={`0 0 980 ${svgHeight}`}
              role="img"
              aria-label="Project dependency graph across deliverables, integrations, decisions and acceptance"
            >
              <defs>
                <marker
                  id="proj-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-muted)" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y})`}>
                {/* Typed Orthogonal/Curved Edges */}
                {visibleEdges.map((e) => {
                  const p1 = layoutPositions.get(e.from);
                  const p2 = layoutPositions.get(e.to);
                  if (!p1 || !p2) return null;
                  const isFocus = e.from === selectedNodeId || e.to === selectedNodeId;
                  const isImpactEdge =
                    (directImpactIds.has(e.to) || indirectImpactIds.has(e.to)) &&
                    (directImpactIds.has(e.from) ||
                      indirectImpactIds.has(e.from) ||
                      e.from === previewResult?.report.triggerNodeId);
                  const x1 = p1.x + 150;
                  const y1 = p1.y + 22;
                  const x2 = p2.x;
                  const y2 = p2.y + 22;
                  const midX = (x1 + x2) / 2;
                  return (
                    <path
                      key={e.id}
                      d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={
                        e.edgeType === "CONFLICTS_WITH" || isImpactEdge
                          ? "var(--vermilion)"
                          : isFocus
                          ? "var(--teal)"
                          : "var(--rule-strong)"
                      }
                      strokeWidth={isImpactEdge || isFocus ? 2 : 1.15}
                      strokeDasharray={
                        isImpactEdge ? "6 3" : e.provenance === "rule_inferred" ? "4 3" : undefined
                      }
                      markerEnd="url(#proj-arrow)"
                    />
                  );
                })}

                {/* Nodes */}
                {visibleNodes.map((n) => {
                  const p = layoutPositions.get(n.id);
                  if (!p) return null;
                  const isSel = n.id === selectedNodeId;
                  const isTrigger = previewResult?.report.triggerNodeId === n.id;
                  const isDirect = directImpactIds.has(n.id);
                  const isIndirect = indirectImpactIds.has(n.id);
                  const accent = isTrigger || isDirect
                    ? "var(--vermilion)"
                    : isIndirect
                    ? "var(--amber)"
                    : NODE_COLORS[n.nodeType] ?? "var(--ink-muted)";
                  return (
                    <g
                      key={n.id}
                      transform={`translate(${p.x}, ${p.y})`}
                      onClick={() => setSelectedNodeId(n.id)}
                      style={{ cursor: "pointer" }}
                    >
                      {(isTrigger || isDirect) && (
                        <rect
                          x={-3}
                          y={-3}
                          width={160}
                          height={52}
                          rx={8}
                          fill="none"
                          stroke="var(--vermilion)"
                          strokeWidth={1.25}
                          strokeDasharray="4 3"
                        />
                      )}
                      <rect
                        width={154}
                        height={46}
                        rx={6}
                        fill={isSel ? "var(--paper-subtle)" : "var(--paper-elevated)"}
                        stroke={isSel ? "var(--teal)" : accent}
                        strokeWidth={isSel || isTrigger || isDirect ? 2 : 1}
                      />
                      <text
                        x={8}
                        y={15}
                        fontSize={9}
                        fontWeight="700"
                        fill={accent}
                        style={{ fontFamily: "ui-monospace, monospace" }}
                      >
                        {n.nodeType.toUpperCase()} &bull; {isDirect ? "DIRECT" : isIndirect ? "RIPPLE" : n.provenance === "source_supported" ? "SRC" : n.provenance === "user_defined" ? "USR" : "INF"}
                      </text>
                      <text
                        x={8}
                        y={32}
                        fontSize={10}
                        fill="var(--ink)"
                      >
                        {n.label.slice(0, 22)}
                        {n.label.length > 22 ? "…" : ""}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        )}

        {/* Selected Node Relationships + Manual Edge Control */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div
            className="p-2.5 rounded border space-y-1.5"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
          >
            <div className="font-mono-code text-[11px] font-semibold">
              {selectedNode ? `Selected: ${selectedNode.label}` : "Select a node above"}
            </div>
            {relatedEdges.length === 0 ? (
              <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                No incident edges for selected node.
              </p>
            ) : (
              <ul className="space-y-1 max-h-28 overflow-y-auto text-[11px]">
                {relatedEdges.map((e) => (
                  <li key={e.id} style={{ color: "var(--ink-secondary)" }}>
                    <code>{e.from}</code> &rarr; <strong>{e.edgeType}</strong> &rarr;{" "}
                    <code>{e.to}</code> ({e.provenance.replace("_", "-")})
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!readOnly && activeGraph.nodes.length >= 2 && (
            <div
              className="p-2.5 rounded border space-y-2"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
            >
              <div className="font-mono-code text-[11px] font-semibold">
                Add Custom Dependency Edge
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={edgeFrom}
                  onChange={(e) => setEdgeFrom(e.target.value)}
                  aria-label="From node"
                  className="flex-1 min-w-[110px] px-2 py-1 rounded border text-[11px]"
                  style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                >
                  {activeGraph.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} ({n.nodeType})
                    </option>
                  ))}
                </select>
                <select
                  value={edgeType}
                  onChange={(e) => setEdgeType(e.target.value as ProjectGraphEdge["edgeType"])}
                  aria-label="Dependency edge type"
                  className="px-2 py-1 rounded border text-[11px]"
                  style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                >
                  <option value="DEPENDS_ON">DEPENDS_ON</option>
                  <option value="ENABLES">ENABLES</option>
                  <option value="BLOCKS">BLOCKS</option>
                  <option value="CONFLICTS_WITH">CONFLICTS_WITH</option>
                </select>
                <select
                  value={edgeTo}
                  onChange={(e) => setEdgeTo(e.target.value)}
                  aria-label="To node"
                  className="flex-1 min-w-[110px] px-2 py-1 rounded border text-[11px]"
                  style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                >
                  {activeGraph.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} ({n.nodeType})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) return;
                    onAddUserEdge({
                      id: `usr_edge_${Date.now()}`,
                      from: edgeFrom,
                      to: edgeTo,
                      edgeType,
                      provenance: "user_defined",
                      reason: `User linked ${edgeFrom} ${edgeType} ${edgeTo}`,
                    });
                  }}
                  className="px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1"
                  style={{ borderColor: "var(--teal)", color: "var(--teal)" }}
                >
                  <Plus className="w-3 h-3" />
                  <span>Link</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Accessible Text/Table Fallback */}
        <details className="text-xs">
          <summary className="cursor-pointer font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Accessible dependency table ({activeGraph.edges.length} edges)
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b" style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}>
                  <th className="py-1 pr-2">From</th>
                  <th className="py-1 pr-2">Relation</th>
                  <th className="py-1 pr-2">To</th>
                  <th className="py-1">Provenance & Reason</th>
                </tr>
              </thead>
              <tbody>
                {(showAllNodes ? activeGraph.edges : activeGraph.edges.slice(0, 30)).map((e) => (
                  <tr key={e.id} className="border-b" style={{ borderColor: "var(--rule)" }}>
                    <td className="py-1 pr-2 font-mono-code">{e.from}</td>
                    <td className="py-1 pr-2 font-mono-code">{e.edgeType}</td>
                    <td className="py-1 pr-2 font-mono-code">{e.to}</td>
                    <td className="py-1">
                      [{e.provenance}] {e.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}
