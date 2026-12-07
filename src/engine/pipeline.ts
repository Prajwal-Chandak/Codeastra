import { compileBrief } from "./compile.ts";
import { compileAcceptanceConditions } from "./dod.ts";
import { extractFallback } from "./fallback.ts";
import { runGates } from "./gate.ts";
import { buildDefaultProjectGraph } from "./graph.ts";
import { runVaguenessRadar } from "./radar.ts";
import { rankQuestions } from "./rank.ts";
import { computeReadiness } from "./readiness.ts";
import { generateScenarios } from "./simulator.ts";
import type {
  AcceptanceCondition,
  AmbiguityCandidate,
  CompiledBriefOutput,
  GateResult,
  LlmExtractionResult,
  RadarReport,
  RankerOutput,
  ReadinessReport,
  RequirementRecord,
  SimulatorScenario,
  SourceMessage,
} from "./types.ts";

export interface PipelineOutput {
  mode: "hybrid" | "offline_fallback";
  sources: SourceMessage[];
  radar: RadarReport;
  gate: GateResult;
  ambiguities: AmbiguityCandidate[];
  scenarios: SimulatorScenario[];
  ranker: RankerOutput;
  readiness: ReadinessReport;
  acceptanceConditions: AcceptanceCondition[];
  compiled: CompiledBriefOutput;
}

/**
 * Single unified deterministic analysis pipeline used by UI, samples, and benchmark runner.
 */
export function runAnalysisPipeline(
  originalText: string,
  llmResult?: LlmExtractionResult
): PipelineOutput {
  const sources: SourceMessage[] = [
    {
      id: "src_orig",
      kind: "original",
      label: "Original Request",
      text: originalText,
      receivedAt: new Date().toISOString(),
    },
  ];
  const radar = runVaguenessRadar(originalText);

  let candidates: RequirementRecord[];
  let ambiguities: AmbiguityCandidate[];
  let mode: "hybrid" | "offline_fallback" = "offline_fallback";

  if (llmResult) {
    mode = "hybrid";
    candidates = llmResult.records.map((r) => ({
      ...r,
      source_id: "src_orig",
      offsets: null,
      provenance: "client_quote" as const,
    }));
    ambiguities = llmResult.ambiguity_candidates;
  } else {
    const fb = extractFallback(originalText);
    candidates = fb.records;
    ambiguities = fb.ambiguity_candidates;
  }

  const gate = runGates(candidates, originalText, "src_orig");
  const scenarios = generateScenarios(originalText, llmResult?.hypothetical_branches);
  const graph = buildDefaultProjectGraph(gate.accepted, originalText, {
    aiExtraction: llmResult ?? null,
  });
  const ranker = rankQuestions(graph);
  const readiness = computeReadiness(gate.accepted, ranker.active, {
    suppressedQuestions: ranker.suppressed,
    nodes: Array.from(graph.nodes.values()),
  });
  const acceptanceConditions = compileAcceptanceConditions(gate.accepted);
  const compiled = compileBrief(originalText, gate.accepted, ranker.active, {
    acceptanceConditions,
  });

  return {
    mode,
    sources,
    radar,
    gate,
    ambiguities,
    scenarios,
    ranker,
    readiness,
    acceptanceConditions,
    compiled,
  };
}
