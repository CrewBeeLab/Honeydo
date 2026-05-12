import { Link as LinkIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { Key } from "react"

interface DocCardProps {
  key?: Key;
  doc: { id: string; title: string; source: string; date: string; todosCount: number; tags: string[] };
  selected?: boolean;
  onSelect?: () => void;
}

export function DocCard({ doc, selected, onSelect }: DocCardProps) {
  return (
    <div
      onClick={onSelect}
      className={cn(
        "p-4 rounded-[var(--radius-card)] cursor-pointer border transition-colors relative overflow-hidden",
        selected
          ? "bg-[var(--surface-2)] border-[var(--border-default)]"
          : "bg-transparent border-transparent hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]"
      )}
    >
      {selected && <div className="absolute left-0 top-4 bottom-4 w-[2px] rounded-r-md bg-[var(--accent)]" />}
      <div className={cn("font-medium text-sm mb-2 line-clamp-1", selected ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]")}>{doc.title}</div>
      <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
        <span className="truncate max-w-[80px]">{doc.source}</span>
        <span>•</span>
        <span>{doc.date}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {doc.tags.map((tag) => <Badge key={tag} variant="neutral">#{tag}</Badge>)}
        {doc.todosCount > 0 && <Badge variant="signal" className="ml-auto"><LinkIcon size={10} /> {doc.todosCount} Todos</Badge>}
      </div>
    </div>
  )
}
