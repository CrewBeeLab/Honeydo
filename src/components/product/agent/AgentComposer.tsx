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
    <Surface variant="raised" radius="panel" className="relative mx-auto flex w-full max-w-[var(--content-max-md)] flex-col gap-2 bg-[var(--composer-bg)] p-3 focus-within:border-[var(--accent-border)] focus-within:ring-2 focus-within:ring-[var(--accent-focus-ring)]">
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-h-[50px] border-none bg-transparent pr-16 text-[15px] focus:ring-0"
      />
      <div className="absolute bottom-3 right-3 flex items-center gap-2">
        {showAttach && (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--text-muted)]">
            <Paperclip size={18} />
          </Button>
        )}
        <Button variant="quiet" size="icon" className="h-8 w-8">
          <Send size={14} className="ml-0.5" />
        </Button>
      </div>
    </Surface>
  )
}
