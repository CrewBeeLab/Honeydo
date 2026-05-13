import { useMemo, useState } from "react"
import { Filter, Layers, List, Plus, Search } from "lucide-react"
import { useAppStore } from "@/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs } from "@/components/ui/tabs"
import { PageHeader } from "@/components/layout/PageHeader"
import { WorkbenchLayout } from "@/components/layout/WorkbenchLayout"
import { TodoGroup } from "@/components/product/todo/TodoGroup"
import { useTodosQuery } from "@/features/todos/hooks"
import type { TodoItem } from "@/features/todos/types"

type TodoViewMode = "priority" | "type"

export default function Todos() {
  const { openItemDetail } = useAppStore()
  const [viewMode, setViewMode] = useState<TodoViewMode>("priority")
  const todosQuery = useTodosQuery()
  const todos: TodoItem[] = todosQuery.data ?? []

  const groupedByPriority = useMemo<Record<string, TodoItem[]>>(() => ({
    P1: todos.filter((todo) => todo.priority?.code === "P1"),
    P2: todos.filter((todo) => todo.priority?.code === "P2"),
  }), [todos])

  const groupedByType = useMemo<Record<string, TodoItem[]>>(() => ({
    整理: todos.filter((todo) => todo.type?.name === "整理"),
    评审: todos.filter((todo) => todo.type?.name === "评审"),
  }), [todos])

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
        <div className="flex shrink-0 items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pb-text-muted)]" />
            <input type="text" placeholder="Filter todos..." className="pb-filter-input w-full pl-9 pr-3 outline-none" />
          </div>
          <Button variant="secondary" size="sm"><Filter size={14} /> Filters</Button>
          <div className="flex-1" />
          <Button variant="secondary" size="sm"><Plus size={16} className="text-[var(--pb-honey-strong)]" /> Add Todo</Button>
        </div>
      )}
    >
      <div className="space-y-8 pb-10">
        {viewMode === "priority"
          ? (Object.entries(groupedByPriority) as Array<[string, TodoItem[]]>).map(([title, items]) => <div key={title}><TodoGroup title={title} todos={items} tone="priority" onSelect={openItemDetail} /></div>)
          : (Object.entries(groupedByType) as Array<[string, TodoItem[]]>).map(([title, items]) => <div key={title}><TodoGroup title={title} todos={items} tone="type" onSelect={openItemDetail} /></div>)}
      </div>
    </WorkbenchLayout>
  )
}
