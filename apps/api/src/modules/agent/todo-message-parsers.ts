import type { TodoPriority } from "@honeydo/shared";

export function extractTodoPriority(normalized: string): TodoPriority | undefined {
  const priorityMatch = normalized.match(/p([1-4])/i);
  if (priorityMatch) return `P${priorityMatch[1]}` as TodoPriority;
  if (/最高优先级|高优先级|紧急/.test(normalized)) return "P1";
  return undefined;
}

export function extractTodoDueDate(text: string): string | undefined {
  const normalized = text.toLowerCase();
  const isoDate = normalized.match(/\b(20\d{2}-\d{1,2}-\d{1,2})\b/);
  if (isoDate) return toIsoDate(isoDate[1]);
  const today = new Date();
  if (/后天/.test(normalized)) return addDays(today, 2);
  if (/明天|tomorrow/.test(normalized)) return addDays(today, 1);
  if (/今天|today/.test(normalized)) return addDays(today, 0);
  const weekdayMatch = normalized.match(/(?:周|星期)([一二三四五六日天])/);
  if (weekdayMatch) return nextWeekday(today, weekdayToIndex(weekdayMatch[1]));
  return undefined;
}

function toIsoDate(value: string): string | undefined {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): string {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

function nextWeekday(date: Date, targetWeekday: number): string {
  const next = new Date(date);
  const delta = (targetWeekday - next.getDay() + 7) % 7 || 7;
  next.setDate(next.getDate() + delta);
  return next.toISOString().slice(0, 10);
}

function weekdayToIndex(value: string): number {
  if (value === "日" || value === "天") return 0;
  return "一二三四五六".indexOf(value) + 1;
}
