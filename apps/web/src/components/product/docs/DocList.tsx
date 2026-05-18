import { FileText, Lightbulb, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DocCard } from "./DocCard"
import type { PlanBeeDoc } from "@/features/docs/types"

interface DocListProps {
  docs: PlanBeeDoc[];
  activeDocId?: string;
  onSelect: (docId: string) => void;
  onCreate?: () => void;
  onCreateIdea?: () => void;
  isCreating?: boolean;
  search?: string;
  onSearchChange?: (value: string) => void;
}

export function DocList({ docs, activeDocId, onSelect, onCreate, onCreateIdea, isCreating = false, search = "", onSearchChange }: DocListProps) {
  return (
    <>
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[var(--text-primary)]">
          <FileText size={18} className="text-[var(--text-muted)]" /> Docs
        </h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isCreating} onClick={onCreateIdea} title="New idea note" aria-label="New idea note"><Lightbulb size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isCreating} onClick={onCreate} title="New document" aria-label="New document"><Plus size={16} /></Button>
        </div>
      </div>
      <div className="shrink-0 border-b border-[var(--border-hairline)] p-4">
        <Input value={search} onChange={(event) => onSearchChange?.(event.target.value)} placeholder="Search documents..." />
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {docs.map((doc) => <DocCard key={doc.id} doc={doc} selected={activeDocId === doc.id} onSelect={() => onSelect(doc.id)} />)}
        {docs.length === 0 && <div className="px-2 py-6 text-sm text-[var(--text-muted)]">No documents match your search.</div>}
      </div>
    </>
  )
}
