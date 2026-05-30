import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@planbee/db";
import type { AgentAction, AgentActionPlan, AgentActionPlanStatus, AdvisorSkill, ChatMessage, ChatRole, ChatSession, DuplicateMatch, MarkdownDocument, MarkdownDocumentSourceType, MessageType, TodoCreatedVia, TodoItem, TodoPriority, TodoStatus, AgentBehaviorConfig, PriorityConfig, TypeConfig } from "@planbee/shared";
import type { DedupeCandidateInput, DedupeOptions } from "../domain/dedupe.service";
import { buildTodoEmbeddingText, generateTodoEmbedding, toPgVectorLiteral } from "../domain/embedding.service";
import { createDefaultAgentBehavior, createDefaultCouncilSkills, createDefaultPriorities, createDefaultTypes } from "../modules/settings/settings-state";
import type { AgentRunEventRecord, AgentRunRecord, AgentToolCallRecord, AuditEventRecord, DedupeFeedbackRecord, IdempotencyKeyRecord, PlanBeeProductStore } from "./product-store";

const DEFAULT_DATABASE_URL = "postgresql://planbee:planbee@localhost:15432/planbee";

type PrismaWriter = Pick<PrismaClient, "$executeRawUnsafe" | "$queryRawUnsafe" | "advisorSkill" | "agentAction" | "agentActionPlan" | "agentBehaviorConfig" | "agentRun" | "agentRunEvent" | "agentToolCall" | "auditLog" | "chatMessage" | "chatSession" | "dedupeMatch" | "documentTodoLink" | "idempotencyKey" | "markdownDocument" | "priorityConfig" | "todoItem" | "typeConfig">;
type PersistKind = "todo" | "doc" | "actionPlan" | "chatSession" | "chatMessage" | "skill" | "priority" | "type" | "agentBehavior" | "auditLog" | "dedupeFeedback" | "agentRun" | "agentRunEvent" | "agentToolCall" | "idempotencyKey";

interface PrismaBackedStore extends PlanBeeProductStore {
  flush: () => Promise<void>;
  transaction: <T>(work: () => T | Promise<T>) => Promise<T>;
  close: () => Promise<void>;
}

export async function createPrismaProductStore(databaseUrl = requireDatabaseUrl()): Promise<PlanBeeProductStore> {
  const adapter = new PrismaPg(databaseUrl);
  const prisma = new PrismaClient({ adapter });
  await seedPrismaDefaults(prisma);
  const links = await prisma.documentTodoLink.findMany();
  const docLinks = groupLinks(links, "docId", "todoId");
  const todoLinks = groupLinks(links, "todoId", "docId");

  let activeWriter: PrismaWriter | undefined;
  const pendingWrites = new Set<Promise<unknown>>();
  const schedule = (write: Promise<unknown>) => {
    const tracked = write.finally(() => pendingWrites.delete(tracked));
    pendingWrites.add(tracked);
    tracked.catch(() => undefined);
  };
  const writer = () => activeWriter ?? prisma;

  const store: PrismaBackedStore = {
    todos: new PersistedMap((await prisma.todoItem.findMany()).map((row) => [row.id, mapTodoFromPrisma(row, todoLinks.get(row.id) ?? [])]), "todo", writer, schedule),
    docs: new PersistedMap((await prisma.markdownDocument.findMany()).map((row) => [row.id, mapDocFromPrisma(row, docLinks.get(row.id) ?? [])]), "doc", writer, schedule),
    actionPlans: new PersistedMap((await prisma.agentActionPlan.findMany({ include: { actions: true } })).map((row) => [row.id, mapActionPlanFromPrisma(row)]), "actionPlan", writer, schedule),
    chatSessions: new PersistedMap((await prisma.chatSession.findMany()).map((row) => [row.id, mapChatSessionFromPrisma(row)]), "chatSession", writer, schedule),
    chatMessages: new PersistedMap((await prisma.chatMessage.findMany()).map((row) => [row.id, mapChatMessageFromPrisma(row)]), "chatMessage", writer, schedule),
    skills: new PersistedMap((await prisma.advisorSkill.findMany()).map((row) => [row.id, mapSkillFromPrisma(row)]), "skill", writer, schedule),
    priorities: new PersistedMap((await prisma.priorityConfig.findMany()).map((row) => [row.code, mapPriorityFromPrisma(row)]), "priority", writer, schedule),
    types: new PersistedMap((await prisma.typeConfig.findMany()).map((row) => [row.id, mapTypeFromPrisma(row)]), "type", writer, schedule),
    agentBehavior: new PersistedMap((await prisma.agentBehaviorConfig.findMany()).map((row) => [row.workspaceId, mapAgentBehaviorFromPrisma(row)]), "agentBehavior", writer, schedule),
    auditLogs: new PersistedMap((await prisma.auditLog.findMany()).map((row) => [row.id, mapAuditFromPrisma(row)]), "auditLog", writer, schedule),
    dedupeFeedback: new PersistedMap((await prisma.dedupeMatch.findMany()).map((row) => [row.id, mapDedupeFeedbackFromPrisma(row)]), "dedupeFeedback", writer, schedule),
    agentRuns: new PersistedMap((await prisma.agentRun.findMany()).map((row) => [row.id, mapAgentRunFromPrisma(row)]), "agentRun", writer, schedule),
    agentRunEvents: new PersistedMap((await prisma.agentRunEvent.findMany()).map((row) => [row.id, mapAgentRunEventFromPrisma(row)]), "agentRunEvent", writer, schedule),
    agentToolCalls: new PersistedMap((await prisma.agentToolCall.findMany()).map((row) => [row.id, mapAgentToolCallFromPrisma(row)]), "agentToolCall", writer, schedule),
    idempotencyKeys: new PersistedMap((await prisma.idempotencyKey.findMany()).map((row) => [row.key, mapIdempotencyKeyFromPrisma(row)]), "idempotencyKey", writer, schedule),
    findSemanticTodoDuplicates: async (candidate, options) => findSemanticTodoDuplicates(prisma, store, candidate, options),
    flush: async () => {
      while (pendingWrites.size > 0) {
        await Promise.all(Array.from(pendingWrites));
      }
    },
    transaction: async (work) => prisma.$transaction(async (tx) => {
      activeWriter = tx;
      try {
        const result = await work();
        await store.flush();
        return result;
      } finally {
        activeWriter = undefined;
      }
    }),
    close: async () => prisma.$disconnect(),
  };

  return store;
}

