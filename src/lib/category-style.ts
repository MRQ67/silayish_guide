import type { Category } from "./types"

// HTML color inputs require a concrete color value; visual rendering uses CSS tokens.
export const DEFAULT_CATEGORY_COLOR = "#176B55"
const HEX_COLOR = /^#[\da-fA-F]{6}$/

export interface CategoryVisualStyle {
  color: string
  stroke: string
  fill: string
  selectedStroke: string
  badgeBackground: string
  badgeText: string
  badgeBorder: string
}

function normalizeHex(value: string | null | undefined): string | null {
  return typeof value === "string" && HEX_COLOR.test(value)
    ? value.toLowerCase()
    : null
}

function legacyColor(name?: string | null): string {
  const normalized = name?.toLowerCase() ?? ""
  if (
    normalized.includes("acad") ||
    normalized.includes("school") ||
    normalized.includes("college")
  )
    return "var(--outline-academics)"
  if (normalized.includes("admin") || normalized.includes("office"))
    return "var(--outline-administration)"
  if (
    ["health", "clinic", "medical", "hospital", "facilit"].some((term) =>
      normalized.includes(term)
    )
  )
    return "var(--outline-health)"
  if (["lib", "dorm", "student"].some((term) => normalized.includes(term)))
    return "var(--outline-student-life)"
  return "var(--outline-default)"
}

function shade(color: string, amount: number): string {
  return `color-mix(in srgb, ${color} ${(1 - amount) * 100}%, black)`
}

function tint(color: string, amount: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(amount * 100)}%, var(--card))`
}

export function resolveCategoryStyle(
  category?: Category | string | null
): CategoryVisualStyle {
  const name = typeof category === "string" ? category : category?.name
  const explicitColor =
    typeof category === "object" && category
      ? normalizeHex(category.color)
      : null
  const color = explicitColor ?? legacyColor(name)
  return {
    color,
    stroke: shade(color, 0.25),
    fill: color,
    selectedStroke: shade(color, 0.4),
    badgeBackground: tint(color, 0.14),
    badgeText: `color-mix(in srgb, ${color} 42%, var(--foreground))`,
    badgeBorder: `color-mix(in srgb, ${color} 45%, transparent)`,
  }
}

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value)
}
