"use client"

import { useEffect, useRef } from "react"
import {
  ArrowLeft,
  Bookmark,
  ExternalLink,
  Route,
} from "lucide-react"
import type { Location } from "@/lib/types"
import { CodeBadge } from "@/components/code-badge"
import { ShareLocationButton } from "@/components/share-location-button"
import { ReportProblemDialog } from "@/components/report-problem-dialog"
import { getLocationEffectiveCoordinates } from "@/lib/location-utils"
import { useLanguage } from "@/components/language-provider"
import {
  formatDistance,
  formatWalkingTime,
  getLocalizedCategoryName,
} from "@/lib/i18n"
import type { Locale, TranslationDictionary } from "@/lib/i18n"
import { translations } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { GlassButton } from "@/components/liquid-glass/glass-button"

export interface LocationDetailPanelProps {
  location: Location
  allLocations: Location[]
  onBack: () => void
  onSelectLocation: (location: Location) => void
  distanceMeters?: number | null
  onStartDirections?: () => void
  isRoutingActive?: boolean
  isBookmarked?: boolean
  onToggleBookmark?: (locationId: string) => void
  /** Compact mode mirrors Figma's mobile collapsed sheet header. */
  compact?: boolean
  /** Hide bottom olive-gold actions (e.g. mobile half state). */
  hideBottomActions?: boolean
  className?: string
}