class PersistedMap<TValue> extends Map<string, TValue> {
  constructor(
    entries: Array<[string, TValue]>,
    private readonly kind: PersistKind,
    private readonly writer: () => PrismaWriter,
    private readonly schedule: (write: Promise<unknown>) => void,
  ) {
    super();
    for (const [key, value] of entries) {
      super.set(key, value);
    }
  }

  override set(key: string, value: TValue): this {
    super.set(key, value);
    this.schedule(persistValue(this.writer(), this.kind, value));
    return this;
  }

  override delete(key: string): boolean {
    const deleted = super.delete(key);
    if (deleted) this.schedule(deleteValue(this.writer(), this.kind, key));
    return deleted;
  }

  override clear(): void {
    const keys = Array.from(this.keys());
    super.clear();
    for (const key of keys) this.schedule(deleteValue(this.writer(), this.kind, key));
  }
}

async function persistValue(writer: PrismaWriter, kind: PersistKind, value: unknown): Promise<void> {
  switch (kind) {
    case "todo":
      await upsertTodo(writer, value as TodoItem);
      return;
    case "doc":
      await upsertDoc(writer, value as MarkdownDocument);
      return;
    case "actionPlan":
      await upsertActionPlan(writer, value as AgentActionPlan);
      return;
    case "chatSession":
      await upsertChatSession(writer, value as ChatSession);
      return;
    case "chatMessage":
      await upsertChatMessage(writer, value as ChatMessage);
      return;
    case "skill":
      await upsertSkill(writer, value as AdvisorSkill);
      return;
    case "priority":
      await upsertPriority(writer, value as PriorityConfig);
      return;
    case "type":
      await upsertType(writer, value as TypeConfig);
      return;
    case "agentBehavior":
      await upsertAgentBehavior(writer, value as AgentBehaviorConfig);
      return;
    case "auditLog":
      await upsertAuditLog(writer, value as AuditEventRecord);
      return;
    case "dedupeFeedback":
      await upsertDedupeFeedback(writer, value as DedupeFeedbackRecord);
      return;
    case "agentRun":
      await upsertAgentRun(writer, value as AgentRunRecord);
      return;
    case "agentRunEvent":
      await upsertAgentRunEvent(writer, value as AgentRunEventRecord);
      return;
    case "agentToolCall":
      await upsertAgentToolCall(writer, value as AgentToolCallRecord);
      return;
    case "idempotencyKey":
      await upsertIdempotencyKey(writer, value as IdempotencyKeyRecord);
      return;
  }
}

async function deleteValue(writer: PrismaWriter, kind: PersistKind, id: string): Promise<void> {
  if (kind === "skill") await writer.advisorSkill.deleteMany({ where: { id } });
  if (kind === "priority") await writer.priorityConfig.deleteMany({ where: { code: id } });
  if (kind === "type") await writer.typeConfig.deleteMany({ where: { id } });
  if (kind === "agentBehavior") await writer.agentBehaviorConfig.deleteMany({ where: { workspaceId: id } });
  if (kind === "auditLog") await writer.auditLog.deleteMany({ where: { id } });
  if (kind === "dedupeFeedback") await writer.dedupeMatch.deleteMany({ where: { id } });
  if (kind === "agentRun") await writer.agentRun.deleteMany({ where: { id } });
  if (kind === "agentRunEvent") await writer.agentRunEvent.deleteMany({ where: { id } });
  if (kind === "agentToolCall") await writer.agentToolCall.deleteMany({ where: { id } });
  if (kind === "idempotencyKey") await writer.idempotencyKey.deleteMany({ where: { key: id } });
}

