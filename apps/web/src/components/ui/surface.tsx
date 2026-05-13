import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const surfaceVariants = cva(
  "border transition-colors",
  {
    variants: {
      variant: {
        default: "border-[var(--border-subtle)] bg-[var(--surface-1)]",
        subtle: "border-[var(--border-hairline)] bg-[var(--surface-2)]",
        raised: "border-[var(--border-default)] bg-[var(--surface-raised)] shadow-[var(--shadow-card)]",
        selected: "border-[var(--border-default)] bg-[var(--surface-selected)] shadow-[inset_2px_0_0_var(--accent)]",
        attention: "border-[var(--accent-border)] bg-[var(--surface-1)] shadow-[inset_2px_0_0_var(--accent)]",
      },
      radius: {
        control: "rounded-[var(--radius-control)]",
        card: "rounded-[var(--radius-card)]",
        panel: "rounded-[var(--radius-panel)]",
        page: "rounded-[var(--radius-page)]",
      },
    },
    defaultVariants: {
      variant: "default",
      radius: "card",
    },
  }
)

export type SurfaceProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof surfaceVariants>

const Surface = React.forwardRef<HTMLDivElement, SurfaceProps>(
  ({ className, variant, radius, ...props }, ref) => (
    <div ref={ref} className={cn(surfaceVariants({ variant, radius, className }))} {...props} />
  )
)
Surface.displayName = "Surface"

export { Surface, surfaceVariants }
