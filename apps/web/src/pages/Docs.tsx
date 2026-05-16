import { useEffect, useMemo, useState } from "react"
import { DocumentLayout } from "@/components/layout/DocumentLayout"
import { DocEditor, DocEditorToolbar } from "@/components/product/docs/DocEditor"
import { DocList } from "@/components/product/docs/DocList"
import { Button } from "@/components/ui/button"
import { useCreateDocMutation, useDocsQuery, useUpdateDocMutation } from "@/features/docs/hooks"

export default function Docs() {
  const [activeDocId, setActiveDocId] = useState<string | undefined>()
  const [previewMode, setPreviewMode] = useState(true)
  const [draftTitle, setDraftTitle] = useState("")
  const [draftMarkdown, setDraftMarkdown] = useState("")
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")
  const docsQuery = useDocsQuery()
  const createDocMutation = useCreateDocMutation()
  const updateDocMutation = useUpdateDocMutation()
  const docs = docsQuery.data ?? []
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0]
  const isDirty = Boolean(activeDoc && (draftTitle !== activeDoc.title || draftMarkdown !== activeDoc.markdown))

  useEffect(() => {
    if (!activeDoc) return
    setDraftTitle(activeDoc.title)
    setDraftMarkdown(activeDoc.markdown)
    setCopyState("idle")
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
      toolbar={<DocEditorToolbar doc={activeDoc} title={draftTitle} onTitleChange={setDraftTitle} previewMode={previewMode} onPreviewModeChange={setPreviewMode} isDirty={isDirty} isSaving={updateDocMutation.isPending} copyState={copyState} onSave={handleSaveDoc} onCopy={handleCopyMarkdown} />}
    >
      <DocEditor doc={activeDoc} markdown={draftMarkdown} onMarkdownChange={setDraftMarkdown} previewMode={previewMode} />
      {copyState === "failed" && <div className="px-10 pb-6 text-xs text-[var(--danger)]">Copy failed. Select and copy the Markdown manually.</div>}
    </DocumentLayout>
  )
}
