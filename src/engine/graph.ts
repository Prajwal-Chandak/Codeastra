import type {
  DecisionNode,
  GraphValidationResult,
  QuestionTemplate,
  RequirementRecord,
} from "./types";

export interface DecisionGraph {
  nodes: Map<string, DecisionNode>;
  childrenByParent: Map<string, string[]>;
  questions: QuestionTemplate[];
}

/**
 * Validates parent references and detects cycles via 3-color DFS
 * using plain TypeScript adjacency lists (no external graph library).
 */
export function validateDecisionGraph(
  nodes: DecisionNode[]
): GraphValidationResult {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const invalidParents: Array<{ nodeId: string; invalidParentId: string }> = [];
  const adj = new Map<string, string[]>();

  for (const n of nodes) {
    if (!adj.has(n.id)) adj.set(n.id, []);
  }

  for (const n of nodes) {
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
  for (const n of nodes) color.set(n.id, 0);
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

  for (const n of nodes) {
    if (color.get(n.id) === 0) dfs(n.id);
  }

  return {
    valid: invalidParents.length === 0 && cycles.length === 0,
    cycles,
    invalidParents,
  };
}

export function buildDecisionGraph(
  nodes: DecisionNode[],
  questions: QuestionTemplate[]
): DecisionGraph {
  const nodeMap = new Map<string, DecisionNode>();
  const childrenByParent = new Map<string, string[]>();

  for (const n of nodes) {
    nodeMap.set(n.id, { ...n });
    if (!childrenByParent.has(n.id)) childrenByParent.set(n.id, []);
  }
  for (const n of nodes) {
    for (const p of n.parents) {
      if (childrenByParent.has(p)) {
        childrenByParent.get(p)!.push(n.id);
      }
    }
  }

  return {
    nodes: nodeMap,
    childrenByParent,
    questions: questions.map((q) => ({ ...q, relevance: { ...q.relevance } })),
  };
}

/**
 * Builds a project-aware decision DAG from verified RequirementRecords + raw text.
 */
export function buildDefaultProjectGraph(
  records: RequirementRecord[],
  originalText: string
): DecisionGraph {
  const lower = originalText.toLowerCase();

  const hasConfirmedPages = records.some(
    (r) => r.category === "scope_pages" && r.status === "confirmed"
  );
  const hasConfirmedTimeline = records.some(
    (r) => r.category === "timeline" && r.status === "confirmed"
  );
  const hasConfirmedOwner = records.some(
    (r) => r.category === "content_owner" && r.status === "confirmed"
  );
  const hasConfirmedDesign = records.some(
    (r) => r.category === "design" && r.status === "confirmed"
  );
  const hasConfirmedDoD = records.some(
    (r) => r.category === "definition_of_done" && r.status === "confirmed"
  );
  const hasExcludedPayments = records.some(
    (r) => r.category === "payments" && r.polarity === "excluded"
  );
  const hasExcludedLogin = records.some(
    (r) => r.polarity === "excluded" && /login|account|auth/i.test(r.statement)
  );

  const mentionsOrdering = /order|ordering|store|e-commerce|ecommerce|shop|booking|appointment/i.test(
    lower
  );

  const nodes: DecisionNode[] = [
    {
      id: "D1_FLOW",
      label: mentionsOrdering ? "Primary Ordering / Booking Workflow" : "Primary Functional Workflow",
      category: "features",
      importance: 5,
      parents: [],
      resolved: false,
    },
    {
      id: "D5_LAUNCH",
      label: "Target Calendar Launch Date",
      category: "timeline",
      importance: 5,
      parents: [],
      resolved: hasConfirmedTimeline,
    },
    {
      id: "D4_PAGES",
      label: "Exact Page Count & Sections",
      category: "scope_pages",
      importance: 4,
      parents: [],
      resolved: hasConfirmedPages,
    },
    {
      id: "D6_CONTENT",
      label: "Content, Media & Hosting Ownership",
      category: "content_owner",
      importance: 4,
      parents: [],
      resolved: hasConfirmedOwner,
    },
    {
      id: "D2_PAYMENTS",
      label: "Payment Gateway & Checkout Rules",
      category: "payments",
      importance: 4,
      parents: ["D1_FLOW"],
      resolved: hasExcludedPayments,
    },
    {
      id: "D3_AUTH",
      label: "User Accounts / Login Scope",
      category: "features",
      importance: 3,
      parents: ["D1_FLOW"],
      resolved: hasExcludedLogin,
    },
    {
      id: "D7_DESIGN",
      label: "Visual Style & Reference Sites",
      category: "design",
      importance: 3,
      parents: [],
      resolved: hasConfirmedDesign,
    },
    {
      id: "D8_DOD",
      label: "Definition of Done & Handover Criteria",
      category: "definition_of_done",
      importance: 3,
      parents: ["D5_LAUNCH"],
      resolved: hasConfirmedDoD,
    },
  ];

  const questions: QuestionTemplate[] = [
    {
      id: "Q1_FLOW",
      prompt: mentionsOrdering
        ? "How should customer requests/orders be handled: (A) WhatsApp/Email form or (B) Full cart & online checkout?"
        : "Which core interactive features are required in v1: (A) Static info + contact form or (B) Custom user workflows?",
      options: [
        "(A) Lightweight form / WhatsApp handoff",
        "(B) Full online cart & checkout",
        "Other",
        "Not sure",
      ],
      relevance: { D1_FLOW: 1.0, D2_PAYMENTS: 0.5, D3_AUTH: 0.5 },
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
      options: ["(A) Client provides all assets", "(B) Client sends copy; builder sets up hosting", "(C) Builder drafts copy too"],
      relevance: { D6_CONTENT: 1.0 },
      effort: 1.25,
      targetCategory: "content_owner",
    },
    {
      id: "Q5_PAYMENTS",
      prompt: "Which payment gateway (Stripe/Razorpay/UPI), tax rules, and refund workflow are required?",
      options: ["(A) UPI / Card gateway", "(B) Cash on delivery / offline", "(C) Not needed"],
      relevance: { D2_PAYMENTS: 1.0 },
      effort: 1.8,
      targetCategory: "payments",
    },
    {
      id: "Q6_AUTH",
      prompt: "Do visitors check out as guests, or do they need saved accounts and order history?",
      options: ["(A) Guest only (no login)", "(B) Customer login & order history"],
      relevance: { D3_AUTH: 1.0 },
      effort: 1.5,
      targetCategory: "features",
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

  return buildDecisionGraph(nodes, questions);
}
