export const HONEYDO_ORDINARY_NAVIGATION = ["Todos", "Agent", "Council", "Docs"] as const;
export const HONEYDO_WEAK_NAVIGATION = ["Settings"] as const;

export const HONEYDO_CORE_LOOP = [
  "scattered_input",
  "clarified_candidate",
  "duplicate_aware_proposal",
  "confirmed_action_plan",
  "deterministic_product_write",
  "preserved_context_and_trace",
] as const;

export const HONEYDO_CONCEPTUAL_INVARIANTS = [
  "Honeydo transforms ambiguous intention into safe, traceable action.",
  "Ordinary product navigation is small; intermediate Agent states stay inside cards.",
  "Agent output is proposal until an ActionPlan is explicitly confirmed by the user.",
  "Honeydo Backend owns product data and deterministic writes; Waggle owns agent runtime.",
  "Council is advisory and drafting-only for Todo data.",
] as const;

export const HONEYDO_SUBJECT_RESPONSIBILITIES = {
  humanUser: "Owns intent, confirmation, final write consent, and configuration.",
  honeydoWeb: "Owns ordinary surfaces, cards, previews, and confirmation UX.",
  honeydoBackend: "Owns product data, domain rules, ActionPlan state, deterministic executor, and API contracts.",
  waggle: "Owns external agent run loop, package loading, sandbox, tool proxy, permission guard, and traces.",
  agentPackages: "Own single business capabilities and may request only policy-scoped product tools.",
  worker: "Owns Honeydo async jobs; never hosts Waggle runtime logic.",
} as const;

export const HONEYDO_PRODUCT_POSITIONING = {
  oneLine: "Agent-native Todo and decision-assistance workbench",
  essence: "Controlled action clarification: scattered input -> reviewed candidates -> dedupe -> confirmed ActionPlan -> deterministic write -> preserved context.",
  userPromise: "把事情变成要做、能做、会完成的事。",
  ordinaryNavigation: HONEYDO_ORDINARY_NAVIGATION,
  weakNavigation: HONEYDO_WEAK_NAVIGATION,
  defaultRoute: "/todos",
  coreLoop: HONEYDO_CORE_LOOP,
  conceptualInvariants: HONEYDO_CONCEPTUAL_INVARIANTS,
  subjectResponsibilities: HONEYDO_SUBJECT_RESPONSIBILITIES,
  redLines: [
    "Agent writes require user confirmation through ActionPlan.",
    "New Todo creation requires dedupe before final write.",
    "Council must not directly modify Todo data.",
    "Candidates and Reviews are chat cards, not ordinary pages.",
    "Harness and package internals are hidden behind Developer Mode.",
  ],
} as const;

export const PLANBEE_ORDINARY_NAVIGATION = HONEYDO_ORDINARY_NAVIGATION;
export const PLANBEE_WEAK_NAVIGATION = HONEYDO_WEAK_NAVIGATION;
export const PLANBEE_CORE_LOOP = HONEYDO_CORE_LOOP;
export const PLANBEE_CONCEPTUAL_INVARIANTS = HONEYDO_CONCEPTUAL_INVARIANTS;
export const PLANBEE_SUBJECT_RESPONSIBILITIES = HONEYDO_SUBJECT_RESPONSIBILITIES;
export const PLANBEE_PRODUCT_POSITIONING = HONEYDO_PRODUCT_POSITIONING;