async function upsertTodo(writer: PrismaWriter, todo: TodoItem): Promise<void> {
  await writer.todoItem.upsert({
    where: { id: todo.id },
    create: {
      id: todo.id,
      workspaceId: todo.workspaceId,
      title: todo.title,
      description: todo.description,
      status: todo.status,
      priority: todo.priority,
      type: todo.type,
      category: todo.category,
      dueAt: toDate(todo.dueAt),
      links: toJsonArray(todo.links),
      sourceRawText: todo.sourceRawText,
      sourceSessionId: todo.sourceSessionId,
      sourceDocId: todo.sourceDocId,
      createdVia: todo.createdVia,
      createdAt: toDate(todo.createdAt) ?? new Date(),
      updatedAt: toDate(todo.updatedAt) ?? new Date(),
      completedAt: toDate(todo.completedAt),
      archivedAt: toDate(todo.archivedAt),
      deletedAt: toDate(todo.deletedAt),
    },
    update: {
      workspaceId: todo.workspaceId,
      title: todo.title,
      description: todo.description,
      status: todo.status,
      priority: todo.priority,
      type: todo.type,
      category: todo.category,
      dueAt: toDate(todo.dueAt),
      links: toJsonArray(todo.links),
      sourceRawText: todo.sourceRawText,
      sourceSessionId: todo.sourceSessionId,
      sourceDocId: todo.sourceDocId,
      createdVia: todo.createdVia,
      createdAt: toDate(todo.createdAt) ?? new Date(),
      updatedAt: toDate(todo.updatedAt) ?? new Date(),
      completedAt: toDate(todo.completedAt),
      archivedAt: toDate(todo.archivedAt),
      deletedAt: toDate(todo.deletedAt),
    },
  });
  await writer.documentTodoLink.deleteMany({ where: { todoId: todo.id } });
  if (todo.linkedDocIds.length > 0) {
    await writer.documentTodoLink.createMany({ data: todo.linkedDocIds.map((docId) => ({ workspaceId: todo.workspaceId, todoId: todo.id, docId })), skipDuplicates: true });
  }
  await tryPersistTodoEmbedding(writer, todo);
}

async function upsertDoc(writer: PrismaWriter, doc: MarkdownDocument): Promise<void> {
  await writer.markdownDocument.upsert({
    where: { id: doc.id },
    create: {
      id: doc.id,
      workspaceId: doc.workspaceId,
      title: doc.title,
      content: doc.content,
      sourceType: doc.sourceType,
      sourceSessionId: doc.sourceSessionId,
      tags: toJsonArray(doc.tags),
      createdAt: toDate(doc.createdAt) ?? new Date(),
      updatedAt: toDate(doc.updatedAt) ?? new Date(),
      deletedAt: toDate(doc.deletedAt),
    },
    update: {
      workspaceId: doc.workspaceId,
      title: doc.title,
      content: doc.content,
      sourceType: doc.sourceType,
      sourceSessionId: doc.sourceSessionId,
      tags: toJsonArray(doc.tags),
      createdAt: toDate(doc.createdAt) ?? new Date(),
      updatedAt: toDate(doc.updatedAt) ?? new Date(),
      deletedAt: toDate(doc.deletedAt),
    },
  });
  await writer.documentTodoLink.deleteMany({ where: { docId: doc.id } });
  if (doc.linkedTodoIds.length > 0) {
    await writer.documentTodoLink.createMany({ data: doc.linkedTodoIds.map((todoId) => ({ workspaceId: doc.workspaceId, docId: doc.id, todoId })), skipDuplicates: true });
  }
}

async function upsertActionPlan(writer: PrismaWriter, plan: AgentActionPlan): Promise<void> {
  await writer.agentActionPlan.upsert({
    where: { id: plan.id },
    create: {
      id: plan.id,
      workspaceId: plan.workspaceId,
      sessionId: plan.sessionId,
      agentRunId: plan.agentRunId,
      userMessageId: plan.userMessageId,
      userMessage: plan.userMessage,
      understanding: plan.understanding,
      summary: plan.summary,
      status: plan.status,
      riskLevel: plan.riskLevel,
      requiresConfirmation: plan.requiresConfirmation,
      createdAt: toDate(plan.createdAt) ?? new Date(),
      confirmedAt: toDate(plan.confirmedAt),
      executedAt: toDate(plan.executedAt),
      expiresAt: toDate(plan.expiresAt),
    },
    update: {
      workspaceId: plan.workspaceId,
      sessionId: plan.sessionId,
      agentRunId: plan.agentRunId,
      userMessageId: plan.userMessageId,
      userMessage: plan.userMessage,
      understanding: plan.understanding,
      summary: plan.summary,
      status: plan.status,
      riskLevel: plan.riskLevel,
      requiresConfirmation: plan.requiresConfirmation,
      createdAt: toDate(plan.createdAt) ?? new Date(),
      confirmedAt: toDate(plan.confirmedAt),
      executedAt: toDate(plan.executedAt),
      expiresAt: toDate(plan.expiresAt),
    },
  });
  await writer.agentAction.deleteMany({ where: { actionPlanId: plan.id } });
  if (plan.actions.length > 0) {
    await writer.agentAction.createMany({ data: plan.actions.map((action) => mapActionToPrisma(plan, action)) });
  }
}

async function upsertChatSession(writer: PrismaWriter, session: ChatSession): Promise<void> {
  await writer.chatSession.upsert({
    where: { id: session.id },
    create: { id: session.id, workspaceId: session.workspaceId, mode: session.mode, title: session.title, skillId: session.skillId, createdAt: toDate(session.createdAt) ?? new Date(), updatedAt: toDate(session.updatedAt) ?? new Date() },
    update: { workspaceId: session.workspaceId, mode: session.mode, title: session.title, skillId: session.skillId, createdAt: toDate(session.createdAt) ?? new Date(), updatedAt: toDate(session.updatedAt) ?? new Date() },
  });
}

