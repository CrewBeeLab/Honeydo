import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium leading-4 tracking-wide",
  {
    variants: {
      variant: {
        neutral: "border-[var(--border-subtle)] bg-[var(--surface-hover)] text-[var(--text-secondary)]",
        accent: "border-[var(--honeydo-honey-border)] bg-[var(--honeydo-honey-soft)] text-[var(--honeydo-honey-strong)]",
        signal: "border-[var(--honeydo-honey-border)] bg-[var(--honeydo-honey-soft)] text-[var(--honeydo-honey-strong)]",
        cream: "border-[var(--honeydo-ivory-border)] bg-[var(--honeydo-ivory-soft)] text-[var(--honeydo-text-secondary)]",
        success: "border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--success)]",
        warning: "border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--warning)]",
        danger: "border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]",
        info: "border-[var(--info-border)] bg-[var(--info-soft)] text-[var(--info)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
)

export type BadgeProps = React.ComponentPropsWithoutRef<"span"> & VariantProps<typeof badgeVariants>

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />
}

export { Badge, badgeVariants }
