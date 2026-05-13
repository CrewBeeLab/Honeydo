import { Router, type Request, type Response } from "express";
import { getHarnessEvents } from "../harness-callbacks/routes";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createDevRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.get("/agent-package/planbee-agent", (_request: Request, response: Response) => {
    response.json({
      id: "planbee-agent",
      packagePath: "agent/planbee-agent/agent.manifest.yaml",
      modes: ["todo_manager", "decision_council", "doc_summarizer"],
      promptVisibility: "redacted",
    });
  });

  router.get("/tools", (_request: Request, response: Response) => {
    response.json({
      items: [
        "todos.search",
        "todos.get",
        "settings.get_taxonomy",
        "todos.build_candidate",
        "dedupe.check",
        "action_plans.create",
        "docs.draft_from_chat",
        "docs.draft_decision_note",
        "docs.propose_link_todos",
      ],
    });
  });

  router.get("/runs", (_request: Request, response: Response) => {
    response.json({ items: getHarnessEvents() });
  });

  router.get("/action-plans/:planId/trace", (request: Request, response: Response) => {
    const plan = store.actionPlans.get(request.params.planId);
    if (!plan) {
      response.status(404).json({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    response.json({ plan, prompt: "redacted", toolCalls: "redacted" });
  });

  return router;
}