async function upsertChatMessage(writer: PrismaWriter, message: ChatMessage): Promise<void> {
  const session = await writer.chatSession.findUnique({ where: { id: message.sessionId } });
  const workspaceId = session?.workspaceId ?? "default";
  await writer.chatMessage.upsert({
    where: { id: message.id },
    create: { id: message.id, workspaceId, sessionId: message.sessionId, role: message.role, content: message.content, messageType: message.messageType, payload: toJsonObject(message.payload), agentRunId: message.agentRunId, createdAt: toDate(message.createdAt) ?? new Date() },
    update: { workspaceId, sessionId: message.sessionId, role: message.role, content: message.content, messageType: message.messageType, payload: toJsonObject(message.payload), agentRunId: message.agentRunId, createdAt: toDate(message.createdAt) ?? new Date() },
  });
}

async function upsertSkill(writer: PrismaWriter, skill: AdvisorSkill): Promise<void> {
  await writer.advisorSkill.upsert({
    where: { id: skill.id },
    create: { id: skill.id, name: skill.name, shortName: skill.shortName, description: skill.description, bestFor: toJsonArray(skill.bestFor), style: skill.style, disclaimer: skill.disclaimer, enabled: skill.enabled },
    update: { name: skill.name, shortName: skill.shortName, description: skill.description, bestFor: toJsonArray(skill.bestFor), style: skill.style, disclaimer: skill.disclaimer, enabled: skill.enabled },
  });
}

async function upsertPriority(writer: PrismaWriter, priority: PriorityConfig): Promise<void> {
  await writer.priorityConfig.upsert({
    where: { code: priority.code },
    create: { code: priority.code, name: priority.name, rank: priority.rank, isDefault: priority.isDefault ?? false },
    update: { name: priority.name, rank: priority.rank, isDefault: priority.isDefault ?? false },
  });
}

async function upsertType(writer: PrismaWriter, type: TypeConfig): Promise<void> {
  await writer.typeConfig.upsert({
    where: { id: type.id },
    create: { id: type.id, name: type.name, sortOrder: type.sortOrder, description: type.description },
    update: { name: type.name, sortOrder: type.sortOrder, description: type.description },
  });
}

async function upsertAgentBehavior(writer: PrismaWriter, behavior: AgentBehaviorConfig): Promise<void> {
  await writer.agentBehaviorConfig.upsert({
    where: { id: behavior.id },
    create: { id: behavior.id, workspaceId: behavior.workspaceId, dedupeThreshold: behavior.dedupeThreshold, writeConfirmationRequired: true, deleteSecondConfirm: behavior.deleteSecondConfirm },
    update: { workspaceId: behavior.workspaceId, dedupeThreshold: behavior.dedupeThreshold, writeConfirmationRequired: true, deleteSecondConfirm: behavior.deleteSecondConfirm },
  });
}

async function upsertAuditLog(writer: PrismaWriter, event: AuditEventRecord): Promise<void> {
  await writer.auditLog.upsert({
    where: { id: event.id },
    create: { id: event.id, workspaceId: event.workspaceId, eventType: event.eventType, targetType: event.targetType, targetId: event.targetId, payload: toJsonObject({ actorType: event.actorType, ...(event.payload ?? {}) }), createdAt: toDate(event.createdAt) ?? new Date() },
    update: { workspaceId: event.workspaceId, eventType: event.eventType, targetType: event.targetType, targetId: event.targetId, payload: toJsonObject({ actorType: event.actorType, ...(event.payload ?? {}) }), createdAt: toDate(event.createdAt) ?? new Date() },
  });
}

async function upsertDedupeFeedback(writer: PrismaWriter, record: DedupeFeedbackRecord): Promise<void> {
  await writer.dedupeMatch.upsert({
    where: { id: record.id },
    create: {
      id: record.id,
      workspaceId: record.workspaceId,
      candidateHash: record.candidateHash,
      candidatePayload: toJsonObject(record.candidatePayload),
      existingTodoId: record.existingTodoId,
      similarity: record.similarity === undefined ? undefined : new Prisma.Decimal(record.similarity),
      reason: record.reason,
      matchedFields: toJsonArray(record.matchedFields),
      suggestedAction: record.suggestedAction,
      userDecision: record.userDecision,
      actionPlanId: record.actionPlanId,
      createdAt: toDate(record.createdAt) ?? new Date(),
      decidedAt: toDate(record.decidedAt),
    },
    update: {
      workspaceId: record.workspaceId,
      candidateHash: record.candidateHash,
      candidatePayload: toJsonObject(record.candidatePayload),
      existingTodoId: record.existingTodoId,
      similarity: record.similarity === undefined ? undefined : new Prisma.Decimal(record.similarity),
      reason: record.reason,
      matchedFields: toJsonArray(record.matchedFields),
      suggestedAction: record.suggestedAction,
      userDecision: record.userDecision,
      actionPlanId: record.actionPlanId,
      createdAt: toDate(record.createdAt) ?? new Date(),
      decidedAt: toDate(record.decidedAt),
    },
  });
}

