import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { Filter, Layers, List, Plus, Search } from "lucide-react"
import { useAppStore } from "@/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs } from "@/components/ui/tabs"
import { PageHeader } from "@/components/layout/PageHeader"
import { WorkbenchLayout } from "@/components/layout/WorkbenchLayout"
import { TodoGroup } from "@/components/product/todo/TodoGroup"
import { useCompleteTodoMutation, useCreateTodoMutation, useTodosQuery } from "@/features/todos/hooks"
import type { TodoItem } from "@/features/todos/types"
import type { TodoPriority, TodoStatus } from "@planbee/shared"

type TodoViewMode = "priority" | "type"
type StatusFilter = "open" | TodoStatus | "all"
type CreatedViaFilter = "all" | "manual" | "agent" | "import" | "api"

export default function Todos() {
  const { openItemDetail } = useAppStore()
  const [viewMode, setViewMode] = useState<TodoViewMode>("priority")
  const [search, setSearch] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open")
  const [priorityFilter, setPriorityFilter] = useState<TodoPriority | "all">("all")
  const [typeFilter, setTypeFilter] = useState("")
  const [createdViaFilter, setCreatedViaFilter] = useState<CreatedViaFilter>("all")
  const [dueFromFilter, setDueFromFilter] = useState("")
  const [dueToFilter, setDueToFilter] = useState("")
  const [newTodoTitle, setNewTodoTitle] = useState("")
  const [newTodoDescription, setNewTodoDescription] = useState("")
  const [newTodoPriority, setNewTodoPriority] = useState<TodoPriority>("P3")
  const [newTodoType, setNewTodoType] = useState("整理")
  const [newTodoDueAt, setNewTodoDueAt] = useState("")
  const todosQuery = useTodosQuery({
    search,
    status: statusFilterToQuery(statusFilter),
    priority: priorityFilter === "all" ? undefined : priorityFilter,
    type: typeFilter,
    createdVia: createdViaFilter === "all" ? undefined : createdViaFilter,
    dueFrom: dueFromFilter || undefined,
    dueTo: dueToFilter || undefined,
  })
  const createTodoMutation = useCreateTodoMutation()
  const completeTodoMutation = useCompleteTodoMutation()
  const todos: TodoItem[] = todosQuery.data ?? []

  const sortedTodos = useMemo(() => [...todos].sort(compareTodos), [todos])

  const groupedByPriority = useMemo<Record<string, TodoItem[]>>(() => ({
    P1: sortedTodos.filter((todo) => todo.priority?.code === "P1"),
    P2: sortedTodos.filter((todo) => todo.priority?.code === "P2"),
    P3: sortedTodos.filter((todo) => todo.priority?.code === "P3"),
    P4: sortedTodos.filter((todo) => todo.priority?.code === "P4"),
  }), [sortedTodos])

  const groupedByType = useMemo<Record<string, TodoItem[]>>(() => sortedTodos.reduce<Record<string, TodoItem[]>>((groups, todo) => {
    const typeName = todo.type?.name ?? "未分类"
    groups[typeName] = [...(groups[typeName] ?? []), todo]
    return groups
  }, {}), [sortedTodos])

  function handleCreateTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = newTodoTitle.trim()
    if (!title) return
    createTodoMutation.mutate(
      {
        title,
        description: newTodoDescription.trim() || undefined,
        priority: newTodoPriority,
        type: newTodoType.trim() || "整理",
        dueAt: newTodoDueAt || undefined,
      },
      {
        onSuccess: () => {
          setNewTodoTitle("")
          setNewTodoDescription("")
          setNewTodoPriority("P3")
          setNewTodoType("整理")
          setNewTodoDueAt("")
        },
      },
    )
  }

  function resetFilters() {
    setStatusFilter("open")
    setPriorityFilter("all")
    setTypeFilter("")
    setCreatedViaFilter("all")
    setDueFromFilter("")
    setDueToFilter("")
  }

  const activeFilterCount = [
    statusFilter !== "open",
    priorityFilter !== "all",
    Boolean(typeFilter.trim()),
    createdViaFilter !== "all",
    Boolean(dueFromFilter),
    Boolean(dueToFilter),
  ].filter(Boolean).length

  return (
    <WorkbenchLayout
      header={(
        <PageHeader
          title="Todos"
          actions={(
            <Tabs
              value={viewMode}
              onValueChange={setViewMode}
              items={[{ value: "priority", label: "Priority", icon: <List size={14} /> }, { value: "type", label: "Type", icon: <Layers size={14} /> }]}
            />
          )}
        />
      )}
      toolbar={(
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pb-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter todos..."
              className="pb-filter-input w-full pl-9 pr-3 outline-none"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={() => setFiltersOpen((open) => !open)}><Filter size={14} /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</Button>
        </div>
      )}
    >
      <div className="space-y-8 pb-10">
        <section className="rounded-[var(--pb-radius-2xl)] border border-[var(--pb-border-subtle)] bg-[var(--surface-1)] p-5 shadow-[var(--pb-shadow-card)]">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-[var(--pb-text-primary)]">Add Todo</h2>
              <p className="mt-1 text-xs text-[var(--pb-text-muted)]">Create a manual Todo now; Agent-assisted creation stays confirmation-gated later.</p>
            </div>
            {createTodoMutation.isError && <span className="text-xs text-[var(--danger)]">Create failed. Please retry.</span>}
          </div>
          <form onSubmit={handleCreateTodo} className="grid gap-3 lg:grid-cols-[minmax(220px,1.4fr)_minmax(180px,1fr)_90px_140px_140px_auto]">
            <Input value={newTodoTitle} onChange={(event) => setNewTodoTitle(event.target.value)} placeholder="Title, e.g. 整理客户会议纪要" aria-label="New todo title" disabled={createTodoMutation.isPending} maxLength={200} />
            <Input value={newTodoDescription} onChange={(event) => setNewTodoDescription(event.target.value)} placeholder="Optional description" aria-label="New todo description" disabled={createTodoMutation.isPending} />
            <select value={newTodoPriority} onChange={(event) => setNewTodoPriority(event.target.value as TodoPriority)} className="pb-filter-select" disabled={createTodoMutation.isPending} aria-label="New todo priority">
              <option value="P1">P1</option>
              <option value="P2">P2</option>
              <option value="P3">P3</option>
              <option value="P4">P4</option>
            </select>
            <Input value={newTodoType} onChange={(event) => setNewTodoType(event.target.value)} placeholder="Type" aria-label="New todo type" disabled={createTodoMutation.isPending} />
            <Input type="date" value={newTodoDueAt} onChange={(event) => setNewTodoDueAt(event.target.value)} aria-label="New todo due date" disabled={createTodoMutation.isPending} />
            <Button type="submit" variant="secondary" size="sm" disabled={!newTodoTitle.trim() || createTodoMutation.isPending}>
              <Plus size={16} className="text-[var(--pb-honey-strong)]" /> {createTodoMutation.isPending ? "Adding" : "Add"}
            </Button>
          </form>
        </section>
        {filtersOpen && (
          <TodoFiltersPanel
            statusFilter={statusFilter}
            priorityFilter={priorityFilter}
            typeFilter={typeFilter}
            createdViaFilter={createdViaFilter}
            dueFromFilter={dueFromFilter}
            dueToFilter={dueToFilter}
            onStatusChange={setStatusFilter}
            onPriorityChange={setPriorityFilter}
            onTypeChange={setTypeFilter}
            onCreatedViaChange={setCreatedViaFilter}
            onDueFromChange={setDueFromFilter}
            onDueToChange={setDueToFilter}
            onReset={resetFilters}
          />
        )}
        {todosQuery.isLoading && <div className="text-sm text-[var(--text-muted)]">Loading todos...</div>}
        {todosQuery.isError && <div className="text-sm text-[var(--danger)]">Todo list failed to load. Check the API service and retry.</div>}
        {!todosQuery.isLoading && !todosQuery.isError && todos.length === 0 && (
          <div className="rounded-[var(--pb-radius-2xl)] border border-[var(--pb-border-subtle)] bg-[var(--surface-1)] p-8 text-sm text-[var(--text-muted)] shadow-[var(--pb-shadow-card)]">
            还没有待办。你可以手动添加，也可以到 Agent 页面让 PlanBeeAgent 帮你整理。
          </div>
        )}
        {viewMode === "priority"
          ? (Object.entries(groupedByPriority) as Array<[string, TodoItem[]]>).map(([title, items]) => <div key={title}><TodoGroup title={title} todos={items} tone="priority" onSelect={openItemDetail} onComplete={(todo) => completeTodoMutation.mutate(todo.id)} /></div>)
          : (Object.entries(groupedByType) as Array<[string, TodoItem[]]>).map(([title, items]) => <div key={title}><TodoGroup title={title} todos={items} tone="type" onSelect={openItemDetail} onComplete={(todo) => completeTodoMutation.mutate(todo.id)} /></div>)}
      </div>
    </WorkbenchLayout>
  )
}

