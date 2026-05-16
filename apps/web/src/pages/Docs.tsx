import { useEffect, useMemo, useState } from "react"
import { Link2, Search, X } from "lucide-react"
import { DocumentLayout } from "@/components/layout/DocumentLayout"
import { DocEditor, DocEditorToolbar } from "@/components/product/docs/DocEditor"
import { DocList } from "@/components/product/docs/DocList"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCreateDocMutation, useDocsQuery, useLinkDocToTodoMutation, useUnlinkDocFromTodoMutation, useUpdateDocMutation } from "@/features/docs/hooks"
import type { MarkdownDocument } from "@/features/docs/types"
import { useTodosQuery } from "@/features/todos/hooks"
import type { WorkItem } from "@/types"

export default function Docs() {
  const [activeDocId, setActiveDocId] = useState<string | undefined>()
  const [previewMode, setPreviewMode] = useState(true)
  const [draftTitle, setDraftTitle] = useState("")
  const [draftMarkdown, setDraftMarkdown] = useState("")
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")
  const [linkPanelOpen, setLinkPanelOpen] = useState(false)
  const [todoSearch, setTodoSearch] = useState("")
  const docsQuery = useDocsQuery()
  const todosQuery = useTodosQuery()
  const createDocMutation = useCreateDocMutation()
  const updateDocMutation = useUpdateDocMutation()
  const linkDocToTodoMutation = useLinkDocToTodoMutation()
  const unlinkDocFromTodoMutation = useUnlinkDocFromTodoMutation()
  const docs = docsQuery.data ?? []
  const todos = todosQuery.data ?? []
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0]
  const isDirty = Boolean(activeDoc && (draftTitle !== activeDoc.title || draftMarkdown !== activeDoc.markdown))

  useEffect(() => {
    if (!activeDoc) return
    setDraftTitle(activeDoc.title)
    setDraftMarkdown(activeDoc.markdown)
    setCopyState("idle")
    setTodoSearch("")
  }, [activeDoc?.id])

  const emptyMarkdown = useMemo(() => "# Untitled Note\n\n## Notes\n\n", [])

  function handleCreateDoc() {
    createDocMutation.mutate(
      { title: "Untitled Note", content: emptyMarkdown, sourceType: "manual" },
      {
        onSuccess: (doc) => {
          setActiveDocId(doc.id)
          setPreviewMode(false)
        },
      },
    )
  }

  function handleSaveDoc() {
    if (!activeDoc || !draftTitle.trim()) return
    updateDocMutation.mutate(
      { docId: activeDoc.id, title: draftTitle.trim(), content: draftMarkdown },
      {
        onSuccess: (doc) => {
          setActiveDocId(doc.id)
          setDraftTitle(doc.title)
          setDraftMarkdown(doc.markdown)
        },
      },
    )
  }

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(draftMarkdown)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  function handleLinkTodo(todoId: string) {
    if (!activeDoc || linkDocToTodoMutation.isPending) return
    linkDocToTodoMutation.mutate({ docId: activeDoc.id, todoId })
  }

  function handleUnlinkTodo(todoId: string) {
    if (!activeDoc || unlinkDocFromTodoMutation.isPending) return
    unlinkDocFromTodoMutation.mutate({ docId: activeDoc.id, todoId })
  }

  if (docsQuery.isLoading) return <div className="p-8 text-sm text-[var(--text-muted)]">Loading documents...</div>
  if (docsQuery.isError) return <div className="p-8 text-sm text-[var(--danger)]">Docs failed to load. Check the API service and retry.</div>
  if (!activeDoc) return (
    <div className="p-8 text-sm text-[var(--text-muted)]">
      <div className="mb-4">No documents yet. Generate one from Agent or Council, or create a manual note.</div>
      <Button variant="secondary" disabled={createDocMutation.isPending} onClick={handleCreateDoc}>Create manual note</Button>
    </div>
  )

  return (
    <DocumentLayout
      sidebar={<DocList docs={docs} activeDocId={activeDoc.id} onSelect={setActiveDocId} onCreate={handleCreateDoc} isCreating={createDocMutation.isPending} />}
      toolbar={<DocEditorToolbar doc={activeDoc} title={draftTitle} onTitleChange={setDraftTitle} previewMode={previewMode} onPreviewModeChange={setPreviewMode} isDirty={isDirty} isSaving={updateDocMutation.isPending} copyState={copyState} onSave={handleSaveDoc} onLinkTodo={() => setLinkPanelOpen((open) => !open)} onCopy={handleCopyMarkdown} />}
    >
      <DocEditor doc={activeDoc} markdown={draftMarkdown} onMarkdownChange={setDraftMarkdown} previewMode={previewMode} />
      {linkPanelOpen && (
        <DocTodoLinksPanel
          doc={activeDoc}
          todos={todos}
          isLoadingTodos={todosQuery.isLoading}
          search={todoSearch}
          onSearchChange={setTodoSearch}
          isLinking={linkDocToTodoMutation.isPending}
          isUnlinking={unlinkDocFromTodoMutation.isPending}
          onLinkTodo={handleLinkTodo}
          onUnlinkTodo={handleUnlinkTodo}
        />
      )}
      {copyState === "failed" && <div className="px-10 pb-6 text-xs text-[var(--danger)]">Copy failed. Select and copy the Markdown manually.</div>}
    </DocumentLayout>
  )
}

function DocTodoLinksPanel({ doc, todos, isLoadingTodos, search, onSearchChange, isLinking, isUnlinking, onLinkTodo, onUnlinkTodo }: { doc: MarkdownDocument; todos: WorkItem[]; isLoadingTodos: boolean; search: string; onSearchChange: (value: string) => void; isLinking: boolean; isUnlinking: boolean; onLinkTodo: (todoId: string) => void; onUnlinkTodo: (todoId: string) => void }) {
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