async function upsertAgentRun(writer: PrismaWriter, run: AgentRunRecord): Promise<void> {
  await writer.agentRun.upsert({
    where: { id: run.id },
    create: {
      id: run.id,
      workspaceId: run.workspaceId,
      sessionId: run.sessionId,
      beeloopRunId: run.beeloopRunId,
      agentId: run.agentId,
      mode: run.mode,
      status: run.status,
      actorUserId: run.actorUserId,
      input: toJsonObject(run.input),
      context: toJsonObject(run.context),
      error: run.error,
      startedAt: toDate(run.startedAt),
      completedAt: toDate(run.completedAt),
      createdAt: toDate(run.createdAt) ?? new Date(),
    },
    update: {
      workspaceId: run.workspaceId,
      sessionId: run.sessionId,
      beeloopRunId: run.beeloopRunId,
      agentId: run.agentId,
      mode: run.mode,
      status: run.status,
      actorUserId: run.actorUserId,
      input: toJsonObject(run.input),
      context: toJsonObject(run.context),
      error: run.error,
      startedAt: toDate(run.startedAt),
      completedAt: toDate(run.completedAt),
      createdAt: toDate(run.createdAt) ?? new Date(),
    },
  });
}

async function upsertAgentRunEvent(writer: PrismaWriter, event: AgentRunEventRecord): Promise<void> {
  await writer.agentRunEvent.upsert({
    where: { id: event.id },
    create: { id: event.id, workspaceId: event.workspaceId, agentRunId: event.agentRunId, eventType: event.eventType, payload: toJsonObject(event.payload), createdAt: toDate(event.createdAt) ?? new Date() },
    update: { workspaceId: event.workspaceId, agentRunId: event.agentRunId, eventType: event.eventType, payload: toJsonObject(event.payload), createdAt: toDate(event.createdAt) ?? new Date() },
  });
}

async function upsertAgentToolCall(writer: PrismaWriter, call: AgentToolCallRecord): Promise<void> {
  await writer.agentToolCall.upsert({
    where: { id: call.id },
    create: {
      id: call.id,
      workspaceId: call.workspaceId,
      agentRunId: call.agentRunId,
      toolName: call.toolName,
      input: toJsonObject(call.input),
      output: toJsonObject(call.output),
      status: call.status,
      deniedReason: call.deniedReason,
      idempotencyKey: call.idempotencyKey,
      startedAt: toDate(call.startedAt),
      completedAt: toDate(call.completedAt),
      createdAt: toDate(call.createdAt) ?? new Date(),
    },
    update: {
      workspaceId: call.workspaceId,
      agentRunId: call.agentRunId,
      toolName: call.toolName,
      input: toJsonObject(call.input),
      output: toJsonObject(call.output),
      status: call.status,
      deniedReason: call.deniedReason,
      idempotencyKey: call.idempotencyKey,
      startedAt: toDate(call.startedAt),
      completedAt: toDate(call.completedAt),
      createdAt: toDate(call.createdAt) ?? new Date(),
    },
  });
}

async function upsertIdempotencyKey(writer: PrismaWriter, record: IdempotencyKeyRecord): Promise<void> {
  await writer.idempotencyKey.upsert({
    where: { key: record.key },
    create: {
      key: record.key,
      workspaceId: record.workspaceId,
      status: record.status,
      agentRunId: record.agentRunId,
      toolCallId: record.toolCallId,
      actionPlanId: record.actionPlanId,
      response: toJsonObject(record.response),
      createdAt: toDate(record.createdAt) ?? new Date(),
      completedAt: toDate(record.completedAt),
      expiresAt: toDate(record.expiresAt),
    },
    update: {
      workspaceId: record.workspaceId,
      status: record.status,
      agentRunId: record.agentRunId,
      toolCallId: record.toolCallId,
      actionPlanId: record.actionPlanId,
      response: toJsonObject(record.response),
      createdAt: toDate(record.createdAt) ?? new Date(),
      completedAt: toDate(record.completedAt),
      expiresAt: toDate(record.expiresAt),
    },
  });
}

async function tryPersistTodoEmbedding(writer: PrismaWriter, todo: TodoItem): Promise<void> {
  const embeddingText = buildTodoEmbeddingText(todo).trim();
  if (!embeddingText) {
    await writer.$executeRawUnsafe('UPDATE "TodoItem" SET "embedding" = NULL WHERE "id" = $1', todo.id);
    return;
  }

  const vectorLiteral = toPgVectorLiteral(generateTodoEmbedding(todo));
  await writer.$executeRawUnsafe('UPDATE "TodoItem" SET "embedding" = $1::vector WHERE "id" = $2', vectorLiteral, todo.id);
}

interface SemanticDuplicateRow {
  id: string;
  title: string;
  similarity: number | string | Prisma.Decimal;
}

