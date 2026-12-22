"use client"

import { useMemo } from "react"
import { Clock, Mail, MapPin, Phone } from "lucide-react"
import type { Location, Service } from "@/lib/types"
import { CodeBadge } from "@/components/code-badge"
import { useLanguage } from "@/components/language-provider"
import type { TranslationDictionary } from "@/lib/i18n"
import { translations } from "@/lib/i18n"
import { GlassButton } from "@/components/liquid-glass/glass-button"

export interface ServicesListProps {
  services: Service[]
  allLocations: Location[]
  onSelectLocation: (location: Location) => void
}

export function ServicesList({
  services,
  allLocations,
  onSelectLocation,
}: ServicesListProps) {
  let t: TranslationDictionary = translations.en
  try {
    const langCtx = useLanguage()
    t = langCtx.t
  } catch {
    // outside provider in unit tests
  }

  // O(1) location lookup map
  const locationsMap = useMemo(() => {
    return new Map(allLocations.map((l) => [l.id, l]))
  }, [allLocations])

  if (services.length === 0) {
    return (
      <div
        data-testid="services-empty"
        className="flex flex-col items-center justify-center p-8 text-center font-sans"
      >
        <p className="font-semibold text-foreground">
          {t.servicesEmptyTitle}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t.servicesEmptyDesc}
        </p>
      </div>
    )
  }

  return (
    <div
      data-testid="services-list"
      className="flex flex-1 flex-col gap-2.5 font-sans"
    >
      {services.map((service) => {
        const linkedLocation = service.location_id
          ? locationsMap.get(service.location_id) || service.location
          : service.location

        const contactStr = service.contact?.trim()
        const isEmail = contactStr ? contactStr.includes("@") : false
        const isPhone = contactStr ? /^[\d+\s().-]+$/.test(contactStr) : false

        return (
          <article
            key={service.id}
            data-testid="service-item"
            className="flex flex-col gap-2 rounded-2xl border border-border/60 border-l-[3px] border-l-amber/75 bg-card/85 p-3.5 transition-colors hover:bg-card"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="min-w-0 text-sm font-semibold leading-snug text-foreground">
                {service.name}
              </h3>
              {linkedLocation && (
                <GlassButton
                  type="button"
                  material="clear"
                  pull={false}
                  size="sm"
                  onClick={() => onSelectLocation(linkedLocation)}
                  title={`View ${linkedLocation.name} on map`}
                  data-testid={`service-on-map-${service.id}`}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold text-primary"
                >
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  <span>{t.onMap}</span>
                </GlassButton>
              )}
            </div>

            {service.description && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {service.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted-foreground">
              {service.hours && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3 shrink-0 text-amber-foreground" />
                  <span>{service.hours}</span>
                </span>
              )}
              {contactStr && (
                isEmail ? (
                  <a
                    href={`mailto:${contactStr}`}
                    className="flex min-h-9 items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <Mail className="h-3 w-3 shrink-0" />
                    <span>{contactStr}</span>
                  </a>
                ) : isPhone ? (
                  <a
                    href={`tel:${contactStr.replace(/\s+/g, "")}`}
                    className="flex min-h-9 items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <Phone className="h-3 w-3 shrink-0" />
                    <span>{contactStr}</span>
                  </a>
                ) : (
                  <span className="flex items-center gap-1">
                    <span>{contactStr}</span>
                  </span>
                )
              )}
              {linkedLocation && (
                <span className="flex items-center gap-1.5 font-medium text-foreground/85">
                  <span>{linkedLocation.name}</span>
                  {linkedLocation.code && (
                    <CodeBadge code={linkedLocation.code} />
                  )}
                </span>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}
