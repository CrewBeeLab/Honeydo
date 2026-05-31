import { useId, useLayoutEffect, useRef } from "react"
import { Loader2, Paperclip, Send, Square } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

interface AgentComposerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  showAttach?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  isBusy?: boolean;
  busyLabel?: string;
  error?: string;
  suggestions?: string[];
  onSubmit?: () => void;
  onRetry?: () => void;
  onStop?: () => void;
  onSuggestionSelect?: (suggestion: string) => void;
}

export function AgentComposer({ value, onChange, placeholder = "Tell Honeydo Agent what to add, organize, or find...", ariaLabel = "Message Honeydo Agent", showAttach = true, disabled = false, disabledReason, isBusy = false, busyLabel = "Honeydo Agent is working...", error, suggestions = [], onSubmit, onRetry, onStop, onSuggestionSelect }: AgentComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isComposingRef = useRef(false)
  const hintId = useId()
  const errorId = useId()
  const canSubmit = Boolean(value.trim()) && !disabled && !isBusy
  const helperText = disabled && disabledReason ? disabledReason : "Enter to send · Shift+Enter for newline"

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [value])

  return (
    <div className="space-y-2">
      {suggestions.length > 0 && !value.trim() && !disabled && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => onSuggestionSelect?.(suggestion)} className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]">
              {suggestion}
            </button>
          ))}
        </div>
      )}
      <form
        className="honeydo-composer"
        data-disabled={disabled ? "true" : undefined}
        data-busy={isBusy ? "true" : undefined}
        data-invalid={error ? "true" : undefined}
        aria-busy={isBusy}
        onSubmit={(event) => {
          event.preventDefault()
          if (canSubmit) onSubmit?.()
        }}
      >
        <div className="min-w-0">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onCompositionStart={() => {
              isComposingRef.current = true
            }}
            onCompositionEnd={() => {
              isComposingRef.current = false
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && !isComposingRef.current) {
                event.preventDefault()
                if (canSubmit) onSubmit?.()
              }
            }}
            placeholder={placeholder}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : hintId}
            rows={1}
            wrap="soft"
            className="honeydo-composer-input min-h-[32px] resize-none overflow-y-auto rounded-none border-none bg-transparent p-0 text-sm text-[var(--honeydo-text-primary)] outline-none ring-0 placeholder:text-[var(--honeydo-text-muted)] focus-visible:border-none focus-visible:ring-0 disabled:opacity-100"
          />
        </div>
        <div className="honeydo-composer-footer">
          <div id={error ? errorId : hintId} className={cn("honeydo-composer-status", error && "honeydo-composer-status-error")} role={error ? "alert" : "status"} aria-live="polite">
            {error ? <>{error}</> : isBusy ? <><Loader2 size={12} className="animate-spin" aria-hidden="true" /> {busyLabel}</> : <>{helperText}</>}
          </div>
          <div className="honeydo-composer-actions">
            {showAttach && (
              <button type="button" className="honeydo-composer-icon-button" disabled={disabled || isBusy} title="Attachments are reserved for a later PRD slice" aria-label="Attach context">
                <Paperclip size={18} aria-hidden="true" />
              </button>
            )}
            {error && onRetry && !isBusy && (
              <button type="button" onClick={onRetry} disabled={!canSubmit} className="rounded-md border border-[var(--border-default)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-50">
                Retry
              </button>
            )}
            {isBusy && onStop ? (
              <button type="button" onClick={onStop} className="honeydo-send-button flex items-center justify-center" aria-label="Stop response">
                <Square size={12} aria-hidden="true" />
              </button>
            ) : isBusy ? (
              <button type="submit" disabled className="honeydo-send-button flex items-center justify-center" aria-label="Sending message">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" disabled={!canSubmit} className="honeydo-send-button flex items-center justify-center disabled:opacity-50" aria-label="Send message">
                <Send size={14} className="ml-0.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
