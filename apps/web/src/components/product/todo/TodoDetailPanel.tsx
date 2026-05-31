import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { Archive, CheckCircle2, Clock, ExternalLink, FileText, Folder, Link2, Save, Sparkles, Trash2 } from "lucide-react"
import { useAppStore } from "@/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useArchiveTodoMutation, useCompleteTodoMutation, useDeleteTodoMutation, useUpdateTodoMutation } from "@/features/todos/hooks"
import { useDocsQuery, useLinkDocToTodoMutation, useUnlinkDocFromTodoMutation } from "@/features/docs/hooks"

const TODO_STATUS_OPTIONS = ["active", "in_progress", "waiting", "done", "archived"] as const
const TODO_PRIORITY_OPTIONS = ["P1", "P2", "P3", "P4"] as const

export function TodoDetailPanel() {
  const navigate = useNavigate()
  const { selectedItem, updateSelectedItem, closeRightPanel } = useAppStore()
  const updateTodoMutation = useUpdateTodoMutation()
  const completeTodoMutation = useCompleteTodoMutation()
  const archiveTodoMutation = useArchiveTodoMutation()
  const deleteTodoMutation = useDeleteTodoMutation()
  const docsQuery = useDocsQuery()
  const linkDocMutation = useLinkDocToTodoMutation()
  const unlinkDocMutation = useUnlinkDocFromTodoMutation()

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [status, setStatus] = useState<(typeof TODO_STATUS_OPTIONS)[number]>("active")
  const [priority, setPriority] = useState<(typeof TODO_PRIORITY_OPTIONS)[number]>("P3")
  const [typeName, setTypeName] = useState("整理")
  const [dueDate, setDueDate] = useState("")
  const [docToLink, setDocToLink] = useState("")
  const [linkTitle, setLinkTitle] = useState("")
  const [linkUrl, setLinkUrl] = useState("")
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved">("idle")

  useEffect(() => {
    if (!selectedItem) return
    setTitle(selectedItem.title)
    setDescription(selectedItem.description ?? "")
    setStatus(isTodoStatus(selectedItem.status) ? selectedItem.status : "active")
    setPriority(isTodoPriority(selectedItem.priority?.code) ? selectedItem.priority.code : "P3")
    setTypeName(selectedItem.type?.name ?? "整理")
    setDueDate(selectedItem.dueAt ? selectedItem.dueAt.slice(0, 10) : "")
    setDocToLink("")
    setLinkTitle("")
    setLinkUrl("")
    setSaveFeedback("idle")
  }, [selectedItem])

  const docs = docsQuery.data ?? []
  const linkedDocs = useMemo(() => {
    if (!selectedItem) return []
    const linkedDocIds = new Set(selectedItem.linkedDocIds ?? [])
    return docs.filter((doc) => linkedDocIds.has(doc.id) || doc.linkedTodos?.some((todo) => todo.id === selectedItem.id))
  }, [docs, selectedItem])
  const availableDocs = useMemo(() => docs.filter((doc) => !linkedDocs.some((linkedDoc) => linkedDoc.id === doc.id)), [docs, linkedDocs])

  if (!selectedItem) return <div className="p-4 text-sm text-[var(--text-muted)]">Select an item to view details</div>

  const isSaving = updateTodoMutation.isPending || completeTodoMutation.isPending || archiveTodoMutation.isPending || deleteTodoMutation.isPending || linkDocMutation.isPending || unlinkDocMutation.isPending

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedItem || !title.trim()) return
    updateTodoMutation.mutate(
      {
        todoId: selectedItem.id,
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        type: typeName.trim() || "整理",
        dueAt: dueDate || null,
      },
      { onSuccess: (updated) => { updateSelectedItem(updated); setSaveFeedback("saved") } },
    )
  }

  function handleArchive() {
    if (!selectedItem) return
    archiveTodoMutation.mutate(selectedItem.id, { onSuccess: closeRightPanel })
  }

  function handleComplete() {
    if (!selectedItem) return
    completeTodoMutation.mutate(selectedItem.id, { onSuccess: (updated) => { updateSelectedItem(updated); setSaveFeedback("saved") } })
  }

  function handleDelete() {
    if (!selectedItem) return
    const confirmed = window.confirm(`Delete "${selectedItem.title}"? MVP deletion archives the Todo so it can be recovered via Archived filters.`)
    if (!confirmed) return
    deleteTodoMutation.mutate(selectedItem.id, { onSuccess: closeRightPanel })
  }

  function handleLinkDoc() {
    if (!selectedItem || !docToLink) return
    linkDocMutation.mutate(
      { todoId: selectedItem.id, docId: docToLink },
      {
        onSuccess: () => {
          updateSelectedItem({ ...selectedItem, linkedDocIds: Array.from(new Set([...(selectedItem.linkedDocIds ?? []), docToLink])) })
          setSaveFeedback("saved")
          setDocToLink("")
        },
      },
    )
  }

  function handleUnlinkDoc(docId: string) {
    if (!selectedItem) return
    unlinkDocMutation.mutate(
      { todoId: selectedItem.id, docId },
      { onSuccess: () => { updateSelectedItem({ ...selectedItem, linkedDocIds: (selectedItem.linkedDocIds ?? []).filter((id) => id !== docId) }); setSaveFeedback("saved") } },
    )
  }

  function handleAddExternalLink() {
    if (!selectedItem || !linkUrl.trim()) return
    const nextLink = { title: linkTitle.trim() || linkUrl.trim(), url: linkUrl.trim() }
    const links = [...(selectedItem.links ?? []), nextLink]
    updateTodoMutation.mutate(
      { todoId: selectedItem.id, links },
      {
        onSuccess: (updated) => {
          updateSelectedItem(updated)
          setSaveFeedback("saved")
          setLinkTitle("")
          setLinkUrl("")
        },
      },
    )
  }

  function handleRemoveExternalLink(index: number) {
    if (!selectedItem) return
    const links = (selectedItem.links ?? []).filter((_link, linkIndex) => linkIndex !== index)
    updateTodoMutation.mutate({ todoId: selectedItem.id, links }, { onSuccess: (updated) => { updateSelectedItem(updated); setSaveFeedback("saved") } })
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <div className="mb-3 flex items-center gap-2">
          <span className="rounded border border-[var(--border-default)] bg-[var(--surface-3)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            {selectedItem.status}
          </span>
          {selectedItem.createdVia === "agent" && (
            <span className="flex items-center gap-1 rounded border border-[var(--border-default)] bg-[var(--surface-1)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              <Sparkles size={10} className="text-[var(--honeydo-honey-strong)]" /> Agent
            </span>
          )}
        </div>
        <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Title</label>
        <Input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]"><Clock size={14} /> Status</span>
          <select value={status} onChange={(event) => setStatus(toTodoStatus(event.target.value))} className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--input-bg)] px-3 text-sm text-[var(--text-primary)] outline-none">
            {TODO_STATUS_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" /> Priority</span>
          <select value={priority} onChange={(event) => setPriority(toTodoPriority(event.target.value))} className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--input-bg)] px-3 text-sm text-[var(--text-primary)] outline-none">
            {TODO_PRIORITY_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]"><Folder size={14} /> Type</span>
          <Input value={typeName} onChange={(event) => setTypeName(event.target.value)} />
        </label>
        <label className="space-y-2 text-sm">
          <span className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]"><Clock size={14} /> Due Date</span>
          <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </label>
      </div>

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Description</label>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="min-h-[120px] w-full resize-y rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--input-bg)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--focus-ring)]"
          placeholder="Add details, notes, or Markdown context..."
        />
      </div>

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <h3 className="mb-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]"><Link2 size={13} /> Linked Docs</h3>
        <div className="space-y-2">
          {linkedDocs.length === 0 && <div className="text-[13px] text-[var(--text-muted)]">No linked docs yet.</div>}
          {linkedDocs.map((doc) => (
            <div key={doc.id} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-2">
              <FileText size={14} className="text-[var(--text-muted)]" />
              <button type="button" className="min-w-0 flex-1 truncate text-left text-sm text-[var(--accent-strong)] hover:underline" onClick={() => { closeRightPanel(); navigate(`/docs?docId=${encodeURIComponent(doc.id)}`) }}>{doc.title}</button>
              <Button type="button" variant="ghost" size="sm" disabled={isSaving} onClick={() => handleUnlinkDoc(doc.id)}>Unlink</Button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <select value={docToLink} onChange={(event) => setDocToLink(event.target.value)} className="h-9 min-w-0 flex-1 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--input-bg)] px-3 text-sm text-[var(--text-primary)] outline-none" disabled={availableDocs.length === 0 || isSaving}>
            <option value="">{availableDocs.length === 0 ? "No docs available" : "Select a doc to link"}</option>
            {availableDocs.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}
          </select>
          <Button type="button" variant="secondary" size="sm" disabled={!docToLink || isSaving} onClick={handleLinkDoc}>Link</Button>
        </div>
      </div>

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <h3 className="mb-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]"><ExternalLink size={13} /> External Links</h3>
        <div className="space-y-2">
          {(selectedItem.links ?? []).length === 0 && <div className="text-[13px] text-[var(--text-muted)]">No external links yet.</div>}
          {(selectedItem.links ?? []).map((link, index) => (
            <div key={`${link.url}-${index}`} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-2">
              <ExternalLink size={14} className="text-[var(--text-muted)]" />
              <a href={link.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm text-[var(--accent-strong)] hover:underline">{link.title || link.url}</a>
              <Button type="button" variant="ghost" size="sm" disabled={isSaving} onClick={() => handleRemoveExternalLink(index)}>Remove</Button>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input value={linkTitle} onChange={(event) => setLinkTitle(event.target.value)} placeholder="Link title" disabled={isSaving} />
          <Input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://example.com" disabled={isSaving} />
          <Button type="button" variant="secondary" size="sm" disabled={!linkUrl.trim() || isSaving} onClick={handleAddExternalLink}>Add link</Button>
        </div>
      </div>

      {selectedItem.sourceRawText && (
        <div className="border-t border-[var(--border-subtle)] pt-4">
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Source Context</h3>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-1)] p-3 text-[13px] italic leading-relaxed text-[var(--text-secondary)]">
            &quot;{selectedItem.sourceRawText}&quot;
          </div>
        </div>
      )}

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <h3 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Timeline</h3>
        <dl className="grid gap-2 text-[13px] text-[var(--text-secondary)] sm:grid-cols-2">
          <TimelineItem label="Created" value={selectedItem.createdAt} />
          <TimelineItem label="Updated" value={selectedItem.updatedAt} />
          <TimelineItem label="Completed" value={selectedItem.completedAt} />
          <TimelineItem label="Archived" value={selectedItem.archivedAt} />
        </dl>
      </div>

      <div className="flex items-center gap-3 border-t border-[var(--border-subtle)] pt-4">
        <Button type="submit" disabled={isSaving || !title.trim()}><Save size={14} /> Save</Button>
        <Button type="button" variant="secondary" disabled={isSaving || selectedItem.status === "done"} onClick={handleComplete}><CheckCircle2 size={14} /> Mark done</Button>
        <Button type="button" variant="secondary" disabled={isSaving} onClick={handleArchive}><Archive size={14} /> Archive</Button>
        <Button type="button" variant="danger" disabled={isSaving} onClick={handleDelete}><Trash2 size={14} /> Delete</Button>
        {isSaving && <span className="text-xs text-[var(--text-muted)]">Saving...</span>}
        {!isSaving && saveFeedback === "saved" && <span className="text-xs text-[var(--text-muted)]">Saved.</span>}
        {updateTodoMutation.isError && <span className="text-xs text-[var(--danger)]">Save failed. Please retry.</span>}
        {deleteTodoMutation.isError && <span className="text-xs text-[var(--danger)]">Delete failed. Please retry.</span>}
      </div>
    </form>
  )
}

function TimelineItem({ label, value }: { label: string; value?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3">
      <dt className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">{label}</dt>
      <dd className="mt-1">{formatDateTime(value)}</dd>
    </div>
  )
}

function formatDateTime(value: string | undefined): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function isTodoStatus(value: string): value is (typeof TODO_STATUS_OPTIONS)[number] {
  return TODO_STATUS_OPTIONS.some((option) => option === value)
}

function toTodoStatus(value: string): (typeof TODO_STATUS_OPTIONS)[number] {
  return isTodoStatus(value) ? value : "active"
}

function isTodoPriority(value: string | undefined): value is (typeof TODO_PRIORITY_OPTIONS)[number] {
  return TODO_PRIORITY_OPTIONS.some((option) => option === value)
}

function toTodoPriority(value: string): (typeof TODO_PRIORITY_OPTIONS)[number] {
  return isTodoPriority(value) ? value : "P3"
}
