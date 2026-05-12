import * as React from "react"
import { cn } from "@/lib/utils"

export type CheckboxProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    className={cn(
      "h-4 w-4 shrink-0 appearance-none rounded-[4px] border border-[var(--border-strong)] bg-[var(--input-bg)] transition-colors checked:border-[var(--accent)] checked:bg-[var(--accent)] checked:before:flex checked:before:h-full checked:before:items-center checked:before:justify-center checked:before:text-[10px] checked:before:text-[var(--text-inverse)] checked:before:content-['✓'] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
))
Checkbox.displayName = "Checkbox"

export { Checkbox }
