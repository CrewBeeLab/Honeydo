import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { DocumentLayout } from "@/components/layout/DocumentLayout"
import { DocEditor, DocEditorToolbar } from "@/components/product/docs/DocEditor"
import { DocList } from "@/components/product/docs/DocList"
import { DocTodoLinksPanel } from "@/components/product/docs/DocTodoLinksPanel"
import { Button } from "@/components/ui/button"
import { useCreateDocMutation, useDeleteDocMutation, useDocsQuery, useLinkDocToTodoMutation, useUnlinkDocFromTodoMutation, useUpdateDocMutation } from "@/features/docs/hooks"
import { useTodosQuery } from "@/features/todos/hooks"

export default function Docs() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeDocId, setActiveDocId] = useState<string | undefined>()
  const [previewMode, setPreviewMode] = useState(true)
  const [draftTitle, setDraftTitle] = useState("")
  const [draftMarkdown, setDraftMarkdown] = useState("")
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")
  const [linkPanelOpen, setLinkPanelOpen] = useState(false)
  const [todoSearch, setTodoSearch] = useState("")
  const [docSearch, setDocSearch] = useState("")
  const docsQuery = useDocsQuery()
  const todosQuery = useTodosQuery()
  const createDocMutation = useCreateDocMutation()
  const updateDocMutation = useUpdateDocMutation()
  const deleteDocMutation = useDeleteDocMutation()
  const linkDocToTodoMutation = useLinkDocToTodoMutation()
  const unlinkDocFromTodoMutation = useUnlinkDocFromTodoMutation()
  const docs = docsQuery.data ?? []
  const todos = todosQuery.data ?? []
  const filteredDocs = useMemo(() => filterDocs(docs, docSearch), [docs, docSearch])
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? filteredDocs[0] ?? docs[0]
  const isDirty = Boolean(activeDoc && (draftTitle !== activeDoc.title || draftMarkdown !== activeDoc.markdown))

  useEffect(() => {
    const search = searchParams.get("search") ?? ""
    setDocSearch((current) => current === search ? current : search)
  }, [searchParams])

  useEffect(() => {
    const docId = searchParams.get("docId")
    if (docId && docs.some((doc) => doc.id === docId)) setActiveDocId(docId)
  }, [docs, searchParams])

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
          setSearchParams({ docId: doc.id })
          setPreviewMode(false)
        },
      },
    )
  }

  function handleCreateIdeaNote() {
    createDocMutation.mutate(
      { title: "Idea Note", content: "# Idea Note\n\n## Idea\n\n## Why it matters\n\n## Next action\n\n- [ ] ", sourceType: "idea_note" },
      {
        onSuccess: (doc) => {
          setActiveDocId(doc.id)
          setSearchParams({ docId: doc.id })
          setPreviewMode(false)
          setDocSearch("")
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

  function handleDeleteDoc() {
    if (!activeDoc || deleteDocMutation.isPending) return
    const confirmed = window.confirm(`Delete "${activeDoc.title}"? This archives the document and keeps linked Todos intact.`)
    if (!confirmed) return
    const nextDoc = docs.find((doc) => doc.id !== activeDoc.id)
    deleteDocMutation.mutate(activeDoc.id, {
      onSuccess: () => {
        setActiveDocId(nextDoc?.id)
        setLinkPanelOpen(false)
      },
    })
  }

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(draftMarkdown)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  function handleExportMarkdown() {
    if (!activeDoc) return
    const blob = new Blob([draftMarkdown], { type: "text/markdown;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${toSafeFileName(draftTitle || activeDoc.title)}.md`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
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
      <div className="flex gap-2">
        <Button variant="secondary" disabled={createDocMutation.isPending} onClick={handleCreateDoc}>Create manual note</Button>
        <Button variant="ghost" disabled={createDocMutation.isPending} onClick={handleCreateIdeaNote}>Create idea note</Button>
      </div>
    </div>
  )

  return (
    <DocumentLayout
      sidebar={<DocList docs={filteredDocs} activeDocId={activeDoc.id} onSelect={(docId) => { setActiveDocId(docId); setSearchParams(buildDocSearchParams(docSearch, docId)) }} onCreate={handleCreateDoc} onCreateIdea={handleCreateIdeaNote} isCreating={createDocMutation.isPending} search={docSearch} onSearchChange={(value) => { setDocSearch(value); setSearchParams(buildDocSearchParams(value, activeDoc?.id), { replace: true }) }} />}
      toolbar={<DocEditorToolbar doc={activeDoc} title={draftTitle} onTitleChange={setDraftTitle} previewMode={previewMode} onPreviewModeChange={setPreviewMode} isDirty={isDirty} isSaving={updateDocMutation.isPending} isDeleting={deleteDocMutation.isPending} copyState={copyState} onSave={handleSaveDoc} onLinkTodo={() => setLinkPanelOpen((open) => !open)} onCopy={handleCopyMarkdown} onExport={handleExportMarkdown} onDelete={handleDeleteDoc} />}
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
      {deleteDocMutation.isError && <div className="px-10 pb-6 text-xs text-[var(--danger)]">Delete failed. Please retry.</div>}
    </DocumentLayout>
  )
}

function filterDocs<T extends { title: string; markdown: string; source: string; tags?: string[] }>(docs: T[], search: string): T[] {
  const query = search.trim().toLowerCase()
  if (!query) return docs
  return docs.filter((doc) => {
    const haystack = [doc.title, doc.markdown, doc.source, ...(doc.tags ?? [])].join("\n").toLowerCase()
    return haystack.includes(query)
  })
}

function toSafeFileName(value: string): string {
  return value.trim().replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").replace(/\s+/g, " ").slice(0, 80) || "honeydo-doc"
}

function buildDocSearchParams(search: string, docId?: string): Record<string, string> {
  return Object.fromEntries([
    ...(search.trim() ? [["search", search.trim()]] : []),
    ...(docId ? [["docId", docId]] : []),
  ])
}
