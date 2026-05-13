import { Paperclip, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Surface } from "@/components/ui/surface"

interface AgentComposerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  showAttach?: boolean;
}

export function AgentComposer({ value, onChange, placeholder = "Type a command to manage todos...", showAttach = true }: AgentComposerProps) {
  return (
    <div className="pb-composer">
      <div className="flex flex-col min-w-0">
        <Textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="min-h-[32px] border-none bg-transparent resize-none overflow-hidden outline-none ring-0 focus-visible:ring-0 focus-visible:border-none p-0 text-sm text-[var(--pb-text-primary)] placeholder-[var(--pb-text-faint)]"
        />
      </div>
      <div className="flex items-end gap-2 pb-0.5">
        {showAttach && (
          <button className="h-8 w-8 flex items-center justify-center text-[var(--pb-text-muted)] hover:text-[var(--pb-text-secondary)]">
            <Paperclip size={18} />
          </button>
        )}
        <button className="pb-send-button flex items-center justify-center">
          <Send size={14} className="ml-0.5" />
        </button>
      </div>
    </div>
  )
}
