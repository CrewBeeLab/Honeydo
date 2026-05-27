export const PLANBEE_ORDINARY_NAVIGATION = ["Todos", "Agent", "Council", "Docs"] as const;
export const PLANBEE_WEAK_NAVIGATION = ["Settings"] as const;

export const PLANBEE_CORE_LOOP = [
  "scattered_input",
  "clarified_candidate",
  "duplicate_aware_proposal",
  "confirmed_action_plan",
  "deterministic_product_write",
  "preserved_context_and_trace",
] as const;

export const PLANBEE_CONCEPTUAL_INVARIANTS = [
  "PlanBee transforms ambiguous intention into safe, traceable action.",
  "Ordinary product navigation is small; intermediate Agent states stay inside cards.",
  "Agent output is proposal until an ActionPlan is explicitly confirmed by the user.",
  "PlanBee Backend owns product data and deterministic writes; BeeLoop owns agent runtime.",
  "Council is advisory and drafting-only for Todo data.",
] as const;

export const PLANBEE_SUBJECT_RESPONSIBILITIES = {
  humanUser: "Owns intent, confirmation, final write consent, and configuration.",
  planBeeWeb: "Owns ordinary surfaces, cards, previews, and confirmation UX.",
  planBeeBackend: "Owns product data, domain rules, ActionPlan state, deterministic executor, and API contracts.",
  beeLoop: "Owns external agent run loop, package loading, sandbox, tool proxy, permission guard, and traces.",
  agentPackages: "Own single business capabilities and may request only policy-scoped product tools.",
  worker: "Owns PlanBee async jobs; never hosts BeeLoop runtime logic.",
} as const;

export const PLANBEE_PRODUCT_POSITIONING = {
  oneLine: "Agent-native Todo and decision-assistance workbench",
  essence: "Controlled action clarification: scattered input -> reviewed candidates -> dedupe -> confirmed ActionPlan -> deterministic write -> preserved context.",
  userPromise: "把混乱想法，变成清晰行动。",
  ordinaryNavigation: PLANBEE_ORDINARY_NAVIGATION,
  weakNavigation: PLANBEE_WEAK_NAVIGATION,
  defaultRoute: "/todos",
  coreLoop: PLANBEE_CORE_LOOP,
  conceptualInvariants: PLANBEE_CONCEPTUAL_INVARIANTS,
  subjectResponsibilities: PLANBEE_SUBJECT_RESPONSIBILITIES,
  redLines: [
    "Agent writes require user confirmation through ActionPlan.",
    "New Todo creation requires dedupe before final write.",
    "Council must not directly modify Todo data.",
    "Candidates and Reviews are chat cards, not ordinary pages.",
    "Harness and package internals are hidden behind Developer Mode.",
  ],
} as const;
