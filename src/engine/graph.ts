import type {
  Category,
  DecisionNode,
  DecisionResolution,
  GraphValidationResult,
  LlmExtractionResult,
  QuestionTemplate,
  RequirementRecord,
} from "./types.ts";

export interface DecisionGraph {
  nodes: Map<string, DecisionNode>;
  childrenByParent: Map<string, string[]>;
  questions: QuestionTemplate[];
  validation: GraphValidationResult;
}

/**
 * Validates node uniqueness, weights (>0), parent references, and cycles via 3-color DFS
 * using plain TypeScript adjacency lists (no external graph library).
 */
export function validateDecisionGraph(nodes: DecisionNode[]): GraphValidationResult {
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const rejectedIds: string[] = [];
  const dedupedNodes: DecisionNode[] = [];

  for (const n of nodes) {
    if (seenIds.has(n.id)) {
      duplicateIds.push(n.id);
      continue;
    }
    if (!(n.importance > 0 && Number.isFinite(n.importance))) {
      rejectedIds.push(n.id);
      continue;
    }
    seenIds.add(n.id);
    dedupedNodes.push(n);
  }

  const nodeMap = new Map(dedupedNodes.map((n) => [n.id, n]));
  const invalidParents: Array<{ nodeId: string; invalidParentId: string }> = [];
  const adj = new Map<string, string[]>();

  for (const n of dedupedNodes) {
    adj.set(n.id, []);
  }

  for (const n of dedupedNodes) {
    for (const p of n.parents) {
      if (!nodeMap.has(p)) {
        invalidParents.push({ nodeId: n.id, invalidParentId: p });
      } else {
        adj.get(p)!.push(n.id);
      }
    }
  }

  // 3-color DFS: 0 = unvisited, 1 = visiting, 2 = visited
  const color = new Map<string, 0 | 1 | 2>();
  for (const n of dedupedNodes) color.set(n.id, 0);
  const stack: string[] = [];
  const cycles: string[][] = [];

  function dfs(u: string) {
    color.set(u, 1);
    stack.push(u);
    for (const v of adj.get(u) ?? []) {
      const c = color.get(v);
      if (c === 1) {
        const startIdx = stack.indexOf(v);
        cycles.push([...stack.slice(startIdx), v]);
      } else if (c === 0) {
        dfs(v);
      }
    }
    stack.pop();
    color.set(u, 2);
  }

  for (const n of dedupedNodes) {
    if (color.get(n.id) === 0) dfs(n.id);
  }

  return {
    valid:
      duplicateIds.length === 0 &&
      rejectedIds.length === 0 &&
      invalidParents.length === 0 &&
      cycles.length === 0,
    cycles,
    invalidParents,
    duplicateIds,
    rejectedIds,
  };
}

export function buildDecisionGraph(
  nodes: DecisionNode[],
  questions: QuestionTemplate[]
): DecisionGraph {
  const validation = validateDecisionGraph(nodes);
  const cyclicIds = new Set<string>(validation.cycles.flat());
  const seenIds = new Set<string>();

  const nodeMap = new Map<string, DecisionNode>();
  const childrenByParent = new Map<string, string[]>();

  for (const n of nodes) {
    if (seenIds.has(n.id)) continue;
    if (!(n.importance > 0 && Number.isFinite(n.importance))) continue;
    if (cyclicIds.has(n.id) && n.aiProposed) continue;
    seenIds.add(n.id);
    const validParents = n.parents.filter((p) => p !== n.id);
    nodeMap.set(n.id, { ...n, parents: validParents });
    childrenByParent.set(n.id, []);
  }

  // Filter out dangling parent references cleanly so graph stays consistent
  for (const node of nodeMap.values()) {
    node.parents = node.parents.filter((p) => nodeMap.has(p));
    for (const p of node.parents) {
      childrenByParent.get(p)!.push(node.id);
    }
  }

  const validQuestions: QuestionTemplate[] = [];
  const seenQ = new Set<string>();
  for (const q of questions) {
    if (seenQ.has(q.id)) continue;
    if (!(q.effort > 0 && Number.isFinite(q.effort))) continue;
    const filteredRelevance: Record<string, number> = {};
    for (const [dId, w] of Object.entries(q.relevance)) {
      if (nodeMap.has(dId) && w > 0 && w <= 1) {
        filteredRelevance[dId] = w;
      }
    }
    if (Object.keys(filteredRelevance).length === 0) continue;
    seenQ.add(q.id);
    validQuestions.push({ ...q, relevance: filteredRelevance });
  }

  return {
    nodes: nodeMap,
    childrenByParent,
    questions: validQuestions,
    validation,
  };
}

