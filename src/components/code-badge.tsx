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
        "figma-code-badge font-stencil inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider leading-tight",
        className
      )}
    >
      {code}
    </span>
  )
}
