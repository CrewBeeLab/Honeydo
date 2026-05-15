import type { FastifyInstance } from "fastify";
import type { AdvisorSkill, PriorityConfig, TypeConfig } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { createTypeConfig, deleteUnusedTypeConfig, readAgentBehaviorSettings, readSettingsState, replacePriorities, updateAgentBehaviorSettings, updateTypeConfig, type AgentBehaviorSettingsInput } from "./settings-state";

export function registerSettingsRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/", async () => {
    return readSettingsState();
  });

  app.patch("/", async (request) => {
    const body = request.body as { agentBehavior?: AgentBehaviorSettingsInput };
    if (body.agentBehavior) {
      updateAgentBehaviorSettings(body.agentBehavior);
    }
    return readSettingsState();
  });

  app.get("/priorities", async () => {
    return { items: readSettingsState().priorities };
  });

  app.get("/types", async () => {
    return { items: readSettingsState().types };
  });

  app.get("/agent-behavior", async () => {
    return readAgentBehaviorSettings();
  });

  app.patch("/agent-behavior", async (request) => {
    return updateAgentBehaviorSettings(request.body as AgentBehaviorSettingsInput);
  });

  app.get("/council-skills", async () => {
    return { items: Array.from(productStore.skills.values()) };
  });

  app.patch("/council-skills/:skillId", async (request, reply) => {
    const { skillId } = request.params as { skillId: string };
    const skill = productStore.skills.get(skillId);
    if (!skill) {
      reply.status(404).send(apiError("SKILL_NOT_FOUND", "Council skill not found"));
      return;
    }

    const body = request.body as Partial<Pick<AdvisorSkill, "enabled">>;
    const updated = { ...skill, enabled: body.enabled ?? skill.enabled };
    productStore.skills.set(skill.id, updated);
    return updated;
  });

  app.patch("/priorities", async (request) => {
    const body = request.body as { priorities?: PriorityConfig[] };
    return { items: replacePriorities(body.priorities) };
  });

  app.post("/types", async (request, reply) => {
    const body = request.body as Partial<TypeConfig>;
    if (!body.name?.trim()) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "type name is required"));
      return;
    }
    reply.status(201).send(createTypeConfig(body));
  });

  app.patch("/types/:typeId", async (request, reply) => {
    const { typeId } = request.params as { typeId: string };
    const updated = updateTypeConfig(typeId, request.body as Partial<TypeConfig>);
    if (!updated) {
      reply.status(404).send(apiError("TYPE_NOT_FOUND", "Type not found"));
      return;
    }
    return updated;
  });

  app.delete("/types/:typeId", async (request, reply) => {
    const { typeId } = request.params as { typeId: string };
    const result = deleteUnusedTypeConfig(typeId, productStore.todos.values());
    if (result.status === "not_found") {
      reply.status(404).send(apiError("TYPE_NOT_FOUND", "Type not found"));
      return;
    }
    if (result.status === "in_use") {
      reply.status(409).send(apiError("TYPE_IN_USE", "Cannot delete a type that is used by existing Todos"));
      return;
    }
    return result.type;
  });
}
