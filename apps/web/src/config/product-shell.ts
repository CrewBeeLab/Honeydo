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
    role: "Action workbench: manual Todo management, priority/type views, search, filters, details, linked docs.",
    ordinaryNavigation: true,
  },
  {
    label: "Agent",
    path: "/agent",
    role: "Chat-first Todo management: understanding, candidates, dedupe, confirmation, execution result cards.",
    ordinaryNavigation: true,
  },
  {
    label: "Council",
    path: "/council",
    role: "Decision assistance: single Skill chat and Decision Note drafting; no direct Todo writes.",
    ordinaryNavigation: true,
  },
  {
    label: "Docs",
    path: "/docs",
    role: "Markdown action context: summaries, decision notes, manual notes, Idea Notes, linked Todos.",
    ordinaryNavigation: true,
  },
];

export const SETTINGS_ROUTE: ProductRoute = {
  label: "Settings",
  path: "/settings",
  role: "Weak entry for priorities, types, Agent behavior, Skills, user settings, and gated Developer Mode.",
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