async function findSemanticTodoDuplicates(writer: PrismaWriter, store: PlanBeeProductStore, candidate: DedupeCandidateInput, options: DedupeOptions = {}): Promise<DuplicateMatch[]> {
  const embeddingText = buildTodoEmbeddingText(candidate).trim();
  if (!embeddingText) return [];

  const threshold = clampSemanticThreshold(options.threshold ?? 0.82);
  const vectorLiteral = toPgVectorLiteral(generateTodoEmbedding(candidate));
  const rows = await writer.$queryRawUnsafe<SemanticDuplicateRow[]>(
    `SELECT "id", "title", 1 - ("embedding" <=> $1::vector) AS "similarity"
     FROM "TodoItem"
     WHERE ($2::text IS NULL OR "workspaceId" = $2)
       AND "deletedAt" IS NULL
       AND ($3::boolean OR "status" <> 'archived')
       AND "embedding" IS NOT NULL
       AND 1 - ("embedding" <=> $1::vector) >= $4
     ORDER BY "embedding" <=> $1::vector ASC
     LIMIT 5`,
    vectorLiteral,
    options.workspaceId ?? null,
    options.includeArchived ?? false,
    threshold,
  );

  return rows.map((row) => {
    const similarity = roundSemanticSimilarity(Number(row.similarity));
    const cachedTodo = store.todos.get(row.id);
    return {
      existingTodoId: row.id,
      existingTitle: cachedTodo?.title ?? row.title,
      similarity,
      reason: similarity >= 0.96 ? "pgvector 语义向量高度一致，需用户确认是否重复。" : "pgvector 语义向量相似，建议人工确认是否重复。",
      matchedFields: ["semantic_embedding"],
      suggestedAction: "ask_user" as const,
    };
  });
}

function clampSemanticThreshold(value: number): number {
  if (!Number.isFinite(value)) return 0.82;
  return Math.min(0.99, Math.max(0.1, value));
}

function roundSemanticSimilarity(value: number): number {
  return Math.round(value * 100) / 100;
}

function mapTodoFromPrisma(row: Prisma.TodoItemGetPayload<object>, linkedDocIds: string[]): TodoItem {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    title: row.title,
    description: row.description ?? undefined,
    status: toTodoStatus(row.status),
    priority: toTodoPriority(row.priority),
    type: row.type,
    category: row.category ?? undefined,
    dueAt: toIso(row.dueAt),
    links: toLinks(row.links),
    sourceRawText: row.sourceRawText ?? undefined,
    sourceSessionId: row.sourceSessionId ?? undefined,
    sourceDocId: row.sourceDocId ?? undefined,
    createdVia: toCreatedVia(row.createdVia),
    linkedDocIds,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    completedAt: toIso(row.completedAt),
    archivedAt: toIso(row.archivedAt),
    deletedAt: toIso(row.deletedAt),
  };
}

function mapDocFromPrisma(row: Prisma.MarkdownDocumentGetPayload<object>, linkedTodoIds: string[]): MarkdownDocument {
  return { id: row.id, workspaceId: row.workspaceId, title: row.title, content: row.content, sourceType: toDocSourceType(row.sourceType), sourceSessionId: row.sourceSessionId ?? undefined, linkedTodoIds, tags: toStringArray(row.tags), createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), deletedAt: toIso(row.deletedAt) };
}

function mapActionPlanFromPrisma(row: Prisma.AgentActionPlanGetPayload<{ include: { actions: true } }>): AgentActionPlan {
  return { id: row.id, workspaceId: row.workspaceId, sessionId: row.sessionId ?? undefined, agentRunId: row.agentRunId ?? undefined, userMessageId: row.userMessageId ?? undefined, userMessage: row.userMessage, understanding: row.understanding, summary: row.summary, riskLevel: toRiskLevel(row.riskLevel), status: toActionPlanStatus(row.status), requiresConfirmation: row.requiresConfirmation, actions: row.actions.map(mapActionFromPrisma), createdAt: row.createdAt.toISOString(), confirmedAt: toIso(row.confirmedAt), executedAt: toIso(row.executedAt), expiresAt: toIso(row.expiresAt) };
}

function mapActionFromPrisma(row: Prisma.AgentActionGetPayload<object>): AgentAction {
  return { id: row.id, type: toActionType(row.actionType), targetId: row.targetId ?? undefined, previewText: row.previewText, payload: toRecord(row.payload), status: toActionStatus(row.status), result: toOptionalRecord(row.result), error: row.error ?? undefined, idempotencyKey: row.idempotencyKey ?? undefined, executedAt: toIso(row.executedAt) };
}

function mapActionToPrisma(plan: AgentActionPlan, action: AgentAction): Prisma.AgentActionCreateManyInput {
  return { id: action.id ?? `${plan.id}_${action.type}`, workspaceId: plan.workspaceId, actionPlanId: plan.id, actionType: action.type, targetId: action.targetId, payload: toJsonObject(action.payload), previewText: action.previewText, status: action.status ?? "pending", result: toJsonObject(action.result), error: action.error, idempotencyKey: action.idempotencyKey, createdAt: toDate(plan.createdAt) ?? new Date(), executedAt: toDate(action.executedAt) };
}

