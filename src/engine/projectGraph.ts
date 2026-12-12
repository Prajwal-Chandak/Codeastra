import type { DecisionGraph } from "./graph.ts";
import type {
  AcceptanceCondition,
  Category,
  ProjectGraphEdge,
  ProjectGraphNode,
  ProjectNodeType,
  RankedQuestion,
  RequirementRecord,
} from "./types.ts";

export interface ProjectDependencyGraph {
  nodes: ProjectGraphNode[];
  edges: ProjectGraphEdge[];
  nodeMap: Map<string, ProjectGraphNode>;
  cycles: string[][];
}

function classifyRecordNodeType(rec: RequirementRecord): ProjectNodeType {
  if (
    rec.polarity === "excluded" ||
    rec.category === "timeline" ||
    rec.category === "scope_pages"
  ) {
    return "constraint";
  }
  if (rec.category === "content_owner") return "responsibility";
  if (/\b(website|site|portal|app|store|platform|dashboard)\b/i.test(rec.statement)) {
    return "deliverable";
  }
  if (rec.category === "payments") return "integration";
  if (rec.category === "features" || rec.category === "design") return "feature";
  return "requirement";
}

function detectImplicitIntegrations(
  text: string,
  records: RequirementRecord[]
): Array<{ id: string; label: string; category: Category; keywords: RegExp }> {
  const combined = `${text} ${records.map((r) => `${r.statement} ${r.source_quote ?? ""}`).join(" ")}`.toLowerCase();
  const candidates: Array<{ id: string; label: string; category: Category; keywords: RegExp }> = [
    {
      id: "int_payment_gateway",
      label: "Payment Gateway Integration (Stripe / Razorpay / UPI)",
      category: "payments",
      keywords: /\b(payment|payments|upi|stripe|razorpay|paypal|checkout|refund|billing)\b/i,
    },
    {
      id: "int_messaging_handoff",
      label: "Messaging / Notification Handoff (WhatsApp / Email / SMS)",
      category: "features",
      keywords: /\b(whatsapp|sms|email\s+notification|reminder|alert|webhook)\b/i,
    },
    {
      id: "int_calendar_slots",
      label: "Real-Time Calendar / Slot Availability Engine",
      category: "features",
      keywords: /\b(booking|appointment|calendar|slot|schedule|reservation)\b/i,
    },
    {
      id: "int_auth_identity",
      label: "User Session & Account Identity Service",
      category: "features",
      keywords: /\b(login|accounts?|auth|authentication|role|permissions?|admin\s+panel)\b/i,
    },
    {
      id: "int_order_ops",
      label: "Order State & Delivery Tracking Workflow",
      category: "features",
      keywords: /\b(order\s+management|delivery\s+tracking|dispatch|fulfilment|inventory|cart)\b/i,
    },
  ];

  return candidates.filter((c) => c.keywords.test(combined));
}

/**
 * Detects directed cycles in the heterogeneous project dependency graph.
 */
export function detectProjectGraphCycles(
  nodes: ProjectGraphNode[],
  edges: ProjectGraphEdge[]
): string[][] {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    if (adj.has(e.from) && adj.has(e.to)) {
      adj.get(e.from)!.push(e.to);
    }
  }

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

  return cycles;
}

/**
 * Builds the unified project-wide typed dependency graph connecting requirements,
 * deliverables, features, constraints, decisions, questions, integrations,
 * responsibilities, and acceptance conditions across arbitrary project domains.
 */
