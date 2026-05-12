import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import type { TodoItem } from "@/features/todos/types"
import type { Key } from "react"

interface TodoCardProps {
  key?: Key;
  todo: TodoItem;
  onSelect?: (todo: TodoItem) => void;
}

export function TodoCard({ todo, onSelect }: TodoCardProps) {
  return (
    <Card
      className="p-4 cursor-pointer hover:border-[var(--border-default)] transition-colors hover:bg-[var(--surface-2)] group relative"
      onClick={() => onSelect?.(todo)}
    >
      <div className="flex items-start gap-4">
        <Checkbox className="mt-0.5 bg-transparent hover:border-[var(--accent)]" aria-label={`Mark ${todo.title} as done`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium text-sm text-[var(--text-primary)] leading-tight">{todo.title}</h3>
            <Badge>{todo.status}</Badge>
          </div>
          {todo.description && <p className="text-xs text-[var(--text-secondary)] mt-1.5 line-clamp-1">{todo.description}</p>}
          <div className="flex items-center gap-2 mt-4 flex-wrap">
            {todo.priority && (
              <Badge>
                {todo.priority.code === "P1" && <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" />}
                {todo.priority.code}
              </Badge>
            )}
            {todo.category && <Badge>{todo.category.name}</Badge>}
            {todo.type && <Badge>{todo.type.name}</Badge>}
            {todo.createdVia === "agent" && <Badge variant="accent">🤖 Agent</Badge>}
          </div>
        </div>
      </div>
    </Card>
  )
}