function mapChatSessionFromPrisma(row: Prisma.ChatSessionGetPayload<object>): ChatSession {
  return { id: row.id, workspaceId: row.workspaceId, mode: row.mode as ChatSession["mode"], title: row.title, skillId: row.skillId ?? undefined, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

function mapChatMessageFromPrisma(row: Prisma.ChatMessageGetPayload<object>): ChatMessage {
  return { id: row.id, sessionId: row.sessionId, role: toChatRole(row.role), content: row.content, messageType: toMessageType(row.messageType), payload: toOptionalRecord(row.payload), agentRunId: row.agentRunId ?? undefined, createdAt: row.createdAt.toISOString() };
}

function mapSkillFromPrisma(row: Prisma.AdvisorSkillGetPayload<object>): AdvisorSkill {
  return { id: row.id, name: row.name, shortName: row.shortName, description: row.description, bestFor: toStringArray(row.bestFor), style: row.style, disclaimer: row.disclaimer, enabled: row.enabled };
}

function mapPriorityFromPrisma(row: Prisma.PriorityConfigGetPayload<object>): PriorityConfig {
  return { code: toTodoPriority(row.code), name: row.name, rank: row.rank, isDefault: row.isDefault };
}

function mapTypeFromPrisma(row: Prisma.TypeConfigGetPayload<object>): TypeConfig {
  return { id: row.id, name: row.name, sortOrder: row.sortOrder, description: row.description ?? undefined };
}

function mapAgentBehaviorFromPrisma(row: Prisma.AgentBehaviorConfigGetPayload<object>): AgentBehaviorConfig {
  return { id: row.id, workspaceId: row.workspaceId, dedupeThreshold: Number(row.dedupeThreshold), writeConfirmationRequired: true, deleteSecondConfirm: row.deleteSecondConfirm };
}

function mapAuditFromPrisma(row: Prisma.AuditLogGetPayload<object>): AuditEventRecord {
  const payload = toOptionalRecord(row.payload);
  const actorType = payload?.actorType === "agent" || payload?.actorType === "service" || payload?.actorType === "user" ? payload.actorType : "service";
  return { id: row.id, workspaceId: row.workspaceId, actorType, eventType: row.eventType, targetType: row.targetType ?? undefined, targetId: row.targetId ?? undefined, payload, createdAt: row.createdAt.toISOString() };
}

function mapDedupeFeedbackFromPrisma(row: Prisma.DedupeMatchGetPayload<object>): DedupeFeedbackRecord {
  return { id: row.id, workspaceId: row.workspaceId, candidateHash: row.candidateHash, candidatePayload: toRecord(row.candidatePayload), existingTodoId: row.existingTodoId ?? undefined, similarity: row.similarity ? Number(row.similarity) : undefined, reason: row.reason ?? undefined, matchedFields: toStringArray(row.matchedFields), suggestedAction: toSuggestedAction(row.suggestedAction), userDecision: toUserDecision(row.userDecision), actionPlanId: row.actionPlanId ?? undefined, createdAt: row.createdAt.toISOString(), decidedAt: toIso(row.decidedAt) };
}

function mapAgentRunFromPrisma(row: Prisma.AgentRunGetPayload<object>): AgentRunRecord {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    sessionId: row.sessionId,
    agentId: row.agentId,
    mode: row.mode,
    status: toAgentRunStatus(row.status),
    actorUserId: row.actorUserId,
    beeloopRunId: row.beeloopRunId ?? row.harnessRunId ?? undefined,
    input: toRecord(row.input),
    context: toOptionalRecord(row.context),
    error: row.error ?? undefined,
    startedAt: toIso(row.startedAt),
    completedAt: toIso(row.completedAt),
    createdAt: row.createdAt.toISOString(),
  };
}

function mapAgentRunEventFromPrisma(row: Prisma.AgentRunEventGetPayload<object>): AgentRunEventRecord {
  return { id: row.id, workspaceId: row.workspaceId, agentRunId: row.agentRunId, eventType: row.eventType, payload: toRecord(row.payload), createdAt: row.createdAt.toISOString() };
}

function mapAgentToolCallFromPrisma(row: Prisma.AgentToolCallGetPayload<object>): AgentToolCallRecord {
  return { id: row.id, workspaceId: row.workspaceId, agentRunId: row.agentRunId, toolName: row.toolName, input: toRecord(row.input), output: toOptionalRecord(row.output), status: toAgentToolCallStatus(row.status), deniedReason: row.deniedReason ?? undefined, idempotencyKey: row.idempotencyKey, startedAt: toIso(row.startedAt), completedAt: toIso(row.completedAt), createdAt: row.createdAt.toISOString() };
}

function mapIdempotencyKeyFromPrisma(row: Prisma.IdempotencyKeyGetPayload<object>): IdempotencyKeyRecord {
  return { key: row.key, workspaceId: row.workspaceId, status: toIdempotencyStatus(row.status), agentRunId: row.agentRunId ?? undefined, toolCallId: row.toolCallId ?? undefined, actionPlanId: row.actionPlanId ?? undefined, response: toOptionalRecord(row.response), createdAt: row.createdAt.toISOString(), completedAt: toIso(row.completedAt), expiresAt: toIso(row.expiresAt) };
}

async function seedPrismaDefaults(prisma: PrismaClient): Promise<void> {
  if (await prisma.todoItem.count() === 0 && await prisma.advisorSkill.count() === 0) {
    for (const todo of createDefaultSeedTodos()) await upsertTodo(prisma, todo);
    for (const skill of createDefaultCouncilSkills()) await upsertSkill(prisma, skill);
  }
  if (await prisma.priorityConfig.count() === 0) for (const priority of createDefaultPriorities()) await upsertPriority(prisma, priority);
  if (await prisma.typeConfig.count() === 0) for (const type of createDefaultTypes()) await upsertType(prisma, type);
  if (await prisma.agentBehaviorConfig.count() === 0) await upsertAgentBehavior(prisma, createDefaultAgentBehavior("default"));
}

function groupLinks<TFrom extends "docId" | "todoId", TTo extends "docId" | "todoId">(links: Array<{ docId: string; todoId: string }>, from: TFrom, to: TTo): Map<string, string[]> {
  const grouped = new Map<string, string[]>();
  for (const link of links) grouped.set(link[from], [...(grouped.get(link[from]) ?? []), link[to]]);
  return grouped;
}

function requireDatabaseUrl(): string {
  return process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
}

function createDefaultSeedTodos(): TodoItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: "todo_seed_1",
      workspaceId: "default",
      title: "完成 PlanBee v0.2 框架搭建",
      description: "建立 Todos、Agent、Council、Docs 与 Settings 的后端边界。",
      status: "active",
      priority: "P1",
      type: "开发",
      createdVia: "manual",
      linkedDocIds: [],
      links: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function toDate(value: string | undefined): Date | null {
  return value ? new Date(value) : null;
}

function toIso(value: Date | null): string | undefined {
  return value ? value.toISOString() : undefined;
}

function toJsonArray(value: unknown[]): Prisma.InputJsonArray {
  return value.map((item) => toJsonValue(item));
}

function toJsonObject(value: Record<string, unknown> | undefined): Prisma.InputJsonObject | typeof Prisma.JsonNull {
  if (!value) return Prisma.JsonNull;
  return Object.fromEntries(Object.entries(value).flatMap(([key, entry]) => entry === undefined ? [] : [[key, toJsonValue(entry)]]));
}

function toJsonValue(value: unknown): Prisma.InputJsonValue | null {
  if (value === null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.map((item) => toJsonValue(item));
  if (typeof value === "object") return Object.fromEntries(Object.entries(value).flatMap(([key, entry]) => entry === undefined ? [] : [[key, toJsonValue(entry)]]));
  return String(value);
}

function toLinks(value: Prisma.JsonValue): TodoItem["links"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const title = item.title;
    const url = item.url;
    return typeof title === "string" && typeof url === "string" ? [{ title, url }] : [];
  });
}

