import { compileBrief } from "./compile.ts";
import { extractFallback } from "./fallback.ts";
import { runGates } from "./gate.ts";
import { buildDefaultProjectGraph } from "./graph.ts";
import { runVaguenessRadar } from "./radar.ts";
import { rankQuestions } from "./rank.ts";
import { computeReadiness } from "./readiness.ts";
import { generateScenarios } from "./simulator.ts";
import type {
  AmbiguityCandidate,
  CompiledBriefOutput,
  GateResult,
  LlmExtractionResult,
  RadarReport,
  RankerOutput,
  ReadinessReport,
  RequirementRecord,
  SimulatorScenario,
} from "./types";

export interface PipelineOutput {
  mode: "hybrid" | "offline_fallback";
  radar: RadarReport;
  gate: GateResult;
  ambiguities: AmbiguityCandidate[];
  scenarios: SimulatorScenario[];
  ranker: RankerOutput;
  readiness: ReadinessReport;
  compiled: CompiledBriefOutput;
}

/**
 * Single unified pipeline used by pasted requests, all 6 samples, and the benchmark runner.
 */
export function runAnalysisPipeline(
  originalText: string,
  llmResult?: LlmExtractionResult
): PipelineOutput {
  const radar = runVaguenessRadar(originalText);

  let candidates: RequirementRecord[];
  let ambiguities: AmbiguityCandidate[];
  let mode: "hybrid" | "offline_fallback" = "offline_fallback";

  if (llmResult) {
    mode = "hybrid";
    candidates = llmResult.records.map((r) => ({
      ...r,
      offsets: null,
      provenance: "client_quote" as const,
    }));
    ambiguities = llmResult.ambiguity_candidates;
  } else {
    const fb = extractFallback(originalText);
    candidates = fb.records;
    ambiguities = fb.ambiguity_candidates;
  }

  const gate = runGates(candidates, originalText);
  const scenarios = generateScenarios(originalText);
  const graph = buildDefaultProjectGraph(gate.accepted, originalText);
  const ranker = rankQuestions(graph);
  const readiness = computeReadiness(gate.accepted, ranker.active);
  const compiled = compileBrief(originalText, gate.accepted, ranker.active);

  return {
    mode,
    radar,
    gate,
    ambiguities,
    scenarios,
    ranker,
    readiness,
    compiled,
  };
}
