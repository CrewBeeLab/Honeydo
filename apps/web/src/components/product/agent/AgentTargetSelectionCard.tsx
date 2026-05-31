import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { WorkItem } from "@/types"

interface AgentTargetSelectionCardProps {
  todos: WorkItem[];
  isSelecting?: boolean;
  onSelect: (todo: WorkItem) => void;
}

export function AgentTargetSelectionCard({ todos, isSelecting = false, onSelect }: AgentTargetSelectionCardProps) {
  if (todos.length === 0) return null

  return (
    <div className="honeydo-agent-card w-full max-w-[var(--content-max-sm)] p-5">
      <div className="honeydo-agent-kicker mb-4">
        <div className="honeydo-agent-core-icon" />
        <span>Choose target Todo</span>
      </div>
      <p className="mb-4 text-[13px] text-[var(--honeydo-text-secondary)]">我找到多个可能目标。请选择一个后，我会基于该 Todo 重新生成待确认 ActionPlan。</p>
      <div className="space-y-2">
        {todos.map((todo) => (
          <div key={todo.id} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-[var(--text-primary)]">{todo.title}</div>
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                {todo.priority?.code && <Badge variant="signal">{todo.priority.code}</Badge>}
                {todo.type?.name && <span>{todo.type.name}</span>}
                <span>{todo.status}</span>
              </div>
            </div>
            <Button variant="secondary" size="sm" disabled={isSelecting} onClick={() => onSelect(todo)}>选择</Button>
          </div>
        ))}
      </div>
    </div>
  )
}
