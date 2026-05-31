import type { ReactNode } from "react"
import type { TodoPriority, TodoStatus } from "@honeydo/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export type TodoStatusFilter = "open" | TodoStatus | "all"
export type TodoCreatedViaFilter = "all" | "manual" | "agent" | "import" | "api"

interface TodoFiltersPanelProps {
  statusFilter: TodoStatusFilter;
  priorityFilter: TodoPriority | "all";
  typeFilter: string;
  createdViaFilter: TodoCreatedViaFilter;
  dueFromFilter: string;
  dueToFilter: string;
  onStatusChange: (value: TodoStatusFilter) => void;
  onPriorityChange: (value: TodoPriority | "all") => void;
  onTypeChange: (value: string) => void;
  onCreatedViaChange: (value: TodoCreatedViaFilter) => void;
  onDueFromChange: (value: string) => void;
  onDueToChange: (value: string) => void;
  onReset: () => void;
}

export function TodoFiltersPanel({ statusFilter, priorityFilter, typeFilter, createdViaFilter, dueFromFilter, dueToFilter, onStatusChange, onPriorityChange, onTypeChange, onCreatedViaChange, onDueFromChange, onDueToChange, onReset }: TodoFiltersPanelProps) {
  return (
    <section className="rounded-[var(--honeydo-radius-2xl)] border border-[var(--honeydo-border-subtle)] bg-[var(--surface-1)] p-5 shadow-[var(--honeydo-shadow-card)]">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-[var(--honeydo-text-primary)]">Todo filters</h2>
          <p className="mt-1 text-xs text-[var(--honeydo-text-muted)]">Filter by status, priority, type, source, and due date without leaving the workbench.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onReset}>Reset</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <FilterField label="Status">
          <select value={statusFilter} onChange={(event) => onStatusChange(event.target.value as TodoStatusFilter)} className="honeydo-filter-select">
            <option value="open">Open</option>
            <option value="active">Active</option>
            <option value="in_progress">In progress</option>
            <option value="waiting">Waiting</option>
            <option value="done">Done</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </FilterField>
        <FilterField label="Priority">
          <select value={priorityFilter} onChange={(event) => onPriorityChange(event.target.value as TodoPriority | "all")} className="honeydo-filter-select">
            <option value="all">All</option>
            <option value="P1">P1</option>
            <option value="P2">P2</option>
            <option value="P3">P3</option>
            <option value="P4">P4</option>
          </select>
        </FilterField>
        <FilterField label="Type">
          <Input value={typeFilter} onChange={(event) => onTypeChange(event.target.value)} placeholder="整理 / 开发" />
        </FilterField>
        <FilterField label="Source">
          <select value={createdViaFilter} onChange={(event) => onCreatedViaChange(event.target.value as TodoCreatedViaFilter)} className="honeydo-filter-select">
            <option value="all">All</option>
            <option value="manual">Manual</option>
            <option value="agent">Agent</option>
            <option value="import">Import</option>
            <option value="api">API</option>
          </select>
        </FilterField>
        <FilterField label="Due from">
          <Input type="date" value={dueFromFilter} onChange={(event) => onDueFromChange(event.target.value)} />
        </FilterField>
        <FilterField label="Due to">
          <Input type="date" value={dueToFilter} onChange={(event) => onDueToChange(event.target.value)} />
        </FilterField>
      </div>
    </section>
  )
}

export function getStatusQueryForTodoFilter(status: TodoStatusFilter): string | undefined {
  if (status === "all") return undefined
  if (status === "open") return "active,in_progress,waiting"
  return status
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2">
      <span className="block text-xs font-medium uppercase tracking-wider text-[var(--text-tertiary)]">{label}</span>
      {children}
    </label>
  )
}