export function buildProjectDependencyGraph(input: {
  originalText: string;
  records: RequirementRecord[];
  decisionGraph: DecisionGraph;
  rankedQuestions: RankedQuestion[];
  acceptanceConditions: AcceptanceCondition[];
  userEdges?: ProjectGraphEdge[];
}): ProjectDependencyGraph {
  const nodes: ProjectGraphNode[] = [];
  const nodeMap = new Map<string, ProjectGraphNode>();
  const edges: ProjectGraphEdge[] = [];
  const edgeKeys = new Set<string>();

  const addNode = (node: ProjectGraphNode) => {
    if (nodeMap.has(node.id)) return;
    nodeMap.set(node.id, node);
    nodes.push(node);
  };

  const addEdge = (
    from: string,
    to: string,
    edgeType: ProjectGraphEdge["edgeType"],
    provenance: ProjectGraphEdge["provenance"],
    reason: string,
    explicitId?: string
  ) => {
    if (from === to) return;
    if (!nodeMap.has(from) || !nodeMap.has(to)) return;
    const key = `${from}->${to}:${edgeType}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({
      id: explicitId ?? `edge_${edges.length + 1}`,
      from,
      to,
      edgeType,
      provenance,
      reason,
    });
  };

  // 1. Requirement / deliverable / feature / constraint / responsibility nodes
  for (const rec of input.records) {
    const prov: ProjectGraphNode["provenance"] =
      rec.provenance === "builder_proposed" || rec.user_edited
        ? "user_defined"
        : rec.source_quote
        ? "source_supported"
        : "rule_inferred";

    addNode({
      id: rec.id,
      label: rec.statement,
      nodeType: classifyRecordNodeType(rec),
      category: rec.category,
      status: rec.status,
      refId: rec.id,
      provenance: prov,
    });
  }

  // 2. Decision nodes from Decision DAG
  for (const d of input.decisionGraph.nodes.values()) {
    addNode({
      id: d.id,
      label: d.label,
      nodeType: "decision",
      category: d.category,
      status: d.resolved ? "resolved" : "unresolved",
      refId: d.id,
      provenance: d.aiProposed ? "rule_inferred" : "rule_inferred",
    });
  }

  // 3. Clarification question nodes
  for (const q of input.rankedQuestions) {
    addNode({
      id: q.id,
      label: q.prompt,
      nodeType: "question",
      category: q.targetCategory,
      status: q.suppressed ? "suppressed" : q.tier,
      refId: q.id,
      provenance: "rule_inferred",
    });
  }

  // 4. Integration nodes detected from scope/text
  const integrations = detectImplicitIntegrations(input.originalText, input.records);
  for (const integ of integrations) {
    addNode({
      id: integ.id,
      label: integ.label,
      nodeType: "integration",
      category: integ.category,
      status: "inferred",
      refId: integ.id,
      provenance: "rule_inferred",
    });
  }

  // 5. Acceptance condition nodes
  for (const ac of input.acceptanceConditions) {
    addNode({
      id: ac.id,
      label: `DoD (${ac.status}): ${ac.then}`,
      nodeType: "acceptance",
      status: ac.needsReview ? "needs_review" : ac.status,
      refId: ac.id,
      provenance: ac.editedByUser ? "user_defined" : "rule_inferred",
    });
  }

  // ---- Edges ----

  // Explicit record dependencies, contradictions & supersessions
  for (const rec of input.records) {
    for (const depId of rec.dependencies ?? []) {
      addEdge(
        rec.id,
        depId,
        "DEPENDS_ON",
        rec.source_quote ? "source_supported" : "rule_inferred",
        `Explicit dependency declared by ${rec.id} on ${depId}`
      );
    }
    if (rec.supersedes && nodeMap.has(rec.supersedes)) {
      addEdge(
        rec.id,
        rec.supersedes,
        "SUPERSEDES",
        "source_supported",
        `Follow-up message supersedes prior statement "${rec.supersedes}"`
      );
    }
    if (rec.flags?.includes("CONTRADICTION")) {
      // Link contradicting requirements in same category
      for (const other of input.records) {
        if (other.id !== rec.id && other.category === rec.category && other.flags?.includes("CONTRADICTION")) {
          addEdge(
            rec.id,
            other.id,
            "CONFLICTS_WITH",
            "source_supported",
            `Conflicting client statements detected in category "${rec.category}"`
          );
        }
      }
    }
    if (rec.stale_evidence) {
      for (const ac of input.acceptanceConditions) {
        if (ac.requirementId === rec.id) {
          addEdge(
            rec.id,
            ac.id,
            "REQUIRES_REVALIDATION",
            "rule_inferred",
            `Requirement "${rec.id}" changed after extraction; verification requires review`
          );
        }
      }
    }
  }

  // Requirement -> Acceptance Condition (TESTED_BY)
  for (const ac of input.acceptanceConditions) {
    addEdge(
      ac.requirementId,
      ac.id,
      "TESTED_BY",
      ac.editedByUser ? "user_defined" : "rule_inferred",
      `Acceptance condition ${ac.id} verifies observable completion of ${ac.requirementId}`
    );
  }

  // Decision parent -> child blocking
  for (const d of input.decisionGraph.nodes.values()) {
    for (const parentId of d.parents) {
      addEdge(
        parentId,
        d.id,
        "BLOCKS",
        "rule_inferred",
        `Resolving "${parentId}" unlocks downstream decision "${d.id}"`
      );
    }
    // Requirements / constraints matching a decision category connect via REQUIRES_CLARIFICATION when unresolved or ENABLES when resolved
    for (const rec of input.records) {
      if (rec.status === "missing" || rec.superseded_by) continue;
      if (rec.category === d.category) {
        if (!d.resolved) {
          addEdge(
            rec.id,
            d.id,
            "REQUIRES_CLARIFICATION",
            "rule_inferred",
            `Requirement "${rec.statement}" relies on unresolved decision "${d.label}"`
          );
        } else {
          addEdge(
            d.id,
            rec.id,
            "ENABLES",
            "rule_inferred",
            `Resolved decision "${d.label}" establishes implementation parameters`
          );
        }
      }
    }
  }

  // Decision -> Question (REQUIRES_CLARIFICATION)
  for (const q of input.rankedQuestions) {
    for (const c of q.contributions) {
      if (c.relevance >= 0.5) {
        addEdge(
          c.decisionId,
          q.id,
          "REQUIRES_CLARIFICATION",
          "rule_inferred",
          `Decision "${c.decisionLabel}" is clarified by ${q.id}`
        );
      }
    }
  }

  // Feature / Deliverable <-> Integration structural links (domain-agnostic)
  const coreFeatures = input.records.filter(
    (r) => !r.superseded_by && r.polarity !== "excluded" && r.status !== "missing"
  );
  for (const integ of integrations) {
    for (const rec of coreFeatures) {
      if (
        (integ.id === "int_payment_gateway" &&
          (rec.category === "payments" || /\border|checkout|cart|book|subscri|fee\b/i.test(rec.statement))) ||
        (integ.id === "int_messaging_handoff" &&
          /\bwhatsapp|order|book|contact|alert|reminder|notify\b/i.test(rec.statement)) ||
        (integ.id === "int_calendar_slots" && /\bbook|appoint|slot|calendar\b/i.test(rec.statement)) ||
        (integ.id === "int_auth_identity" && /\blogin|account|auth|dashboard|role|admin\b/i.test(rec.statement)) ||
        (integ.id === "int_order_ops" && /\border|cart|delivery|inventory|checkout\b/i.test(rec.statement))
      ) {
        addEdge(
          rec.id,
          integ.id,
          "DEPENDS_ON",
          "rule_inferred",
          `Deliverable "${rec.statement}" implies dependency on ${integ.label}`
        );
      }
    }
    // Cross-integration dependencies (e.g. checkout/order ops often interacts with payment gateway)
    if (integ.id === "int_order_ops" && nodeMap.has("int_payment_gateway")) {
      addEdge(
        "int_order_ops",
        "int_payment_gateway",
        "DEPENDS_ON",
        "rule_inferred",
        "Order fulfilment & refunds depend on chosen payment gateway & verification state"
      );
    }
    if (integ.id === "int_payment_gateway" && nodeMap.has("D2_PAYMENTS")) {
      addEdge(
        "int_payment_gateway",
        "D2_PAYMENTS",
        "REQUIRES_CLARIFICATION",
        "rule_inferred",
        "Payment gateway integration requires gateway, tax, and refund confirmation"
      );
    }
  }

  // User-defined custom dependency edges
  for (const ue of input.userEdges ?? []) {
    addEdge(ue.from, ue.to, ue.edgeType, "user_defined", ue.reason, ue.id);
  }

  const cycles = detectProjectGraphCycles(nodes, edges);
  return {
    nodes,
    edges,
    nodeMap,
    cycles,
  };
}
