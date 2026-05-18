import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem, AgentBehaviorConfig, PriorityConfig, TypeConfig } from "@planbee/shared";
import type { PlanBeeProductStore } from "./product-store";
import { createInMemoryProductStore } from "./in-memory-product-store";

interface ProductStoreSnapshot {
  todos: TodoItem[];
  docs: MarkdownDocument[];
  actionPlans: AgentActionPlan[];
  chatSessions: ChatSession[];
  chatMessages: ChatMessage[];
  skills: AdvisorSkill[];
  priorities: PriorityConfig[];
  types: TypeConfig[];
  agentBehavior: AgentBehaviorConfig[];
}

type SnapshotKey = keyof ProductStoreSnapshot;

export function createFileBackedProductStore(filePath = defaultStorePath()): PlanBeeProductStore {
  const resolvedPath = resolve(filePath);
  const fileExists = existsSync(resolvedPath);
  const snapshot = fileExists ? readSnapshot(resolvedPath) : snapshotFromStore(createInMemoryProductStore());
  let store: PlanBeeProductStore;
  const save = () => writeSnapshot(resolvedPath, snapshotFromStore(store));

  store = {
    todos: new PersistedMap(snapshot.todos.map((item) => [item.id, item]), save),
    docs: new PersistedMap(snapshot.docs.map((item) => [item.id, item]), save),
    actionPlans: new PersistedMap(snapshot.actionPlans.map((item) => [item.id, item]), save),
    chatSessions: new PersistedMap(snapshot.chatSessions.map((item) => [item.id, item]), save),
    chatMessages: new PersistedMap(snapshot.chatMessages.map((item) => [item.id, item]), save),
    skills: new PersistedMap(snapshot.skills.map((item) => [item.id, item]), save),
    priorities: new PersistedMap(snapshot.priorities.map((item) => [item.code, item]), save),
    types: new PersistedMap(snapshot.types.map((item) => [item.id, item]), save),
    agentBehavior: new PersistedMap(snapshot.agentBehavior.map((item) => [item.workspaceId, item]), save),
  };

  if (!fileExists) save();
  return store;
}

class PersistedMap<TValue> extends Map<string, TValue> {
  private readonly onChange: () => void;

  constructor(entries: Array<[string, TValue]>, onChange: () => void) {
    super();
    this.onChange = onChange;
    for (const [key, value] of entries) {
      super.set(key, value);
    }
  }

  override set(key: string, value: TValue): this {
    super.set(key, value);
    this.onChange();
    return this;
  }

  override delete(key: string): boolean {
    const deleted = super.delete(key);
    if (deleted) this.onChange();
    return deleted;
  }

  override clear(): void {
    if (this.size === 0) return;
    super.clear();
    this.onChange();
  }
}

function defaultStorePath(): string {
  return process.env.PLANBEE_DATA_FILE ?? resolve(process.cwd(), ".planbee-data", "product-store.json");
}

function readSnapshot(filePath: string): ProductStoreSnapshot {
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as Partial<ProductStoreSnapshot>;
  return {
    todos: readArray(parsed, "todos"),
    docs: readArray(parsed, "docs"),
    actionPlans: readArray(parsed, "actionPlans"),
    chatSessions: readArray(parsed, "chatSessions"),
    chatMessages: readArray(parsed, "chatMessages"),
    skills: readArray(parsed, "skills"),
    priorities: readArray(parsed, "priorities"),
    types: readArray(parsed, "types"),
    agentBehavior: readArray(parsed, "agentBehavior"),
  };
}

function writeSnapshot(filePath: string, snapshot: ProductStoreSnapshot): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp`;
  writeFileSync(tempPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  renameSync(tempPath, filePath);
}

function snapshotFromStore(store: PlanBeeProductStore): ProductStoreSnapshot {
  return {
    todos: Array.from(store.todos.values()),
    docs: Array.from(store.docs.values()),
    actionPlans: Array.from(store.actionPlans.values()),
    chatSessions: Array.from(store.chatSessions.values()),
    chatMessages: Array.from(store.chatMessages.values()),
    skills: Array.from(store.skills.values()),
    priorities: Array.from(store.priorities.values()),
    types: Array.from(store.types.values()),
    agentBehavior: Array.from(store.agentBehavior.values()),
  };
}

function readArray<T extends SnapshotKey>(snapshot: Partial<ProductStoreSnapshot>, key: T): ProductStoreSnapshot[T] {
  const value = snapshot[key];
  return Array.isArray(value) ? value as ProductStoreSnapshot[T] : [] as ProductStoreSnapshot[T];
}
