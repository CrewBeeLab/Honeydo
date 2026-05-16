import { FileText, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DocCard } from "./DocCard"
import type { PlanBeeDoc } from "@/features/docs/types"

interface DocListProps {
  docs: PlanBeeDoc[];
  activeDocId?: string;
  onSelect: (docId: string) => void;
  onCreate?: () => void;
  isCreating?: boolean;
}

export function DocList({ docs, activeDocId, onSelect, onCreate, isCreating = false }: DocListProps) {
  return (
    <>
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[var(--text-primary)]">
          <FileText size={18} className="text-[var(--text-muted)]" /> Docs
        </h2>
        <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isCreating} onClick={onCreate} title="New document"><Plus size={16} /></Button>
      </div>
      <div className="shrink-0 border-b border-[var(--border-hairline)] p-4">
        <Input placeholder="Search documents..." />
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {docs.map((doc) => <DocCard key={doc.id} doc={doc} selected={activeDocId === doc.id} onSelect={() => onSelect(doc.id)} />)}
      </div>
    </>
  )
}
