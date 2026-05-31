import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority"
import { cn } from "@/lib/utils"

type ButtonVariant = "primary" | "default" | "quiet" | "suggested" | "secondary" | "danger" | "ghost" | "link"
type ButtonSize = "default" | "md" | "sm" | "lg" | "icon"

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--honeydo-radius-md)] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--honeydo-honey-glow)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "honeydo-button honeydo-button-primary",
        default: "honeydo-button honeydo-button-primary",
        quiet: "honeydo-button honeydo-button-honey-subtle",
        suggested: "honeydo-button honeydo-button-honey-subtle",
        secondary: "honeydo-button honeydo-button-secondary",
        danger: "honeydo-button bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger-border)] hover:bg-[var(--danger)] hover:text-white",
        ghost: "honeydo-button honeydo-button-ghost",
        link: "text-[var(--honeydo-text-secondary)] underline-offset-4 hover:underline hover:text-[var(--honeydo-text-primary)]",
      },
      size: {
        default: "h-[34px] px-[14px]",
        md: "h-[34px] px-[14px]",
        sm: "h-8 px-3 text-xs",
        lg: "h-10 px-8",
        icon: "h-8 w-8 px-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
)

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(
          buttonVariants({ variant: (variant ?? "primary") as ButtonVariant, size: (size ?? "default") as ButtonSize, className })
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
