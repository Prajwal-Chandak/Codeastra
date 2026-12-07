import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GitBranch,
  MessageCircle,
  RotateCcw,
  X,
} from "lucide-react";
import { useState } from "react";
import type { DecisionGraph } from "../engine/graph";
import type {
  DecisionResolution,
  DecisionResolutionKind,
  ProposedPatch,
  QuestionTone,
  RankedQuestion,
  RankerOutput,
} from "../engine/types";

interface QuestionsTabProps {
  graph: DecisionGraph;
  ranker: RankerOutput;
  resolutions: Record<string, DecisionResolution>;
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
  graph,
  ranker,
  resolutions,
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

  // Explicit decision resolution composer (never permits silent empty toggle)
  const [editingDecisionId, setEditingDecisionId] = useState<string | null>(null);
  const [resKind, setResKind] = useState<DecisionResolutionKind>("client_answer");
  const [resAnswerText, setResAnswerText] = useState("");

  const nodes = Array.from(graph.nodes.values());
  const rootNodes = nodes.filter((n) => n.parents.length === 0);
  const childNodes = nodes.filter((n) => n.parents.length > 0);

  const isNodeResolved = (id: string) =>
    Boolean(resolutions[id]) || Boolean(graph.nodes.get(id)?.resolved);

  const svgWidth = 680;
  const rootSpacing = svgWidth / Math.max(1, rootNodes.length);
  const childSpacing = svgWidth / Math.max(1, childNodes.length);

  const posMap = new Map<string, { x: number; y: number }>();
  rootNodes.forEach((n, idx) => {
    posMap.set(n.id, { x: rootSpacing * idx + rootSpacing / 2, y: 42 });
  });
  childNodes.forEach((n, idx) => {
    posMap.set(n.id, { x: childSpacing * idx + childSpacing / 2, y: 142 });
  });

  const openDecisionComposer = (decisionId: string) => {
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
    if (tier === "P0") {
      return { bg: "var(--vermilion-soft)", color: "var(--vermilion)", border: "var(--vermilion)" };
    }
    if (tier === "P1") {
      return { bg: "var(--amber-soft)", color: "var(--amber)", border: "var(--amber)" };
    }
    return { bg: "var(--slate-soft)", color: "var(--slate-tag)", border: "var(--slate-tag)" };
  };

