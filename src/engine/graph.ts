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

  const hasUnclearPayments = records.some(
    (r) =>
      r.category === "payments" &&
      (r.status !== "confirmed" || r.flags?.includes("ALTERNATIVE") || r.flags?.includes("CONTRADICTION"))
  );
  const hasExcludedPayments =
    records.some(
      (r) =>
        r.category === "payments" &&
        r.polarity === "excluded" &&
        r.status === "confirmed" &&
        !r.condition_text
    ) && !hasUnclearPayments;

  const hasUnclearAuth = records.some(
    (r) =>
      /\b(login|account|auth|sign\s*in|otp|sso|oauth|password|college\s+email)\b/i.test(
        `${r.statement} ${r.source_quote ?? ""}`
      ) &&
      (r.status !== "confirmed" || r.flags?.includes("ALTERNATIVE") || r.flags?.includes("CONTRADICTION"))
  );
  const hasConfirmedAuth =
    records.some(
      (r) =>
        r.status === "confirmed" &&
        !r.stale_evidence &&
        !r.flags?.includes("CONTRADICTION") &&
        /\b(login|account|auth|sign\s*in|otp|sso|oauth|college\s+email)\b/i.test(
          `${r.statement} ${r.source_quote ?? ""}`
        )
    ) && !hasUnclearAuth;
  const hasExcludedLogin =
    records.some(
      (r) =>
        r.polarity === "excluded" &&
        r.status === "confirmed" &&
        !r.condition_text &&
        /login|account|auth/i.test(r.statement)
    ) && !hasUnclearAuth;

  // Domain archetype inference from request text + verified records (generalized, zero single-app hardcoding)
  const sanitizedStatements = records
    .map((r) =>
      `${r.statement.replace(/^core\s+product\s+deliverable:\s*/i, "")} ${r.source_quote ?? ""}`.toLowerCase()
    )
    .join(" ");
  const combinedSignals = `${lower} ${sanitizedStatements}`.trim();

  const isEducationPortal =
    /\b(student|campus|college|university|workshop|session|certificate|attendance|cohort|enrollment|enrolment|course|lms|academic|club)\b/i.test(
      combinedSignals
    );
  const isHealthcare =
    /\b(clinic|patient|doctor|medical|telehealth|dental|diagnostic|therapy|prescription|appointment)\b/i.test(
      combinedSignals
    );
  const isLogistics =
    /\b(shipment|tracking|fleet|warehouse|dispatch|consignment|route|courier|driver|freight)\b/i.test(
      combinedSignals
    );
  const isInternalSystem =
    /\b(employee|hr|internal\s+(?:tool|system|portal|tracker)|asset\s+inventory|leave\s+tracker)\b/i.test(
      combinedSignals
    );
  const isEcommerce =
    /\b(e-?commerce|ecommerce|online\s+store|retail\s+store|shopping\s+cart|product\s+catalog(?:ue)?|sku|shipping)\b/i.test(
      combinedSignals
    ) ||
    (!isInternalSystem && /\binventory\b/i.test(combinedSignals)) ||
    (!isEducationPortal &&
      !isHealthcare &&
      !isLogistics &&
      !isInternalSystem &&
      /\b(store|shop|cart|catalog(?:ue)?)\b/i.test(combinedSignals));
  const isRestaurant =
    /\b(restaurant|cafe|menu|food|table|dish|catering|kitchen|online\s+ordering)\b/i.test(
      combinedSignals
    );
  const isDashboard =
    /\b(dashboard|analytics|reporting|kpi|crm|erp|admin\s+panel)\b/i.test(combinedSignals);

  const isInteractivePlatform =
    isEducationPortal ||
    isHealthcare ||
    isLogistics ||
    isEcommerce ||
    isDashboard ||
    /\b(portal|platform|web\s*app|mobile\s*app|system|workflow|forum|community|tracker|tool|marketplace|network|directory|booking|reservation|grievance|audit|approval|ledger)\b/i.test(
      combinedSignals
    );

  const mentionsOrderingOrCommerce =
    /\b(order|ordering|store|e-?commerce|shop|cart|checkout|menu|booking|appointment)\b/i.test(
      combinedSignals
    );

  const paymentsRelevant =
    mentionsOrderingOrCommerce ||
    /\b(payment|payments|gateway|stripe|razorpay|upi|checkout|pay|billing|subscription|fee|refund|workshop|ticket)\b/i.test(
      combinedSignals
    ) ||
    records.some((r) => r.category === "payments");

  const authRelevant =
    mentionsOrderingOrCommerce ||
    isInteractivePlatform ||
    /\b(login|account|accounts|auth|authentication|portal|dashboard|role|member|admin|student|patient|otp|sso)\b/i.test(
      combinedSignals
    ) ||
    records.some((r) => /login|account|auth|dashboard|portal|otp|sso/i.test(r.statement));

  const confirmedBusinessRules = records.filter(
    (r) =>
      r.status === "confirmed" &&
      r.flags?.includes("BUSINESS_RULE") &&
      !r.stale_evidence
  );
  const unclearAuthSnippet = records.find(
    (r) =>
      r.status !== "confirmed" &&
      /\b(login|auth|otp|google|sso|college\s+email|account|password)\b/i.test(
        `${r.statement} ${r.source_quote ?? ""}`
      )
  );
  const unclearPaySnippet = records.find(
    (r) =>
      (r.category === "payments" || /\b(upi|card|gateway|refund|payment|fee)\b/i.test(`${r.statement} ${r.source_quote ?? ""}`)) &&
      r.status !== "confirmed"
  );
  const unclearHostingSnippet = records.find(
    (r) =>
      r.status !== "confirmed" &&
      /\b(hosting|domain|deploy|server|cloud|content|copy|photo)\b/i.test(
        `${r.statement} ${r.source_quote ?? ""}`
      )
  );
  const hasRefundMention = /\brefund/i.test(combinedSignals);
  const hasGatewayMention = /\b(gateway|upi|card|stripe|razorpay|payment\s+method)\b/i.test(
    combinedSignals
  );

  // Extract explicit roles present in text/records so questions reference real project actors
  const rawActorMatches =
    combinedSignals.match(
      /\b(students?|organisers?|organizers?|faculty|patients?|doctors?|customers?|drivers?|dispatchers?|admins?|administrators?|instructors?|staff|members?)\b/gi
    ) ?? [];
  const detectedActors = Array.from(
    new Set(
      rawActorMatches.map((a) => {
        const w = a.toLowerCase();
        if (w === "faculty" || w === "staff") return w;
        if (w.startsWith("admin")) return "admins";
        if (w.startsWith("organis") || w.startsWith("organiz")) return "organisers";
        return w.endsWith("s") ? w : `${w}s`;
      })
    )
  ).slice(0, 3);
  const actorSummary =
    detectedActors.length > 0 ? detectedActors.join(", ") : "primary users and admins";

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

  const flowLabel = isEducationPortal
    ? "Event Registration & Rule Workflow"
    : isHealthcare
    ? "Appointment & Intake Workflow"
    : isLogistics
    ? "Shipment Tracking & Dispatch Workflow"
    : /\b(booking|appointment)\b/i.test(lower)
    ? "Appointment Booking Workflow Mode"
    : isEcommerce || isRestaurant
    ? "Primary Ordering & Checkout Workflow"
    : isDashboard
    ? "Dashboard Data & Role Interactivity"
    : "Primary Functional Workflow";

  const hasConfirmedWorkflowDetails =
    records.some(
      (r) =>
        r.status === "confirmed" &&
        !r.stale_evidence &&
        /\b(portal|workflow|registration|attendance|certificate|dispatch|tracking|dashboard)\b/i.test(
          r.statement
        )
    ) &&
    !records.some(
      (r) =>
        r.category === "features" &&
        r.status !== "confirmed" &&
        r.flags?.includes("ALTERNATIVE")
    ) &&
    !mentionsOrderingOrCommerce;

  const durationDeadlineRec = records.find(
    (r) =>
      r.category === "timeline" &&
      r.status === "confirmed" &&
      r.flags?.includes("DURATION_DEADLINE") &&
      !r.stale_evidence
  );
  const hasExplicitCalendarDate = records.some(
    (r) =>
      r.category === "timeline" &&
      r.status === "confirmed" &&
      !r.flags?.includes("DURATION_DEADLINE") &&
      /\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d{4}-\d{2}-\d{2}/i.test(
        `${r.statement} ${r.source_quote ?? ""}`
      )
  );
  // If only a relative duration like "15 days" is confirmed without exact start/target calendar dates, keep D5_LAUNCH open for ONLY the calendar/milestone specifics
  const launchResolved = Boolean(hasExplicitCalendarDate || (hasConfirmedTimeline && !durationDeadlineRec));

  const nodes: DecisionNode[] = [
    {
      id: "D1_FLOW",
      label: flowLabel,
      category: "features",
      importance: 5,
      parents: [],
      resolved: hasConfirmedWorkflowDetails && confirmedBusinessRules.length > 0 && !isInteractivePlatform ? true : false,
      supportingCategories: ["features"],
      ...applyRes("D1_FLOW", false),
    },
    {
      id: "D5_LAUNCH",
      label: durationDeadlineRec
        ? `Exact Calendar Date & Milestones (${durationDeadlineRec.source_quote ?? "stated window"})`
        : "Target Calendar Launch Date",
      category: "timeline",
      importance: durationDeadlineRec ? 3 : 5,
      parents: [],
      resolved: launchResolved,
      supportingCategories: ["timeline"],
      ...applyRes("D5_LAUNCH", launchResolved),
    },
    {
      id: "D4_PAGES",
      label: isInteractivePlatform ? "Core Portal Views & Modules" : "Exact Page Count & Sections",
      category: "scope_pages",
      importance: 4,
      parents: [],
      resolved: hasConfirmedPages,
      supportingCategories: ["scope_pages"],
      ...applyRes("D4_PAGES", hasConfirmedPages),
    },
    {
      id: "D6_CONTENT",
      label: "Content, Hosting & Ops Ownership",
      category: "content_owner",
      importance: 4,
      parents: [],
      resolved: hasConfirmedOwner,
      supportingCategories: ["content_owner"],
      ...applyRes("D6_CONTENT", hasConfirmedOwner),
    },
    {
      id: "D7_DESIGN",
      label: isInteractivePlatform ? "UI Direction & Component Style" : "Visual Style & Reference Sites",
      category: "design",
      importance: 3,
      parents: [],
      resolved: hasConfirmedDesign,
      supportingCategories: ["design"],
      ...applyRes("D7_DESIGN", hasConfirmedDesign),
    },
    {
      id: "D8_DOD",
      label:
        confirmedBusinessRules.length > 0
          ? "Rule Verification & Launch Acceptance Criteria"
          : "Definition of Done & Handover Criteria",
      category: "definition_of_done",
      importance: 3,
      parents: ["D5_LAUNCH"],
      resolved: hasConfirmedDoD,
      supportingCategories: ["definition_of_done"],
      ...applyRes("D8_DOD", hasConfirmedDoD),
    },
  ];

  // Only include payment/auth decision nodes if domain-relevant
  if (paymentsRelevant) {
    nodes.push({
      id: "D2_PAYMENTS",
      label: hasRefundMention
        ? "Payment Gateway & Refund Policy Rules"
        : "Payment Gateway & Pricing Rules",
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
      label: "User Roles & Sign-In Method",
      category: "features",
      importance: 3,
      parents: ["D1_FLOW"],
      resolved: hasConfirmedAuth || hasExcludedLogin,
      supportingCategories: ["features"],
      ...applyRes("D3_AUTH", hasConfirmedAuth || hasExcludedLogin),
    });
  }

  // Domain-adapted Q1_FLOW prompt & options (zero brochure/WhatsApp leakage onto non-brochure apps)
  const flowConfig = isEducationPortal
    ? {
        prompt: `For ${actorSummary}, how should registrations, attendance tracking${confirmedBusinessRules.length > 0 ? " (supporting your confirmed rules)" : ""}, and workflows run in v1?`,
        options: [
          "(A) Simple registration form + coordinator CSV attendance upload",
          "(B) Automated check-in workflow + real-time rule evaluation",
          "Other",
          "Not sure",
        ],
      }
    : isHealthcare
    ? {
        prompt: "How should patient appointments and intake records work in v1?",
        options: [
          "(A) Structured appointment enquiry form + manual clinic confirmation",
          "(B) Live practitioner calendar slot locking + automated reminders",
          "Other",
          "Not sure",
        ],
      }
    : isLogistics
    ? {
        prompt: "How should shipment status updates and dispatch tracking operate in v1?",
        options: [
          "(A) Manual milestone status entry + public tracking lookup",
          "(B) Automated carrier/driver sync + real-time route alerts",
          "Other",
          "Not sure",
        ],
      }
    : isDashboard
    ? {
        prompt: "What level of interactivity should the dashboard support for users in v1?",
        options: [
          "(A) Read-only metrics view with date filters & CSV export",
          "(B) Multi-role interactive workflow with approvals & drilldowns",
          "Other",
          "Not sure",
        ],
      }
    : isRestaurant || isEcommerce
    ? {
        prompt:
          /\b(booking|appointment)\b/i.test(lower) && !isEcommerce
            ? "How should bookings work: (A) Enquiry form / calendar request or (B) Live slot locking & reminders?"
            : "How should customer requests and orders be handled: (A) Enquiry/WhatsApp form or (B) Full cart & online checkout?",
        options: [
          "(A) Lightweight enquiry form / manual confirmation",
          "(B) Full interactive cart & automated checkout",
          "Other",
          "Not sure",
        ],
      }
    : {
        prompt: "Which core scope fits v1: (A) Focused informational pages + enquiry form or (B) Custom interactive workflow?",
        options: [
          "(A) Focused informational pages + enquiry form",
          "(B) Custom interactive workflow",
          "Other",
          "Not sure",
        ],
      };

  const pagesConfig = isInteractivePlatform
    ? {
        prompt: `Which core portal views and role screens (${actorSummary}) must ship in v1?`,
        options: [
          "(A) Core listing, detail & registration view",
          "(B) Separate user dashboard + organiser/admin portal",
          "(C) Full multi-module portal (6+ views)",
        ],
      }
    : {
        prompt: "How many pages are needed in v1, and what exact sections belong on each?",
        options: [
          "(A) 1-page overview site",
          "(B) 3–5 core pages",
          "(C) 6+ pages / full catalogue",
        ],
      };

  const contentConfig = unclearHostingSnippet
    ? {
        prompt: `Regarding "${(unclearHostingSnippet.source_quote ?? unclearHostingSnippet.statement).slice(0, 95)}", who owns hosting/infrastructure, domain access, and initial content?`,
        options: [
          "(A) Organisation manages hosting & domain",
          "(B) Client supplies copy; builder configures cloud hosting",
          "(C) Managed platform hosting TBD",
        ],
      }
    : {
        prompt: "Who will provide copy, media assets, domain, and hosting credentials before launch?",
        options: [
          "(A) Client provides all assets & hosting",
          "(B) Client sends copy; builder sets up hosting",
          "(C) Builder drafts content & provisions hosting",
        ],
      };

  const dodConfig =
    confirmedBusinessRules.length > 0
      ? {
          prompt: `Beyond verifying your confirmed rules (${confirmedBusinessRules
            .map((r) => r.condition_text ?? r.statement)
            .slice(0, 2)
            .join("; ")}), what sign-off checks define release completion?`,
          options: [
            "(A) Rule boundary tests + responsive UI + staging sign-off",
            "(B) Full role UAT walkthrough + source handover",
          ],
        }
      : isInteractivePlatform
      ? {
          prompt: "What launch checks define completion (role permissions, responsive views, staging sign-off, handover docs)?",
          options: [
            "(A) Staging walkthrough + critical flow QA + deployment",
            "(B) Source repository + deployment + 2 revision rounds",
          ],
        }
      : {
          prompt: "What defines completion at handover (mobile breakpoints, launch checklist, staging sign-off, revision rounds)?",
          options: [
            "(A) Live deployment + 2 revision rounds",
            "(B) Source repo + staging sign-off",
          ],
        };

  const q1Relevance: Record<string, number> = { D1_FLOW: 1.0 };
  if (paymentsRelevant) q1Relevance.D2_PAYMENTS = 0.5;
  if (authRelevant) q1Relevance.D3_AUTH = 0.5;

  const questions: QuestionTemplate[] = [
    {
      id: "Q1_FLOW",
      prompt: flowConfig.prompt,
      options: flowConfig.options,
      relevance: q1Relevance,
      effort: 1.0,
      targetCategory: "features",
    },
    {
      id: "Q2_LAUNCH",
      prompt: durationDeadlineRec
        ? `You confirmed a ${durationDeadlineRec.source_quote ?? "target"} delivery window — what exact kickoff/calendar target date and staging review milestones should we lock?`
        : "What exact target launch date and pre-release review milestones are needed?",
      options: durationDeadlineRec
        ? [
            "(A) Start immediately and lock exact calendar delivery date",
            "(B) Mid-window staging checkpoint + final handover date",
          ]
        : [
            "(A) Within 2 weeks (exact date TBD)",
            "(B) Next month with staging check-in",
            "(C) Fixed milestone schedule",
          ],
      relevance: { D5_LAUNCH: 1.0 },
      effort: 1.0,
      targetCategory: "timeline",
    },
    {
      id: "Q3_PAGES",
      prompt: pagesConfig.prompt,
      options: pagesConfig.options,
      relevance: { D4_PAGES: 1.0 },
      effort: 1.2,
      targetCategory: "scope_pages",
    },
    {
      id: "Q4_CONTENT",
      prompt: contentConfig.prompt,
      options: contentConfig.options,
      relevance: { D6_CONTENT: 1.0 },
      effort: 1.25,
      targetCategory: "content_owner",
    },
    {
      id: "Q7_DESIGN",
      prompt: isInteractivePlatform
        ? "Do you have brand colours, accessibility guidelines, or reference portals for the interface style?"
        : "Can you share 1–2 reference sites or brand colours showing your visual style?",
      options: [
        "(A) Share brand kit / reference links",
        "(B) Clean minimal UI tokens",
        "(C) Match existing organisation branding",
      ],
      relevance: { D7_DESIGN: 1.0 },
      effort: 1.3,
      targetCategory: "design",
    },
    {
      id: "Q8_DOD",
      prompt: dodConfig.prompt,
      options: dodConfig.options,
      relevance: { D8_DOD: 1.0 },
      effort: 1.5,
      targetCategory: "definition_of_done",
    },
  ];

  if (paymentsRelevant && !hasExcludedPayments) {
    const payScopeHint = unclearPaySnippet
      ? ` (addressing "${(unclearPaySnippet.source_quote ?? unclearPaySnippet.statement).slice(0, 85)}")`
      : "";
    const payPrompt =
      hasRefundMention && !hasGatewayMention
        ? `What refund and cancellation policy applies${payScopeHint}?`
        : hasRefundMention
        ? `Which payment gateway/methods (e.g. UPI vs cards) and refund/cancellation policy apply${payScopeHint}?`
        : `Which payment methods/gateway and fee rules are required${payScopeHint}?`;

    const payOptions = isEcommerce || isRestaurant
      ? ["(A) UPI / Card online gateway", "(B) Cash on delivery / offline settlement", "(C) Payment not needed"]
      : ["(A) UPI / Card payment gateway (organiser refund approval)", "(B) Automated gateway checkout + self-serve refund window", "(C) Fee-free / external fee collection"];

    questions.push({
      id: "Q5_PAYMENTS",
      prompt: payPrompt,
      options: payOptions,
      relevance: { D2_PAYMENTS: 1.0 },
      effort: 1.8,
      targetCategory: "payments",
    });
  }

  if (authRelevant && !hasConfirmedAuth && !hasExcludedLogin) {
    const authHint = unclearAuthSnippet
      ? ` — clarifying "${(unclearAuthSnippet.source_quote ?? unclearAuthSnippet.statement).slice(0, 80)}"`
      : "";
    const authPrompt = isEducationPortal
      ? `Which sign-in method and role permissions should ${actorSummary} use${authHint}?`
      : isHealthcare
      ? `How should patients and clinic staff authenticate and separate access roles${authHint}?`
      : isLogistics
      ? `Which role accounts (dispatchers, drivers, clients) require authenticated login${authHint}?`
      : isEcommerce || isRestaurant
      ? `Can users browse/order as guests, or do they need saved accounts and order history${authHint}?`
      : `Which authentication method and user roles are needed for portal access${authHint}?`;

    const authOptions = isEducationPortal
      ? ["(A) College email OTP / domain SSO", "(B) Google OAuth + organiser role accounts"]
      : isHealthcare
      ? ["(A) Phone OTP verification + staff role login", "(B) Patient account login + doctor/admin roles"]
      : isLogistics
      ? ["(A) Dispatcher login + public tracking code", "(B) Multi-role accounts (admin, driver, client)"]
      : isEcommerce || isRestaurant
      ? ["(A) Guest checkout only (no login)", "(B) Customer accounts & saved order history"]
      : ["(A) Magic link / Email OTP access", "(B) Role-based accounts + OAuth/SSO"];

    questions.push({
      id: "Q6_AUTH",
      prompt: authPrompt,
      options: authOptions,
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
