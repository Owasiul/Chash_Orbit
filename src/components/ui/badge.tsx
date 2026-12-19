import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Aster badge (aster-ds `.as-badge`): pill, status-tinted surface.
const badgeVariants = cva("as-badge font-sans [&>svg]:size-3 [&>svg]:pointer-events-none", {
  variants: {
    variant: {
      default: "as-badge--default",
      secondary: "as-badge--muted",
      destructive: "as-badge--critical",
      outline: "!bg-transparent shadow-[inset_0_0_0_1px_var(--as-semantic-color-border-subtle)]",
      success: "as-badge--success",
      warning: "as-badge--warning",
      info: "as-badge--info",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