  return (
    <div className="space-y-5">
      {/* Live SVG Dependency Graph + Accessible List + Explicit Resolution Composer */}
      <div className="studio-card rounded-2xl p-4" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5">
            <GitBranch className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Adaptive Clarification Dependency Graph
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Click a node to record an explicit client answer, N/A reason, or human decision
          </span>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgWidth} 188`}
            className="w-full min-w-[480px] h-auto"
            role="img"
            aria-label="Dependency graph of unresolved project decisions"
          >
            <defs>
              <marker
                id="depArrow"
                markerWidth="6"
                markerHeight="6"
                refX="5"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
              </marker>
            </defs>

            {/* Edges parent -> child */}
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
                    strokeWidth="1.6"
                    strokeDasharray={parentResolved ? undefined : "4 3"}
                    markerEnd="url(#depArrow)"
                  />
                );
              })
            )}

            {/* Nodes */}
            {nodes.map((node) => {
              const pos = posMap.get(node.id);
              if (!pos) return null;
              const resolved = isNodeResolved(node.id);
              const suppressed =
                !resolved && node.parents.some((p) => !isNodeResolved(p));
              const boxWidth = Math.min(138, 92 + node.importance * 7);

              return (
                <g
                  key={node.id}
                  onClick={() => openDecisionComposer(node.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={pos.x - boxWidth / 2}
                    y={pos.y - 20}
                    width={boxWidth}
                    height={40}
                    rx={8}
                    fill={
                      resolved
                        ? "var(--teal-soft)"
                        : suppressed
                        ? "var(--paper-subtle)"
                        : "var(--paper-bg)"
                    }
                    stroke={
                      resolved
                        ? "var(--teal)"
                        : suppressed
                        ? "var(--rule-strong)"
                        : "var(--vermilion)"
                    }
                    strokeWidth={resolved || !suppressed ? 1.6 : 1}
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
                  <text
                    x={pos.x}
                    y={pos.y + 11}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="var(--ink-secondary)"
                  >
                    {resolved ? "ANSWERED" : suppressed ? "SUPPRESSED" : "OPEN"}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Inline Explicit Decision Resolution Form */}
        {editingDecisionId && (
          <form
            onSubmit={handleSubmitResolution}
            className="mt-3 p-3 rounded-xl border space-y-2 animate-fade-in"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--teal)",
            }}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>
                Record decision for{" "}
                <span className="font-mono-code" style={{ color: "var(--teal)" }}>
                  {editingDecisionId}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setEditingDecisionId(null)}
                className="text-xs underline"
                style={{ color: "var(--ink-muted)" }}
              >
                Cancel
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={resKind}
                onChange={(e) => setResKind(e.target.value as DecisionResolutionKind)}
                aria-label="Decision resolution type"
                className="px-2.5 py-1.5 rounded-lg border text-xs"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--rule-strong)",
                  color: "var(--ink)",
                }}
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
                placeholder="Enter exact answer or N/A justification..."
                aria-label="Decision resolution answer"
                className="flex-1 px-3 py-1.5 rounded-lg border text-xs"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--rule-strong)",
                  color: "var(--ink)",
                }}
              />
              <button
                type="submit"
                disabled={!resAnswerText.trim()}
                className="touch-target px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: "var(--teal)" }}
              >
                Save decision
              </button>
            </div>
          </form>
        )}

        {/* Accessible Decision Control List */}
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer font-medium" style={{ color: "var(--ink-secondary)" }}>
            Accessible decision list &amp; recorded answers ({nodes.length} nodes)
          </summary>
          <ul className="mt-2 grid sm:grid-cols-2 gap-1.5">
            {nodes.map((n) => {
              const resolved = isNodeResolved(n.id);
              const recRes = resolutions[n.id];
              const waiting = n.parents.filter((p) => !isNodeResolved(p));
              return (
                <li
                  key={n.id}
                  className="p-2.5 rounded-lg border flex items-center justify-between gap-2"
                  style={{ borderColor: "var(--rule)" }}
                >
                  <div className="min-w-0">
                    <div className="font-mono-code font-semibold text-[11px]">
                      {n.id} (W={n.importance}) {n.aiProposed ? "• AI" : ""}
                    </div>
                    <div className="truncate" style={{ color: "var(--ink-secondary)" }}>
                      {n.label}
                    </div>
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
                  <button
                    type="button"
                    onClick={() => openDecisionComposer(n.id)}
                    className="touch-target px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0 flex items-center gap-1"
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
                </li>
              );
            })}
          </ul>
        </details>
      </div>

      {/* Greedy Marginal-Coverage Ranked Active Questions Queue */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Greedy Marginal-Coverage Question Queue ({ranker.active.length} active)
          </h3>
          {ranker.deduped.length > 0 && (
            <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
              {ranker.deduped.length} redundant deduped
            </span>
          )}
        </div>

        {ranker.active.map((q, idx) => {
          const st = tierStyle(q.tier);
          const openWhy = Boolean(expandedWhy[q.id]);
          return (
            <div
              key={q.id}
              className="studio-card rounded-2xl p-4"
              style={{ borderColor: "var(--rule)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="stamp-badge"
                    style={{ backgroundColor: st.bg, color: st.color, borderColor: st.border }}
                  >
                    {q.tier} &bull; #{idx + 1}
                  </span>
                  <span className="text-xs font-mono-code font-bold" style={{ color: "var(--ink)" }}>
                    Marginal Score: {q.score.toFixed(2)}
                  </span>
                  {q.unlocksCount > 0 && (
                    <span
                      className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border"
                      style={{ borderColor: "var(--teal)", color: "var(--teal)" }}
                    >
                      Unlocks {q.unlocksCount} downstream decision(s)
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedWhy((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                  }
                  aria-expanded={openWhy}
                  className="touch-target px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1"
                  style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                >
                  <span>Why this rank</span>
                  {openWhy ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              <p className="text-sm font-medium mb-2">{q.prompt}</p>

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

              {openWhy && (
                <div
                  className="mt-2.5 p-2.5 rounded-lg border text-xs font-mono-code space-y-1"
                  style={{
                    backgroundColor: "var(--paper-bg)",
                    borderColor: "var(--rule)",
                  }}
                >
                  <div>Formula: {q.whyThisRank}</div>
                  {q.contributions.map((c) => (
                    <div key={c.decisionId} style={{ color: "var(--ink-secondary)" }}>
                      &bull; {c.decisionId} ({c.decisionLabel}): remaining={c.remainingImportance} (base{" "}
                      {c.importance}) &times; relevance {c.relevance} = {c.product.toFixed(2)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Suppressed Child Questions */}
        {ranker.suppressed.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <h4 className="text-xs font-mono-code uppercase" style={{ color: "var(--ink-muted)" }}>
              Suppressed Until Parent Decision Resolves ({ranker.suppressed.length})
            </h4>
            {ranker.suppressed.map((sq) => (
              <div
                key={sq.id}
                className="rounded-xl border p-3 opacity-80"
                style={{
                  backgroundColor: "var(--paper-subtle)",
                  borderColor: "var(--rule)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1">
                  <span className="font-mono-code font-semibold" style={{ color: "var(--amber)" }}>
                    waiting on: {sq.suppressedBy.join(", ")}
                  </span>
                  <span className="font-mono-code" style={{ color: "var(--ink-muted)" }}>
                    Potential score: {sq.score.toFixed(2)}
                  </span>
                </div>
                <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                  {sq.prompt}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Client Ping Preview */}
      <div className="studio-card rounded-2xl p-4" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Client Ping Preview
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {(["whatsapp", "email", "markdown"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className="touch-target px-2.5 py-1 rounded-lg text-xs font-semibold capitalize border"
                style={{
                  backgroundColor: tone === t ? "var(--ink)" : "var(--paper-bg)",
                  color: tone === t ? "var(--paper-elevated)" : "var(--ink)",
                  borderColor: "var(--rule-strong)",
                }}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onCopyText(questionsByTone[tone], `${tone} questions`)}
              className="touch-target px-3 py-1 rounded-lg text-xs font-semibold text-white flex items-center gap-1"
              style={{ backgroundColor: "var(--teal)" }}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </button>
          </div>
        </div>

        <div
          className="p-3.5 rounded-xl border text-xs whitespace-pre-wrap leading-relaxed"
          style={{
            backgroundColor: tone === "whatsapp" ? "var(--teal-soft)" : "var(--paper-bg)",
            borderColor: tone === "whatsapp" ? "var(--teal)" : "var(--rule)",
            color: "var(--ink)",
          }}
        >
          {questionsByTone[tone]}
        </div>
      </div>

      {/* Delta-Patcher: Propose -> Approve / Reject */}
      <div className="studio-card rounded-2xl p-4 space-y-3" style={{ borderColor: "var(--rule)" }}>
        <div>
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider mb-1">
            Client Reply Delta-Patcher
          </h3>
          <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
            Paste your client&apos;s follow-up reply to preview proposed upgrades anchored to the new
            reply source. Nothing changes until you explicitly approve.
          </p>
        </div>

        <label htmlFor="client-reply-input" className="sr-only">
          Paste client reply
        </label>
        <textarea
          id="client-reply-input"
          rows={3}
          value={replyDraft}
          onChange={(e) => onChangeReplyDraft(e.target.value)}
          placeholder='e.g. "Option A WhatsApp order, 5 pages, launch 20 December, we will send copy and photos."'
          className="w-full rounded-xl border p-2.5 text-sm font-serif-paper"
          style={{
            backgroundColor: "var(--paper-bg)",
            borderColor: "var(--rule-strong)",
            color: "var(--ink)",
          }}
        />

        <button
          type="button"
          onClick={onGeneratePatchProposals}
          disabled={!replyDraft.trim()}
          className="touch-target btn-primary-redline px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
        >
          Apply reply (preview proposed changes)
        </button>

        {proposedPatches.length > 0 && (
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--rule)" }}>
            <h4 className="text-xs font-mono-code font-bold uppercase" style={{ color: "var(--vermilion)" }}>
              Proposed Changes ({proposedPatches.length})
            </h4>
            {proposedPatches.map((p) => (
              <div
                key={p.patchId}
                className="p-3 rounded-xl border text-xs space-y-1.5"
                style={{
                  backgroundColor:
                    p.decisionState === "approved"
                      ? "var(--teal-soft)"
                      : p.decisionState === "rejected"
                      ? "var(--paper-subtle)"
                      : "var(--paper-bg)",
                  borderColor:
                    p.decisionState === "approved" ? "var(--teal)" : "var(--rule-strong)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {p.previousStatus.toUpperCase()} &rarr; {p.proposedStatus.toUpperCase()} (v2):{" "}
                    {p.proposedStatement}
                  </span>
                  <span className="font-mono-code text-[10px] uppercase">{p.decisionState}</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  <div>
                    <strong>Original quote:</strong>{" "}
                    {p.originalQuote ? `"${p.originalQuote}"` : "None (was missing)"}
                  </div>
                  <div>
                    <strong>Reply ({p.replySourceId}):</strong> &ldquo;{p.replyQuote}&rdquo;
                    {p.replyOffsets ? ` @${p.replyOffsets[0]}..${p.replyOffsets[1]}` : ""}
                  </div>
                </div>
                <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  {p.explanation}
                </div>
                {p.decisionState === "pending" && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onApprovePatch(p.patchId)}
                      className="touch-target px-3 py-1 rounded-lg text-xs font-semibold text-white flex items-center gap-1"
                      style={{ backgroundColor: "var(--teal)" }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectPatch(p.patchId)}
                      className="touch-target px-3 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1"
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
    </div>
  );
}
