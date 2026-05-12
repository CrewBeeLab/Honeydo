import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium leading-4 tracking-wide",
  {
    variants: {
      variant: {
        neutral: "border-[var(--pb-border-subtle)] bg-[rgba(255,255,255,0.035)] text-[var(--pb-text-secondary)]",
        accent: "border-[var(--pb-honey-border)] bg-[var(--pb-honey-soft)] text-[var(--pb-honey-strong)]",
        signal: "border-[var(--pb-honey-border)] bg-[var(--pb-honey-soft)] text-[var(--pb-honey-strong)]",
        cream: "border-[var(--pb-ivory-border)] bg-[var(--pb-ivory-soft)] text-[var(--pb-text-secondary)]",
        success: "border-[rgba(127,207,154,0.20)] bg-[var(--pb-success-soft)] text-[var(--pb-success)]",
        warning: "border-[rgba(255,178,31,0.20)] bg-[var(--pb-warning-soft)] text-[var(--pb-warning)]",
        danger: "border-[rgba(224,106,95,0.22)] bg-[var(--pb-danger-soft)] text-[var(--pb-danger)]",
        info: "border-[rgba(138,167,200,0.20)] bg-[var(--pb-info-soft)] text-[var(--pb-info)]",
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
