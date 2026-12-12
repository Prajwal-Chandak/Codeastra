import { GitFork } from "lucide-react";
import { useState } from "react";
import type { CounterfactualQuestionAnalysis } from "../engine/types";

interface ClarificationTreeViewProps {
  analyses: CounterfactualQuestionAnalysis[];
}

export function ClarificationTreeView({ analyses }: ClarificationTreeViewProps) {
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(
    analyses[0]?.questionId ?? ""
  );

  if (analyses.length === 0) return null;

  const active =
    analyses.find((a) => a.questionId === selectedQuestionId) ?? analyses[0];

  return (
    <div className="studio-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <GitFork className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Counterfactual Clarification Decision Tree
          </h3>
        </div>
        <span
          className="px-2 py-0.5 rounded border text-[10px] font-mono-code"
          style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
        >
          HYPOTHETICAL LOOKAHEAD — does not confirm scope
        </span>
      </div>

      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
        Inspect how possible client answers activate or prune downstream decisions using conservative
        uniform branch weights (never empirical probabilities).
      </p>

      {/* Question Selector */}
      <div className="flex flex-wrap gap-1.5">
        {analyses.slice(0, 5).map((a) => {
          const isSel = a.questionId === active.questionId;
          return (
            <button
              key={a.questionId}
              type="button"
              onClick={() => setSelectedQuestionId(a.questionId)}
              className="px-2.5 py-1 rounded border text-[11px] font-mono-code interactive-chip"
              style={{
                borderColor: isSel ? "var(--teal)" : "var(--rule)",
                backgroundColor: isSel ? "var(--teal-soft)" : "var(--paper-bg)",
                color: isSel ? "var(--teal)" : "var(--ink-secondary)",
              }}
            >
              {a.questionId} (U={a.counterfactualUtility.toFixed(2)})
            </button>
          );
        })}
      </div>

      <div
        className="p-2.5 rounded border text-xs space-y-1"
        style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
      >
        <div className="font-medium">{active.prompt}</div>
        <div className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
          {active.explanation}
        </div>
      </div>

      {/* 4 Counterfactual Branches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {active.branches.map((branch) => (
          <div
            key={branch.id}
            className="p-3 rounded border space-y-1.5 text-xs"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor:
                branch.deactivatedDecisions.length > 0
                  ? "var(--teal)"
                  : branch.activatedDecisions.length > 0
                  ? "var(--amber)"
                  : "var(--rule)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-code text-[11px] font-bold">
                Option {branch.optionKey}
              </span>
              <span
                className="text-[10px] font-mono-code"
                style={{ color: branch.resolvesTarget ? "var(--ink-muted)" : "var(--vermilion)" }}
              >
                {branch.resolvesTarget
                  ? `Prior weight ${branch.weight.toFixed(2)} (heuristic)`
                  : `Prior ${branch.weight.toFixed(2)} · UNRESOLVED`}
              </span>
            </div>
            <div className="font-medium">{branch.label}</div>

            <div className="text-[11px] space-y-0.5 pt-1 border-t" style={{ borderColor: "var(--rule)" }}>
              <div>
                <strong>Remaining open:</strong> {branch.remainingUnresolvedCount} decision(s)
                {!branch.resolvesTarget && " (target stays open until explicit answer provided)"}
              </div>
              {branch.deactivatedDecisions.length > 0 && (
                <div style={{ color: "var(--teal)" }}>
                  <strong>Pruned/N/A:</strong> {branch.deactivatedDecisions.join(", ")}
                </div>
              )}
              {branch.activatedDecisions.length > 0 && (
                <div style={{ color: "var(--amber)" }}>
                  <strong>Follow-ups activated:</strong> {branch.activatedDecisions.join(", ")}
                </div>
              )}
              {branch.followUpQuestionPrompts.length > 0 && (
                <div className="italic" style={{ color: "var(--ink-muted)" }}>
                  Next ping: "{branch.followUpQuestionPrompts[0]}"
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
