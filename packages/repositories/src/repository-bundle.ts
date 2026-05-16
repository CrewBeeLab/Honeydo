import type { ActionPlanRepository } from "./interfaces/action-plan.repository";
import type { AgentRunRepository } from "./interfaces/agent-run.repository";
import type { AuditRepository } from "./interfaces/audit.repository";
import type { ChatRepository } from "./interfaces/chat.repository";
import type { DedupeRepository } from "./interfaces/dedupe.repository";
import type { DocRepository } from "./interfaces/doc.repository";
import type { IdempotencyRepository } from "./interfaces/idempotency.repository";
import type { SettingsRepository } from "./interfaces/settings.repository";
import type { TodoRepository } from "./interfaces/todo.repository";

export type RepositoryBundleKind = "prisma" | "in-memory-test-fixture";

export interface RepositoryBundle {
  kind: RepositoryBundleKind;
  todos: TodoRepository;
  docs: DocRepository;
  chat: ChatRepository;
  actionPlans: ActionPlanRepository;
  agentRuns: AgentRunRepository;
  dedupe: DedupeRepository;
  settings: SettingsRepository;
  audit: AuditRepository;
  idempotency: IdempotencyRepository;
}
