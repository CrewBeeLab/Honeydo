import * as React from "react"
import { cn } from "@/lib/utils"
import { surfaceVariants, type SurfaceProps } from "./surface"

type CardProps = SurfaceProps

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, radius, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(surfaceVariants({ variant: variant ?? "default", radius: radius ?? "card", className }))}
      {...props}
    />
  )
)
Card.displayName = "Card"

export { Card }
