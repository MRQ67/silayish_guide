"use client"

import { ArrowRight } from "lucide-react"
import type { Location } from "@/lib/types"
import { CodeBadge } from "@/components/code-badge"
import { CategoryIcon } from "@/components/category-icon"
import { useLanguage } from "@/components/language-provider"
import {
  formatDistance,
  formatWalkingTime,
  getLocalizedCategoryName,
} from "@/lib/i18n"
import type { Locale } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export interface LocationListItemProps {
  location: Location
  onClick?: (location: Location) => void
  distanceMeters?: number | null
  className?: string
}

function getFigmaIconCircleClass(categoryName?: string | null): string {
  const name = (categoryName ?? "").toLowerCase()
  if (["health", "clinic", "medical", "hospital", "facilit"].some((t) => name.includes(t))) {
    return "figma-olive-circle"
  }
  return "bg-[#cde2c6] text-[#0c6300] dark:bg-[#3f6438] dark:text-[#eef6ec]"
}

export function LocationListItem({
  location,
  onClick,
  distanceMeters,
  className,
}: LocationListItemProps) {
  let locale: Locale = "en"
  try {
    const langCtx = useLanguage()
    locale = langCtx.locale
  } catch {
    // outside provider in unit tests
  }

  const categoryName = location.category
    ? getLocalizedCategoryName(location.category.name, locale)
    : null

  const iconCircleClass = getFigmaIconCircleClass(location.category?.name)

  const content = (
    <div className="flex w-full items-center justify-between gap-2 sm:gap-3 text-left">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
        {/* Figma 48px-52px circular category badge */}
        <div
          className={cn(
            "flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full transition-transform group-hover:scale-105",
            iconCircleClass
          )}
        >
          <CategoryIcon
            iconName={location.category?.icon || "map-pin"}
            className="h-5 w-5"
          />
        </div>

        {/* Text details */}
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[15px] font-semibold leading-snug text-foreground">
              {location.name}
            </span>
            <CodeBadge code={location.code} />
          </div>
          <div className="flex items-center gap-1.5 truncate text-xs font-light text-muted-foreground">
            {categoryName && <span>{categoryName}</span>}
            {categoryName && distanceMeters != null && (
              <span aria-hidden="true">·</span>
            )}
            {distanceMeters != null && (
              <span
                data-testid="location-distance-badge"
                className="inline-flex items-center gap-1 font-medium text-primary"
              >
                <span>{formatWalkingTime(distanceMeters, locale)}</span>
                <span className="font-light text-muted-foreground">
                  ({formatDistance(distanceMeters, locale)})
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      <ArrowRight
        className="h-5 w-5 shrink-0 text-foreground transition-transform group-hover:translate-x-1"
        aria-hidden="true"
      />
    </div>
  )

  if (onClick) {
    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        if (e.key === " " || e.key === "Spacebar") {
          e.preventDefault()
        }
        onClick(location)
      }
    }

    return (
      <div
        id={`location-item-${location.id}`}
        role="button"
        tabIndex={0}
        data-testid="location-list-item"
        onClick={() => onClick(location)}
        onKeyDown={handleKeyDown}
        className={cn(
          "figma-card-pill group flex min-h-[76px] w-full cursor-pointer items-center justify-between rounded-[36px] px-3.5 sm:px-4 py-3 font-sans text-card-foreground transition-all hover:brightness-[0.98] dark:hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className
        )}
      >
        {content}
      </div>
    )
  }

  return (
    <article
      id={`location-item-${location.id}`}
      data-testid="location-list-item"
      className={cn(
        "figma-card-pill flex min-h-[76px] w-full items-center justify-between rounded-[36px] px-3.5 sm:px-4 py-3 font-sans text-card-foreground",
        className
      )}
    >
      {content}
    </article>
  )
}

