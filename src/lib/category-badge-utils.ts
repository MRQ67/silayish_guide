import type { Category } from "./types"
import type { CSSProperties } from "react"
import { resolveCategoryStyle } from "./category-style"

export interface CategoryBadgeClasses {
  bg: string
  text: string
  border?: string
  style?: CSSProperties
}
export function getCategoryBadgeClasses(
  category?: Category | string | null
): CategoryBadgeClasses {
  const style = resolveCategoryStyle(category)
  return {
    bg: "bg-secondary",
    text: "text-secondary-foreground",
    border: "border-border",
    style: {
      backgroundColor: style.badgeBackground,
      color: style.badgeText,
      borderColor: style.badgeBorder,
    },
  }
}
