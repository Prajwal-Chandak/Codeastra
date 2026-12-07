import { FlaskConical, Info } from "lucide-react";
import { useState } from "react";
import type { SimulatorScenario } from "../engine/types";
import { CollisionPreviewWidget } from "./CollisionPreviewWidget";

interface ScopeLabTabProps {
  scenarios: SimulatorScenario[];
  onResolveWithChoice: (
    scenario: SimulatorScenario,
    choice: "A" | "B" | "Other" | "Not sure"
  ) => void;
}

export function ScopeLabTab({ scenarios, onResolveWithChoice }: ScopeLabTabProps) {
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, "A" | "B" | "Other" | "Not sure">
  >({});

  if (scenarios.length === 0) {
    return (
      <div
        className="studio-card rounded-2xl p-6 text-center"
        style={{ borderColor: "var(--rule)" }}
      >
        <FlaskConical
          className="w-6 h-6 mx-auto mb-2"
          style={{ color: "var(--ink-muted)" }}
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold mb-1">No scope collisions detected</h3>
        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
          Paste a request describing a site, booking, ordering, dashboard, payment, or chatbot to test
          competing interpretations side by side.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="p-3 rounded-xl border flex items-start gap-2.5 text-xs"
        style={{
          backgroundColor: "var(--amber-soft)",
          borderColor: "var(--amber)",
          color: "var(--ink)",
        }}
      >
        <Info className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--amber)" }} aria-hidden="true" />
        <div>
          <strong>Scope Collision Lab (Hypothetical Simulator):</strong> Test the same customer task
          under two plausible interpretations before coding begins.{" "}
          <strong>Neither interpretation enters Confirmed Scope</strong> until the client confirms.
        </div>
      </div>

      {scenarios.map((sc) => {
        const picked = selectedOptions[sc.id];
        return (
          <div
            key={sc.id}
            className="studio-card rounded-2xl p-4 sm:p-5 space-y-3.5"
            style={{ borderColor: "var(--rule)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  Collision source phrase @{sc.anchorOffsets[0]}..{sc.anchorOffsets[1]}:
                </span>{" "}
                <span className="font-serif-paper italic font-semibold">
                  &ldquo;{sc.anchorPhrase}&rdquo;
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {sc.aiGenerated && (
                  <span
                    className="text-[10px] font-mono-code px-2 py-0.5 rounded border"
                    style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
                  >
                    AI-Suggested Branch
                  </span>
                )}
                <span
                  className="stamp-badge"
                  style={{
                    backgroundColor: "var(--amber-soft)",
                    color: "var(--amber)",
                    borderColor: "var(--amber)",
                  }}
                >
                  {sc.label}
                </span>
              </div>
            </div>

            <div
              className="px-3 py-2 rounded-lg border text-xs font-medium"
              style={{
                backgroundColor: "var(--paper-subtle)",
                borderColor: "var(--rule)",
                color: "var(--ink)",
              }}
            >
              Shared Simulation Scenario: {sc.sharedTaskPrompt}
            </div>

            {/* Side-by-side (stacked on mobile) Option A vs B */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[
                { key: "A" as const, data: sc.scenarioA, accent: "var(--teal)" },
                { key: "B" as const, data: sc.scenarioB, accent: "var(--vermilion)" },
              ].map(({ key, data, accent }) => (
                <div
                  key={key}
                  className="hatched-hypothetical rounded-xl border p-3.5 flex flex-col justify-between space-y-3"
                  style={{ borderColor: accent }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-mono-code font-bold uppercase px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: "var(--paper-elevated)", color: accent }}
                      >
                        HYPOTHETICAL &bull; OPTION {key}
                      </span>
                      <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                        {data.complexity} ({data.effortLevel})
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold mb-1">{data.title}</h4>
                      <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                        {data.summary}
                      </p>
                    </div>

                    {/* Interactive Pre-Defined Workflow Primitive */}
                    <CollisionPreviewWidget
                      kind={data.previewPrimitive}
                      side={key}
                      scenarioId={sc.id}
                    />

                    <div className="space-y-1.5 text-[11px] border-t pt-2" style={{ borderColor: "var(--rule)" }}>
                      <div>
                        <strong>Workflow steps:</strong>{" "}
                        <span style={{ color: "var(--ink-secondary)" }}>
                          {data.userWorkflow.join(" -> ")}
                        </span>
                      </div>
                      <div>
                        <strong>Components:</strong>{" "}
                        <span style={{ color: "var(--ink-secondary)" }}>
                          {data.requiredComponents.join(", ")}
                        </span>
                      </div>
                      <div>
                        <strong>Data &amp; Integrations:</strong>{" "}
                        <span style={{ color: "var(--ink-secondary)" }}>
                          {data.dataRequirements.join(", ")} | {data.integrations.join(", ")}
                        </span>
                      </div>
                      <div>
                        <strong>Responsibilities:</strong>{" "}
                        <span style={{ color: "var(--ink-secondary)" }}>{data.responsibilities}</span>
                      </div>
                      <div>
                        <strong>Acceptance condition:</strong>{" "}
                        <span style={{ color: "var(--ink-secondary)" }}>{data.acceptanceCondition}</span>
                      </div>
                      <div className="flex justify-between gap-2 pt-0.5 font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                        <span>Pages: {data.pages}</span>
                        <span>Backend: {data.backend}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOptions((prev) => ({ ...prev, [sc.id]: key }));
                      onResolveWithChoice(sc, key);
                    }}
                    className="touch-target interactive-chip w-full py-2 px-3 rounded-lg text-xs font-semibold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    Resolve with {key} (Propose [Unconfirmed])
                  </button>
                </div>
              ))}
            </div>

            {/* Decisive Question with A / B / Other / Not sure */}
            <div
              className="p-3 rounded-xl border"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
            >
              <p className="text-xs font-semibold mb-2">{sc.decisiveQuestion.prompt}</p>
              <div className="flex flex-wrap gap-2">
                {sc.decisiveQuestion.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSelectedOptions((prev) => ({ ...prev, [sc.id]: opt }));
                      onResolveWithChoice(sc, opt);
                    }}
                    className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-medium border"
                    style={{
                      backgroundColor:
                        picked === opt ? "var(--ink)" : "var(--paper-elevated)",
                      color: picked === opt ? "var(--paper-elevated)" : "var(--ink)",
                      borderColor: "var(--rule-strong)",
                    }}
                  >
                    {opt}: {sc.decisiveQuestion.optionLabels[opt]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
