import { randomUUID } from "node:crypto";

export function createActionId(): string {
  return `action_${randomUUID()}`;
}

export function createDocId(): string {
  return `doc_${randomUUID()}`;
}

export function createPlanId(): string {
  return `plan_${randomUUID()}`;
}

export function createTodoId(): string {
  return `todo_${randomUUID()}`;
}

export function createTimestampedId(prefix: string): string {
  return `${prefix}_${Date.now()}_${randomUUID().slice(0, 8)}`;
}
