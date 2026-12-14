import { cn } from "@/lib/utils"

export interface CodeBadgeProps {
  code?: string | null
  className?: string
}

/**
 * Renders a quiet campus building code label. Renders nothing when code is null or empty.
 */
export function CodeBadge({ code, className }: CodeBadgeProps) {
  if (!code) {
    return null
  }

  return (
    <span
      data-testid="code-badge"
      className={cn(
        "font-stencil inline-flex shrink-0 items-center rounded border border-border/80 bg-map-surface px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground",
        className
      )}
    >
      {code}
    </span>
  )
}
