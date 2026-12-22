"use client"

import type { Location } from "@/lib/types"
import { CodeBadge } from "@/components/code-badge"
import { useLanguage } from "@/components/language-provider"
import { getLocalizedCategoryName, translations } from "@/lib/i18n"
import type { Locale, TranslationDictionary } from "@/lib/i18n"

export interface MapPopupProps {
  location: Location
  className?: string
}

export function MapPopup({ location, className = "" }: MapPopupProps) {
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

  return (
    <div
      data-testid="map-popup"
      className={`flex max-w-[14rem] flex-col gap-1.5 font-sans text-sm ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <h4 className="font-semibold leading-tight text-foreground">
          {location.name}
        </h4>
        <CodeBadge code={location.code} />
      </div>
      {categoryName && (
        <p className="text-xs text-muted-foreground">{categoryName}</p>
      )}
      {location.opening_hours && (
        <div className="text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground">{t.operatingHours}: </span>
          {location.opening_hours}
        </div>
      )}
    </div>
  )
}
