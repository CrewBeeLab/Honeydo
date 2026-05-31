import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { TodoItem } from "@/features/todos/types"
import type { Key, MouseEvent } from "react"

interface TodoCardProps {
  key?: Key;
  todo: TodoItem;
  onSelect?: (todo: TodoItem) => void;
  onComplete?: (todo: TodoItem) => void;
}

export function TodoCard({ todo, onSelect, onComplete }: TodoCardProps) {
  const linkedDocsCount = todo.linkedDocIds?.length ?? 0

  function handleCompleteClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    if (todo.status === "done") return
    onComplete?.(todo)
  }

  return (
    <div
      className="honeydo-todo-card cursor-pointer"
      data-priority={todo.priority?.code}
      onClick={() => onSelect?.(todo)}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={todo.status === "done"}
        aria-label={`Mark ${todo.title} as done`}
        className="mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-[var(--border-strong)] bg-transparent text-[11px] leading-none text-[var(--text-inverse)] transition-colors hover:border-[var(--honeydo-honey-strong)] aria-checked:border-[var(--accent)] aria-checked:bg-[var(--accent)]"
        onClick={handleCompleteClick}
      >
        {todo.status === "done" ? "✓" : null}
      </button>
      <div className="min-w-0">
        <h3 className="honeydo-todo-title">{todo.title}</h3>
        {todo.description && <p className="honeydo-todo-desc line-clamp-1">{todo.description}</p>}
        <div className="honeydo-todo-meta">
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
