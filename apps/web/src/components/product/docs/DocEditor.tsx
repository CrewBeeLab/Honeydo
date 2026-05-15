import { Download, Edit3, Eye, Link as LinkIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Tabs } from "@/components/ui/tabs"
import { MarkdownPreview } from "./MarkdownPreview"
import type { MarkdownDocument } from "@/features/docs/types"

interface DocEditorToolbarProps {
  doc: MarkdownDocument;
  previewMode: boolean;
  onPreviewModeChange: (value: boolean) => void;
}

export function DocEditorToolbar({ doc, previewMode, onPreviewModeChange }: DocEditorToolbarProps) {
  return (
    <div className="flex h-full items-center justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <input value={doc.title} readOnly className="w-[300px] truncate border-none bg-transparent text-[15px] font-semibold tracking-tight text-[var(--text-primary)] focus:outline-none" />
        <span className="flex h-6 items-center rounded-md border border-[var(--border-default)] bg-[var(--surface-2)] px-2 py-1 text-[11px] text-[var(--text-muted)]">Source: {doc.source}</span>
      </div>
      <div className="flex items-center gap-2">
        <Tabs
          value={previewMode ? "preview" : "edit"}
          onValueChange={(value) => onPreviewModeChange(value === "preview")}
          items={[{ value: "edit", label: "Edit", icon: <Edit3 size={12} /> }, { value: "preview", label: "Preview", icon: <Eye size={12} /> }]}
        />
        <Separator className="h-4 w-px" />
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Link to Todo"><LinkIcon size={12} /></Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Export Markdown"><Download size={12} /></Button>
      </div>
    </div>
  )
}

interface DocEditorProps {
  doc: MarkdownDocument;
  previewMode: boolean;
}

export function DocEditor({ doc, previewMode }: DocEditorProps) {
  if (!previewMode) {
    return <textarea value={doc.markdown} readOnly className="h-[500px] w-full resize-none rounded-[var(--pb-radius-2xl)] border border-[var(--pb-border-subtle)] bg-transparent p-8 font-mono text-sm leading-relaxed text-[var(--pb-text-secondary)] shadow-[var(--pb-shadow-card)] focus:outline-none" />
  }

  return (
    <div className="pb-doc-reader">
      <MarkdownPreview>
        {renderMarkdownPreview(doc.markdown, doc.title)}
      </MarkdownPreview>
    </div>
  )
}

function renderMarkdownPreview(markdown: string, fallbackTitle: string): ReactNode[] {
  const lines = markdown.trim() ? markdown.split("\n") : [`# ${fallbackTitle}`, "", "暂无内容。"]
  return lines.map((line, index) => {
    const key = `${index}-${line}`
    if (line.startsWith("# ")) return <h1 key={key}>{line.slice(2)}</h1>
    if (line.startsWith("## ")) return <h2 key={key}>{line.slice(3)}</h2>
    if (line.startsWith("> ")) return <blockquote key={key}>{line.slice(2)}</blockquote>
    if (line.startsWith("- [x] ")) {
      return <p key={key} className="flex items-center gap-3"><Checkbox checked readOnly /><span className="line-through text-[var(--text-muted)]">{line.slice(6)}</span></p>
    }
    if (line.startsWith("- [ ] ")) {
      return <p key={key} className="flex items-center gap-3"><Checkbox readOnly /><span>{line.slice(6)}</span></p>
    }
    if (line.startsWith("- ")) return <li key={key}>{line.slice(2)}</li>
    if (!line.trim()) return <div key={key} className="h-2" />
    return <p key={key}>{line}</p>
  })
}
