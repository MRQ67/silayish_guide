"use client"

import { useEffect, useRef } from "react"
import {
  ArrowLeft,
  Bookmark,
  Clock,
  CornerUpRight,
  ExternalLink,
  Layers,
  Navigation,
} from "lucide-react"
import type { Location } from "@/lib/types"
import { CodeBadge } from "@/components/code-badge"
import { CategoryIcon } from "@/components/category-icon"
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

  // Focus the back button only once when panel first mounts
  useEffect(() => {
    backButtonRef.current?.focus()
  }, [])

  // Bind Escape key to close panel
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

  // Find nested facilities/labs inside this parent building
  const childLocations = allLocations.filter(
    (l) => l.parent_id === location.id
  )

  // Find parent complex if this is a nested room/lab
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
        "flex flex-1 flex-col overflow-y-auto p-3 sm:p-4 font-sans",
        className
      )}
    >
      {/* Back button */}
      <GlassButton
        ref={backButtonRef}
        type="button"
        onClick={onBack}
        data-testid="detail-back-button"
        size="sm"
        material="clear"
        pull={false}
        className="mb-3 min-h-11 self-start rounded-md px-3 text-xs text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.backToAll}</span>
      </GlassButton>

      {/* Main details card */}
      <div className="flex flex-col gap-3">
        {/* Title, Code, Badges */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {location.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-semibold uppercase text-secondary-foreground">
                {location.type}
              </span>
              {location.category && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <CategoryIcon
                    iconName={location.category.icon}
                    className="h-3.5 w-3.5 text-primary"
                  />
                  <span>{categoryName}</span>
                </span>
              )}
              {location.floor != null && (
                <span className="rounded bg-amber-muted px-2 py-0.5 text-[11px] font-semibold text-amber-foreground">
                  {t.floorPrefix} {location.floor}
                </span>
              )}
              {distanceMeters != null && (
                <span
                  data-testid="detail-distance-badge"
                  className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"
                >
                  <Navigation className="h-3 w-3" aria-hidden="true" />
                  <span>{formatDistance(distanceMeters, locale)}</span>
                  <span className="text-muted-foreground font-normal">
                    ({formatWalkingTime(distanceMeters, locale)})
                  </span>
                </span>
              )}
            </div>
          </div>
          <CodeBadge code={location.code} />
        </div>

        {/* Parent Location Reference */}
        {parentLocation && (
          <div className="flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/30 p-2 text-xs">
            <Layers className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-muted-foreground">{t.locatedInside}:</span>
            <GlassButton
              type="button"
              onClick={() => onSelectLocation(parentLocation)}
              size="sm"
              material="clear"
              pull={false}
              className="min-h-11 rounded px-1 font-semibold text-primary hover:underline"
            >
              {parentLocation.name}
            </GlassButton>
          </div>
        )}

        {/* Description */}
        {location.description && (
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            {location.description}
          </p>
        )}

        {/* Operating Hours */}
        {location.opening_hours && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber/30 bg-card p-2.5 text-xs shadow-2xs">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-muted text-amber-foreground">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <span className="font-semibold text-foreground">
                {t.operatingHours}:{" "}
              </span>
              <span className="text-muted-foreground">
                {location.opening_hours}
              </span>
            </div>
          </div>
        )}

        {/* Action Buttons Row */}
        <div className="flex flex-col gap-2.5 rounded-2xl bg-muted/45 p-3">
          <div className="flex items-center gap-2">
            {onStartDirections && (
              <GlassButton
                type="button"
                onClick={onStartDirections}
                aria-pressed={isRoutingActive}
                data-testid="start-directions-button"
              size="sm"
              material="tinted"
              pull={false}
              className={cn(
                "min-h-11 flex-1 rounded-full px-4 text-xs",
                isRoutingActive
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-primary bg-primary text-primary-foreground"
              )}
              >
                <CornerUpRight className="h-4 w-4" />
                <span>
                  {isRoutingActive ? t.stopDirections : t.getDirections}
                </span>
              </GlassButton>
            )}

            {onToggleBookmark && (
              <GlassButton
                type="button"
                onClick={() => onToggleBookmark(location.id)}
                aria-pressed={isBookmarked}
                data-testid="bookmark-location-button"
                aria-label={
                  isBookmarked ? t.unbookmarkPlace : t.bookmarkPlace
                }
                title={isBookmarked ? t.unbookmarkPlace : t.bookmarkPlace}
                size="md"
                material="clear"
                pull={false}
                className={cn(
                  "h-11 w-11 rounded-xl px-0",
                  isBookmarked
                    ? "border-amber/45 bg-amber-muted text-amber-foreground"
                    : "border-border bg-card text-muted-foreground"
                )}
              >
                <Bookmark
                  className={cn("h-4 w-4", isBookmarked && "fill-amber-foreground text-amber-foreground")}
                />
              </GlassButton>
            )}

            <ShareLocationButton location={location} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <ReportProblemDialog
              locationId={location.id}
              locationName={location.name}
            />
            {googleMapsDirectionsUrl && (
              <GlassButton asChild size="sm" material="clear" pull={false} className="min-h-11 rounded-md px-2 text-[11px] text-muted-foreground">
              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t.openInGoogleMaps}: ${location.name}`}
                className="inline-flex items-center gap-1"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>{t.openInGoogleMaps}</span>
                <span className="sr-only">(opens in new tab)</span>
              </a>
              </GlassButton>
            )}
          </div>
        </div>

        {/* Child facilities inside this building */}
        {childLocations.length > 0 && (
          <div className="mt-1 flex flex-col gap-2">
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
                  className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 text-left text-xs transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                  <div className="flex items-center gap-1.5">
                    <CodeBadge code={child.code} />
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                      {child.type}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
