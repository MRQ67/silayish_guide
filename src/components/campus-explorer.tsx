"use client"

/*
 * Phone overlay budget:
 * | Sheet snap | Visible overlays                                      |
 * | Collapsed  | Search, map controls, handle, one-line place summary    |
 * | Half       | Sheet list/detail and dock; no floating controls/toast  |
 * | Full       | Sheet only; hide dock, search, and map controls         |
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import {
  ArrowUpDown,
  Bookmark,
  Compass,
  Layers,
  MapPin,
  Mic,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react"
import Link from "next/link"

import type {
  Category,
  Location,
  PedestrianPath,
  PedestrianGraphNode,
  PedestrianPathConnection,
  LocationEntrance,
  Service,
} from "@/lib/types"
import { normalizeCode, searchLocations } from "@/lib/search"
import { getLocationDistanceMeters } from "@/lib/location-utils"
import { calculatePedestrianRoute, calculateRouteFromGps, type RouteResult } from "@/lib/pedestrian-routing"
import { useBookmarks } from "@/lib/use-bookmarks"
import { LocationListItem } from "@/components/location-list-item"
import { LocationDetailPanel } from "@/components/location-detail-panel"
import { FeaturedLocationCard } from "@/components/featured-location-card"
import { ServicesList } from "@/components/services-list"
import { CategoryIcon } from "@/components/category-icon"
import { useLanguage } from "@/components/language-provider"
import { getLocalizedCategoryName, translations } from "@/lib/i18n"
import type { Locale, TranslationDictionary } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { GlassButton } from "@/components/liquid-glass/glass-button"
import { GlassLens } from "@/components/liquid-glass/glass-lens"
import { GlassSearch, type GlassSearchLayer } from "@/components/liquid-glass/glass-search"
import { GlassSelect } from "@/components/liquid-glass/glass-select"
import { Checkbox } from "@/components/liquid-glass/controls/Checkbox"
import { resolveCategoryStyle } from "@/lib/category-style"
import { LanguageToggle } from "@/components/language-toggle"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  clampMobilePanelHeight,
  getNearestSheetSnap,
  type SheetSnap,
} from "@/lib/mobile-panel-utils"

const CampusMap = dynamic(() => import("@/components/campus-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted/20 font-sans text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span>Loading campus map...</span>
      </div>
    </div>
  ),
})

export type { SheetSnap } from "@/lib/mobile-panel-utils"

export interface CampusExplorerProps {
  initialLocations: Location[]
  initialCategories?: Category[]
  initialServices?: Service[]
  initialPedestrianPaths?: PedestrianPath[]
  initialPedestrianNodes?: PedestrianGraphNode[]
  initialPedestrianConnections?: PedestrianPathConnection[]
  initialEntrances?: LocationEntrance[]
  routingDataError?: string | null
  walkingDirectionsEnabled?: boolean
}

export function CampusExplorer({
  initialLocations,
  initialCategories = [],
  initialServices = [],
  initialPedestrianPaths = [],
  initialPedestrianNodes = [],
  initialPedestrianConnections = [],
  initialEntrances = [],
  routingDataError = null,
  walkingDirectionsEnabled = false,
}: CampusExplorerProps) {
  let locale: Locale = "en"
  let t: TranslationDictionary = translations.en

  try {
    const langCtx = useLanguage()
    locale = langCtx.locale
    t = langCtx.t
  } catch {
    // outside provider in unit tests
  }

  const { bookmarks, isBookmarked, toggleBookmark } = useBookmarks()

  const [activeTab, setActiveTab] = useState<
    "locations" | "services" | "saved"
  >("locations")
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("half")
  const [panelHeight, setPanelHeight] = useState<number | null>(null)
  const [isPanelDragging, setIsPanelDragging] = useState(false)
  const panelSnap =
    panelHeight === null || typeof window === "undefined"
      ? sheetSnap
      : getNearestSheetSnap(panelHeight, window.innerHeight)
  const sheetSnapRef = useRef<SheetSnap>("half")
  const panelRef = useRef<HTMLElement | null>(null)
  const panelPointerRef = useRef<{
    pointerId: number
    startY: number
    startHeight: number
  } | null>(null)
  const [showFullDetails, setShowFullDetails] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  )
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null
  )
  const [sortByNearest, setSortByNearest] = useState(false)
  const [isRoutingActive, setIsRoutingActive] = useState(false)
  const [destinationBuildingId, setDestinationBuildingId] = useState("")
  const [destinationEntranceId, setDestinationEntranceId] = useState("")
  const [startEntranceId, setStartEntranceId] = useState("")
  const [routeFromGps, setRouteFromGps] = useState(false)
  const [wheelchairRoute, setWheelchairRoute] = useState(false)
  const [routeMessage, setRouteMessage] = useState<string | null>(null)
  const [routeLoading, setRouteLoading] = useState(false)

  const routingData = useMemo(() => ({ paths: initialPedestrianPaths, nodes: initialPedestrianNodes, connections: initialPedestrianConnections, entrances: initialEntrances }), [initialPedestrianPaths, initialPedestrianNodes, initialPedestrianConnections, initialEntrances])
  const buildingsWithEntrances = useMemo(() => initialLocations.filter((location) => initialEntrances.some((entrance) => entrance.location_id === location.id)), [initialLocations, initialEntrances])
  const destinationEntrances = useMemo(() => initialEntrances.filter((entrance) => entrance.location_id === destinationBuildingId), [initialEntrances, destinationBuildingId])
  const routeResult: RouteResult | null = useMemo(() => {
    if (!walkingDirectionsEnabled || !isRoutingActive || !destinationEntranceId) return null
    if (routeFromGps) return userLocation ? calculateRouteFromGps(routingData, { lat: userLocation[0], lng: userLocation[1] }, destinationEntranceId, wheelchairRoute) : null
    if (!startEntranceId) return null
    return calculatePedestrianRoute(routingData, startEntranceId, destinationEntranceId, wheelchairRoute)
  }, [walkingDirectionsEnabled, isRoutingActive, destinationEntranceId, startEntranceId, routeFromGps, userLocation, wheelchairRoute, routingData])
  const routePositions = routeResult?.status === "ok" ? routeResult.route.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]) : null
  const [isListeningVoice, setIsListeningVoice] = useState(false)

  const setPanelSnap = useCallback((snap: SheetSnap) => {
    sheetSnapRef.current = snap
    setSheetSnap(snap)
    setPanelHeight(null)
  }, [])

  // Initialize selectedLocation to null to prevent SSR hydration mismatch, then sync on mount
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(
    null
  )

  // Sync selectedLocation from URL on client mount and history change
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search)
      const locationParam = params.get("location")
      if (!locationParam) {
        setSelectedLocation(null)
        setIsRoutingActive(false)
        setShowFullDetails(false)
        return
      }

      const normalizedParam = normalizeCode(locationParam)
      const match = initialLocations.find(
        (loc) =>
          (loc.code && normalizeCode(loc.code) === normalizedParam) ||
          loc.id === locationParam
      )
      if (match) {
        setSelectedLocation(match)
        if (sheetSnapRef.current === "peek") setPanelSnap("half")
      } else {
        setSelectedLocation(null)
      }
    }

    syncFromUrl()
    window.addEventListener("popstate", syncFromUrl)
    return () => window.removeEventListener("popstate", syncFromUrl)
  }, [initialLocations, setPanelSnap])

  // Derive categories from initialCategories or unique locations
  const categories = useMemo(() => {
    if (initialCategories && initialCategories.length > 0) {
      return initialCategories
    }
    const map = new Map<string, Category>()
    for (const loc of initialLocations) {
      if (loc.category?.id && !map.has(loc.category.id)) {
        map.set(loc.category.id, loc.category)
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [initialCategories, initialLocations])

  const searchLayers = useMemo<GlassSearchLayer[]>(() => [{
    value: "campus-locations",
    label: t.placesTab,
    icon: <MapPin aria-hidden="true" />,
    items: initialLocations.map((location) => ({
      value: location.id,
      label: location.name,
      description: location.category
        ? getLocalizedCategoryName(location.category.name, locale)
        : location.type,
      keywords: [location.code ?? "", location.type].filter(Boolean),
      icon: <MapPin aria-hidden="true" />,
    })),
  }], [initialLocations, locale, t.placesTab])

  // Compute location count per category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const loc of initialLocations) {
      const catId = loc.category_id || loc.category?.id
      if (catId) {
        counts[catId] = (counts[catId] || 0) + 1
      }
    }
    return counts
  }, [initialLocations])

  // Filter locations by selected category and search query
  const filteredLocations = useMemo(() => {
    let result = initialLocations
    if (selectedCategoryId) {
      result = result.filter(
        (l) =>
          l.category_id === selectedCategoryId ||
          l.category?.id === selectedCategoryId
      )
    }
    if (searchQuery.trim()) {
      result = searchLocations(result, searchQuery)
    }
    return result
  }, [initialLocations, selectedCategoryId, searchQuery])

  // Precompute distances between user location and all campus locations in O(N)
  const distanceMap = useMemo(() => {
    if (!userLocation) return new Map<string, number>()
    const map = new Map<string, number>()
    for (const loc of initialLocations) {
      const dist = getLocationDistanceMeters(
        loc,
        userLocation,
        initialLocations
      )
      if (dist != null) {
        map.set(loc.id, dist)
      }
    }
    return map
  }, [userLocation, initialLocations])

  // Sort filtered locations deterministically by distance (with alphabetical fallback on tie or Infinity)
  const displayLocations = useMemo(() => {
    if (!userLocation || !sortByNearest) {
      return filteredLocations
    }
    return [...filteredLocations].sort((a, b) => {
      const distA = distanceMap.get(a.id) ?? Infinity
      const distB = distanceMap.get(b.id) ?? Infinity
      if (distA === distB) {
        return a.name.localeCompare(b.name)
      }
      return distA - distB
    })
  }, [filteredLocations, userLocation, sortByNearest, distanceMap])

  // Saved locations list
  const savedLocations = useMemo(() => {
    const set = new Set(bookmarks)
    const list = initialLocations.filter((l) => set.has(l.id))
    if (userLocation && sortByNearest) {
      return [...list].sort((a, b) => {
        const distA = distanceMap.get(a.id) ?? Infinity
        const distB = distanceMap.get(b.id) ?? Infinity
        if (distA === distB) {
          return a.name.localeCompare(b.name)
        }
        return distA - distB
      })
    }
    return list
  }, [initialLocations, bookmarks, userLocation, sortByNearest, distanceMap])

  const lastSelectedIdRef = useRef<string | null>(null)

  // When selectedLocation becomes null, restore focus and scroll to the item
  useEffect(() => {
    if (!selectedLocation && lastSelectedIdRef.current) {
      const el = document.getElementById(
        `location-item-${lastSelectedIdRef.current}`
      )
      if (el) {
        if (typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" })
        }
        if (typeof el.focus === "function") {
          el.focus()
        }
      }
    }
  }, [selectedLocation])

  const handleSelectLocation = useCallback((location: Location) => {
    lastSelectedIdRef.current = location.id
    setSelectedLocation(location)
    setShowFullDetails(false)
    if (sheetSnapRef.current === "peek") setPanelSnap("half")
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      const param = location.code || location.id
      url.searchParams.set("location", param)
      window.history.replaceState({}, "", url.toString())
    }
  }, [setPanelSnap])

  const handleDeselectLocation = useCallback(() => {
    setSelectedLocation(null)
    setIsRoutingActive(false)
    setShowFullDetails(false)
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      url.searchParams.delete("location")
      window.history.replaceState({}, "", url.toString())
    }
  }, [])

  const handleClearFilters = useCallback(() => {
    setSearchQuery("")
    setSelectedCategoryId(null)
    handleDeselectLocation()
  }, [handleDeselectLocation])

  const handleStartDirections = useCallback(() => {
    if (isRoutingActive) {
      setIsRoutingActive(false)
      setRouteMessage(null)
      return
    }
    setIsRoutingActive(true)
    if (selectedLocation) {
      const selectedBuildingId = initialEntrances.some((entrance) => entrance.location_id === selectedLocation.id)
        ? selectedLocation.id
        : selectedLocation.parent_id ?? ""
      const choices = initialEntrances.filter((entrance) => entrance.location_id === selectedBuildingId)
      if (choices.length) {
        setDestinationBuildingId(selectedBuildingId)
        setDestinationEntranceId(choices[0].id)
      }
    }
    if (sheetSnapRef.current === "peek") setPanelSnap("half")
  }, [isRoutingActive, selectedLocation, initialEntrances, setPanelSnap])

  const requestGpsRoute = useCallback(() => {
    setRouteFromGps(true)
    setStartEntranceId("")
    setRouteLoading(true)
    setRouteMessage(null)
    if (!navigator.geolocation) {
      setRouteLoading(false)
      setRouteMessage("Location is unavailable in this browser. Choose a starting entrance instead.")
      return
    }
    navigator.geolocation.getCurrentPosition((position) => {
      setUserLocation([position.coords.latitude, position.coords.longitude])
      setRouteLoading(false)
    }, () => {
      setRouteLoading(false)
      setRouteMessage("Could not get your location. Choose a starting entrance instead.")
    }, { enableHighAccuracy: true, timeout: 10000 })
  }, [])

  const handlePanelPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    const measuredHeight = panelRef.current?.getBoundingClientRect().height
    const startHeight = measuredHeight || window.innerHeight * 0.5
    panelPointerRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight,
    }
    if (typeof event.currentTarget.setPointerCapture === "function") {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    setIsPanelDragging(true)
  }

  const updatePanelFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = panelPointerRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    const height = clampMobilePanelHeight(
      drag.startHeight + drag.startY - event.clientY,
      window.innerHeight
    )
    const snap = getNearestSheetSnap(height, window.innerHeight)
    sheetSnapRef.current = snap
    setSheetSnap(snap)
    setPanelHeight(height)
  }

  const finishPanelPointer = () => {
    panelPointerRef.current = null
    setIsPanelDragging(false)
  }

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
    event.preventDefault()
    const currentHeight =
      panelRef.current?.getBoundingClientRect().height || window.innerHeight * 0.5
    const nextHeight = clampMobilePanelHeight(
      currentHeight + (event.key === "ArrowUp" ? 24 : -24),
      window.innerHeight
    )
    const snap = getNearestSheetSnap(nextHeight, window.innerHeight)
    sheetSnapRef.current = snap
    setSheetSnap(snap)
    setPanelHeight(nextHeight)
  }

  useEffect(
    () => () => {
      panelPointerRef.current = null
    },
    []
  )

  useEffect(() => {
    const constrainPanelAfterResize = () => {
      setPanelHeight((height) =>
        height === null
          ? null
          : clampMobilePanelHeight(height, window.innerHeight)
      )
    }
    window.addEventListener("resize", constrainPanelAfterResize)
    return () => window.removeEventListener("resize", constrainPanelAfterResize)
  }, [])

  useEffect(() => {
    sheetSnapRef.current = panelSnap
  }, [panelSnap])

  // Manage Web Speech API instance and prevent resource leaks
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore
        }
        recognitionRef.current = null
      }
    }
  }, [])

  const handleVoiceSearch = () => {
    if (typeof window === "undefined") return

    if (isListeningVoice && recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch {
        // ignore
      }
      recognitionRef.current = null
      setIsListeningVoice(false)
      return
    }

    const SpeechRecognition =
      (
        window as unknown as {
          SpeechRecognition?: unknown
          webkitSpeechRecognition?: unknown
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          SpeechRecognition?: unknown
          webkitSpeechRecognition?: unknown
        }
      ).webkitSpeechRecognition

    if (!SpeechRecognition) {
      return
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recognition = new (SpeechRecognition as any)()
      recognition.lang = locale === "am" ? "am-ET" : "en-US"
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognitionRef.current = recognition

      setIsListeningVoice(true)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript
        if (transcript) {
          setSearchQuery(transcript)
        }
        setIsListeningVoice(false)
        recognitionRef.current = null
      }

      recognition.onerror = () => {
        setIsListeningVoice(false)
        recognitionRef.current = null
      }

      recognition.onend = () => {
        setIsListeningVoice(false)
        recognitionRef.current = null
      }

      recognition.start()
    } catch {
      setIsListeningVoice(false)
      recognitionRef.current = null
    }
  }

  // Keyboard navigation for FloatingNavigationDock tabs
  const handleDockKeyDown = (
    e: React.KeyboardEvent,
    currentTab: "locations" | "services" | "saved"
  ) => {
    const tabs: ("locations" | "services" | "saved")[] = [
      "locations",
      "services",
      "saved",
    ]
    const idx = tabs.indexOf(currentTab)
    if (e.key === "ArrowRight") {
      e.preventDefault()
      const nextTab = tabs[(idx + 1) % tabs.length]
      setActiveTab(nextTab)
      if (nextTab !== "locations") handleDeselectLocation()
      document.getElementById(`tab-${nextTab}`)?.focus()
    } else if (e.key === "ArrowLeft") {
      e.preventDefault()
      const prevTab = tabs[(idx - 1 + tabs.length) % tabs.length]
      setActiveTab(prevTab)
      if (prevTab !== "locations") handleDeselectLocation()
      document.getElementById(`tab-${prevTab}`)?.focus()
    }
  }

  // Filter Bar Header (Search Box + Sliders + Category Pills)
  const FilterHeaderContent = (
    <div className="flex flex-col gap-2.5 w-full">
      <div className={cn("flex min-w-0 items-center justify-between gap-2 px-1", panelSnap === "peek" && "hidden md:flex")}>
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-amber"
            />
          </span>
          <h1 className="truncate text-base font-bold tracking-tight sm:text-xl">
            {t.appName}
          </h1>
        </Link>
        <nav
          aria-label="Language and appearance settings"
          className="flex shrink-0 items-center gap-1.5"
        >
          <LanguageToggle />
          <ThemeToggle />
        </nav>
      </div>

      {/* Search Input Row with Sliders Button */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <GlassSearch
            layers={searchLayers}
            label={t.searchPlaceholder}
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onQueryChange={setSearchQuery}
            onAction={(item) => {
              const location = initialLocations.find((candidate) => candidate.id === item.value)
              if (location) handleSelectLocation(location)
            }}
            empty={t.noLocationsFound}
            limit={8}
            className="w-full min-w-0"
          />
          <div className="flex shrink-0 items-center gap-1">
            {searchQuery && (
              <GlassButton
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={t.clearSearch}
                size="md"
                pull={false}
                className="h-11 w-11 rounded-full px-0 text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </GlassButton>
            )}
            <GlassButton
              type="button"
              onClick={handleVoiceSearch}
              aria-label={t.voiceSearch}
              title={t.voiceSearch}
              size="md"
              pull={false}
              material={isListeningVoice ? "tinted" : "clear"}
              className={cn(
                "h-11 w-11 rounded-full px-0 text-muted-foreground",
                isListeningVoice && "animate-pulse border-amber bg-amber-muted text-amber-foreground"
              )}
            >
              <Mic className="h-4 w-4" />
            </GlassButton>
          </div>
        </div>

        {/* Filter Sliders Toggle Button (Mockup style) */}
        <GlassButton
          type="button"
          data-testid="filter-sliders-button"
          onClick={() => setSortByNearest((prev) => !prev)}
          aria-label={sortByNearest ? "Clear distance sort" : "Sort by nearest"}
          title={sortByNearest ? "Sorted by closest" : "Sort by closest"}
          size="md"
          pull={false}
          material="clear"
          className={cn(
            "hidden h-11 w-11 rounded-full px-0 md:inline-flex",
            sortByNearest
              ? "border-amber bg-amber-muted text-amber-foreground"
              : "border-border text-amber-foreground"
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </GlassButton>
      </div>

      {/* Category Filter Pills — clean single horizontal-only row */}
      <div
        role="group"
        aria-label="Filter by category"
        className={cn(
          "category-filter-rail -mx-3 flex flex-nowrap items-center gap-2 overflow-x-auto px-3 pb-1 text-xs sm:-mx-4 sm:px-4 md:mx-0 md:px-0",
          panelSnap === "peek" && "hidden md:flex"
        )}
      >
        <GlassButton
          type="button"
          data-testid="category-chip-all"
          onClick={() => setSelectedCategoryId(null)}
          aria-pressed={selectedCategoryId === null}
          size="sm"
          pull={false}
          material={selectedCategoryId === null ? "tinted" : "clear"}
          className={cn(
            "min-h-10 shrink-0 rounded-full px-3.5 text-xs",
            selectedCategoryId === null
              ? "border-amber/60 bg-primary text-primary-foreground"
              : "border-border text-foreground"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>{t.allCategories}</span>
          <span
            className={cn(
              "rounded-full px-1.5 py-0.2 text-[10px] font-bold",
              selectedCategoryId === null
                ? "bg-amber text-amber-contrast"
                : "bg-muted text-muted-foreground"
            )}
          >
            {initialLocations.length}
          </span>
        </GlassButton>

        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id
          const count = categoryCounts[cat.id] ?? 0
          const localizedName = getLocalizedCategoryName(cat.name, locale)

          return (
            <GlassButton
              key={cat.id}
              type="button"
              data-testid={`category-chip-${cat.id}`}
              onClick={() =>
                setSelectedCategoryId((prev) =>
                  prev === cat.id ? null : cat.id
                )
              }
              aria-pressed={isSelected}
              size="sm"
              pull={false}
              material={isSelected ? "tinted" : "clear"}
              className={cn(
                "min-h-10 shrink-0 rounded-full px-3.5 text-xs",
                isSelected
                  ? "border-amber/60 bg-primary font-semibold text-primary-foreground"
                  : "border-border text-foreground"
              )}
            >
              <CategoryIcon
                iconName={cat.icon}
                className="h-3.5 w-3.5"
                style={isSelected ? undefined : { color: resolveCategoryStyle(cat).badgeText }}
              />
              <span>{localizedName}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.2 text-[10px] font-bold",
                  isSelected
                    ? "bg-amber text-amber-contrast"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {count}
              </span>
            </GlassButton>
          )
        })}
      </div>
    </div>
  )

  // Floating Navigation Dock (Mockup: [ 📍 Places | ✨ Services | 🔖 Saved ])
  const FloatingNavigationDock = (
    <div
      role="tablist"
      aria-label="Campus Directory sections"
      data-glass-host=""
      className="relative isolate flex items-center rounded-full border border-amber/35 bg-card p-1 ring-1 ring-amber/15 pointer-events-auto"
    >
      <GlassLens value={activeTab} />
      <button
        type="button"
        role="tab"
        id="tab-locations"
        aria-selected={activeTab === "locations"}
        aria-controls="panel-locations"
        data-testid="tab-locations"
        onClick={() => {
          setActiveTab("locations")
          if (panelSnap === "peek") setPanelSnap("half")
        }}
        onKeyDown={(e) => handleDockKeyDown(e, "locations")}
        className={cn(
          "relative z-10 flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          activeTab === "locations"
            ? "text-primary-foreground [[data-glass-traveling]_&]:text-muted-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {activeTab === "locations" && <span aria-hidden="true" data-glass-highlight="" className="absolute inset-0 rounded-full bg-primary [[data-glass-moving]_&]:opacity-0" />}
        <MapPin className="relative z-20 h-3.5 w-3.5" aria-hidden="true" />
        <span className="relative z-20">{t.placesTab}</span>
      </button>

      <button
        type="button"
        role="tab"
        id="tab-services"
        aria-selected={activeTab === "services"}
        aria-controls="panel-services"
        data-testid="tab-services"
        onClick={() => {
          setActiveTab("services")
          handleDeselectLocation()
          if (panelSnap === "peek") setPanelSnap("half")
        }}
        onKeyDown={(e) => handleDockKeyDown(e, "services")}
        className={cn(
          "relative z-10 flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          activeTab === "services"
            ? "text-primary-foreground [[data-glass-traveling]_&]:text-muted-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {activeTab === "services" && <span aria-hidden="true" data-glass-highlight="" className="absolute inset-0 rounded-full bg-primary [[data-glass-moving]_&]:opacity-0" />}
        <Sparkles className="relative z-20 h-3.5 w-3.5" aria-hidden="true" />
        <span className="relative z-20">{t.servicesTab}</span>
      </button>

      <button
        type="button"
        role="tab"
        id="tab-saved"
        aria-selected={activeTab === "saved"}
        aria-controls="panel-saved"
        data-testid="tab-saved"
        onClick={() => {
          setActiveTab("saved")
          handleDeselectLocation()
          if (panelSnap === "peek") setPanelSnap("half")
        }}
        onKeyDown={(e) => handleDockKeyDown(e, "saved")}
        className={cn(
          "relative z-10 flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          activeTab === "saved"
            ? "text-primary-foreground [[data-glass-traveling]_&]:text-muted-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {activeTab === "saved" && <span aria-hidden="true" data-glass-highlight="" className="absolute inset-0 rounded-full bg-primary [[data-glass-moving]_&]:opacity-0" />}
        <Bookmark
          className={cn(
            "relative z-20 h-3.5 w-3.5",
            activeTab !== "saved" && bookmarks.length > 0 && "fill-amber-foreground text-amber-foreground"
          )}
          aria-hidden="true"
        />
        <span className="relative z-20 inline-flex items-center gap-1">
          <span>{t.savedTab}</span>
          {bookmarks.length > 0 && (
            activeTab === "saved" ? (
              <span className="text-[11px] font-bold">({bookmarks.length})</span>
            ) : (
              <span className="rounded-full bg-amber px-1.5 py-0 text-[10px] font-bold leading-4 text-amber-contrast">
                {bookmarks.length}
              </span>
            )
          )}
        </span>
      </button>
    </div>
  )

  const snapClasses = {
    peek: "h-[calc(9.25rem+env(safe-area-inset-bottom))]",
    half: "h-[50dvh]",
    full: "h-[calc(100dvh-env(safe-area-inset-top))]",
  }
  const scrollPaddingClass = "pb-3"

  return (
    <div
      className="relative flex h-dvh w-full flex-col font-sans md:flex-row overflow-hidden bg-background"
      style={
        panelHeight === null
          ? undefined
          : ({ "--mobile-panel-offset": `${panelHeight}px` } as React.CSSProperties)
      }
    >
      {/* Top Floating Header on Mobile (Search & Category Filters) */}
      <div className={cn("md:hidden absolute top-0 left-0 right-0 z-[400] px-3 pb-2 sm:px-4 sm:pb-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] bg-gradient-to-b from-background/95 via-background/80 to-transparent pointer-events-none", panelSnap === "full" ? "hidden" : "block")}>
        <div className="pointer-events-auto max-w-lg mx-auto">
          {FilterHeaderContent}
        </div>
      </div>

      {/* Fullscreen Map Canvas */}
      <section
        aria-label="Campus Map"
        className="absolute inset-0 w-full h-full md:relative md:order-2 md:flex-1 md:h-full"
      >
        <CampusMap
          locations={filteredLocations}
          allLocations={initialLocations}
          pedestrianPaths={initialPedestrianPaths}
          pedestrianRoute={routePositions}
          selectedLocation={selectedLocation}
          isRoutingActive={isRoutingActive}
          onSelectLocation={handleSelectLocation}
          onUserLocationChange={setUserLocation}
          onToggleRouting={setIsRoutingActive}
          locateControlClassName={cn(
            "transition-all duration-200 md:bottom-5",
            panelSnap === "peek"
              ? "locate-control-peek md:flex"
              : panelSnap === "half"
                ? "locate-control-half md:flex"
                : "hidden md:flex"
          )}
          mapControlsClassName={panelSnap === "full" ? "mobile-map-controls-hidden" : ""}
        />
      </section>

      {/* Mobile Draggable Bottom Sheet & Desktop Sidebar */}
      <section
        ref={panelRef}
        aria-label="Campus Directory"
        className={cn(
          "fixed bottom-0 left-0 right-0 z-[450] flex flex-col rounded-t-[20px] border-t border-border bg-map-surface pb-[env(safe-area-inset-bottom)] transition-[height] duration-200 ease-out md:transition-none",
          isPanelDragging ? "transition-none" : "",
          panelHeight === null
            ? snapClasses[sheetSnap]
            : "h-[var(--mobile-panel-height)]",
          "md:static md:z-auto md:h-full md:w-[400px] lg:w-[440px] md:rounded-none md:border-t-0 md:border-r md:shadow-none md:bg-background"
        )}
        style={
          panelHeight === null
            ? undefined
            : ({ "--mobile-panel-height": `${panelHeight}px` } as React.CSSProperties)
        }
      >
        {/* Resize gestures are restricted to the handle, leaving list scrolling untouched. */}
        <div
          data-testid="bottom-sheet-handle-container"
          className="md:hidden flex shrink-0 flex-col items-center select-none"
        >
          <div
            data-testid="bottom-sheet-handle"
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize campus directory panel"
            aria-valuetext={`Panel ${panelSnap}`}
            tabIndex={0}
            onPointerDown={handlePanelPointerDown}
            onPointerMove={updatePanelFromPointer}
            onPointerUp={(event) => {
              updatePanelFromPointer(event)
              finishPanelPointer()
            }}
            onPointerCancel={finishPanelPointer}
            onLostPointerCapture={finishPanelPointer}
            onKeyDown={handlePanelKeyDown}
            className="flex h-11 w-full touch-none cursor-ns-resize items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="h-1.5 w-12 rounded-full bg-amber-foreground transition-colors hover:bg-amber" />
          </div>
        </div>

        {/* Desktop Sidebar Header (Hidden on Mobile) — no divider lines */}
        <div className="hidden md:flex flex-col px-4 pt-4 pb-2 bg-background">
          {FilterHeaderContent}
        </div>

        {/* Subheader: context-aware count and optional Closest sort toggle — no divider lines */}
        <div
          data-testid="directory-subheader"
          className="flex min-h-10 items-center justify-between px-4 py-1.5 shrink-0 text-xs"
        >
          <div className="flex items-center gap-2 font-semibold text-foreground sm:text-sm">
            {activeTab === "services" ? (
              <>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber" />
                <span>
                  {initialServices.length}{" "}
                  {initialServices.length === 1 ? "service" : "services"}
                </span>
              </>
            ) : activeTab === "saved" ? (
              <>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber" />
                <span>
                  {savedLocations.length > 0
                    ? `${savedLocations.length} saved`
                    : t.savedTab}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" />
                <span>
                  {displayLocations.length}{" "}
                  {displayLocations.length === 1
                    ? t.locationCountSingular
                    : t.placesNearby}
                </span>
              </>
            )}
          </div>

          {activeTab === "locations" && panelSnap !== "peek" && <GlassButton
            type="button"
            data-testid="nearby-sort-toggle"
            onClick={() => setSortByNearest((prev) => !prev)}
            aria-pressed={sortByNearest}
            size="sm"
            pull={false}
            material="clear"
            className={cn(
              "min-h-9 gap-1 rounded-full px-3 text-xs font-semibold",
              sortByNearest
                ? "border-amber bg-amber-muted text-amber-foreground"
                : "text-amber-foreground"
            )}
          >
            <span>{t.closest}</span>
            <ArrowUpDown className="h-3 w-3" />
          </GlassButton>}
        </div>

        {/* Sheet / Panel Body */}
        <div className={cn("relative flex min-h-0 flex-1 flex-col overflow-hidden", panelSnap === "peek" && "hidden md:flex")}>
          {isRoutingActive && (
            <div className="mx-3 mb-2 shrink-0 space-y-3 rounded-2xl bg-muted/45 p-3 sm:mx-4 sm:p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Walking route status</h2>
                <GlassButton type="button" onClick={() => { setIsRoutingActive(false); setRouteMessage(null) }} size="sm" material="clear" pull={false} className="min-h-11 px-2 text-sm text-muted-foreground underline">Close route status</GlassButton>
              </div>
              {!walkingDirectionsEnabled ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {routingDataError ?? "Internal walking routes remain disabled until campus route coverage is verified and tested."}
                </p>
              ) : routingDataError ? <p role="status" className="text-sm text-muted-foreground">{routingDataError}</p> : (
                <>
                  <GlassSelect label="Destination building" className="min-w-0" value={destinationBuildingId} onValueChange={(next) => { const id = next ?? ""; setDestinationBuildingId(id); const first = initialEntrances.find((entrance) => entrance.location_id === id); setDestinationEntranceId(first?.id ?? "") }} options={[{ value: "", label: "Choose a building" }, ...buildingsWithEntrances.map((building) => ({ value: building.id, label: building.name }))]} />
                  <GlassSelect label="Destination entrance" className="min-w-0" value={destinationEntranceId} onValueChange={(next) => setDestinationEntranceId(next ?? "")} options={[{ value: "", label: "Choose an entrance" }, ...destinationEntrances.map((entrance) => ({ value: entrance.id, label: entrance.name }))]} />
                  <div className="flex gap-2">
                    <GlassButton type="button" size="sm" material={routeFromGps ? "tinted" : "clear"} pull={false} onClick={requestGpsRoute} aria-pressed={routeFromGps} className={cn("min-h-11 flex-1 rounded-md px-2 text-xs", routeFromGps && "border-primary bg-primary/10")}>Use my location</GlassButton>
                    <GlassButton type="button" size="sm" material={!routeFromGps ? "tinted" : "clear"} pull={false} onClick={() => { setRouteFromGps(false); setRouteMessage(null) }} aria-pressed={!routeFromGps} className={cn("min-h-11 flex-1 rounded-md px-2 text-xs", !routeFromGps && "border-primary bg-primary/10")}>Choose starting entrance</GlassButton>
                  </div>
                  {!routeFromGps && <GlassSelect label="Starting entrance" className="min-w-0" value={startEntranceId} onValueChange={(next) => setStartEntranceId(next ?? "")} options={[{ value: "", label: "Choose an entrance" }, ...initialEntrances.map((entrance) => ({ value: entrance.id, label: `${initialLocations.find((location) => location.id === entrance.location_id)?.name ?? "Building"} — ${entrance.name}` }))]} />}
                  <Checkbox checked={wheelchairRoute} onChange={setWheelchairRoute} label="Wheelchair accessible route" color="#176b55" />
                  {routeLoading && <p role="status" className="text-sm text-muted-foreground">Finding your location…</p>}
                  {routeMessage && <p role="alert" className="text-sm text-destructive">{routeMessage}</p>}
                  {routeResult?.status === "no-route" && <p role="status" className="text-sm text-amber-foreground">{routeResult.reason}</p>}
                  {routeResult?.status === "ok" && <div role="status" className="rounded-md bg-muted/70 p-3 text-sm">
                    <p><strong>{routeResult.route.distanceMeters < 1000 ? `${Math.round(routeResult.route.distanceMeters)} m` : `${(routeResult.route.distanceMeters / 1000).toFixed(1)} km`}</strong> · Approx. {routeResult.route.approximateMinutes} min walking</p>
                    <p className="mt-1">{routeResult.route.wheelchairAccessible ? "Paths are marked wheelchair accessible; entrance accessibility is unknown." : routeResult.route.wheelchairWarning}</p>
                  </div>}
                </>
              )}
            </div>
          )}
          {activeTab === "services" ? (
            /* Services Panel — single scroll container filling available vertical space */
            <div
              id="panel-services"
              role="tabpanel"
              aria-labelledby="tab-services"
              className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pt-1 sm:px-4", scrollPaddingClass)}
            >
              <ServicesList
                services={initialServices}
                allLocations={initialLocations}
                onSelectLocation={(location) => {
                  setActiveTab("locations")
                  handleSelectLocation(location)
                }}
              />
            </div>
          ) : activeTab === "saved" ? (
            /* Saved Places Panel */
            <div
              id="panel-saved"
              role="tabpanel"
              aria-labelledby="tab-saved"
              className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pt-1 sm:px-4", scrollPaddingClass)}
            >
              {selectedLocation ? (
                <LocationDetailPanel
                  location={selectedLocation}
                  allLocations={initialLocations}
                  onBack={handleDeselectLocation}
                  onSelectLocation={handleSelectLocation}
                  distanceMeters={distanceMap.get(selectedLocation.id) ?? null}
                  onStartDirections={handleStartDirections}
                  isRoutingActive={isRoutingActive}
                  isBookmarked={isBookmarked(selectedLocation.id)}
                  onToggleBookmark={toggleBookmark}
                />
              ) : savedLocations.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground mb-3">
                    <Bookmark className="h-6 w-6" />
                  </div>
                  <p className="font-semibold text-foreground text-sm">
                    {t.savedEmptyTitle}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                    {t.savedEmptyDesc}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {savedLocations.map((loc) => (
                    <LocationListItem
                      key={loc.id}
                      location={loc}
                      onClick={handleSelectLocation}
                      distanceMeters={distanceMap.get(loc.id) ?? null}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Places Panel */
            <div
              id="panel-locations"
              role="tabpanel"
              aria-labelledby="tab-locations"
              className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pt-1 sm:px-4", scrollPaddingClass)}
            >
              {selectedLocation && showFullDetails ? (
                /* Full details view */
                <LocationDetailPanel
                  location={selectedLocation}
                  allLocations={initialLocations}
                  onBack={() => setShowFullDetails(false)}
                  onSelectLocation={handleSelectLocation}
                  distanceMeters={distanceMap.get(selectedLocation.id) ?? null}
                  onStartDirections={handleStartDirections}
                  isRoutingActive={isRoutingActive}
                  isBookmarked={isBookmarked(selectedLocation.id)}
                  onToggleBookmark={toggleBookmark}
                />
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Featured Location Card (Mockup style) */}
                  {selectedLocation && (
                    <FeaturedLocationCard
                      location={selectedLocation}
                      distanceMeters={
                        distanceMap.get(selectedLocation.id) ?? null
                      }
                      isRoutingActive={isRoutingActive}
                      isBookmarked={isBookmarked(selectedLocation.id)}
                      onStartDirections={handleStartDirections}
                      onToggleBookmark={toggleBookmark}
                      onViewDetails={() => setShowFullDetails(true)}
                      onClose={handleDeselectLocation}
                    />
                  )}

                  {/* List of Locations (excluding currently featured or full list) */}
                  {displayLocations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                      <p className="font-semibold text-foreground">
                        {t.noLocationsFound}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {selectedCategoryId
                          ? t.noLocationsHint
                          : `${t.noLocationsFound}. ${t.noLocationsHint}`}
                      </p>
                      <GlassButton
                        type="button"
                        size="sm"
                        material="clear"
                        pull={false}
                        onClick={handleClearFilters}
                        className="mt-3 min-h-11 rounded-md px-2 text-xs font-medium text-primary hover:underline"
                      >
                        {t.clearFilters}
                      </GlassButton>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {displayLocations
                        .filter((loc) =>
                          selectedLocation
                            ? loc.id !== selectedLocation.id
                            : true
                        )
                        .map((location) => (
                          <LocationListItem
                            key={location.id}
                            location={location}
                            onClick={handleSelectLocation}
                            distanceMeters={
                              distanceMap.get(location.id) ?? null
                            }
                          />
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Persistent Liquid Glass Navigation Dock — always visible across all sheet states and desktop */}
        <div className="shrink-0 bg-map-surface/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex justify-center md:bg-background md:pb-2.5">
          {FloatingNavigationDock}
        </div>
      </section>
    </div>
  )
}
