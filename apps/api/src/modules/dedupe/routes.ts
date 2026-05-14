import type { FastifyInstance } from "fastify";
import type { DuplicateMatch } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/in-memory-product-store";

export function registerDedupeRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.post("/check", async (request) => {
    const body = request.body as { candidate?: { title?: string; description?: string; sourceRawText?: string } };
    const candidateTitle = body.candidate?.title?.trim().toLowerCase() ?? "";
    const matches: DuplicateMatch[] = Array.from(productStore.todos.values())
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

    return { matches };
  });
}
