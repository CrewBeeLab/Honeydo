import { Link2, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { MarkdownDocument } from "@/features/docs/types"
import type { WorkItem } from "@/types"

interface DocTodoLinksPanelProps {
  doc: MarkdownDocument;
  todos: WorkItem[];
  isLoadingTodos: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  isLinking: boolean;
  isUnlinking: boolean;
  onLinkTodo: (todoId: string) => void;
  onUnlinkTodo: (todoId: string) => void;
}

export function DocTodoLinksPanel({ doc, todos, isLoadingTodos, search, onSearchChange, isLinking, isUnlinking, onLinkTodo, onUnlinkTodo }: DocTodoLinksPanelProps) {
  const linkedIds = new Set(doc.linkedTodos?.map((todo) => todo.id) ?? [])
  const linkedTodos = (doc.linkedTodos ?? []).map((linkedTodo) => {
    const resolved = todos.find((todo) => todo.id === linkedTodo.id)
    return { id: linkedTodo.id, title: resolved?.title ?? linkedTodo.title, status: resolved?.status }
  })
  const query = search.trim().toLowerCase()
  const availableTodos = todos
    .filter((todo) => !linkedIds.has(todo.id))
    .filter((todo) => !query || todo.title.toLowerCase().includes(query) || (todo.description ?? "").toLowerCase().includes(query) || (todo.type?.name ?? "").toLowerCase().includes(query))
    .slice(0, 8)

  return (
    <section className="mx-10 mb-8 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5 shadow-[var(--shadow-card)]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]"><Link2 size={14} /> Linked Todos</div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Attach this Markdown document to the Todo context it supports.</p>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-muted)]">{linkedTodos.length} linked</span>
      </div>

      <div className="mb-4 space-y-2">
        {linkedTodos.length === 0 && <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-default)] p-3 text-sm text-[var(--text-muted)]">No Todos linked yet.</div>}
        {linkedTodos.map((todo) => (
          <div key={todo.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <div className="min-w-0">
              <div className="truncate text-sm text-[var(--text-primary)]">{todo.title}</div>
              {todo.status && <div className="mt-1 text-xs text-[var(--text-tertiary)]">{todo.status}</div>}
            </div>
            <Button variant="ghost" size="sm" disabled={isUnlinking} onClick={() => onUnlinkTodo(todo.id)}><X size={12} /> Unlink</Button>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <label className="block text-xs font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Add Todo link</label>
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
          <Input value={search} onChange={(event) => onSearchChange(event.target.value)} className="pl-9" placeholder="Search Todos by title, description, or type" />
        </div>
        {isLoadingTodos && <div className="text-sm text-[var(--text-muted)]">Loading Todos...</div>}
        {!isLoadingTodos && availableTodos.length === 0 && <div className="text-sm text-[var(--text-muted)]">No matching unlinked Todos.</div>}
        <div className="grid gap-2">
          {availableTodos.map((todo) => (
            <button key={todo.id} type="button" disabled={isLinking} onClick={() => onLinkTodo(todo.id)} className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3 text-left transition-colors hover:border-[var(--accent-border)] disabled:cursor-not-allowed disabled:opacity-50">
              <div className="min-w-0">
                <div className="truncate text-sm text-[var(--text-primary)]">{todo.title}</div>
                <div className="mt-1 text-xs text-[var(--text-tertiary)]">{todo.priority?.code ?? "P3"} · {todo.type?.name ?? "Todo"} · {todo.status}</div>
              </div>
              <span className="shrink-0 text-xs text-[var(--text-muted)]">Link</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
