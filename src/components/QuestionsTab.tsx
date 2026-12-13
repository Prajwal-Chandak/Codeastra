import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GitBranch,
  MessageCircle,
  RotateCcw,
  Sliders,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { runAssumptionAuction } from "../engine/auction";
import type { DecisionGraph } from "../engine/graph";
import type {
  DecisionResolution,
  DecisionResolutionKind,
  ProposedPatch,
  QuestionTone,
  RankedQuestion,
  RankerOutput,
} from "../engine/types";
import { ClarificationTreeView } from "./ClarificationTreeView";
import { friendlyDecisionLabel, friendlyQuestionTitle, GUIDED_GLOSSARY } from "../utils/plainEnglish";

interface QuestionsTabProps {
  uiMode?: "guided" | "expert";
  graph: DecisionGraph;
  ranker: RankerOutput;
  resolutions: Record<string, DecisionResolution>;
  resolvedDecisionIdSet: Set<string>;
  auctionBudget: number;
  onChangeAuctionBudget: (n: number) => void;
  readOnly: boolean;
  onSaveDecisionResolution: (resolution: DecisionResolution) => void;
  onReopenDecision: (decisionId: string) => void;
  questionsByTone: Record<QuestionTone, string>;
  onCopyText: (text: string, label: string) => void;
  replyDraft: string;
  onChangeReplyDraft: (val: string) => void;
  proposedPatches: ProposedPatch[];
  onGeneratePatchProposals: () => void;
  onApprovePatch: (patchId: string) => void;
  onRejectPatch: (patchId: string) => void;
}

