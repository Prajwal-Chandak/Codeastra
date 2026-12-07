import { FlaskConical, Info } from "lucide-react";
import { useState } from "react";
import type { SimulatorScenario } from "../engine/types";
import { CollisionPreviewWidget } from "./CollisionPreviewWidget";

interface ScopeLabTabProps {
  scenarios: SimulatorScenario[];
  readOnly: boolean;
  onResolveWithChoice: (
    scenario: SimulatorScenario,
    choice: "A" | "B" | "Other" | "Not sure"
  ) => void;
}

export function ScopeLabTab({ scenarios, readOnly, onResolveWithChoice }: ScopeLabTabProps) {
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, "A" | "B" | "Other" | "Not sure">
  >({});
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);

  if (scenarios.length === 0) {
    return (
      <div className="studio-panel p-6 text-center animate-fade-up">
        <FlaskConical
          className="w-5 h-5 mx-auto mb-2"
          style={{ color: "var(--ink-muted)" }}
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold mb-1">No scope collisions triggered</h3>
        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
          Paste a request mentioning booking, ordering, payments, dashboard, chatbot, or web/mobile app to compare competing hypothetical product behaviors.
        </p>
      </div>
    );
  }

  const safeIdx = Math.min(activeScenarioIdx, scenarios.length - 1);
  const sc = scenarios[safeIdx];
  const picked = selectedOptions[sc.id];

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Hypothetical Firewall Banner */}
      <div
        className="px-3.5 py-2.5 rounded border flex items-start gap-2 text-xs"
        style={{
          backgroundColor: "var(--amber-soft)",
          borderColor: "var(--amber)",
          color: "var(--ink)",
        }}
      >
        <Info className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--amber)" }} aria-hidden="true" />
        <div>
          <strong>Scope Collision Lab (Hypothetical):</strong> Side-by-side interactive product previews demonstrate how one ambiguous phrase splits implementation. <strong>Neither option enters Confirmed Scope</strong> until the client decides.
        </div>
      </div>

      {/* Scenario Switcher Tabs when multiple collisions exist */}
      {scenarios.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {scenarios.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveScenarioIdx(idx)}
              className="px-3 py-1.5 rounded border text-xs font-medium interactive-chip"
              style={{
                backgroundColor: safeIdx === idx ? "var(--ink)" : "var(--paper-elevated)",
                color: safeIdx === idx ? "var(--desk-bg)" : "var(--ink-secondary)",
                borderColor: safeIdx === idx ? "var(--ink)" : "var(--rule)",
              }}
            >
              Collision {idx + 1}: &ldquo;{s.anchorPhrase}&rdquo;
            </button>
          ))}
        </div>
      )}

      {/* Animated Branching Tree Header */}
      <div key={sc.id} className="studio-panel p-4 space-y-4 animate-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs">
            <span className="font-mono-code" style={{ color: "var(--ink-muted)" }}>
              Ambiguous phrase @{sc.anchorOffsets[0]}..{sc.anchorOffsets[1]}:{" "}
            </span>
            <span className="font-serif-paper italic font-semibold text-sm">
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

        {/* SVG Branching Indicator (One phrase -> Option A vs Option B) */}
        <div
          className="px-3 py-2.5 rounded border"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
        >
          <svg
            viewBox="0 0 600 58"
            className="w-full h-12"
            role="img"
            aria-label={`Interpretation branch from "${sc.anchorPhrase}" to Option A and Option B`}
          >
            <path
              d="M300,12 C300,32 140,22 140,46"
              fill="none"
              stroke="var(--teal)"
              strokeWidth="1.5"
            />
            <path
              d="M300,12 C300,32 460,22 460,46"
              fill="none"
              stroke="var(--vermilion)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <rect x="210" y="1" width="180" height="20" rx="4" fill="var(--paper-elevated)" stroke="var(--rule-strong)" />
            <text x="300" y="14" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--ink)">
              &ldquo;{sc.anchorPhrase}&rdquo;
            </text>
            <text x="140" y="55" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--teal)">
              Option A: {sc.scenarioA.complexity} ({sc.scenarioA.effortLevel})
            </text>
            <text x="460" y="55" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--vermilion)">
              Option B: {sc.scenarioB.complexity} ({sc.scenarioB.effortLevel})
            </text>
          </svg>
          <div className="text-center text-[11px] font-medium mt-1" style={{ color: "var(--ink-secondary)" }}>
            {sc.sharedTaskPrompt}
          </div>
        </div>

        {/* Side-by-Side Miniature Interactive Previews */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[
            { key: "A" as const, data: sc.scenarioA, accent: "var(--teal)" },
            { key: "B" as const, data: sc.scenarioB, accent: "var(--vermilion)" },
          ].map(({ key, data, accent }) => (
            <div
              key={key}
              className="hatched-hypothetical rounded border p-3.5 flex flex-col justify-between space-y-3"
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
                    {data.complexity} &bull; {data.effortLevel}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-1">{data.title}</h4>
                  <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                    {data.summary}
                  </p>
                </div>

                <CollisionPreviewWidget
                  kind={data.previewPrimitive}
                  side={key}
                  scenarioId={sc.id}
                />

                <dl className="space-y-1.5 text-[11px] border-t pt-2" style={{ borderColor: "var(--rule)" }}>
                  <div>
                    <dt className="font-semibold inline">Workflow: </dt>
                    <dd className="inline" style={{ color: "var(--ink-secondary)" }}>
                      {data.userWorkflow.join(" → ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold inline">Components: </dt>
                    <dd className="inline" style={{ color: "var(--ink-secondary)" }}>
                      {data.requiredComponents.join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold inline">Integrations: </dt>
                    <dd className="inline" style={{ color: "var(--ink-secondary)" }}>
                      {data.integrations.join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold inline">Responsibilities: </dt>
                    <dd className="inline" style={{ color: "var(--ink-secondary)" }}>
                      {data.responsibilities}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold inline">Acceptance condition: </dt>
                    <dd className="inline" style={{ color: "var(--ink-secondary)" }}>
                      {data.acceptanceCondition}
                    </dd>
                  </div>
                </dl>
              </div>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOptions((prev) => ({ ...prev, [sc.id]: key }));
                    onResolveWithChoice(sc, key);
                  }}
                  className="touch-target w-full py-2 px-3 rounded text-xs font-semibold text-white interactive-chip"
                  style={{ backgroundColor: key === "A" ? "var(--teal-solid)" : "var(--vermilion-solid)", color: key === "A" ? "var(--teal-ink)" : "#FFFFFF" }}
                >
                  Propose Option {key} [Unconfirmed]
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Decisive Question Resolution Bar */}
        {!readOnly && (
          <div
            className="p-3 rounded border"
            style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
          >
            <p className="text-xs font-semibold mb-2">{sc.decisiveQuestion.prompt}</p>
            <div className="flex flex-wrap gap-1.5">
              {sc.decisiveQuestion.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setSelectedOptions((prev) => ({ ...prev, [sc.id]: opt }));
                    onResolveWithChoice(sc, opt);
                  }}
                  className="touch-target px-3 py-1.5 rounded text-xs font-medium border interactive-chip"
                  style={{
                    backgroundColor: picked === opt ? "var(--ink)" : "var(--paper-elevated)",
                    color: picked === opt ? "var(--desk-bg)" : "var(--ink-secondary)",
                    borderColor: picked === opt ? "var(--ink)" : "var(--rule-strong)",
                  }}
                >
                  {opt}: {sc.decisiveQuestion.optionLabels[opt]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
