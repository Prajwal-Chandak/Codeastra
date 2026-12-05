import { FlaskConical, Info } from "lucide-react";
import { useState } from "react";
import type { SimulatorScenario } from "../engine/types";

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
        className="rounded-lg border p-6 text-center"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule)",
        }}
      >
        <FlaskConical
          className="w-6 h-6 mx-auto mb-2"
          style={{ color: "var(--ink-muted)" }}
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold mb-1">No high-variance phrases triggered</h3>
        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
          Phrases like <em>online ordering</em>, <em>appointment booking</em>, <em>payment gateway</em>,{" "}
          <em>dashboard</em>, or <em>chatbot</em> automatically open A/B trade-off cards here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="p-3 rounded-md border flex items-start gap-2.5 text-xs"
        style={{
          backgroundColor: "var(--amber-soft)",
          borderColor: "var(--amber)",
          color: "var(--ink)",
        }}
      >
        <Info className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--amber)" }} aria-hidden="true" />
        <div>
          <strong>Hypothetical Scope Lab:</strong> Scenarios below compare competing interpretations to help
          your client choose. <strong>Neither scenario is added to your confirmed brief</strong>—resolving
          creates a proposed question/item requiring explicit client confirmation.
        </div>
      </div>

      {scenarios.map((sc) => {
        const picked = selectedOptions[sc.id];
        return (
          <div
            key={sc.id}
            className="rounded-lg border p-4 space-y-3"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule-strong)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  Anchored to phrase @{sc.anchorOffsets[0]}..{sc.anchorOffsets[1]}:
                </span>{" "}
                <span className="font-serif-paper italic font-semibold">
                  &ldquo;{sc.anchorPhrase}&rdquo;
                </span>
              </div>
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

            {/* Side-by-side (stacked on mobile) Scenario A vs B */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: "A" as const, data: sc.scenarioA, accent: "var(--teal)" },
                { key: "B" as const, data: sc.scenarioB, accent: "var(--vermilion)" },
              ].map(({ key, data, accent }) => (
                <div
                  key={key}
                  className="hatched-hypothetical rounded-md border p-3.5 flex flex-col justify-between"
                  style={{ borderColor: accent }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="text-[10px] font-mono-code font-bold uppercase px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: "var(--paper-elevated)", color: accent }}
                      >
                        HYPOTHETICAL • OPTION {key}
                      </span>
                      <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                        {data.complexity} ({data.effortLevel})
                      </span>
                    </div>
                    <h4 className="text-sm font-bold mb-1">{data.title}</h4>
                    <p className="text-xs mb-2.5" style={{ color: "var(--ink-secondary)" }}>
                      {data.summary}
                    </p>
                    <dl className="space-y-1 text-xs border-t pt-2" style={{ borderColor: "var(--rule)" }}>
                      <div className="flex justify-between gap-2">
                        <dt className="font-semibold">Pages:</dt>
                        <dd className="text-right" style={{ color: "var(--ink-secondary)" }}>{data.pages}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="font-semibold">Backend:</dt>
                        <dd className="text-right" style={{ color: "var(--ink-secondary)" }}>{data.backend}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="font-semibold">Payments:</dt>
                        <dd className="text-right" style={{ color: "var(--ink-secondary)" }}>{data.payments}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="font-semibold">Effort:</dt>
                        <dd className="text-right" style={{ color: "var(--ink-secondary)" }}>{data.effortLevel}</dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOptions((prev) => ({ ...prev, [sc.id]: key }));
                      onResolveWithChoice(sc, key);
                    }}
                    className="touch-target mt-3 w-full py-2 px-3 rounded text-xs font-semibold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    Resolve with {key} (Queue Question / Proposal)
                  </button>
                </div>
              ))}
            </div>

            {/* Decisive Question with A / B / Other / Not sure */}
            <div
              className="p-3 rounded border"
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
                    className="touch-target px-3 py-1.5 rounded text-xs font-medium border"
                    style={{
                      backgroundColor:
                        picked === opt ? "var(--ink)" : "var(--paper-elevated)",
                      color: picked === opt ? "var(--paper-bg)" : "var(--ink)",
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
