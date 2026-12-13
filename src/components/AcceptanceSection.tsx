import { Check, CheckSquare, Copy, X } from "lucide-react";
import { useState } from "react";
import type { AcceptanceCondition } from "../engine/types";

interface AcceptanceSectionProps {
  acceptanceConditions: AcceptanceCondition[];
  readOnly: boolean;
  onApproveDoD: (id: string) => void;
  onRejectDoD: (id: string) => void;
  onEditDoD: (id: string, given: string, when: string, thenText: string) => void;
  onCopyText: (text: string, label: string) => void;
}

export function AcceptanceSection({
  acceptanceConditions,
  readOnly,
  onApproveDoD,
  onRejectDoD,
  onEditDoD,
  onCopyText,
}: AcceptanceSectionProps) {
  const [editingDodId, setEditingDodId] = useState<string | null>(null);
  const [dodDraft, setDodDraft] = useState({ given: "", when: "", then: "" });

  const approvedCount = acceptanceConditions.filter((a) => a.status === "approved").length;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="studio-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Definition-of-Done Compiler ({approvedCount}/{acceptanceConditions.length} Approved)
            </h2>
          </div>
          <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
            Observable Given–When–Then conditions linked to requirements. Only{" "}
            <strong>Approved</strong> conditions enter the exported Final Brief.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onCopyText(
              acceptanceConditions
                .filter((ac) => ac.status !== "rejected")
                .map(
                  (ac) =>
                    `[${ac.status.toUpperCase()}] ${ac.requirementStatement}\nGiven ${ac.given}\nWhen ${ac.when}\nThen ${ac.then}`
                )
                .join("\n\n"),
              "Acceptance Conditions"
            )
          }
          className="touch-target px-3 py-1.5 rounded border text-xs font-semibold flex items-center gap-1.5 interactive-chip"
          style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Copy DoD</span>
        </button>
      </div>

      {acceptanceConditions.length === 0 ? (
        <div className="studio-panel p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
          No testable non-missing requirements extracted yet.
        </div>
      ) : (
        <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
          {acceptanceConditions.map((ac) => {
            const isEditing = editingDodId === ac.id;
            return (
              <div
                key={ac.id}
                className="p-4 text-xs space-y-2"
                style={{
                  backgroundColor: ac.needsReview
                    ? "var(--vermilion-soft)"
                    : ac.status === "approved"
                    ? "var(--teal-soft)"
                    : "transparent",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm" style={{ color: "var(--ink)" }}>
                    {ac.requirementStatement}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-code text-[10px]">
                    <span style={{ color: "var(--ink-muted)" }}>#{ac.requirementId}</span>
                    {ac.needsReview && (
                      <span
                        className="px-1.5 py-0.5 rounded border font-bold"
                        style={{
                          borderColor: "var(--vermilion)",
                          color: "var(--vermilion)",
                          backgroundColor: "var(--paper-elevated)",
                        }}
                      >
                        REQUIRES REVIEW
                      </span>
                    )}
                    <span
                      className="px-1.5 py-0.5 rounded border uppercase font-bold"
                      style={{
                        borderColor:
                          ac.status === "approved"
                            ? "var(--teal)"
                            : ac.status === "rejected"
                            ? "var(--rule)"
                            : "var(--amber)",
                        color:
                          ac.status === "approved"
                            ? "var(--teal)"
                            : ac.status === "rejected"
                            ? "var(--ink-muted)"
                            : "var(--amber)",
                        backgroundColor: "var(--paper-elevated)",
                      }}
                    >
                      {ac.status}
                    </span>
                  </div>
                </div>

                {(ac.untestableReason || ac.missingMeasurableTarget) && (
                  <div className="text-xs leading-relaxed" style={{ color: "var(--amber)" }}>
                    {ac.missingMeasurableTarget
                      ? `Missing measurable target: ${ac.missingMeasurableTarget}`
                      : `Blocked from final sign-off: ${ac.untestableReason}`}
                  </div>
                )}

                {isEditing ? (
                  <div className="space-y-1.5 pt-1">
                    <input
                      type="text"
                      value={dodDraft.given}
                      onChange={(e) => setDodDraft((d) => ({ ...d, given: e.target.value }))}
                      aria-label="Given condition"
                      className="w-full px-2.5 py-1.5 rounded border text-xs"
                      style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)" }}
                    />
                    <input
                      type="text"
                      value={dodDraft.when}
                      onChange={(e) => setDodDraft((d) => ({ ...d, when: e.target.value }))}
                      aria-label="When action"
                      className="w-full px-2.5 py-1.5 rounded border text-xs"
                      style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)" }}
                    />
                    <input
                      type="text"
                      value={dodDraft.then}
                      onChange={(e) => setDodDraft((d) => ({ ...d, then: e.target.value }))}
                      aria-label="Then outcome"
                      className="w-full px-2.5 py-1.5 rounded border text-xs"
                      style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)" }}
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onEditDoD(ac.id, dodDraft.given, dodDraft.when, dodDraft.then);
                          setEditingDodId(null);
                        }}
                        className="px-3 py-1 rounded text-xs font-semibold btn-mint-primary"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDodId(null)}
                        className="px-3 py-1 rounded text-xs border"
                        style={{ borderColor: "var(--rule-strong)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="space-y-0.5 font-mono-code text-[11px] pl-3 border-l-2"
                    style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
                  >
                    <div>
                      <strong>Given:</strong> {ac.given}
                    </div>
                    <div>
                      <strong>When:</strong> {ac.when}
                    </div>
                    <div>
                      <strong>Then:</strong> {ac.then}
                    </div>
                  </div>
                )}

                {!readOnly && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={Boolean(ac.untestableReason)}
                      onClick={() => onApproveDoD(ac.id)}
                      title={ac.untestableReason ?? "Approve observable acceptance condition"}
                      className="px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 interactive-chip disabled:opacity-45 disabled:cursor-not-allowed"
                      style={{
                        borderColor: ac.untestableReason ? "var(--rule)" : "var(--teal)",
                        color: ac.untestableReason ? "var(--ink-muted)" : "var(--teal)",
                        backgroundColor: "var(--paper-elevated)",
                      }}
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDodId(ac.id);
                        setDodDraft({ given: ac.given, when: ac.when, then: ac.then });
                      }}
                      className="px-2.5 py-1 rounded border text-[11px] font-medium interactive-chip"
                      style={{
                        borderColor: "var(--rule-strong)",
                        backgroundColor: "var(--paper-elevated)",
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectDoD(ac.id)}
                      className="px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 interactive-chip"
                      style={{
                        borderColor: "var(--vermilion)",
                        color: "var(--vermilion)",
                        backgroundColor: "var(--paper-elevated)",
                      }}
                    >
                      <X className="w-3 h-3" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
