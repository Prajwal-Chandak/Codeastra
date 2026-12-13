import { ChevronDown, ChevronUp, GitFork, HelpCircle } from "lucide-react";
import { useState } from "react";
import type { CounterfactualQuestionAnalysis } from "../engine/types";
import { friendlyDecisionLabel, friendlyQuestionTitle } from "../utils/plainEnglish";

interface ClarificationTreeViewProps {
  uiMode?: "guided" | "expert";
  analyses: CounterfactualQuestionAnalysis[];
}

export function ClarificationTreeView({
  uiMode = "guided",
  analyses,
}: ClarificationTreeViewProps) {
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(
    analyses[0]?.questionId ?? ""
  );
  const [expandedBranches, setExpandedBranches] = useState<Record<string, boolean>>({});
  const isGuided = uiMode === "guided";

  if (analyses.length === 0) return null;

  const active =
    analyses.find((a) => a.questionId === selectedQuestionId) ?? analyses[0];

  return (
    <div className="studio-panel p-4 space-y-3.5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitFork className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <h3 className="text-sm font-bold tracking-tight">
            {isGuided ? "Explore What Each Answer Changes" : "Counterfactual Clarification Decision Tree"}
          </h3>
        </div>
        <span
          className="px-2 py-0.5 rounded border text-[10px] font-medium"
          style={{ borderColor: "var(--amber)", color: "var(--amber)", backgroundColor: "var(--amber-soft)" }}
        >
          Hypothetical preview &mdash; never changes confirmed scope
        </span>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
        {isGuided
          ? "See what downstream work or follow-up questions happen depending on how your client answers."
          : "Inspect how possible client answers activate or prune downstream decisions using conservative heuristic priors."}
      </p>

      {/* Question Selector */}
      <div className="flex flex-wrap gap-1.5">
        {analyses.slice(0, 5).map((a) => {
          const isSel = a.questionId === active.questionId;
          const label = isGuided
            ? friendlyQuestionTitle(a.questionId)
            : `${a.questionId} (U=${a.counterfactualUtility.toFixed(2)})`;
          return (
            <button
              key={a.questionId}
              type="button"
              onClick={() => setSelectedQuestionId(a.questionId)}
              className={`px-2.5 py-1 rounded border text-xs interactive-chip ${isGuided ? "font-medium" : "font-mono-code text-[11px]"}`}
              style={{
                borderColor: isSel ? "var(--teal)" : "var(--rule)",
                backgroundColor: isSel ? "var(--teal-soft)" : "var(--paper-bg)",
                color: isSel ? "var(--teal)" : "var(--ink-secondary)",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div
        className="p-3 rounded border text-xs space-y-1.5"
        style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
      >
        <div className="font-semibold text-sm" style={{ color: "var(--ink)" }}>
          {active.prompt}
        </div>
        <div className="flex items-start gap-1.5 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
          <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "var(--teal)" }} />
          <span>
            <strong>Why this question matters:</strong>{" "}
            {isGuided
              ? "Clarifying this choice early settles connected dependencies and avoids building unused work."
              : active.explanation}
          </span>
        </div>
      </div>

      {/* 4 Expandable Counterfactual Answer Branches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {active.branches.map((branch) => {
          const isOpen = expandedBranches[branch.id] ?? true;
          const accent =
            branch.deactivatedDecisions.length > 0
              ? "var(--teal)"
              : branch.activatedDecisions.length > 0
              ? "var(--amber)"
              : "var(--rule)";

          return (
            <div
              key={branch.id}
              className="p-3 rounded border space-y-2 text-xs studio-card"
              style={{
                backgroundColor: "var(--paper-bg)",
                borderColor: accent,
              }}
            >
              <button
                type="button"
                onClick={() =>
                  setExpandedBranches((prev) => ({ ...prev, [branch.id]: !isOpen }))
                }
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                      If client picks {branch.optionKey}
                    </span>
                    {!branch.resolvesTarget && (
                      <span
                        className="text-[10px] font-mono-code px-1.5 py-0.2 rounded border"
                        style={{ borderColor: "var(--vermilion)", color: "var(--vermilion)" }}
                      >
                        UNRESOLVED
                      </span>
                    )}
                  </div>
                  <div className="font-semibold mt-0.5 truncate" style={{ color: "var(--ink)" }}>
                    {branch.label}
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--ink-muted)" }} />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--ink-muted)" }} />
                )}
              </button>

              <div className="collapsible-body" data-open={isOpen}>
                <div className="collapsible-inner">
                  <div className="text-[11px] space-y-1 pt-2 border-t" style={{ borderColor: "var(--rule)" }}>
                    <div>
                      <strong>Remaining open:</strong> {branch.remainingUnresolvedCount} decision(s)
                      {!branch.resolvesTarget && " (stays open until explicit answer given)"}
                    </div>

                    {!isGuided && (
                      <div className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                        Heuristic prior weight: {branch.weight.toFixed(2)}
                      </div>
                    )}

                    {branch.deactivatedDecisions.length > 0 && (
                      <div style={{ color: "var(--teal)" }}>
                        <strong>Skips unnecessary work:</strong>{" "}
                        {branch.deactivatedDecisions
                          .map((d) => (isGuided ? friendlyDecisionLabel(d) : d))
                          .join(", ")}
                      </div>
                    )}
                    {branch.activatedDecisions.length > 0 && (
                      <div style={{ color: "var(--amber)" }}>
                        <strong>Follow-ups needed:</strong>{" "}
                        {branch.activatedDecisions
                          .map((d) => (isGuided ? friendlyDecisionLabel(d) : d))
                          .join(", ")}
                      </div>
                    )}
                    {branch.followUpQuestionPrompts.length > 0 && (
                      <div className="italic" style={{ color: "var(--ink-muted)" }}>
                        Next question: &ldquo;{branch.followUpQuestionPrompts[0]}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
