import { Check, Copy, Download, Edit3, Eye, Link as LinkIcon, Save, Trash2 } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Tabs } from "@/components/ui/tabs"
import { MarkdownPreview } from "./MarkdownPreview"
import type { MarkdownDocument } from "@/features/docs/types"

interface DocEditorToolbarProps {
  doc: MarkdownDocument;
  title: string;
  onTitleChange: (value: string) => void;
  previewMode: boolean;
  onPreviewModeChange: (value: boolean) => void;
  isDirty?: boolean;
  isSaving?: boolean;
  isDeleting?: boolean;
  copyState?: "idle" | "copied" | "failed";
  onSave?: () => void;
  onLinkTodo?: () => void;
  onCopy?: () => void;
  onExport?: () => void;
  onDelete?: () => void;
}

export function DocEditorToolbar({ doc, title, onTitleChange, previewMode, onPreviewModeChange, isDirty = false, isSaving = false, isDeleting = false, copyState = "idle", onSave, onLinkTodo, onCopy, onExport, onDelete }: DocEditorToolbarProps) {
  return (
    <div className="flex h-full items-center justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <input aria-label="Document title" value={title} onChange={(event) => onTitleChange(event.target.value)} className="w-[300px] truncate border-none bg-transparent text-[15px] font-semibold tracking-tight text-[var(--text-primary)] focus:outline-none" />
        <span className="flex h-6 items-center rounded-md border border-[var(--border-default)] bg-[var(--surface-2)] px-2 py-1 text-[11px] text-[var(--text-muted)]">Source: {doc.source}</span>
        {isDirty && <span className="text-[11px] text-[var(--text-muted)]">Unsaved changes</span>}
      </div>
      <div className="flex items-center gap-2">
        <Tabs
          value={previewMode ? "preview" : "edit"}
          onValueChange={(value) => onPreviewModeChange(value === "preview")}
          items={[{ value: "edit", label: "Edit", icon: <Edit3 size={12} /> }, { value: "preview", label: "Preview", icon: <Eye size={12} /> }]}
        />
        <Separator className="h-4 w-px" />
        <Button variant="secondary" size="sm" disabled={!isDirty || isSaving || !title.trim()} onClick={onSave}><Save size={12} /> {isSaving ? "Saving" : "Save"}</Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Link to Todo" aria-label="Link to Todo" onClick={onLinkTodo}><LinkIcon size={12} /></Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Copy Markdown" aria-label="Copy Markdown" onClick={onCopy}>{copyState === "copied" ? <Check size={12} /> : <Copy size={12} />}</Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Export Markdown" aria-label="Export Markdown" onClick={onExport}><Download size={12} /></Button>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-[var(--danger)]" title="Delete document" aria-label="Delete document" disabled={isDeleting} onClick={onDelete}><Trash2 size={12} /></Button>
      </div>
    </div>
  )
}

interface DocEditorProps {
  doc: MarkdownDocument;
  markdown: string;
  onMarkdownChange: (value: string) => void;
  previewMode: boolean;
}

export function DocEditor({ doc, markdown, onMarkdownChange, previewMode }: DocEditorProps) {
  if (!previewMode) {
    return <textarea aria-label="Document markdown" value={markdown} onChange={(event) => onMarkdownChange(event.target.value)} className="h-[500px] w-full resize-y rounded-[var(--honeydo-radius-2xl)] border border-[var(--honeydo-border-subtle)] bg-transparent p-8 font-mono text-sm leading-relaxed text-[var(--honeydo-text-secondary)] shadow-[var(--honeydo-shadow-card)] focus:outline-none" />
  }

  return (
    <div className="honeydo-doc-reader">
      <MarkdownPreview>
        {renderMarkdownPreview(markdown, doc.title)}
      </MarkdownPreview>
    </div>
  )
}

function renderMarkdownPreview(markdown: string, fallbackTitle: string): ReactNode[] {
  const lines = markdown.trim() ? markdown.split("\n") : [`# ${fallbackTitle}`, "", "暂无内容。"]
  const nodes: ReactNode[] = []
  let codeBuffer: string[] = []
  let codeStart = -1

  lines.forEach((line, index) => {
    const key = `${index}-${line}`
    if (line.startsWith("```")) {
      if (codeStart >= 0) {
        nodes.push(<pre key={`code-${codeStart}-${index}`} className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 text-sm"><code>{codeBuffer.join("\n")}</code></pre>)
        codeBuffer = []
        codeStart = -1
      } else {
        codeStart = index
      }
      return
    }
    if (codeStart >= 0) {
      codeBuffer.push(line)
      return
    }
    if (line.startsWith("# ")) { nodes.push(<h1 key={key}>{line.slice(2)}</h1>); return }
    if (line.startsWith("## ")) { nodes.push(<h2 key={key}>{line.slice(3)}</h2>); return }
    if (line.startsWith("> ")) { nodes.push(<blockquote key={key}>{line.slice(2)}</blockquote>); return }
    if (line.startsWith("- [x] ")) {
      nodes.push(<p key={key} className="flex items-center gap-3"><Checkbox checked readOnly /><span className="line-through text-[var(--text-muted)]">{line.slice(6)}</span></p>)
      return
    }
    if (line.startsWith("- [ ] ")) {
      nodes.push(<p key={key} className="flex items-center gap-3"><Checkbox readOnly /><span>{line.slice(6)}</span></p>)
      return
    }
    if (line.startsWith("- ")) { nodes.push(<li key={key}>{line.slice(2)}</li>); return }
    if (!line.trim()) { nodes.push(<div key={key} className="h-2" />); return }
    nodes.push(<p key={key}>{line}</p>)
  })

  if (codeStart >= 0) {
    nodes.push(<pre key={`code-${codeStart}-open`} className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 text-sm"><code>{codeBuffer.join("\n")}</code></pre>)
  }

  return nodes
}