export function LocationDetailPanel({
  location,
  allLocations,
  onBack,
  onSelectLocation,
  distanceMeters,
  onStartDirections,
  isRoutingActive = false,
  isBookmarked = false,
  onToggleBookmark,
  compact = false,
  hideBottomActions = false,
  className = "",
}: LocationDetailPanelProps) {
  let locale: Locale = "en"
  let t: TranslationDictionary = translations.en

  try {
    const langCtx = useLanguage()
    locale = langCtx.locale
    t = langCtx.t
  } catch {
    // outside provider in unit tests
  }

  const backButtonRef = useRef<HTMLButtonElement>(null)
  const initialCompactRef = useRef(compact)

  useEffect(() => {
    initialCompactRef.current = compact
  }, [compact])

  useEffect(() => {
    if (!initialCompactRef.current) {
      backButtonRef.current?.focus({ preventScroll: true })
    }
  }, [location.id])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onBack()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onBack])

  const childLocations = allLocations.filter(
    (l) => l.parent_id === location.id
  )
  const parentLocation = location.parent_id
    ? allLocations.find((l) => l.id === location.parent_id)
    : null

  const effectiveCoords = getLocationEffectiveCoordinates(location, allLocations)
  const googleMapsDirectionsUrl = effectiveCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${effectiveCoords.lat},${effectiveCoords.lng}`
    : null

  const categoryName = location.category
    ? getLocalizedCategoryName(location.category.name, locale)
    : null

  return (
    <div
      data-testid="location-detail-panel"
      className={cn(
        "flex min-h-0 flex-1 flex-col font-sans",
        !compact &&
          "figma-glass-surface figma-scroll-area rounded-[32px] p-4 sm:p-5 overflow-y-auto overscroll-contain touch-pan-y",
        compact && "px-2 py-0.5 overflow-hidden",
        className
      )}
    >
      {/* Figma Header Row: [ ← ]   Title / Category   [ B-045 ] */}
      <div className={cn("flex shrink-0 items-center justify-between gap-2.5 sm:gap-3", !compact && "pb-5")}>
        <GlassButton
          ref={backButtonRef}
          type="button"
          onClick={onBack}
          data-testid="detail-back-button"
          aria-label={t.backToAll}
          material="tinted"
          pull={false}
          className="figma-olive-circle flex h-11 w-11 shrink-0 gap-0 items-center justify-center rounded-full border-0 p-0 text-[#1a1a1a] [&_svg]:size-5"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </GlassButton>

        <div className="flex min-w-0 flex-1 flex-col items-center text-center">
          <h2 className="w-full truncate text-[17px] font-bold leading-snug text-foreground sm:text-[19px]">
            {location.name}
          </h2>
          {categoryName && (
            <span className="truncate text-[11px] font-light text-muted-foreground">
              {categoryName}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end">
          <CodeBadge code={location.code} />
        </div>
      </div>

      {compact ? null : (
        <div
          data-testid="detail-scroll-body"
          className="flex flex-1 flex-col"
        >
          {/* Two side-by-side equal-width tall green-glass action buttons (Check Route + Share) */}
          <div className="flex shrink-0 items-stretch gap-3">
            {onStartDirections && (
              <GlassButton
                type="button"
                onClick={onStartDirections}
                aria-pressed={isRoutingActive}
                data-testid="start-directions-button"
                material="tinted"
                pull={false}
                className={cn(
                  "figma-green-btn flex min-h-[70px] flex-1 basis-0 min-w-0 flex-col items-center justify-center gap-1.5 rounded-[32px] border-0 px-3 py-3 text-[14px] sm:text-[15px] font-medium text-white [&_svg]:size-5",
                  isRoutingActive && "ring-2 ring-white/70"
                )}
              >
                <Route className="h-5 w-5 text-white" aria-hidden="true" />
                <span data-testid="featured-directions-button" className="whitespace-normal text-center text-[13px] sm:text-[14px] leading-tight">
                  {isRoutingActive ? t.stopDirections : t.getDirections}
                </span>
              </GlassButton>
            )}

            <ShareLocationButton location={location} variant="figma" />
          </div>

          {/* Details section matching Figma hairline-divided key-value list */}
          <div className="mt-6 flex flex-col gap-1">
            <h3 className="mb-1 text-[16px] font-semibold text-foreground">
              Details
            </h3>

            {location.opening_hours && (
              <div className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2.5 text-sm">
                <span className="text-muted-foreground">{t.operatingHours}</span>
                <span className="text-right font-medium text-foreground">
                  {location.opening_hours}
                </span>
              </div>
            )}

            {location.floor != null && (
              <div className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2.5 text-sm">
                <span className="text-muted-foreground">{t.floorPrefix}</span>
                <span className="font-medium text-foreground">{location.floor}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2.5 text-sm">
              <span className="text-muted-foreground">Type</span>
              <span className="font-medium capitalize text-foreground">
                {location.type}
              </span>
            </div>

            {distanceMeters != null && (
              <div
                data-testid="detail-distance-badge"
                className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2.5 text-sm"
              >
                <span className="text-muted-foreground">Distance</span>
                <span className="font-medium text-primary">
                  {formatDistance(distanceMeters, locale)} ({formatWalkingTime(distanceMeters, locale)})
                </span>
              </div>
            )}

            {parentLocation && (
              <div className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2.5 text-sm">
                <span className="text-muted-foreground">{t.locatedInside}:</span>
                <button
                  type="button"
                  onClick={() => onSelectLocation(parentLocation)}
                  className="font-medium text-primary underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                >
                  {parentLocation.name}
                </button>
              </div>
            )}

            {onToggleBookmark && (
              <div className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2 text-sm">
                <span className="text-muted-foreground">Saved</span>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(location.id)}
                  aria-pressed={isBookmarked}
                  data-testid="bookmark-location-button"
                  aria-label={
                    isBookmarked ? t.unbookmarkPlace : t.bookmarkPlace
                  }
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Bookmark
                    className={cn(
                      "h-3.5 w-3.5",
                      isBookmarked && "fill-amber-foreground text-amber-foreground"
                    )}
                    aria-hidden="true"
                  />
                  <span>{isBookmarked ? "Saved" : "Save"}</span>
                </button>
              </div>
            )}
          </div>

          {location.description && (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              {location.description}
            </p>
          )}

          {/* Nested child places inside this building */}
          {childLocations.length > 0 && (
            <div className="mt-5 flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t.placesInside} ({childLocations.length})
              </h3>
              <div className="flex flex-col gap-1.5">
                {childLocations.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectLocation(child)}
                    data-testid={`child-location-${child.id}`}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-foreground/10 bg-background/50 px-3 py-2 text-left text-xs transition-colors hover:bg-background/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold text-foreground">
                        {child.name}
                      </span>
                      {child.floor != null && (
                        <span className="text-[11px] text-muted-foreground">
                          {t.floorPrefix} {child.floor}
                        </span>
                      )}
                    </div>
                    <CodeBadge code={child.code} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bottom stacked olive-gold pill buttons (Report a problem + Open in Google Maps) */}
          <div
            className={cn(
              "mt-auto flex shrink-0 flex-col gap-3 pt-6 pb-0.5",
              hideBottomActions && "hidden md:flex"
            )}
          >
            <ReportProblemDialog
              locationId={location.id}
              locationName={location.name}
              variant="figma"
            />
            {googleMapsDirectionsUrl && (
              <GlassButton
                asChild
                material="tinted"
                pull={false}
                className="figma-olive-btn flex h-14 w-full items-center justify-center gap-3 rounded-full border-0 px-6 text-[15px] font-medium text-white [&_svg]:size-5"
              >
                <a
                  href={googleMapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t.openInGoogleMaps}: ${location.name}`}
                  className="inline-flex items-center justify-center gap-3"
                >
                  <ExternalLink className="h-5 w-5 text-white" aria-hidden="true" />
                  <span>{t.openInGoogleMaps}</span>
                  <span className="sr-only">(opens in new tab)</span>
                </a>
              </GlassButton>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