/**
 * Determines which existing resolved decisions should automatically reopen when
 * a supporting RequirementRecord is edited or removed.
 */
export function findAffectedDecisionIds(
  changedRecord: RequirementRecord,
  nodes: DecisionNode[]
): string[] {
  const affected: string[] = [];
  for (const n of nodes) {
    const cats = n.supportingCategories ?? [n.category];
    if (cats.includes(changedRecord.category)) {
      affected.push(n.id);
    }
  }
  return affected;
}

/**
 * Builds an adaptive, request-aware decision DAG from verified RequirementRecords,
 * raw client text, optional AI-generated graph proposals, and recorded resolutions.
 * Falls back conservatively to core templates when AI proposals are absent or invalid.
 */
export function buildDefaultProjectGraph(
  records: RequirementRecord[],
  originalText: string,
  options?: {
    aiExtraction?: LlmExtractionResult | null;
    resolutions?: Record<string, DecisionResolution>;
  }
): DecisionGraph {
  const lower = originalText.toLowerCase();
  const resMap = options?.resolutions ?? {};

  const hasConfirmedCategory = (cat: Category) =>
    records.some(
      (r) =>
        r.category === cat &&
        r.status === "confirmed" &&
        !r.stale_evidence &&
        r.evidence_valid !== false &&
        !r.flags?.includes("CONTRADICTION")
    );

  const hasConfirmedPages = hasConfirmedCategory("scope_pages");
  const hasConfirmedTimeline = hasConfirmedCategory("timeline");
  const hasConfirmedOwner = hasConfirmedCategory("content_owner");
  const hasConfirmedDesign = hasConfirmedCategory("design");
  const hasConfirmedDoD = hasConfirmedCategory("definition_of_done");
  const hasExcludedPayments = records.some(
    (r) => r.category === "payments" && r.polarity === "excluded" && r.status === "confirmed"
  );
  const hasExcludedLogin = records.some(
    (r) => r.polarity === "excluded" && r.status === "confirmed" && /login|account|auth/i.test(r.statement)
  );

  // Domain-relevance detection: do NOT ask payment or auth questions for unrelated simple projects
  const mentionsOrderingOrCommerce =
    /\b(order|ordering|store|e-?commerce|shop|cart|checkout|menu|booking|appointment)\b/i.test(lower) ||
    records.some((r) => /order|store|cart|checkout|booking|appointment/i.test(r.statement));

  const paymentsRelevant =
    mentionsOrderingOrCommerce ||
    /\b(payment|payments|gateway|stripe|razorpay|upi|checkout|pay|billing|subscription|fee)\b/i.test(
      lower
    ) ||
    records.some((r) => r.category === "payments");

  const authRelevant =
    mentionsOrderingOrCommerce ||
    /\b(login|account|accounts|auth|authentication|portal|dashboard|role|member|admin)\b/i.test(
      lower
    ) ||
    records.some((r) => /login|account|auth|dashboard|portal/i.test(r.statement));

  const applyRes = (id: string, defaultResolved: boolean): Partial<DecisionNode> => {
    const rec = resMap[id];
    if (rec) {
      return {
        resolved: true,
        resolvedValue: rec.answerText,
        resolutionKind: rec.kind,
        notApplicable: rec.kind === "not_applicable",
      };
    }
    return { resolved: defaultResolved };
  };

  const flowLabel = /\b(booking|appointment)\b/i.test(lower)
    ? "Appointment Booking Workflow Mode"
    : /\b(order|ordering|store|e-?commerce|shop)\b/i.test(lower)
    ? "Primary Ordering & Checkout Workflow"
    : /\b(dashboard|analytics|reporting)\b/i.test(lower)
    ? "Dashboard Data & Role Interactivity"
    : "Primary Functional Workflow";

  const nodes: DecisionNode[] = [
    {
      id: "D1_FLOW",
      label: flowLabel,
      category: "features",
      importance: 5,
      parents: [],
      resolved: false,
      supportingCategories: ["features"],
      ...applyRes("D1_FLOW", false),
    },
    {
      id: "D5_LAUNCH",
      label: "Target Calendar Launch Date",
      category: "timeline",
      importance: 5,
      parents: [],
      resolved: hasConfirmedTimeline,
      supportingCategories: ["timeline"],
      ...applyRes("D5_LAUNCH", hasConfirmedTimeline),
    },
    {
      id: "D4_PAGES",
      label: "Exact Page Count & Sections",
      category: "scope_pages",
      importance: 4,
      parents: [],
      resolved: hasConfirmedPages,
      supportingCategories: ["scope_pages"],
      ...applyRes("D4_PAGES", hasConfirmedPages),
    },
    {
      id: "D6_CONTENT",
      label: "Content, Media & Hosting Ownership",
      category: "content_owner",
      importance: 4,
      parents: [],
      resolved: hasConfirmedOwner,
      supportingCategories: ["content_owner"],
      ...applyRes("D6_CONTENT", hasConfirmedOwner),
    },
    {
      id: "D7_DESIGN",
      label: "Visual Style & Reference Sites",
      category: "design",
      importance: 3,
      parents: [],
      resolved: hasConfirmedDesign,
      supportingCategories: ["design"],
      ...applyRes("D7_DESIGN", hasConfirmedDesign),
    },
    {
      id: "D8_DOD",
      label: "Definition of Done & Handover Criteria",
      category: "definition_of_done",
      importance: 3,
      parents: ["D5_LAUNCH"],
      resolved: hasConfirmedDoD,
      supportingCategories: ["definition_of_done"],
      ...applyRes("D8_DOD", hasConfirmedDoD),
    },
  ];

  // Only include payment/auth decision nodes if domain-relevant (prevents irrelevant checkout/auth questions)
  if (paymentsRelevant) {
    nodes.push({
      id: "D2_PAYMENTS",
      label: "Payment Gateway & Checkout Rules",
      category: "payments",
      importance: 4,
      parents: ["D1_FLOW"],
      resolved: hasExcludedPayments,
      supportingCategories: ["payments"],
      ...applyRes("D2_PAYMENTS", hasExcludedPayments),
    });
  }

  if (authRelevant) {
    nodes.push({
      id: "D3_AUTH",
      label: "User Accounts / Login Scope",
      category: "features",
      importance: 3,
      parents: ["D1_FLOW"],
      resolved: hasExcludedLogin,
      supportingCategories: ["features"],
      ...applyRes("D3_AUTH", hasExcludedLogin),
    });
  }

  const flowPrompt = /\b(booking|appointment)\b/i.test(lower)
    ? "How should appointments work: (A) Request form / calendar link or (B) Live slot locking & reminders?"
    : /\b(order|ordering|store|e-?commerce|shop)\b/i.test(lower)
    ? "How should customer requests/orders be handled: (A) WhatsApp/Email form or (B) Full cart & online checkout?"
    : "Which core interactive scope fits v1: (A) Simple static info + enquiry form or (B) Custom interactive workflow?";

  const q1Relevance: Record<string, number> = { D1_FLOW: 1.0 };
  if (paymentsRelevant) q1Relevance.D2_PAYMENTS = 0.5;
  if (authRelevant) q1Relevance.D3_AUTH = 0.5;

  const questions: QuestionTemplate[] = [
    {
      id: "Q1_FLOW",
      prompt: flowPrompt,
      options: [
        "(A) Lightweight form / WhatsApp handoff",
        "(B) Full interactive workflow / checkout",
        "Other",
        "Not sure",
      ],
      relevance: q1Relevance,
      effort: 1.0,
      targetCategory: "features",
    },
    {
      id: "Q2_LAUNCH",
      prompt: "What exact calendar launch date are you targeting, and are intermediate review milestones needed?",
      options: ["(A) Within 1 week (date TBD)", "(B) 2–3 weeks (date TBD)", "(C) Specific calendar date"],
      relevance: { D5_LAUNCH: 1.0 },
      effort: 1.0,
      targetCategory: "timeline",
    },
    {
      id: "Q3_PAGES",
      prompt: "How many pages/screens are needed in v1, and what are their exact titles?",
      options: ["(A) 1-page landing site", "(B) 3–5 core pages", "(C) 6+ pages / catalogue"],
      relevance: { D4_PAGES: 1.0 },
      effort: 1.2,
      targetCategory: "scope_pages",
    },
    {
      id: "Q4_CONTENT",
      prompt: "Who will provide the copy, photos/logo, domain, and hosting credentials before launch?",
      options: [
        "(A) Client provides all assets",
        "(B) Client sends copy; builder sets up hosting",
        "(C) Builder drafts copy too",
      ],
      relevance: { D6_CONTENT: 1.0 },
      effort: 1.25,
      targetCategory: "content_owner",
    },
    {
      id: "Q7_DESIGN",
      prompt: "Can you share 1–2 reference websites or brand colours showing what 'modern/clean' means to you?",
      options: ["(A) Share 2 reference links", "(B) Minimal clean palette", "(C) Match existing brand"],
      relevance: { D7_DESIGN: 1.0 },
      effort: 1.3,
      targetCategory: "design",
    },
    {
      id: "Q8_DOD",
      prompt: "What defines completion at handover (mobile breakpoints, SEO basics, staging sign-off, revision rounds)?",
      options: ["(A) Live deployment + 2 revision rounds", "(B) Source repo + live hosting"],
      relevance: { D8_DOD: 1.0 },
      effort: 1.5,
      targetCategory: "definition_of_done",
    },
  ];

  if (paymentsRelevant) {
    questions.push({
      id: "Q5_PAYMENTS",
      prompt: "Which payment gateway (Stripe/Razorpay/UPI), tax rules, and refund workflow are required?",
      options: ["(A) UPI / Card gateway", "(B) Cash on delivery / offline", "(C) Not needed"],
      relevance: { D2_PAYMENTS: 1.0 },
      effort: 1.8,
      targetCategory: "payments",
    });
  }

  if (authRelevant) {
    questions.push({
      id: "Q6_AUTH",
      prompt: "Do visitors check out as guests, or do they need saved accounts and order history?",
      options: ["(A) Guest only (no login)", "(B) Customer login & history"],
      relevance: { D3_AUTH: 1.0 },
      effort: 1.5,
      targetCategory: "features",
    });
  }

  // Adaptive AI decision/question integration (strictly validated; never auto-confirmed)
  const ai = options?.aiExtraction;
  const aiRejectedIds: string[] = [];
  if (ai?.proposed_decisions?.length) {
    const existingIds = new Set(nodes.map((n) => n.id));
    for (const dn of ai.proposed_decisions) {
      if (existingIds.has(dn.id)) {
        aiRejectedIds.push(dn.id);
        continue;
      }
      if (
        (!paymentsRelevant && dn.category === "payments") ||
        (!authRelevant && /\blogin|auth|account\b/i.test(dn.label))
      ) {
        continue;
      }
      const candidateNode: DecisionNode = {
        id: dn.id,
        label: dn.label,
        category: dn.category,
        importance: Math.min(5, Math.max(1, Math.round(dn.importance))),
        parents: dn.parents,
        resolved: Boolean(resMap[dn.id]),
        resolvedValue: resMap[dn.id]?.answerText,
        resolutionKind: resMap[dn.id]?.kind,
        notApplicable: resMap[dn.id]?.kind === "not_applicable",
        supportingCategories: [dn.category],
        aiProposed: true,
      };
      // Test cycle safety before admitting AI node
      const probe = validateDecisionGraph([...nodes, candidateNode]);
      if (probe.cycles.length === 0) {
        nodes.push(candidateNode);
        existingIds.add(candidateNode.id);
      } else {
        aiRejectedIds.push(candidateNode.id);
      }
    }
  }

  if (ai?.candidate_questions?.length) {
    const existingQIds = new Set(questions.map((q) => q.id));
    for (const aq of ai.candidate_questions) {
      if (existingQIds.has(aq.id)) continue;
      if (!paymentsRelevant && aq.targetCategory === "payments") continue;
      const rel: Record<string, number> = {};
      for (const r of aq.relevance) {
        if (nodes.some((n) => n.id === r.decisionId) && r.weight > 0 && r.weight <= 1) {
          rel[r.decisionId] = r.weight;
        }
      }
      if (Object.keys(rel).length === 0) continue;
      questions.push({
        id: aq.id,
        prompt: aq.prompt,
        options: aq.options.slice(0, 4),
        relevance: rel,
        effort: Math.max(0.5, Math.min(5, aq.effort)),
        targetCategory: aq.targetCategory,
        aiProposed: true,
      });
      existingQIds.add(aq.id);
    }
  }

  const graph = buildDecisionGraph(nodes, questions);
  if (aiRejectedIds.length > 0) {
    graph.validation.rejectedIds.push(...aiRejectedIds);
    graph.validation.valid = false;
  }
  return graph;
}
