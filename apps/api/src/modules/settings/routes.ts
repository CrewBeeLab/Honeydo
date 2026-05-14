import type { FastifyInstance } from "fastify";
import type { PriorityConfig, TypeConfig } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/in-memory-product-store";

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

const defaultAgentBehavior = { dedupeThreshold: 0.82, writeConfirmationRequired: true };

export function registerSettingsRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/", async () => {
    return { priorities, types, agentBehavior: defaultAgentBehavior };
  });

  app.get("/priorities", async () => {
    return { items: priorities };
  });

  app.get("/types", async () => {
    return { items: types };
  });

  app.patch("/", async () => {
    return { priorities, types, agentBehavior: defaultAgentBehavior };
  });

  app.patch("/priorities", async (request) => {
    const body = request.body as { priorities?: PriorityConfig[] };
    if (Array.isArray(body.priorities) && body.priorities.length > 0) {
      priorities.splice(0, priorities.length, ...body.priorities);
    }
    return { items: priorities };
  });

  app.post("/types", async (request, reply) => {
    const body = request.body as Partial<TypeConfig>;
    if (!body.name?.trim()) {
      reply.status(400).send({ error: { code: "VALIDATION_ERROR", message: "type name is required" } });
      return;
    }
    const type: TypeConfig = { id: body.id ?? `type_${Date.now()}`, name: body.name.trim(), sortOrder: body.sortOrder ?? types.length + 1, description: body.description };
    types.push(type);
    reply.status(201).send(type);
  });

  app.patch("/types/:typeId", async (request, reply) => {
    const { typeId } = request.params as { typeId: string };
    const index = types.findIndex((type) => type.id === typeId);
    if (index < 0) {
      reply.status(404).send({ error: { code: "TYPE_NOT_FOUND", message: "Type not found" } });
      return;
    }
    const body = request.body as Partial<TypeConfig>;
    types[index] = { ...types[index], ...body, id: types[index].id };
    return types[index];
  });

  app.delete("/types/:typeId", async (request, reply) => {
    const { typeId } = request.params as { typeId: string };
    const index = types.findIndex((type) => type.id === typeId);
    if (index < 0) {
      reply.status(404).send({ error: { code: "TYPE_NOT_FOUND", message: "Type not found" } });
      return;
    }
    const type = types[index];
    const inUse = Array.from(productStore.todos.values()).some((todo) => todo.type === type.name || todo.type === type.id);
    if (inUse) {
      reply.status(409).send({ error: { code: "TYPE_IN_USE", message: "Cannot delete a type that is used by existing Todos" } });
      return;
    }
    const [removed] = types.splice(index, 1);
    return removed;
  });
}
