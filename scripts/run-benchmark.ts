import fs from "node:fs";
import path from "node:path";
import { runAnalysisPipeline } from "../src/engine/pipeline.ts";

interface BenchmarkCase {
  id: string;
  text: string;
  expect: {
    noConfirmedTimeline?: boolean;
    noConfirmedPages?: boolean;
    radarTermsInclude?: string[];
    readinessScore?: number;
    readyToBuildForbidden?: boolean;
    hasScenarioAnchor?: string;
    noScenarioAnchor?: string;
    hasExcludedQuote?: string;
    noConfirmedLogin?: boolean;
    hasTentativeUnclear?: string;
    notConfirmedInBrief?: string;
    confirmedPageQuote?: string;
    confirmedTimelineQuote?: string;
    hasFlag?: string;
    clientOwnerQuote?: string;
    builderOwnerQuote?: string;
    hasContradiction?: boolean;
    noConfirmedConditional?: boolean;
    noConfirmedAlternative?: boolean;
    minMissingCount?: number;
    briefContainsOriginal?: boolean;
  };
}

const casesPath = path.resolve(process.cwd(), "tests/cases.json");
const cases = JSON.parse(fs.readFileSync(casesPath, "utf8")) as BenchmarkCase[];

let passed = 0;
const failures: Array<{ id: string; reasons: string[] }> = [];

for (const c of cases) {
  const out = runAnalysisPipeline(c.text);
  const reasons: string[] = [];
  const ex = c.expect;

  if (ex.noConfirmedTimeline) {
    const bad = out.gate.accepted.some(
      (r) => r.category === "timeline" && r.status === "confirmed"
    );
    if (bad) reasons.push("Expected no confirmed timeline");
  }
  if (ex.noConfirmedPages) {
    const bad = out.gate.accepted.some(
      (r) => r.category === "scope_pages" && r.status === "confirmed"
    );
    if (bad) reasons.push("Expected no confirmed pages");
  }
  if (ex.radarTermsInclude) {
    const matched = out.radar.matches.map((m) => m.matchedText.toLowerCase());
    for (const t of ex.radarTermsInclude) {
      if (!matched.some((m) => m.includes(t.toLowerCase()))) {
        reasons.push(`Radar missed term "${t}"`);
      }
    }
  }
  if (typeof ex.readinessScore === "number") {
    if (out.readiness.score !== ex.readinessScore) {
      reasons.push(`Readiness ${out.readiness.score} !== ${ex.readinessScore}`);
    }
  }
  if (ex.readyToBuildForbidden) {
    if (out.readiness.readyToBuildAllowed || /ready to build/i.test(out.readiness.label)) {
      reasons.push("Ready to Build should be forbidden");
    }
  }
  if (ex.hasScenarioAnchor) {
    const ok = out.scenarios.some((s) =>
      s.anchorPhrase.toLowerCase().includes(ex.hasScenarioAnchor!.toLowerCase())
    );
    if (!ok) reasons.push(`Missing simulator anchor "${ex.hasScenarioAnchor}"`);
  }
  if (ex.noScenarioAnchor) {
    const bad = out.scenarios.some((s) =>
      s.anchorPhrase.toLowerCase().includes(ex.noScenarioAnchor!.toLowerCase())
    );
    if (bad) reasons.push(`Unexpected simulator anchor "${ex.noScenarioAnchor}"`);
  }
  if (ex.hasExcludedQuote) {
    const ok = out.gate.accepted.some(
      (r) => r.polarity === "excluded" && r.source_quote === ex.hasExcludedQuote
    );
    if (!ok) reasons.push(`Missing excluded quote "${ex.hasExcludedQuote}"`);
  }
  if (ex.noConfirmedLogin) {
    const bad = out.gate.accepted.some(
      (r) =>
        r.status === "confirmed" &&
        r.polarity === "required" &&
        /login/i.test(r.statement)
    );
    if (bad) reasons.push("Login should not be confirmed required");
  }
  if (ex.hasTentativeUnclear) {
    const ok = out.gate.accepted.some(
      (r) =>
        r.status === "unclear" &&
        r.polarity === "tentative" &&
        r.statement.toLowerCase().includes(ex.hasTentativeUnclear!.toLowerCase())
    );
    if (!ok) reasons.push(`Expected tentative unclear for "${ex.hasTentativeUnclear}"`);
  }
  if (ex.confirmedPageQuote) {
    const ok = out.gate.accepted.some(
      (r) =>
        r.category === "scope_pages" &&
        r.status === "confirmed" &&
        r.source_quote?.toLowerCase() === ex.confirmedPageQuote!.toLowerCase()
    );
    if (!ok) reasons.push(`Expected confirmed page quote "${ex.confirmedPageQuote}"`);
  }
  if (ex.confirmedTimelineQuote) {
    const ok = out.gate.accepted.some(
      (r) =>
        r.category === "timeline" &&
        r.status === "confirmed" &&
        r.source_quote?.toLowerCase().includes(ex.confirmedTimelineQuote!.toLowerCase())
    );
    if (!ok) reasons.push(`Expected confirmed timeline "${ex.confirmedTimelineQuote}"`);
  }
  if (ex.hasFlag) {
    const ok = out.gate.accepted.some((r) => r.flags?.includes(ex.hasFlag!));
    if (!ok) reasons.push(`Expected flag "${ex.hasFlag}"`);
  }
  if (ex.clientOwnerQuote) {
    const ok = out.gate.accepted.some(
      (r) =>
        r.category === "content_owner" &&
        r.actor === "client" &&
        r.source_quote === ex.clientOwnerQuote
    );
    if (!ok) reasons.push(`Expected client owner quote "${ex.clientOwnerQuote}"`);
  }
  if (ex.builderOwnerQuote) {
    const ok = out.gate.accepted.some(
      (r) =>
        r.category === "content_owner" &&
        r.actor === "builder" &&
        r.source_quote === ex.builderOwnerQuote
    );
    if (!ok) reasons.push(`Expected builder owner quote "${ex.builderOwnerQuote}"`);
  }
  if (ex.hasContradiction) {
    if (out.gate.contradictions.length === 0) {
      reasons.push("Expected contradiction detection");
    }
  }
  if (ex.noConfirmedConditional) {
    const bad = out.gate.accepted.some(
      (r) => r.flags?.includes("CONDITIONAL") && r.status === "confirmed"
    );
    if (bad) reasons.push("Conditional should not be confirmed");
  }
  if (ex.noConfirmedAlternative) {
    const bad = out.gate.accepted.some(
      (r) => r.flags?.includes("ALTERNATIVE") && r.status === "confirmed"
    );
    if (bad) reasons.push("Alternative should not be confirmed");
  }
  if (typeof ex.minMissingCount === "number") {
    const missingCount = out.gate.accepted.filter((r) => r.status === "missing").length;
    if (missingCount < ex.minMissingCount) {
      reasons.push(`Expected >= ${ex.minMissingCount} missing records`);
    }
  }
  if (ex.briefContainsOriginal) {
    if (!out.compiled.briefText.includes(c.text)) {
      reasons.push("Compiled brief missing original text");
    }
  }

  if (reasons.length === 0) {
    passed += 1;
  } else {
    failures.push({ id: c.id, reasons });
  }
}

const pct = ((passed / cases.length) * 100).toFixed(1);
console.log(`Benchmark Result: ${passed}/${cases.length} passed (${pct}%)`);
if (failures.length > 0) {
  console.log("Failures:");
  for (const f of failures) {
    console.log(`  - ${f.id}: ${f.reasons.join("; ")}`);
  }
  process.exitCode = 1;
}
