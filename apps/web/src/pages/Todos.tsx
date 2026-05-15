import { useMemo, useState, type FormEvent } from "react"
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

type TodoViewMode = "priority" | "type"

export default function Todos() {
  const { openItemDetail } = useAppStore()
  const [viewMode, setViewMode] = useState<TodoViewMode>("priority")
  const [search, setSearch] = useState("")
  const [newTodoTitle, setNewTodoTitle] = useState("")
  const todosQuery = useTodosQuery({ search, status: "active,in_progress,waiting" })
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
    createTodoMutation.mutate({ title }, { onSuccess: () => setNewTodoTitle("") })
  }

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
          <Button variant="secondary" size="sm"><Filter size={14} /> Filters</Button>
          <div className="flex-1" />
          <form onSubmit={handleCreateTodo} className="flex min-w-[280px] items-center gap-2">
            <Input
              value={newTodoTitle}
              onChange={(event) => setNewTodoTitle(event.target.value)}
              placeholder="Add a todo..."
              aria-label="New todo title"
              disabled={createTodoMutation.isPending}
            />
            <Button type="submit" variant="secondary" size="sm" disabled={!newTodoTitle.trim() || createTodoMutation.isPending}>
              <Plus size={16} className="text-[var(--pb-honey-strong)]" /> Add
            </Button>
          </form>
        </div>
      )}
    >
      <div className="space-y-8 pb-10">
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
