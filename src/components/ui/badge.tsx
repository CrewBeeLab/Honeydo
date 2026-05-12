import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium leading-4 tracking-wide",
  {
    variants: {
      variant: {
        neutral: "border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)]",
        accent: "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]",
        signal: "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]",
        cream: "border-[var(--cream-border)] bg-[var(--cream-soft)] text-[var(--text-secondary)]",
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
