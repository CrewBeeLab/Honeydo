import { Layers } from "lucide-react"
import { TodoCard } from "./TodoCard"
import type { TodoItem } from "@/features/todos/types"

interface TodoGroupProps {
  title: string;
  todos: TodoItem[];
  tone?: "priority" | "type";
  onSelect?: (todo: TodoItem) => void;
}

export function TodoGroup({ title, todos, tone = "type", onSelect }: TodoGroupProps) {
  if (todos.length === 0) return null

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
        {tone === "priority" ? (
          <span className={title === "P1" ? "h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" : "h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]"} />
        ) : (
          <Layers size={14} className="text-[var(--text-muted)]" />
        )}
        {title} {tone === "priority" ? "Priority" : ""}
        <span className="ml-1 font-normal text-[var(--text-muted)]">({todos.length})</span>
      </h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] items-start gap-4">
        {todos.map((todo) => <TodoCard key={todo.id} todo={todo} onSelect={onSelect} />)}
      </div>
    </section>
  )
}
