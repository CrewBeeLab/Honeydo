import { useState } from "react"
import { DocumentLayout } from "@/components/layout/DocumentLayout"
import { DocEditor, DocEditorToolbar } from "@/components/product/docs/DocEditor"
import { DocList } from "@/components/product/docs/DocList"
import { useDocsQuery } from "@/features/docs/hooks"

export default function Docs() {
  const [activeDocId, setActiveDocId] = useState<string | undefined>()
  const [previewMode, setPreviewMode] = useState(true)
  const docsQuery = useDocsQuery()
  const docs = docsQuery.data ?? []
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0]

  if (docsQuery.isLoading) return <div className="p-8 text-sm text-[var(--text-muted)]">Loading documents...</div>
  if (docsQuery.isError) return <div className="p-8 text-sm text-[var(--danger)]">Docs failed to load. Check the API service and retry.</div>
  if (!activeDoc) return <div className="p-8 text-sm text-[var(--text-muted)]">No documents yet. Generate one from Agent or Council, or create a manual note in a later iteration.</div>

  return (
    <DocumentLayout
      sidebar={<DocList docs={docs} activeDocId={activeDocId} onSelect={setActiveDocId} />}
      toolbar={<DocEditorToolbar doc={activeDoc} previewMode={previewMode} onPreviewModeChange={setPreviewMode} />}
    >
      <DocEditor doc={activeDoc} previewMode={previewMode} />
    </DocumentLayout>
  )
}