export function QuestionsTab({
  uiMode = "guided",
  graph,
  ranker,
  resolutions,
  resolvedDecisionIdSet,
  auctionBudget,
  onChangeAuctionBudget,
  readOnly,
  onSaveDecisionResolution,
  onReopenDecision,
  questionsByTone,
  onCopyText,
  replyDraft,
  onChangeReplyDraft,
  proposedPatches,
  onGeneratePatchProposals,
  onApprovePatch,
  onRejectPatch,
}: QuestionsTabProps) {
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({});
  const [tone, setTone] = useState<QuestionTone>("whatsapp");
  const [editingDecisionId, setEditingDecisionId] = useState<string | null>(null);
  const [resKind, setResKind] = useState<DecisionResolutionKind>("client_answer");
  const [resAnswerText, setResAnswerText] = useState("");
  const isGuided = uiMode === "guided";

  const auction = useMemo(
    () => runAssumptionAuction(ranker, graph, auctionBudget, resolvedDecisionIdSet),
    [ranker, graph, auctionBudget, resolvedDecisionIdSet]
  );

  const nodes = Array.from(graph.nodes.values());
  const rootNodes = nodes.filter((n) => n.parents.length === 0);
  const childNodes = nodes.filter((n) => n.parents.length > 0);
  const isNodeResolved = (id: string) =>
    Boolean(resolutions[id]) || Boolean(graph.nodes.get(id)?.resolved);

  const svgWidth = 680;
  const rootSpacing = svgWidth / Math.max(1, rootNodes.length);
  const childSpacing = svgWidth / Math.max(1, childNodes.length);
  const posMap = new Map<string, { x: number; y: number }>();
  rootNodes.forEach((n, idx) => posMap.set(n.id, { x: rootSpacing * idx + rootSpacing / 2, y: 42 }));
  childNodes.forEach((n, idx) => posMap.set(n.id, { x: childSpacing * idx + childSpacing / 2, y: 142 }));

  const openDecisionComposer = (decisionId: string) => {
    if (readOnly) return;
    if (isNodeResolved(decisionId) && resolutions[decisionId]) {
      onReopenDecision(decisionId);
      setEditingDecisionId(null);
      return;
    }
    setEditingDecisionId(decisionId);
    setResKind("client_answer");
    setResAnswerText("");
  };

  const handleSubmitResolution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDecisionId || !resAnswerText.trim()) return;
    onSaveDecisionResolution({
      decisionId: editingDecisionId,
      kind: resKind,
      answerText: resAnswerText.trim(),
      resolvedAt: new Date().toISOString(),
    });
    setEditingDecisionId(null);
    setResAnswerText("");
  };

  const tierStyle = (tier: RankedQuestion["tier"]) => {
    if (tier === "P0") return { bg: "var(--vermilion-soft)", color: "var(--vermilion)", border: "var(--vermilion)" };
    if (tier === "P1") return { bg: "var(--amber-soft)", color: "var(--amber)", border: "var(--amber)" };
    return { bg: "var(--slate-soft)", color: "var(--slate-tag)", border: "var(--slate-tag)" };
  };

  const selectedIds = new Set(auction.selectedQuestions.map((q) => q.id));

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Assumption Auction: Clarification Budget Optimiser */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold tracking-tight">
                {isGuided ? GUIDED_GLOSSARY.counterfactual.plain : "Assumption Auction — Question Budget"}
              </h3>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {isGuided
                  ? "Choose how many questions to send your client now; BriefReady picks the highest-value ones first."
                  : "Select max questions to ask now; greedy marginal ranking packs maximum uncertainty reduction."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onCopyText(
                auction.copyBatchText,
                `Selected ${auction.selectedQuestions.length} question(s)`
              )
            }
            disabled={auction.selectedQuestions.length === 0}
            className="touch-target px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1.5 disabled:opacity-45"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Copy batch ({auction.selectedQuestions.length})</span>
          </button>
        </div>

        {/* Budget Presets + Custom Numeric Input */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span style={{ color: "var(--ink-muted)" }}>Max questions:</span>
          {[
            { label: "1", val: 1 },
            { label: "3", val: 3 },
            { label: "5", val: 5 },
            { label: `All (${Math.max(1, ranker.active.length)})`, val: Math.max(1, ranker.active.length) },
          ].map((preset) => {
            const active = auctionBudget === preset.val;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeAuctionBudget(preset.val)}
                className="px-2.5 py-1 rounded border font-mono-code font-semibold interactive-chip"
                style={{
                  backgroundColor: active ? "var(--ink)" : "var(--paper-bg)",
                  color: active ? "var(--desk-bg)" : "var(--ink-secondary)",
                  borderColor: active ? "var(--ink)" : "var(--rule)",
                }}
              >
                {preset.label}
              </button>
            );
          })}

          <label className="inline-flex items-center gap-1.5 ml-auto text-[11px]">
            <span style={{ color: "var(--ink-muted)" }}>Custom:</span>
            <input
              type="number"
              min={1}
              max={20}
              value={auctionBudget}
              onChange={(e) => onChangeAuctionBudget(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              aria-label="Custom question budget"
              className="w-14 px-2 py-1 rounded border font-mono-code text-xs"
              style={{
                backgroundColor: "var(--paper-bg)",
                borderColor: "var(--rule-strong)",
                color: "var(--ink)",
              }}
            />
          </label>
        </div>

        {/* Auction Metrics Row */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t text-xs"
          style={{ borderColor: "var(--rule)" }}
        >
          <div>
            <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>Selected / Deferred</div>
            <div className="font-mono-code font-bold">
              {auction.selectedQuestions.length} / {auction.deferredQuestions.length}
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>Weighted Coverage</div>
            <div className="font-mono-code font-bold" style={{ color: "var(--teal)" }}>
              {auction.weightedUncertaintyCoveragePct}%
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>Estimated Effort</div>
            <div className="font-mono-code font-bold">{auction.estimatedEffortPoints} pts</div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>Covered != Resolved</div>
            <div className="font-mono-code font-bold" style={{ color: "var(--amber)" }}>
              {auction.selectedButUnresolvedCount} pending reply
            </div>
          </div>
        </div>

        {/* Critical Unresolved Decisions Outside Budget */}
        {auction.uncoveredCriticalDecisions.length > 0 && (
          <div
            className="p-2.5 rounded border text-xs flex items-start gap-2"
            style={{
              backgroundColor: "var(--vermilion-soft)",
              borderColor: "var(--vermilion)",
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--vermilion)" }} aria-hidden="true" />
            <div>
              <strong style={{ color: "var(--vermilion)" }}>
                Critical unresolved decisions outside this {auction.budget}-question budget:
              </strong>{" "}
              <span style={{ color: "var(--ink)" }}>
                {auction.uncoveredCriticalDecisions
                  .map((d) => (isGuided ? friendlyDecisionLabel(d.id, d.label) : `${d.id} (${d.label})`))
                  .join(", ")}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Prioritised Questions (Selected Batch vs Deferred) */}
      <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
        <div className="px-4 py-2.5 flex items-center justify-between text-xs">
          <span className="font-mono-code font-bold uppercase tracking-wider">
            Greedy Marginal-Coverage Queue ({ranker.active.length} active)
          </span>
          {ranker.deduped.length > 0 && (
            <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
              {ranker.deduped.length} redundant collapsed
            </span>
          )}
        </div>

        {ranker.active.map((q, idx) => {
          const st = tierStyle(q.tier);
          const openWhy = Boolean(expandedWhy[q.id]);
          const inBatch = selectedIds.has(q.id);
          return (
            <div
              key={q.id}
              className="p-3.5 transition-all"
              style={{
                opacity: inBatch ? 1 : 0.62,
                borderLeft: inBatch ? "3px solid var(--teal)" : "3px solid transparent",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="stamp-badge"
                    style={{ backgroundColor: st.bg, color: st.color, borderColor: st.border }}
                  >
                    {q.tier} &bull; #{idx + 1}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: "var(--ink)" }}>
                    {friendlyQuestionTitle(q.id, q.targetCategory)}
                  </span>
                  <span
                    className="text-[10px] font-medium px-1.5 py-0.5 rounded border"
                    style={{
                      borderColor: inBatch ? "var(--teal)" : "var(--rule)",
                      color: inBatch ? "var(--teal)" : "var(--ink-muted)",
                    }}
                  >
                    {inBatch ? "Selected to ask" : "Can wait"}
                  </span>
                  {!isGuided && (
                    <span className="text-xs font-mono-code font-semibold">
                      Gain: {q.score.toFixed(2)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedWhy((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                  aria-expanded={openWhy}
                  className="px-2 py-1 rounded text-[11px] border flex items-center gap-1 interactive-chip"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                >
                  <span>{isGuided ? "Why ask this" : "Why this rank"}</span>
                  {openWhy ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>

              <p className="text-sm font-medium mb-1.5 leading-relaxed" style={{ color: "var(--ink)" }}>
                {q.prompt}
              </p>

              {q.whyMatters && (
                <p className="text-xs mb-2 leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  <strong style={{ color: q.blocksProgress ? "var(--amber)" : "var(--ink)" }}>
                    {q.blocksProgress ? "Progress blocker: " : "Why this helps: "}
                  </strong>
                  {q.whyMatters}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {q.options.map((opt) => (
                  <span
                    key={opt}
                    className="px-2 py-0.5 rounded border"
                    style={{
                      backgroundColor: "var(--paper-bg)",
                      borderColor: "var(--rule)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    {opt}
                  </span>
                ))}
              </div>

              <div className="collapsible-body" data-open={openWhy}>
                <div className="collapsible-inner">
                  {openWhy && (
                    <div
                      className="mt-2.5 p-2.5 rounded border text-xs space-y-1"
                      style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
                    >
                      <div className={isGuided ? "" : "font-mono-code text-[11px]"}>
                        {isGuided
                          ? `Clarifies ${q.contributions.length} open decision(s) cleanly.`
                          : `Formula: ${q.whyThisRank}`}
                      </div>
                      {q.contributions.map((c) => (
                        <div key={c.decisionId} className={isGuided ? "text-[11px]" : "font-mono-code text-[11px]"} style={{ color: "var(--ink-secondary)" }}>
                          &bull; {isGuided ? friendlyDecisionLabel(c.decisionId, c.decisionLabel) : `${c.decisionId} (${c.decisionLabel}): remaining=${c.remainingImportance} × rel=${c.relevance} = ${c.product.toFixed(2)}`}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {ranker.suppressed.length > 0 && (
          <div className="p-3.5 space-y-1.5" style={{ backgroundColor: "var(--paper-bg)" }}>
            <div className="text-[11px] font-mono-code uppercase font-semibold" style={{ color: "var(--ink-muted)" }}>
              Suppressed Until Parent Decision Resolves ({ranker.suppressed.length})
            </div>
            {ranker.suppressed.map((sq) => (
              <div key={sq.id} className="text-xs flex flex-wrap justify-between gap-2 py-1">
                <span style={{ color: "var(--ink-secondary)" }}>{sq.prompt}</span>
                <span className={isGuided ? "text-[11px]" : "font-mono-code text-[11px]"} style={{ color: "var(--amber)" }}>
                  waiting on:{" "}
                  {sq.suppressedBy
                    .map((pid) => (isGuided ? friendlyDecisionLabel(pid) : pid))
                    .join(", ")}
                  {!isGuided ? ` (score ${sq.score.toFixed(2)})` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dependency Graph + Explicit Answer Recording */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <GitBranch className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Decision Dependency Graph
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Click a node to record an explicit client answer or reopen
          </span>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgWidth} 188`}
            className="w-full min-w-[460px] h-auto"
            role="img"
            aria-label="Dependency graph of unresolved project decisions"
          >
            <defs>
              <marker id="depArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
              </marker>
            </defs>
            {childNodes.map((child) =>
              child.parents.map((pId) => {
                const from = posMap.get(pId);
                const to = posMap.get(child.id);
                if (!from || !to) return null;
                const parentResolved = isNodeResolved(pId);
                return (
                  <line
                    key={`${pId}->${child.id}`}
                    x1={from.x}
                    y1={from.y + 22}
                    x2={to.x}
                    y2={to.y - 22}
                    stroke={parentResolved ? "var(--teal)" : "var(--ink-muted)"}
                    strokeWidth="1.5"
                    strokeDasharray={parentResolved ? undefined : "4 3"}
                    markerEnd="url(#depArrow)"
                  />
                );
              })
            )}
            {nodes.map((node) => {
              const pos = posMap.get(node.id);
              if (!pos) return null;
              const resolved = isNodeResolved(node.id);
              const suppressed = !resolved && node.parents.some((p) => !isNodeResolved(p));
              const boxWidth = Math.min(136, 92 + node.importance * 7);
              return (
                <g
                  key={node.id}
                  onClick={() => openDecisionComposer(node.id)}
                  className={readOnly ? "" : "cursor-pointer"}
                >
                  <rect
                    x={pos.x - boxWidth / 2}
                    y={pos.y - 20}
                    width={boxWidth}
                    height={40}
                    rx={6}
                    fill={resolved ? "var(--teal-soft)" : suppressed ? "var(--paper-subtle)" : "var(--paper-bg)"}
                    stroke={resolved ? "var(--teal)" : suppressed ? "var(--rule)" : "var(--vermilion)"}
                    strokeWidth={1.4}
                    opacity={suppressed ? 0.65 : 1}
                  />
                  <text
                    x={pos.x}
                    y={pos.y - 3}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={resolved ? "var(--teal)" : "var(--ink)"}
                  >
                    {node.id} (W={node.importance})
                  </text>
                  <text x={pos.x} y={pos.y + 11} textAnchor="middle" fontSize="8.5" fill="var(--ink-secondary)">
                    {resolved ? "ANSWERED" : suppressed ? "SUPPRESSED" : "OPEN"}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {editingDecisionId && !readOnly && (
          <form
            onSubmit={handleSubmitResolution}
            className="p-3 rounded border space-y-2 animate-fade-in"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--teal)" }}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>
                Record explicit answer for <code style={{ color: "var(--teal)" }}>{editingDecisionId}</code>
              </span>
              <button type="button" onClick={() => setEditingDecisionId(null)} className="text-xs underline">
                Cancel
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={resKind}
                onChange={(e) => setResKind(e.target.value as DecisionResolutionKind)}
                aria-label="Decision resolution type"
                className="px-2.5 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule-strong)", color: "var(--ink)" }}
              >
                <option value="client_answer">Client Answer</option>
                <option value="explicit_exclusion">Explicit Exclusion</option>
                <option value="not_applicable">Not Applicable (N/A)</option>
                <option value="human_decision">Human Decision (Assumed)</option>
              </select>
              <input
                type="text"
                required
                value={resAnswerText}
                onChange={(e) => setResAnswerText(e.target.value)}
                placeholder="Enter exact answer or N/A reason..."
                aria-label="Decision resolution answer"
                className="flex-1 px-2.5 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule-strong)", color: "var(--ink)" }}
              />
              <button
                type="submit"
                disabled={!resAnswerText.trim()}
                className="px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary disabled:opacity-45"
              >
                Save decision
              </button>
            </div>
          </form>
        )}

        <details className="text-xs">
          <summary className="cursor-pointer font-medium" style={{ color: "var(--ink-secondary)" }}>
            Accessible decision list &amp; recorded answers ({nodes.length} nodes)
          </summary>
          <ul className="mt-2 grid sm:grid-cols-2 gap-1.5">
            {nodes.map((n) => {
              const resolved = isNodeResolved(n.id);
              const recRes = resolutions[n.id];
              const waiting = n.parents.filter((p) => !isNodeResolved(p));
              return (
                <li key={n.id} className="p-2.5 rounded border flex items-center justify-between gap-2" style={{ borderColor: "var(--rule)" }}>
                  <div className="min-w-0">
                    <div className="font-mono-code font-semibold text-[11px]">
                      {n.id} (W={n.importance})
                    </div>
                    <div className="truncate" style={{ color: "var(--ink-secondary)" }}>{n.label}</div>
                    {recRes && (
                      <div className="text-[10px] font-mono-code" style={{ color: "var(--teal)" }}>
                        [{recRes.kind}] {recRes.answerText}
                      </div>
                    )}
                    {waiting.length > 0 && !resolved && (
                      <div className="text-[10px]" style={{ color: "var(--amber)" }}>
                        Waiting on: {waiting.join(", ")}
                      </div>
                    )}
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => openDecisionComposer(n.id)}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold border shrink-0 flex items-center gap-1"
                      style={{
                        backgroundColor: resolved ? "var(--teal-soft)" : "var(--paper-bg)",
                        borderColor: resolved ? "var(--teal)" : "var(--rule-strong)",
                        color: resolved ? "var(--teal)" : "var(--ink)",
                      }}
                    >
                      {recRes ? (
                        <>
                          <RotateCcw className="w-3 h-3" />
                          <span>Reopen</span>
                        </>
                      ) : resolved ? (
                        <span>Verified</span>
                      ) : (
                        <span>Answer</span>
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      </div>

      {/* Client Ping Preview */}
      <div className="studio-panel p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">Client Ping Preview</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {(["whatsapp", "email", "markdown"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className="px-2.5 py-1 rounded text-xs font-semibold capitalize border"
                style={{
                  backgroundColor: tone === t ? "var(--ink)" : "var(--paper-bg)",
                  color: tone === t ? "var(--desk-bg)" : "var(--ink-secondary)",
                  borderColor: tone === t ? "var(--ink)" : "var(--rule)",
                }}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onCopyText(questionsByTone[tone], `${tone} questions`)}
              className="px-3 py-1 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </button>
          </div>
        </div>
        <div
          className="p-3 rounded border text-xs whitespace-pre-wrap leading-relaxed"
          style={{
            backgroundColor: "var(--paper-bg)",
            borderColor: tone === "whatsapp" ? "var(--teal)" : "var(--rule)",
            color: "var(--ink)",
          }}
        >
          {questionsByTone[tone]}
        </div>
      </div>

      {/* Delta-Patcher */}
      {!readOnly && (
        <div className="studio-panel p-4 space-y-3">
          <div>
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider mb-1">
              Client Reply Delta-Patcher
            </h3>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Paste a client follow-up reply to stage anchored v2 updates. Nothing enters scope until approved.
            </p>
          </div>
          <label htmlFor="client-reply-input" className="sr-only">Paste client reply</label>
          <textarea
            id="client-reply-input"
            rows={3}
            value={replyDraft}
            onChange={(e) => onChangeReplyDraft(e.target.value)}
            placeholder='e.g. "Option A WhatsApp order, 5 pages, launch 20 December, we will send copy and photos."'
            className="w-full rounded border p-2.5 text-sm font-serif-paper"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)", color: "var(--ink)" }}
          />
          <button
            type="button"
            onClick={onGeneratePatchProposals}
            disabled={!replyDraft.trim()}
            className="touch-target px-4 py-1.5 rounded text-xs font-semibold btn-mint-primary disabled:opacity-45"
          >
            Apply reply (preview proposed changes)
          </button>

          {proposedPatches.length > 0 && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--rule)" }}>
              {proposedPatches.map((p) => (
                <div
                  key={p.patchId}
                  className="p-3 rounded border text-xs space-y-1.5"
                  style={{
                    backgroundColor: p.decisionState === "approved" ? "var(--teal-soft)" : "var(--paper-bg)",
                    borderColor: p.decisionState === "approved" ? "var(--teal)" : "var(--rule)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span>
                      {p.previousStatus.toUpperCase()} &rarr; {p.proposedStatus.toUpperCase()}: {p.proposedStatement}
                    </span>
                    <span className="font-mono-code text-[10px] uppercase">{p.decisionState}</span>
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                    Reply ({p.replySourceId}): &ldquo;{p.replyQuote}&rdquo;
                    {p.replyOffsets ? ` @${p.replyOffsets[0]}..${p.replyOffsets[1]}` : ""} &mdash; {p.explanation}
                  </div>
                  {p.decisionState === "pending" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onApprovePatch(p.patchId)}
                        className="px-3 py-1 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectPatch(p.patchId)}
                        className="px-3 py-1 rounded text-xs font-semibold border flex items-center gap-1"
                        style={{ borderColor: "var(--vermilion)", color: "var(--vermilion)" }}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Counterfactual Clarification Decision Tree */}
      <ClarificationTreeView
        uiMode={uiMode}
        analyses={auction.counterfactualAnalyses ?? []}
      />
    </div>
  );
}
