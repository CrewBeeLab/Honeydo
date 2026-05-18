import type { FastifyInstance, FastifyRequest } from "fastify";
import type { AdvisorSkill, ChatMessage, ChatSession } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { getWorkspaceId } from "../../shared/request-context";

export function registerCouncilRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/skills", async () => {
    return { items: Array.from(productStore.skills.values()).filter((skill) => skill.enabled) };
  });

  app.get("/sessions", async (request) => {
    const workspaceId = getWorkspaceId(request);
    return { items: Array.from(productStore.chatSessions.values()).filter((session) => session.workspaceId === workspaceId && session.mode === "decision-skill") };
  });

  app.post("/sessions", async (request, reply) => {
    const session = createChatSession(productStore, getWorkspaceId(request), "decision-skill", "Decision Council");
    reply.status(201).send(session);
  });

  app.get("/sessions/:sessionId", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    const session = ensureChatSession(productStore, getWorkspaceId(request), sessionId, "decision-skill", "Decision Council");
    const messages = Array.from(productStore.chatMessages.values()).filter((message) => message.sessionId === sessionId);
    return { ...session, messages };
  });

  app.post("/sessions/:sessionId/messages", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    return createCouncilSkillResponse(productStore, getWorkspaceId(request), sessionId, request);
  });
}

function createCouncilSkillResponse(productStore: PlanBeeProductStore, workspaceId: string, sessionId: string, request: FastifyRequest): Record<string, unknown> {
  const body = request.body as { message?: string; skillId?: string };
  const skill = body.skillId ? productStore.skills.get(body.skillId) : undefined;
  const message = body.message?.trim() ?? "";
  ensureChatSession(productStore, workspaceId, sessionId, "decision-skill", "Decision Council", skill?.id);
  appendChatMessage(productStore, sessionId, "user", message, "text");
  if (!skill || !skill.enabled) {
    const response = {
      sessionId,
      skillId: body.skillId,
      role: "system",
      content: "未找到可用的 Council Skill。请先在 Settings 中新增或启用一个自定义 Skill。Council 不会直接修改 Todo。",
    };
    appendChatMessage(productStore, sessionId, "system", response.content, "text");
    return response;
  }

  const response = {
    sessionId,
    skillId: skill.id,
    role: "skill",
    content: buildSkillResponse(skill, message),
  };
  appendChatMessage(productStore, sessionId, "skill", response.content, "skill_response", { skillId: skill.id });
  return response;
}

function buildSkillResponse(skill: AdvisorSkill, message: string): string {
  const question = message || "未提供具体问题。";
  const bestFor = skill.bestFor.length > 0 ? skill.bestFor.join("、") : "用户自定义的决策问题";
  return [
    `我的判断：我会按「${skill.name}」这个自定义 Skill 来分析，但不会直接修改 Todo。`,
    "",
    "为什么：",
    `1. 你的问题是：${question}`,
    `2. 这个 Skill 适用于：${bestFor}。`,
    `3. 当前思考风格是：${skill.style}`,
    "",
    "你应该警惕：",
    "- 先区分事实、假设和偏好，避免把未验证判断直接转成行动。",
    "- 如果结论会影响 Todo，请回到 Agent 模块生成可确认的 ActionPlan。",
    "",
    "建议下一步：",
    "- 写下一个最小可验证结论。",
    "- 将明确需要执行的事项交给 Todo Manager，并在确认卡中复核后再写入 Todo。",
    "",
    `免责声明：${skill.disclaimer}`,
  ].join("\n");
}

function createChatSession(productStore: PlanBeeProductStore, workspaceId: string, mode: ChatSession["mode"], title: string, skillId?: string, id = createTimestampedId("council")): ChatSession {
  const now = new Date().toISOString();
  const session: ChatSession = { id, workspaceId, mode, title, skillId, createdAt: now, updatedAt: now };
  productStore.chatSessions.set(session.id, session);
  return session;
}

function ensureChatSession(productStore: PlanBeeProductStore, workspaceId: string, sessionId: string, mode: ChatSession["mode"], title: string, skillId?: string): ChatSession {
  const existing = productStore.chatSessions.get(sessionId);
  if (existing && existing.workspaceId === workspaceId) {
    if (skillId && existing.skillId !== skillId) productStore.chatSessions.set(sessionId, { ...existing, skillId, updatedAt: new Date().toISOString() });
    return productStore.chatSessions.get(sessionId) ?? existing;
  }
  return createChatSession(productStore, workspaceId, mode, title, skillId, sessionId);
}

function appendChatMessage(productStore: PlanBeeProductStore, sessionId: string, role: ChatMessage["role"], content: string, messageType: ChatMessage["messageType"], payload?: Record<string, unknown>): ChatMessage {
  const message: ChatMessage = { id: createTimestampedId("message"), sessionId, role, content, messageType, payload, createdAt: new Date().toISOString() };
  productStore.chatMessages.set(message.id, message);
  const session = productStore.chatSessions.get(sessionId);
  if (session) productStore.chatSessions.set(sessionId, { ...session, updatedAt: message.createdAt });
  return message;
}
