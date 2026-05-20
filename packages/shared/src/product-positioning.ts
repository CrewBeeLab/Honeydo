export const PLANBEE_PRODUCT_POSITIONING = {
  oneLine: "Agent-native Todo and decision-assistance workbench",
  userPromise: "把混乱想法，变成清晰行动。",
  ordinaryNavigation: ["Todos", "Agent", "Council", "Docs"],
  weakNavigation: ["Settings"],
  defaultRoute: "/todos",
  redLines: [
    "Agent writes require user confirmation through ActionPlan.",
    "New Todo creation requires dedupe before final write.",
    "Council must not directly modify Todo data.",
    "Candidates and Reviews are chat cards, not ordinary pages.",
    "Harness and package internals are hidden behind Developer Mode.",
  ],
} as const;
