export interface ProductRoute {
  label: "Todos" | "Agent" | "Council" | "Docs" | "Settings";
  path: string;
  role: string;
  ordinaryNavigation: boolean;
}

export const MAIN_PRODUCT_ROUTES: ProductRoute[] = [
  {
    label: "Todos",
    path: "/todos",
    role: "Action truth surface: persisted Todo work, priority/type views, search, filters, details, linked docs.",
    ordinaryNavigation: true,
  },
  {
    label: "Agent",
    path: "/agent",
    role: "Clarification and proposal surface: understanding, candidates, dedupe, confirmation, execution result cards.",
    ordinaryNavigation: true,
  },
  {
    label: "Council",
    path: "/council",
    role: "Method-oriented decision assistance: Skill chat and Decision Note drafting; no direct Todo writes.",
    ordinaryNavigation: true,
  },
  {
    label: "Docs",
    path: "/docs",
    role: "Markdown context layer: summaries, decision notes, manual notes, Idea Notes, linked Todos.",
    ordinaryNavigation: true,
  },
];

export const SETTINGS_ROUTE: ProductRoute = {
  label: "Settings",
  path: "/settings",
  role: "Weak configuration entry for priorities, types, Agent behavior, Skills, user settings, and gated Developer Mode.",
  ordinaryNavigation: false,
};

export const FORBIDDEN_ORDINARY_ROUTES = [
  "/dashboard",
  "/candidates",
  "/reviews",
  "/harness",
  "/packages",
  "/tools",
  "/runs",
  "/ideas",
] as const;
