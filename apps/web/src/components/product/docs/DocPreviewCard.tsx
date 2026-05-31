import { FileText, Save, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface DocPreviewCardProps {
  sourceLabel: string;
  title: string;
  markdown: string;
  isSaving?: boolean;
  error?: string;
  onTitleChange: (value: string) => void;
  onMarkdownChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function DocPreviewCard({ sourceLabel, title, markdown, isSaving = false, error, onTitleChange, onMarkdownChange, onSave, onCancel }: DocPreviewCardProps) {
  return (
    <section className="honeydo-agent-card w-full max-w-[var(--content-max-sm)] p-5">
      <div className="honeydo-agent-kicker mb-4">
        <FileText size={13} />
        <span>Markdown Draft · {sourceLabel}</span>
      </div>

      <div className="mb-4">
        <h3 className="honeydo-title text-base">Review before saving to Docs</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">This draft has not been saved yet. Review the title and Markdown content, then save it to Docs.</p>
      </div>

      <div className="space-y-3">
        <label className="block space-y-2 text-sm">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Title</span>
          <Input value={title} onChange={(event) => onTitleChange(event.target.value)} maxLength={120} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Markdown</span>
          <textarea
            value={markdown}
            onChange={(event) => onMarkdownChange(event.target.value)}
            className="max-h-[360px] min-h-[220px] w-full resize-y rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--input-bg)] p-4 font-mono text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--focus-ring)]"
            placeholder="Markdown draft"
          />
        </label>
      </div>

      {error && <div className="mt-3 text-xs text-[var(--danger)]" role="alert">{error}</div>}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--honeydo-border-subtle)] pt-4">
        <Button type="button" variant="secondary" size="sm" disabled={isSaving || !title.trim()} onClick={onSave}><Save size={14} /> {isSaving ? "Saving" : "Save to Docs"}</Button>
        <Button type="button" variant="ghost" size="sm" disabled={isSaving} onClick={onCancel}><X size={14} /> Cancel draft</Button>
      </div>
    </section>
  )
}
