"use client"

import { Bookmark, CornerUpRight, X } from "lucide-react"
import type { Location } from "@/lib/types"
import { CodeBadge } from "@/components/code-badge"
import { CategoryIcon } from "@/components/category-icon"
import { useLanguage } from "@/components/language-provider"
import {
  formatDistance,
  formatWalkingTime,
  getLocalizedCategoryName,
  translations,
} from "@/lib/i18n"
import type { Locale, TranslationDictionary } from "@/lib/i18n"
import { getCategoryBadgeClasses } from "@/lib/category-badge-utils"
import { cn } from "@/lib/utils"
import { GlassButton } from "@/components/liquid-glass/glass-button"

export interface FeaturedLocationCardProps {
  location: Location
  distanceMeters?: number | null
  isRoutingActive?: boolean
  isBookmarked?: boolean
  onStartDirections?: () => void
  onToggleBookmark?: (id: string) => void
  onViewDetails?: () => void
  onClose?: () => void
  className?: string
}

export function FeaturedLocationCard({
  location,
  distanceMeters,
  isRoutingActive = false,
  isBookmarked = false,
  onStartDirections,
  onToggleBookmark,
  onViewDetails,
  onClose,
  className,
}: FeaturedLocationCardProps) {
  let locale: Locale = "en"
  let t: TranslationDictionary = translations.en

  try {
    const langCtx = useLanguage()
    locale = langCtx.locale
    t = langCtx.t
  } catch {
    // outside provider
  }

  const categoryName = location.category
    ? getLocalizedCategoryName(location.category.name, locale)
    : null

  const badgeColors = getCategoryBadgeClasses(location.category)

  return (
    <div
      data-testid="featured-location-card"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 font-sans",
        className
      )}
    >
      {/* Row 1: Category Icon + Title/Meta + Close button in flex flow (never overlapping) */}
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            badgeColors.bg,
            badgeColors.text
          )}
          style={badgeColors.style}
        >
          <CategoryIcon
            iconName={location.category?.icon || "map-pin"}
            className="h-5 w-5"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-base font-bold leading-snug text-foreground">
              {location.name}
            </h3>
            <CodeBadge code={location.code} />
          </div>

          {location.description && (
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {location.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {location.opening_hours ? (
              <span className="truncate">{location.opening_hours}</span>
            ) : categoryName ? (
              <span>{categoryName}</span>
            ) : null}

            {distanceMeters != null && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="featured-card-distance"
                  className="font-medium text-foreground/85"
                >
                  {formatWalkingTime(distanceMeters, locale)} ·{" "}
                  {formatDistance(distanceMeters, locale)}
                </span>
              </>
            )}
          </div>
        </div>

        {onClose && (
          <GlassButton
            type="button"
            onClick={onClose}
            aria-label={t.backToAll}
            size="md"
            material="clear"
            pull={false}
            className="h-9 w-9 shrink-0 rounded-full border-border px-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </GlassButton>
        )}
      </div>

      {/* Row 2: One primary action + compact secondary icon actions (fits comfortably at 360px) */}
      <div className="flex items-center gap-2 min-w-0">
        {onViewDetails && (
          <GlassButton
            type="button"
            onClick={onViewDetails}
            data-testid="featured-view-details-button"
            size="sm"
            material="tinted"
            pull={false}
            className="min-h-11 min-w-0 flex-1 rounded-full border-primary bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <span>{t.viewFullDetails}</span>
          </GlassButton>
        )}

        {onStartDirections && (
          <GlassButton
            type="button"
            onClick={onStartDirections}
            data-testid="featured-directions-button"
            aria-pressed={isRoutingActive}
            aria-label={isRoutingActive ? t.stopDirections : t.getDirections}
            title={isRoutingActive ? t.stopDirections : t.getDirections}
            size="md"
            material={isRoutingActive ? "tinted" : "clear"}
            pull={false}
            className={cn(
              "h-11 w-11 shrink-0 rounded-full px-0",
              isRoutingActive
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-secondary/60 text-foreground"
            )}
          >
            <CornerUpRight className="h-4 w-4" />
          </GlassButton>
        )}

        {onToggleBookmark && (
          <GlassButton
            type="button"
            onClick={() => onToggleBookmark(location.id)}
            data-testid="featured-bookmark-button"
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? t.unbookmarkPlace : t.bookmarkPlace}
            title={isBookmarked ? t.unbookmarkPlace : t.bookmarkPlace}
            size="md"
            material={isBookmarked ? "tinted" : "clear"}
            pull={false}
            className={cn(
              "h-11 w-11 shrink-0 rounded-full px-0",
              isBookmarked
                ? "border-warning/40 bg-warning/15 text-warning"
                : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
            )}
          >
            <Bookmark
              className={cn("h-4 w-4", isBookmarked && "fill-current")}
            />
          </GlassButton>
        )}
      </div>
    </div>
  )
}
