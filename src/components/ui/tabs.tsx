import * as React from "react"
import { cn } from "@/lib/utils"

interface TabsProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  items: Array<{ value: T; label: React.ReactNode; icon?: React.ReactNode }>;
  className?: string;
}

export function Tabs<T extends string>({ value, onValueChange, items, className }: TabsProps<T>) {
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-1", className)}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onValueChange(item.value)}
          className={cn(
            "relative flex h-7 items-center gap-1.5 rounded-md border px-3 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]",
            value === item.value
              ? "border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-primary)] after:absolute after:bottom-[3px] after:left-2.5 after:right-2.5 after:h-[2px] after:rounded-full after:bg-[var(--accent)] after:opacity-80 after:content-['']"
              : "border-transparent text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-secondary)]"
          )}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  )
}
