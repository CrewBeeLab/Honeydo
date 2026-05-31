import { Layers } from "lucide-react"
import { TodoCard } from "./TodoCard"
import type { TodoItem } from "@/features/todos/types"

interface TodoGroupProps {
  title: string;
  todos: TodoItem[];
  tone?: "priority" | "type";
  onSelect?: (todo: TodoItem) => void;
  onComplete?: (todo: TodoItem) => void;
}

export function TodoGroup({ title, todos, tone = "type", onSelect, onComplete }: TodoGroupProps) {
  if (todos.length === 0) return null

  return (
    <section className="space-y-3">
      {tone === "priority" ? (
        <h2 className="honeydo-priority-heading" data-priority={title}>
          {title} Priority
          <span className="ml-1 font-normal text-[var(--honeydo-text-muted)]">({todos.length})</span>
        </h2>
      ) : (
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--honeydo-text-primary)]">
          <Layers size={14} className="text-[var(--honeydo-text-muted)]" />
          {title}
          <span className="ml-1 font-normal text-[var(--honeydo-text-muted)]">({todos.length})</span>
        </h2>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] items-start gap-4">
        {todos.map((todo) => <TodoCard key={todo.id} todo={todo} onSelect={onSelect} onComplete={onComplete} />)}
      </div>
    </section>
  )
}
