import type { FastifyInstance } from "fastify";
import type { AdvisorSkill, PriorityConfig, TypeConfig } from "@honeydo/shared";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { createTimestampedId } from "../../shared/ids";
import { createTypeConfigInStore, deleteUnusedTypeConfigInStore, readAgentBehaviorSettingsFromStore, readSettingsStateFromStore, replacePrioritiesInStore, updateAgentBehaviorSettingsInStore, updateTypeConfigInStore, type AgentBehaviorSettingsInput } from "./settings-state";
import { getWorkspaceId } from "../../shared/request-context";

export function registerSettingsRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.get("/", async (request) => {
    return readSettingsStateFromStore(productStore, getWorkspaceId(request));
  });

  app.patch("/", async (request) => {
    const workspaceId = getWorkspaceId(request);
    const body = request.body as { agentBehavior?: AgentBehaviorSettingsInput };
    if (body.agentBehavior) {
      updateAgentBehaviorSettingsInStore(productStore, body.agentBehavior, workspaceId);
    }
    return readSettingsStateFromStore(productStore, workspaceId);
  });

  app.get("/priorities", async (request) => {
    return { items: readSettingsStateFromStore(productStore, getWorkspaceId(request)).priorities };
  });

  app.get("/types", async (request) => {
    return { items: readSettingsStateFromStore(productStore, getWorkspaceId(request)).types };
  });

  app.get("/agent-behavior", async (request) => {
    return readAgentBehaviorSettingsFromStore(productStore, getWorkspaceId(request));
  });

  app.patch("/agent-behavior", async (request) => {
    return updateAgentBehaviorSettingsInStore(productStore, request.body as AgentBehaviorSettingsInput, getWorkspaceId(request));
  });

  app.get("/council-skills", async () => {
    return { items: Array.from(productStore.skills.values()) };
  });

  app.post("/council-skills", async (request, reply) => {
    const body = request.body as Partial<AdvisorSkill>;
    const name = body.name?.trim();
    if (!name) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "skill name is required"));
      return;
    }

    const skill: AdvisorSkill = {
      id: body.id?.trim() || createTimestampedId("skill"),
      name,
      shortName: body.shortName?.trim() || name.slice(0, 24),
      description: body.description?.trim() || "用户自定义 Council Skill。",
      bestFor: normalizeStringArray(body.bestFor),
      style: body.style?.trim() || "请在 Settings 中补充该 Skill 的思考风格。",
      disclaimer: body.disclaimer?.trim() || "这是用户自定义的 AI 决策辅助 Skill，不代表真实人物本人。",
      enabled: body.enabled ?? true,
    };

    productStore.skills.set(skill.id, skill);
    reply.status(201).send(skill);
  });

  app.patch("/council-skills/:skillId", async (request, reply) => {
    const { skillId } = request.params as { skillId: string };
    const skill = productStore.skills.get(skillId);
    if (!skill) {
      reply.status(404).send(apiError("SKILL_NOT_FOUND", "Council skill not found"));
      return;
    }

    const body = request.body as Partial<AdvisorSkill>;
    const nextName = body.name?.trim();
    if (body.name !== undefined && !nextName) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "skill name cannot be empty"));
      return;
    }

    const updated: AdvisorSkill = {
      ...skill,
      name: nextName ?? skill.name,
      shortName: body.shortName?.trim() || skill.shortName,
      description: body.description?.trim() || skill.description,
      bestFor: body.bestFor ? normalizeStringArray(body.bestFor) : skill.bestFor,
      style: body.style?.trim() || skill.style,
      disclaimer: body.disclaimer?.trim() || skill.disclaimer,
      enabled: body.enabled ?? skill.enabled,
    };
    productStore.skills.set(skill.id, updated);
    return updated;
  });

  app.delete("/council-skills/:skillId", async (request, reply) => {
    const { skillId } = request.params as { skillId: string };
    const skill = productStore.skills.get(skillId);
    if (!skill) {
      reply.status(404).send(apiError("SKILL_NOT_FOUND", "Council skill not found"));
      return;
    }

    productStore.skills.delete(skillId);
    return skill;
  });

  app.patch("/priorities", async (request) => {
    const body = request.body as { priorities?: PriorityConfig[] };
    return { items: replacePrioritiesInStore(productStore, body.priorities) };
  });

  app.post("/types", async (request, reply) => {
    const body = request.body as Partial<TypeConfig>;
    if (!body.name?.trim()) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "type name is required"));
      return;
    }
    reply.status(201).send(createTypeConfigInStore(productStore, body));
  });

  app.patch("/types/:typeId", async (request, reply) => {
    const { typeId } = request.params as { typeId: string };
    const updated = updateTypeConfigInStore(productStore, typeId, request.body as Partial<TypeConfig>);
    if (!updated) {
      reply.status(404).send(apiError("TYPE_NOT_FOUND", "Type not found"));
      return;
    }
    return updated;
  });

  app.delete("/types/:typeId", async (request, reply) => {
    const { typeId } = request.params as { typeId: string };
    const result = deleteUnusedTypeConfigInStore(productStore, typeId, productStore.todos.values());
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

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}
