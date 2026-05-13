import { useState } from "react"
import { DocumentLayout } from "@/components/layout/DocumentLayout"
import { DocEditor, DocEditorToolbar } from "@/components/product/docs/DocEditor"
import { DocList } from "@/components/product/docs/DocList"
import { useDocsQuery } from "@/features/docs/hooks"

export default function Docs() {
  const [activeDocId, setActiveDocId] = useState("1")
  const [previewMode, setPreviewMode] = useState(true)
  const { data: docs = [] } = useDocsQuery()
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0]

  if (!activeDoc) return <div className="p-8 text-sm text-[var(--text-muted)]">Loading documents...</div>

  return (
    <DocumentLayout
      sidebar={<DocList docs={docs} activeDocId={activeDocId} onSelect={setActiveDocId} />}
      toolbar={<DocEditorToolbar doc={activeDoc} previewMode={previewMode} onPreviewModeChange={setPreviewMode} />}
    >
      <DocEditor doc={activeDoc} previewMode={previewMode} />
    </DocumentLayout>
  )
}
