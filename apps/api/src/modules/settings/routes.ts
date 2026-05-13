import { Router, type Request, type Response } from "express";
import type { PriorityConfig, TypeConfig } from "@planbee/shared";
import type { PlanBeeStore } from "../../store/in-memory-store";

const priorities: PriorityConfig[] = [
  { code: "P1", name: "Critical", rank: 1 },
  { code: "P2", name: "High", rank: 2 },
  { code: "P3", name: "Normal", rank: 3, isDefault: true },
  { code: "P4", name: "Low", rank: 4 },
];

const types: TypeConfig[] = [
  { id: "type整理", name: "整理", sortOrder: 1 },
  { id: "type开发", name: "开发", sortOrder: 2 },
  { id: "type沟通", name: "沟通", sortOrder: 3 },
  { id: "type决策", name: "决策", sortOrder: 4 },
];

export function createSettingsRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.get("/", (_request: Request, response: Response) => {
    response.json({ priorities, types, agentBehavior: { dedupeThreshold: 0.82, writeConfirmationRequired: true } });
  });

  router.get("/priorities", (_request: Request, response: Response) => {
    response.json({ items: priorities });
  });

  router.get("/types", (_request: Request, response: Response) => {
    response.json({ items: types });
  });

  router.patch("/", (_request: Request, response: Response) => {
    response.json({ priorities, types, agentBehavior: { dedupeThreshold: 0.82, writeConfirmationRequired: true } });
  });

  router.patch("/priorities", (request: Request, response: Response) => {
    const body = request.body as { priorities?: PriorityConfig[] };
    if (Array.isArray(body.priorities) && body.priorities.length > 0) {
      priorities.splice(0, priorities.length, ...body.priorities);
    }
    response.json({ items: priorities });
  });

  router.post("/types", (request: Request, response: Response) => {
    const body = request.body as Partial<TypeConfig>;
    if (!body.name?.trim()) {
      response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "type name is required" } });
      return;
    }
    const type: TypeConfig = { id: body.id ?? `type_${Date.now()}`, name: body.name.trim(), sortOrder: body.sortOrder ?? types.length + 1, description: body.description };
    types.push(type);
    response.status(201).json(type);
  });

  router.patch("/types/:typeId", (request: Request, response: Response) => {
    const index = types.findIndex((type) => type.id === request.params.typeId);
    if (index < 0) {
      response.status(404).json({ error: { code: "TYPE_NOT_FOUND", message: "Type not found" } });
      return;
    }
    const body = request.body as Partial<TypeConfig>;
    types[index] = { ...types[index], ...body, id: types[index].id };
    response.json(types[index]);
  });

  router.delete("/types/:typeId", (request: Request, response: Response) => {
    const index = types.findIndex((type) => type.id === request.params.typeId);
    if (index < 0) {
      response.status(404).json({ error: { code: "TYPE_NOT_FOUND", message: "Type not found" } });
      return;
    }
    const type = types[index];
    const inUse = Array.from(store.todos.values()).some((todo) => todo.type === type.name || todo.type === type.id);
    if (inUse) {
      response.status(409).json({ error: { code: "TYPE_IN_USE", message: "Cannot delete a type that is used by existing Todos" } });
      return;
    }
    const [removed] = types.splice(index, 1);
    response.json(removed);
  });

  return router;
}
