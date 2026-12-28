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
  Bookmark,
  Filter,
  MapPin,
  Mic,
  Search,
  Sparkles,
  X,
} from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"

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
import { ServicesList } from "@/components/services-list"
import { useLanguage } from "@/components/language-provider"
import { getLocalizedCategoryName, translations } from "@/lib/i18n"
import type { Locale, TranslationDictionary } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { GlassButton } from "@/components/liquid-glass/glass-button"
import { GlassSelect } from "@/components/liquid-glass/glass-select"
import { Checkbox } from "@/components/liquid-glass/controls/Checkbox"
import { LanguageToggle } from "@/components/language-toggle"
import { ThemeToggle } from "@/components/theme-toggle"
import { RiveLoadingAnimation } from "@/components/rive-loading-animation"
import {
  clampMobilePanelHeight,
  getNearestSheetSnap,
  resolveSheetSnapOnRelease,
  type SheetSnap,
} from "@/lib/mobile-panel-utils"

const CampusMap = dynamic(() => import("@/components/campus-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted/20 font-sans text-sm text-muted-foreground">
      <div className="flex flex-col items-center gap-3">
        <RiveLoadingAnimation
          variant="inline"
          size="md"
          isLoading
          label="Loading campus map..."
          testId="map-loading-rive"
        />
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
    lastY: number
    lastTime: number
    velocityPxPerMs: number
  } | null>(null)
  const [, setShowFullDetails] = useState(false)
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

  // Category chip filtering and search are derived below.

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
    const startHeight = measuredHeight || window.innerHeight * 0.46
    panelPointerRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocityPxPerMs: 0,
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
    const now = performance.now()
    const dt = now - drag.lastTime
    if (dt > 0) {
      // Positive velocity means dragging UP (increasing sheet height)
      drag.velocityPxPerMs = (drag.lastY - event.clientY) / dt
      drag.lastY = event.clientY
      drag.lastTime = now
    }
    const height = clampMobilePanelHeight(
      drag.startHeight + drag.startY - event.clientY,
      window.innerHeight
    )
    const snap = getNearestSheetSnap(height, window.innerHeight)
    sheetSnapRef.current = snap
    setSheetSnap(snap)
    setPanelHeight(height)
  }

  const finishPanelPointer = (event?: React.PointerEvent<HTMLDivElement>) => {
    const drag = panelPointerRef.current
    panelPointerRef.current = null
    setIsPanelDragging(false)
    if (!drag) return
    const clientY = event ? event.clientY : drag.lastY
    const currentHeight = clampMobilePanelHeight(
      drag.startHeight + drag.startY - clientY,
      window.innerHeight
    )
    const targetSnap = resolveSheetSnapOnRelease(
      currentHeight,
      window.innerHeight,
      drag.velocityPxPerMs,
      currentHeight - drag.startHeight
    )
    setPanelSnap(targetSnap)
  }

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
    event.preventDefault()
    const order: SheetSnap[] = ["peek", "half", "full"]
    const currentIndex = order.indexOf(panelSnap)
    const nextIndex =
      event.key === "ArrowUp"
        ? Math.min(order.length - 1, currentIndex + 1)
        : Math.max(0, currentIndex - 1)
    setPanelSnap(order[nextIndex])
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

  // Figma Search Bar Row: Glass Search Pill (Search + Mic) + Olive-Gold circular X button
  const SearchBarRow = (
    <div className="flex w-full min-w-0 items-center gap-2.5">
      <div className="figma-glass-surface flex h-12 sm:h-14 min-w-0 flex-1 items-center gap-2 rounded-full px-4">
        <Search className="h-4 w-4 shrink-0 text-foreground/80" aria-hidden="true" />
        <input
          type="search"
          role="combobox"
          aria-expanded={Boolean(searchQuery.trim() && displayLocations.length > 0)}
          aria-controls="campus-search-results"
          aria-label={t.searchPlaceholder}
          placeholder={t.searchPlaceholder}
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value)
            if (activeTab !== "locations") setActiveTab("locations")
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={handleVoiceSearch}
          aria-label={t.voiceSearch}
          title={t.voiceSearch}
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isListeningVoice && "animate-pulse bg-primary/20 text-primary"
          )}
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <GlassButton
        type="button"
        onClick={() => {
          if (searchQuery) {
            setSearchQuery("")
          } else if (selectedLocation) {
            handleDeselectLocation()
          } else if (selectedCategoryId) {
            setSelectedCategoryId(null)
          }
        }}
        aria-label={searchQuery ? t.clearSearch : t.clearFilters}
        title={searchQuery ? t.clearSearch : t.clearFilters}
        material="tinted"
        pull={false}
        className="figma-olive-circle flex h-12 w-12 shrink-0 gap-0 items-center justify-center rounded-full border-0 p-0 text-[#1a1a1a] [&_svg]:size-5"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </GlassButton>
    </div>
  )

  // Figma Category Filter Pills (horizontal green glass chips) + quiet Services & Saved pills
  const CategoryChipsRow = (
    <div
      role="group"
      aria-label="Filter by category"
      className="category-filter-rail flex flex-nowrap items-center gap-2 overflow-x-auto pb-1"
    >
      <span
        role="tab"
        id="tab-locations"
        aria-selected={activeTab === "locations"}
        data-testid="tab-locations"
        tabIndex={0}
        onKeyDown={(e) => handleDockKeyDown(e, "locations")}
        className="inline-flex shrink-0"
      >
        <button
          type="button"
          data-testid="category-chip-all"
          onClick={() => {
            setActiveTab("locations")
            setSelectedCategoryId(null)
          }}
          aria-pressed={activeTab === "locations" && selectedCategoryId === null}
          className={cn(
            "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeTab === "locations" && selectedCategoryId === null
              ? "figma-chip-green-active"
              : "figma-chip-green"
          )}
        >
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.allCategories}</span>
        </button>
      </span>

      {categories.map((cat) => {
        const isSelected = activeTab === "locations" && selectedCategoryId === cat.id
        const localizedName = getLocalizedCategoryName(cat.name, locale)
        return (
          <button
            key={cat.id}
            type="button"
            data-testid={`category-chip-${cat.id}`}
            onClick={() => {
              setActiveTab("locations")
              setSelectedCategoryId((prev) => (prev === cat.id ? null : cat.id))
            }}
            aria-pressed={isSelected}
            className={cn(
              "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isSelected ? "figma-chip-green-active font-semibold" : "figma-chip-green"
            )}
          >
            <span>{localizedName}</span>
          </button>
        )
      })}

      <button
        type="button"
        id="tab-services"
        data-testid="tab-services"
        role="tab"
        aria-selected={activeTab === "services"}
        onClick={() => {
          setActiveTab("services")
          handleDeselectLocation()
        }}
        onKeyDown={(e) => handleDockKeyDown(e, "services")}
        className={cn(
          "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          activeTab === "services" ? "figma-chip-green-active font-semibold" : "figma-chip-green"
        )}
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.servicesTab}</span>
      </button>

      <button
        type="button"
        id="tab-saved"
        data-testid="tab-saved"
        role="tab"
        aria-selected={activeTab === "saved"}
        onClick={() => {
          setActiveTab("saved")
          handleDeselectLocation()
        }}
        onKeyDown={(e) => handleDockKeyDown(e, "saved")}
        className={cn(
          "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          activeTab === "saved" ? "figma-chip-green-active font-semibold" : "figma-chip-green"
        )}
      >
        <Bookmark
          className={cn(
            "h-3.5 w-3.5",
            bookmarks.length > 0 && activeTab !== "saved" && "fill-current"
          )}
          aria-hidden="true"
        />
        <span>
          {t.savedTab}
          {bookmarks.length > 0 ? ` (${bookmarks.length})` : ""}
        </span>
      </button>

      {activeTab === "locations" && (
        <button
          type="button"
          data-testid="nearby-sort-toggle"
          onClick={() => setSortByNearest((prev) => !prev)}
          aria-pressed={sortByNearest}
          className={cn(
            "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            sortByNearest ? "figma-olive-btn" : "figma-chip-green"
          )}
        >
          <span>{t.closest}</span>
        </button>
      )}
    </div>
  )

  const RouteStatusBanner = isRoutingActive ? (
    <div className="figma-card-pill shrink-0 space-y-3 rounded-3xl p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-foreground">Walking route status</h2>
        <button
          type="button"
          onClick={() => {
            setIsRoutingActive(false)
            setRouteMessage(null)
          }}
          className="rounded text-xs font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Close
        </button>
      </div>
      {!walkingDirectionsEnabled ? (
        <p role="status" className="text-xs text-muted-foreground">
          {routingDataError ?? "Internal walking routes remain disabled until campus route coverage is verified and tested."}
        </p>
      ) : routingDataError ? (
        <p role="status" className="text-xs text-muted-foreground">{routingDataError}</p>
      ) : (
        <>
          <GlassSelect
            label="Destination building"
            className="min-w-0"
            value={destinationBuildingId}
            onValueChange={(next) => {
              const id = next ?? ""
              setDestinationBuildingId(id)
              const first = initialEntrances.find((entrance) => entrance.location_id === id)
              setDestinationEntranceId(first?.id ?? "")
            }}
            options={[
              { value: "", label: "Choose a building" },
              ...buildingsWithEntrances.map((building) => ({ value: building.id, label: building.name })),
            ]}
          />
          <GlassSelect
            label="Destination entrance"
            className="min-w-0"
            value={destinationEntranceId}
            onValueChange={(next) => setDestinationEntranceId(next ?? "")}
            options={[
              { value: "", label: "Choose an entrance" },
              ...destinationEntrances.map((entrance) => ({ value: entrance.id, label: entrance.name })),
            ]}
          />
          <div className="flex gap-2">
            <GlassButton
              type="button"
              size="sm"
              material={routeFromGps ? "tinted" : "clear"}
              pull={false}
              onClick={requestGpsRoute}
              aria-pressed={routeFromGps}
              className={cn("min-h-10 flex-1 rounded-full px-3 text-xs", routeFromGps && "figma-green-btn border-0 text-white")}
            >
              Use my location
            </GlassButton>
            <GlassButton
              type="button"
              size="sm"
              material={!routeFromGps ? "tinted" : "clear"}
              pull={false}
              onClick={() => {
                setRouteFromGps(false)
                setRouteMessage(null)
              }}
              aria-pressed={!routeFromGps}
              className={cn("min-h-10 flex-1 rounded-full px-3 text-xs", !routeFromGps && "figma-green-btn border-0 text-white")}
            >
              Choose entrance
            </GlassButton>
          </div>
          {!routeFromGps && (
            <GlassSelect
              label="Starting entrance"
              className="min-w-0"
              value={startEntranceId}
              onValueChange={(next) => setStartEntranceId(next ?? "")}
              options={[
                { value: "", label: "Choose an entrance" },
                ...initialEntrances.map((entrance) => ({
                  value: entrance.id,
                  label: `${initialLocations.find((location) => location.id === entrance.location_id)?.name ?? "Building"} — ${entrance.name}`,
                })),
              ]}
            />
          )}
          <Checkbox
            checked={wheelchairRoute}
            onChange={setWheelchairRoute}
            label="Wheelchair accessible route"
            color="#0c6300"
          />
          {routeLoading && (
            <div role="status" className="flex items-center gap-2.5 text-xs text-muted-foreground">
              <RiveLoadingAnimation
                variant="inline"
                size="sm"
                isLoading={routeLoading}
                label="Finding your location"
                testId="route-loading-rive"
              />
              <span>Finding your location…</span>
            </div>
          )}
          {routeMessage && <p role="alert" className="text-xs text-destructive">{routeMessage}</p>}
          {routeResult?.status === "no-route" && <p role="status" className="text-xs text-amber-foreground">{routeResult.reason}</p>}
          {routeResult?.status === "ok" && (
            <div role="status" className="rounded-2xl bg-muted/60 p-3 text-xs">
              <p>
                <strong>
                  {routeResult.route.distanceMeters < 1000
                    ? `${Math.round(routeResult.route.distanceMeters)} m`
                    : `${(routeResult.route.distanceMeters / 1000).toFixed(1)} km`}
                </strong>{" "}
                · Approx. {routeResult.route.approximateMinutes} min walking
              </p>
              <p className="mt-1">
                {routeResult.route.wheelchairAccessible
                  ? "Paths are marked wheelchair accessible; entrance accessibility is unknown."
                  : routeResult.route.wheelchairWarning}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  ) : null

  const mobileSnapClasses: Record<SheetSnap, string> = {
    peek: "h-[104px]",
    half: "h-[46dvh]",
    full: "h-[calc(100dvh-5.5rem-env(safe-area-inset-top))]",
  }

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-background font-sans md:flex-row"
      style={
        panelHeight === null
          ? undefined
          : ({ "--mobile-panel-offset": `${panelHeight + 16}px` } as React.CSSProperties)
      }
    >
      {/* Floating Top Overlay over Satellite Map: Logo (left) + Globe & Moon/Sun (right) */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-[420] flex items-start justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:right-[390px] md:px-7 md:pt-6 lg:right-[440px] xl:right-[500px]">
        <div className="pointer-events-auto">
          <BrandLogo onClick={handleDeselectLocation} />
        </div>
        <nav
          aria-label="Language and appearance settings"
          className="pointer-events-auto flex items-center gap-2 pt-1 md:pr-4 lg:pr-10"
        >
          <LanguageToggle />
          <ThemeToggle />
        </nav>
      </header>

      {/* Satellite Map Canvas — Sweeping curved right edge on desktop matching Figma */}
      <section
        aria-label="Campus Map"
        className="absolute inset-0 z-0 isolate h-full w-full md:relative md:order-1 md:h-full md:flex-1 md:overflow-hidden md:rounded-r-[72px] lg:rounded-r-[112px] xl:rounded-r-[148px]"
      >
        <div
          aria-hidden="true"
          className="figma-map-top-blur pointer-events-none absolute inset-x-0 top-0 z-[390] h-[112px] md:h-[145px]"
        />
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
            "transition-all duration-200 md:bottom-6 md:right-12 lg:right-20",
            panelSnap === "peek"
              ? "locate-control-peek md:flex"
              : panelSnap === "half"
                ? "locate-control-half md:flex"
                : "hidden md:flex"
          )}
          mapControlsClassName={panelSnap === "full" ? "mobile-map-controls-hidden" : ""}
        />
      </section>

      {/* Mobile Floating Rounded Glass Sheet (402x874 Figma) & Desktop Right Directory Panel */}
      <section
        ref={panelRef}
        aria-label="Campus Directory"
        className={cn(
          "figma-mobile-sheet fixed left-[11px] right-[11px] bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-[450] flex flex-col overflow-hidden rounded-[32px] transition-[height] duration-200 ease-out md:transition-none",
          isPanelDragging && "transition-none",
          panelHeight === null
            ? mobileSnapClasses[sheetSnap]
            : "h-[var(--mobile-panel-height)]",
          "md:static md:z-auto md:order-2 md:h-full md:w-[390px] lg:w-[440px] xl:w-[500px] md:rounded-none md:bg-background md:bg-none md:backdrop-blur-none md:shadow-none md:px-6 md:py-6 md:gap-4"
        )}
        style={
          panelHeight === null
            ? undefined
            : ({ "--mobile-panel-height": `${panelHeight}px` } as React.CSSProperties)
        }
      >
        {/* Mobile Drag Handle Pill */}
        <div
          data-testid="bottom-sheet-handle-container"
          className="flex shrink-0 flex-col items-center select-none md:hidden"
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
              finishPanelPointer(event)
            }}
            onPointerCancel={(event) => finishPanelPointer(event)}
            onLostPointerCapture={() => finishPanelPointer()}
            onKeyDown={handlePanelKeyDown}
            className="group flex h-7 w-full touch-none cursor-ns-resize items-center justify-center outline-none"
          >
            <span className="h-[5px] w-14 rounded-full bg-foreground/30 transition-colors hover:bg-foreground/50 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2" />
          </div>
        </div>

        {/* Desktop Search + Filters always at top; Mobile shows Search only when no place selected */}
        <div
          className={cn(
            "shrink-0 flex flex-col gap-3",
            selectedLocation ? "hidden md:flex" : "px-3.5 pb-2 md:px-0 md:pb-0"
          )}
        >
          {SearchBarRow}
          <div className={cn(panelSnap === "peek" && "hidden md:block")}>
            {CategoryChipsRow}
          </div>
        </div>

        {/* Panel Body */}
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col gap-3 px-3.5 pb-3.5 md:px-0 md:pb-0",
            selectedLocation
              ? "overflow-hidden"
              : "figma-scroll-area overflow-y-auto overscroll-contain touch-pan-y",
            panelSnap === "peek" && !selectedLocation && "hidden md:flex"
          )}
        >
          {RouteStatusBanner && (
            <div className={cn(selectedLocation && "max-h-[42%] overflow-y-auto shrink-0 figma-scroll-area")}>
              {RouteStatusBanner}
            </div>
          )}

          {activeTab === "services" ? (
            <div id="panel-services" role="tabpanel" aria-labelledby="tab-services" className="flex flex-1 flex-col gap-3">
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
            <div id="panel-saved" role="tabpanel" aria-labelledby="tab-saved" className="flex min-h-0 flex-1 flex-col gap-3">
              {selectedLocation ? (
                <div data-testid="featured-location-card" className="flex min-h-0 flex-1 flex-col">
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
                    compact={panelSnap === "peek"}
                    hideBottomActions={panelSnap === "half"}
                  />
                </div>
              ) : savedLocations.length === 0 ? (
                <div className="figma-card-pill flex flex-1 flex-col items-center justify-center rounded-[32px] p-8 text-center">
                  <Bookmark className="mb-3 h-7 w-7 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-semibold text-foreground">{t.savedEmptyTitle}</p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">{t.savedEmptyDesc}</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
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
          ) : selectedLocation ? (
            <div data-testid="featured-location-card" className="flex min-h-0 flex-1 flex-col">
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
                compact={panelSnap === "peek"}
                hideBottomActions={panelSnap === "half"}
              />
            </div>
          ) : (
            <div id="campus-search-results" className="flex flex-col gap-3">
              {(searchQuery.trim() || selectedCategoryId) && (
                <p className="sr-only">
                  {displayLocations.length === 1
                    ? "1 location found"
                    : `${displayLocations.length} locations found`}
                </p>
              )}
              {displayLocations.length === 0 ? (
                <div className="figma-card-pill flex flex-col items-center justify-center rounded-[32px] p-8 text-center">
                  <MapPin className="mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-semibold text-foreground">{t.noLocationsFound}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t.noLocationsHint}</p>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="figma-chip-green mt-4 min-h-10 rounded-full px-5 text-xs font-semibold"
                  >
                    {t.clearFilters}
                  </button>
                </div>
              ) : (
                displayLocations.map((location) => (
                  <LocationListItem
                    key={location.id}
                    location={location}
                    onClick={handleSelectLocation}
                    distanceMeters={distanceMap.get(location.id) ?? null}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