function toStringArray(value: Prisma.JsonValue): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function toRecord(value: Prisma.JsonValue): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function toOptionalRecord(value: Prisma.JsonValue | null): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value;
}

function toTodoStatus(value: string): TodoStatus {
  return value === "active" || value === "in_progress" || value === "waiting" || value === "done" || value === "archived" ? value : "active";
}

function toTodoPriority(value: string): TodoPriority {
  return value === "P1" || value === "P2" || value === "P3" || value === "P4" ? value : "P3";
}

function toCreatedVia(value: string): TodoCreatedVia {
  return value === "manual" || value === "agent" || value === "import" || value === "api" ? value : "manual";
}

function toDocSourceType(value: string): MarkdownDocumentSourceType {
  return value === "agent_chat" || value === "decision_council" || value === "manual" || value === "idea_note" ? value : "manual";
}

function toActionPlanStatus(value: string): AgentActionPlanStatus {
  return value === "pending_confirmation" || value === "confirmed" || value === "executing" || value === "executed" || value === "cancelled" || value === "expired" || value === "failed" ? value : "pending_confirmation";
}

function toActionStatus(value: string): AgentAction["status"] {
  return value === "pending" || value === "executed" || value === "failed" ? value : "pending";
}

function toRiskLevel(value: string): AgentActionPlan["riskLevel"] {
  return value === "low" || value === "medium" || value === "high" ? value : "low";
}

function toActionType(value: string): AgentAction["type"] {
  if (value === "create_todo" || value === "update_todo" || value === "complete_todo" || value === "archive_todo" || value === "delete_todo" || value === "merge_todos" || value === "link_doc" || value === "unlink_doc" || value === "create_doc" || value === "update_doc") return value;
  return "create_todo";
}

function toChatRole(value: string): ChatRole {
  return value === "user" || value === "agent" || value === "skill" || value === "system" ? value : "system";
}

function toMessageType(value: string): MessageType {
  return value === "text" || value === "understanding" || value === "correction" || value === "clarification" || value === "candidate" || value === "duplicate" || value === "confirmation" || value === "execution_result" || value === "doc_preview" || value === "skill_response" ? value : "text";
}

function toSuggestedAction(value: string): DedupeFeedbackRecord["suggestedAction"] {
  return value === "skip" || value === "merge" || value === "create_new" || value === "ask_user" ? value : "ask_user";
}

function toUserDecision(value: string | null): DedupeFeedbackRecord["userDecision"] | undefined {
  return value === "skip" || value === "create_new" || value === "edit" ? value : undefined;
}

function toAgentRunStatus(value: string): AgentRunRecord["status"] {
  return value === "queued" || value === "running" || value === "completed" || value === "failed" || value === "cancelled" ? value : "queued";
}

function toAgentToolCallStatus(value: string): AgentToolCallRecord["status"] {
  return value === "started" || value === "completed" || value === "denied" || value === "failed" ? value : "started";
}

function toIdempotencyStatus(value: string): IdempotencyKeyRecord["status"] {
  return value === "claimed" || value === "completed" || value === "failed" ? value : "claimed";
}