function TodoFiltersPanel({ statusFilter, priorityFilter, typeFilter, createdViaFilter, dueFromFilter, dueToFilter, onStatusChange, onPriorityChange, onTypeChange, onCreatedViaChange, onDueFromChange, onDueToChange, onReset }: { statusFilter: StatusFilter; priorityFilter: TodoPriority | "all"; typeFilter: string; createdViaFilter: CreatedViaFilter; dueFromFilter: string; dueToFilter: string; onStatusChange: (value: StatusFilter) => void; onPriorityChange: (value: TodoPriority | "all") => void; onTypeChange: (value: string) => void; onCreatedViaChange: (value: CreatedViaFilter) => void; onDueFromChange: (value: string) => void; onDueToChange: (value: string) => void; onReset: () => void }) {
  return (
    <section className="rounded-[var(--pb-radius-2xl)] border border-[var(--pb-border-subtle)] bg-[var(--surface-1)] p-5 shadow-[var(--pb-shadow-card)]">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-[var(--pb-text-primary)]">Todo filters</h2>
          <p className="mt-1 text-xs text-[var(--pb-text-muted)]">Filter by status, priority, type, source, and due date without leaving the workbench.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onReset}>Reset</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <FilterField label="Status">
          <select value={statusFilter} onChange={(event) => onStatusChange(event.target.value as StatusFilter)} className="pb-filter-select">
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
          <select value={priorityFilter} onChange={(event) => onPriorityChange(event.target.value as TodoPriority | "all")} className="pb-filter-select">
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
          <select value={createdViaFilter} onChange={(event) => onCreatedViaChange(event.target.value as CreatedViaFilter)} className="pb-filter-select">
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

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2">
      <span className="block text-xs font-medium uppercase tracking-wider text-[var(--text-tertiary)]">{label}</span>
      {children}
    </label>
  )
}

function statusFilterToQuery(status: StatusFilter): string | undefined {
  if (status === "all") return undefined
  if (status === "open") return "active,in_progress,waiting"
  return status
}

function compareTodos(a: TodoItem, b: TodoItem): number {
  const priorityDelta = (a.priority?.rank ?? 99) - (b.priority?.rank ?? 99)
  if (priorityDelta !== 0) return priorityDelta

  if (a.dueAt && b.dueAt) {
    const dueDelta = new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
    if (dueDelta !== 0) return dueDelta
  }
  if (a.dueAt) return -1
  if (b.dueAt) return 1

  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
}
