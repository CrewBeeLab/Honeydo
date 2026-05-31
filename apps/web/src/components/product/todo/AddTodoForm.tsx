import { useState, type FormEvent } from "react"
import { Plus } from "lucide-react"
import type { TodoPriority } from "@honeydo/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { CreateTodoRequest } from "@/features/todos/api"

interface AddTodoFormProps {
  isCreating: boolean;
  hasCreateError: boolean;
  onCreateTodo: (input: CreateTodoRequest, onCreated: () => void) => void;
}

export function AddTodoForm({ isCreating, hasCreateError, onCreateTodo }: AddTodoFormProps) {
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<TodoPriority>("P3")
  const [typeName, setTypeName] = useState("整理")
  const [dueAt, setDueAt] = useState("")

  function resetDraft() {
    setTitle("")
    setDescription("")
    setPriority("P3")
    setTypeName("整理")
    setDueAt("")
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const todoTitle = title.trim()
    if (!todoTitle) return
    onCreateTodo(
      {
        title: todoTitle,
        description: description.trim() || undefined,
        priority,
        type: typeName.trim() || "整理",
        dueAt: dueAt || undefined,
      },
      resetDraft,
    )
  }

  return (
    <section className="rounded-[var(--honeydo-radius-2xl)] border border-[var(--honeydo-border-subtle)] bg-[var(--surface-1)] p-5 shadow-[var(--honeydo-shadow-card)]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-[var(--honeydo-text-primary)]">Add Todo</h2>
          <p className="mt-1 text-xs text-[var(--honeydo-text-muted)]">Create a manual Todo now; Agent-assisted creation stays confirmation-gated later.</p>
        </div>
        {hasCreateError && <span className="text-xs text-[var(--danger)]">Create failed. Please retry.</span>}
      </div>
      <form onSubmit={handleSubmit} className="grid gap-3 lg:grid-cols-[minmax(220px,1.4fr)_minmax(180px,1fr)_90px_140px_140px_auto]">
        <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title, e.g. 整理客户会议纪要" aria-label="New todo title" disabled={isCreating} maxLength={200} />
        <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional description" aria-label="New todo description" disabled={isCreating} />
        <select value={priority} onChange={(event) => setPriority(event.target.value as TodoPriority)} className="honeydo-filter-select" disabled={isCreating} aria-label="New todo priority">
          <option value="P1">P1</option>
          <option value="P2">P2</option>
          <option value="P3">P3</option>
          <option value="P4">P4</option>
        </select>
        <Input value={typeName} onChange={(event) => setTypeName(event.target.value)} placeholder="Type" aria-label="New todo type" disabled={isCreating} />
        <Input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} aria-label="New todo due date" disabled={isCreating} />
        <Button type="submit" variant="secondary" size="sm" disabled={!title.trim() || isCreating}>
          <Plus size={16} className="text-[var(--honeydo-honey-strong)]" /> {isCreating ? "Adding" : "Add"}
        </Button>
      </form>
    </section>
  )
}
