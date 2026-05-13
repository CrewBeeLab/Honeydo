import { Router, type Request, type Response } from "express";
import type { DuplicateMatch } from "@planbee/shared";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createDedupeRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.post("/check", (request: Request, response: Response) => {
    const body = request.body as { candidate?: { title?: string; description?: string; sourceRawText?: string } };
    const candidateTitle = body.candidate?.title?.trim().toLowerCase() ?? "";
    const matches: DuplicateMatch[] = Array.from(store.todos.values())
      .filter((todo) => candidateTitle.length > 0 && !todo.deletedAt && todo.status !== "archived")
      .filter((todo) => todo.title.trim().toLowerCase() === candidateTitle)
      .map((todo) => ({
        existingTodoId: todo.id,
        existingTitle: todo.title,
        similarity: 0.95,
        reason: "标题完全一致，需用户确认是否重复。",
        matchedFields: ["title"],
        suggestedAction: "ask_user",
      }));

    response.json({ matches });
  });

  return router;
}
