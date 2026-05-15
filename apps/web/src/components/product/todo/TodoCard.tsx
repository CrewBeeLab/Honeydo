import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import type { TodoItem } from "@/features/todos/types"
import type { Key } from "react"

interface TodoCardProps {
  key?: Key;
  todo: TodoItem;
  onSelect?: (todo: TodoItem) => void;
  onComplete?: (todo: TodoItem) => void;
}

export function TodoCard({ todo, onSelect, onComplete }: TodoCardProps) {
  const linkedDocsCount = todo.linkedDocIds?.length ?? 0

  return (
    <div
      className="pb-todo-card cursor-pointer"
      data-priority={todo.priority?.code}
      onClick={() => onSelect?.(todo)}
    >
      <Checkbox
        checked={todo.status === "done"}
        className="mt-0.5 bg-transparent hover:border-[var(--pb-honey-strong)]"
        aria-label={`Mark ${todo.title} as done`}
        onClick={(event) => event.stopPropagation()}
        onChange={() => onComplete?.(todo)}
      />
      <div className="min-w-0">
        <h3 className="pb-todo-title">{todo.title}</h3>
        {todo.description && <p className="pb-todo-desc line-clamp-1">{todo.description}</p>}
        <div className="pb-todo-meta">
          <Badge>{todo.status}</Badge>
          {todo.priority && (
            <span className={todo.priority.code === "P1" ? "is-priority" : ""}>
              {todo.priority.code}
            </span>
          )}
          {todo.category && <span>{todo.category.name}</span>}
          {todo.type && <span>{todo.type.name}</span>}
          {todo.createdVia === "agent" && <span className="is-priority">🤖 Agent</span>}
          {linkedDocsCount > 0 && <span>{linkedDocsCount} Docs</span>}
        </div>
      </div>
    </div>
  )
}
