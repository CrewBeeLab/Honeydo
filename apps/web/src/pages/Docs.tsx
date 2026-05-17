import { useEffect, useMemo, useState } from "react"
import { DocumentLayout } from "@/components/layout/DocumentLayout"
import { DocEditor, DocEditorToolbar } from "@/components/product/docs/DocEditor"
import { DocList } from "@/components/product/docs/DocList"
import { DocTodoLinksPanel } from "@/components/product/docs/DocTodoLinksPanel"
import { Button } from "@/components/ui/button"
import { useCreateDocMutation, useDeleteDocMutation, useDocsQuery, useLinkDocToTodoMutation, useUnlinkDocFromTodoMutation, useUpdateDocMutation } from "@/features/docs/hooks"
import { useTodosQuery } from "@/features/todos/hooks"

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
  const deleteDocMutation = useDeleteDocMutation()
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
      toolbar={<DocEditorToolbar doc={activeDoc} title={draftTitle} onTitleChange={setDraftTitle} previewMode={previewMode} onPreviewModeChange={setPreviewMode} isDirty={isDirty} isSaving={updateDocMutation.isPending} isDeleting={deleteDocMutation.isPending} copyState={copyState} onSave={handleSaveDoc} onLinkTodo={() => setLinkPanelOpen((open) => !open)} onCopy={handleCopyMarkdown} onDelete={handleDeleteDoc} />}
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
