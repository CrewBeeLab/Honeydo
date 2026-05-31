import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Filter, Layers, List, Search } from "lucide-react"
import { useAppStore } from "@/store"
import { Button } from "@/components/ui/button"
import { Tabs } from "@/components/ui/tabs"
import { PageHeader } from "@/components/layout/PageHeader"
import { WorkbenchLayout } from "@/components/layout/WorkbenchLayout"
import { AddTodoForm } from "@/components/product/todo/AddTodoForm"
import { getStatusQueryForTodoFilter, TodoFiltersPanel, type TodoCreatedViaFilter, type TodoStatusFilter } from "@/components/product/todo/TodoFiltersPanel"
import { TodoGroup } from "@/components/product/todo/TodoGroup"
import { useCompleteTodoMutation, useCreateTodoMutation, useTodosQuery } from "@/features/todos/hooks"
import { useSettingsQuery } from "@/features/settings/hooks"
import type { TodoItem } from "@/features/todos/types"
import type { TodoPriority } from "@honeydo/shared"

type TodoViewMode = "priority" | "type"

export default function Todos() {
  const { openItemDetail } = useAppStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<TodoViewMode>("priority")
  const [search, setSearch] = useState(searchParams.get("search") ?? "")
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<TodoStatusFilter>("open")
  const [priorityFilter, setPriorityFilter] = useState<TodoPriority | "all">("all")
  const [typeFilter, setTypeFilter] = useState("")
  const [createdViaFilter, setCreatedViaFilter] = useState<TodoCreatedViaFilter>("all")
  const [dueFromFilter, setDueFromFilter] = useState("")
  const [dueToFilter, setDueToFilter] = useState("")
  const todosQuery = useTodosQuery({
    search,
    status: getStatusQueryForTodoFilter(statusFilter),
    priority: priorityFilter === "all" ? undefined : priorityFilter,
    type: typeFilter,
    createdVia: createdViaFilter === "all" ? undefined : createdViaFilter,
    dueFrom: dueFromFilter || undefined,
    dueTo: dueToFilter || undefined,
  })
  const createTodoMutation = useCreateTodoMutation()
  const completeTodoMutation = useCompleteTodoMutation()
  const settingsQuery = useSettingsQuery()
  const todos: TodoItem[] = todosQuery.data ?? []

  useEffect(() => {
    const urlSearch = searchParams.get("search") ?? ""
    setSearch((current) => current === urlSearch ? current : urlSearch)
  }, [searchParams])

  useEffect(() => {
    const todoId = searchParams.get("todoId")
    if (!todoId || todos.length === 0) return
    const todo = todos.find((item) => item.id === todoId)
    if (todo) openItemDetail(todo)
  }, [openItemDetail, searchParams, todos])

  const sortedTodos = useMemo(() => [...todos].sort(compareTodos), [todos])

  const groupedByPriority = useMemo<Record<string, TodoItem[]>>(() => ({
    P1: sortedTodos.filter((todo) => todo.priority?.code === "P1"),
    P2: sortedTodos.filter((todo) => todo.priority?.code === "P2"),
    P3: sortedTodos.filter((todo) => todo.priority?.code === "P3"),
    P4: sortedTodos.filter((todo) => todo.priority?.code === "P4"),
  }), [sortedTodos])

  const groupedByType = useMemo<Array<[string, TodoItem[]]>>(() => {
    const groups = sortedTodos.reduce<Record<string, TodoItem[]>>((currentGroups, todo) => {
    const typeName = todo.type?.name ?? "未分类"
      currentGroups[typeName] = [...(currentGroups[typeName] ?? []), todo]
      return currentGroups
    }, {})
    const typeOrder = new Map((settingsQuery.data?.types ?? []).map((type) => [type.name, type.sortOrder]))
    return Object.entries(groups).sort(([left], [right]) => (typeOrder.get(left) ?? 9999) - (typeOrder.get(right) ?? 9999) || left.localeCompare(right))
  }, [settingsQuery.data?.types, sortedTodos])

  function resetFilters() {
    setStatusFilter("open")
    setPriorityFilter("all")
    setTypeFilter("")
    setCreatedViaFilter("all")
    setDueFromFilter("")
    setDueToFilter("")
  }

  function handleSearchChange(value: string) {
    setSearch(value)
    const nextParams = new URLSearchParams(searchParams)
    if (value.trim()) nextParams.set("search", value)
    else nextParams.delete("search")
    setSearchParams(nextParams, { replace: true })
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
              onValueChange={(value) => setViewMode(value === "type" ? "type" : "priority")}
              items={[{ value: "priority", label: "Priority", icon: <List size={14} /> }, { value: "type", label: "Type", icon: <Layers size={14} /> }]}
            />
          )}
        />
      )}
      toolbar={(
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--honeydo-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Filter todos..."
              className="honeydo-filter-input w-full pl-9 pr-3 outline-none"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={() => setFiltersOpen((open) => !open)}><Filter size={14} /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</Button>
        </div>
      )}
    >
      <div className="space-y-8 pb-10">
        <AddTodoForm
          isCreating={createTodoMutation.isPending}
          hasCreateError={createTodoMutation.isError}
          onCreateTodo={(input, onCreated) => createTodoMutation.mutate(input, { onSuccess: onCreated })}
        />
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
        {todosQuery.isLoading && <TodoListSkeleton />}
        {completeTodoMutation.isPending && <div className="text-xs text-[var(--text-muted)]">Saving Todo status...</div>}
        {todosQuery.isError && <div className="text-sm text-[var(--danger)]">Todo list failed to load. Check the API service and retry.</div>}
        {!todosQuery.isLoading && !todosQuery.isError && todos.length === 0 && (
          <div className="rounded-[var(--honeydo-radius-2xl)] border border-[var(--honeydo-border-subtle)] bg-[var(--surface-1)] p-8 text-sm text-[var(--text-muted)] shadow-[var(--honeydo-shadow-card)]">
            还没有待办。你可以手动添加，也可以到 Agent 页面让 Honeydo Agent 帮你整理。
          </div>
        )}
        {viewMode === "priority"
          ? (Object.entries(groupedByPriority) as Array<[string, TodoItem[]]>).map(([title, items]) => <div key={title}><TodoGroup title={title} todos={items} tone="priority" onSelect={openItemDetail} onComplete={(todo) => completeTodoMutation.mutate(todo.id)} /></div>)
          : groupedByType.map(([title, items]) => <div key={title}><TodoGroup title={title} todos={items} tone="type" onSelect={openItemDetail} onComplete={(todo) => completeTodoMutation.mutate(todo.id)} /></div>)}
      </div>
    </WorkbenchLayout>
  )
}

function TodoListSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading todos">
      {["P1", "P2", "P3"].map((group) => (
        <div key={group} className="space-y-3">
          <div className="h-4 w-24 animate-pulse rounded bg-[var(--surface-2)]" />
          {[0, 1].map((item) => (
            <div key={item} className="rounded-[var(--honeydo-radius-xl)] border border-[var(--honeydo-border-subtle)] bg-[var(--surface-1)] p-4 shadow-[var(--honeydo-shadow-card)]">
              <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--surface-2)]" />
              <div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-[var(--surface-2)]" />
              <div className="mt-4 flex gap-2">
                <div className="h-5 w-12 animate-pulse rounded bg-[var(--surface-2)]" />
                <div className="h-5 w-16 animate-pulse rounded bg-[var(--surface-2)]" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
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
