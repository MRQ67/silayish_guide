"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  MapContainer,
  Marker,
  Pane,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

import type { Location, PedestrianPath } from "@/lib/types"
import type { MapMarker } from "@/lib/map-utils"
import {
  calculateMapBounds,
  calculateMapCenter,
  DDU_CAMPUS_CENTER,
  getMapMarkers,
  isValidCoordinate,
} from "@/lib/map-utils"
import { fixLeafletDefaultIcon } from "@/lib/leaflet-fix"
import { Layers, Map as MapIcon } from "lucide-react"
import {
  CAMPUS_MAP_MAX_ZOOM,
  CAMPUS_MAP_MIN_ZOOM,
  DEFAULT_BASEMAP_MODE,
  getBasemapTileConfig,
  OUTLINE_LABEL_MIN_ZOOM,
  type BasemapMode,
} from "@/lib/map-config"
import {
  geoJsonToLeafletPositions,
  getOutlineLabelPosition,
  getOutlineStyle,
  isOutlineWideEnough,
} from "@/lib/outline-utils"
import { calculateOutlineBounds } from "@/lib/validations/outline"
import { getLocationEffectiveCoordinates } from "@/lib/location-utils"
import { createCategoryPinIcon } from "@/lib/category-pin-utils"
import { MapPopup } from "@/components/map-popup"
import { LocateControl } from "@/components/locate-control"
import { useTheme } from "@/components/theme-provider"
import { PedestrianPathsLayer } from "@/components/pedestrian-paths-layer"
import { GlassButton } from "@/components/liquid-glass/glass-button"
import { useStartupLoader } from "@/components/campus-startup-loader"
import { cn } from "@/lib/utils"

fixLeafletDefaultIcon()

const POPUP_AUTO_PAN_TOP_LEFT: L.PointTuple = [16, 128]
const POPUP_AUTO_PAN_BOTTOM_RIGHT: L.PointTuple = [16, 20]

interface MapWithInternalPopup extends L.Map {
  _popup?: (L.Popup & { _source?: L.Layer }) | null
}

function isMapAlive(map: L.Map): boolean {
  const container = map.getContainer?.()
  if (!container || !container.isConnected) return false
  const size = map.getSize?.()
  return Boolean(size && size.x > 0 && size.y > 0)
}

function closeOtherPopups(map: L.Map, keepSource?: L.Layer | null) {
  const current = (map as MapWithInternalPopup)._popup
  if (!current) return
  if (keepSource && current._source === keepSource) return
  map.closePopup(current)
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

interface MapBoundsControllerProps {
  visibleLocations: Location[]
}

function MapResizeController() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    let rafId: number | null = null
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const scheduleInvalidate = () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        map.invalidateSize({ animate: false, pan: false })
        rafId = null
      })
      if (timeoutId !== null) clearTimeout(timeoutId)
      timeoutId = setTimeout(() => {
        map.invalidateSize({ animate: false, pan: false })
        timeoutId = null
      }, 220)
    }

    scheduleInvalidate()

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleInvalidate)
        : null
    observer?.observe(container)
    if (container.parentElement) {
      observer?.observe(container.parentElement)
    }

    window.addEventListener("resize", scheduleInvalidate)
    window.addEventListener("orientationchange", scheduleInvalidate)
    const vv = window.visualViewport
    vv?.addEventListener("resize", scheduleInvalidate)

    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", scheduleInvalidate)
      window.removeEventListener("orientationchange", scheduleInvalidate)
      vv?.removeEventListener("resize", scheduleInvalidate)
      if (rafId !== null) cancelAnimationFrame(rafId)
      if (timeoutId !== null) clearTimeout(timeoutId)
    }
  }, [map])

  return null
}

function MapBoundsController({ visibleLocations }: MapBoundsControllerProps) {
  const map = useMap()
  const previousIdsKeyRef = useRef<string | null>(null)
  const visibleIdsKey = visibleLocations
    .map((loc) => loc.id)
    .sort()
    .join("|")

  useEffect(() => {
    // Only adjust bounds when the actual set of visible locations changes
    if (previousIdsKeyRef.current === visibleIdsKey) {
      return
    }
    previousIdsKeyRef.current = visibleIdsKey

    if (visibleLocations.length === 0) {
      map.setView(DDU_CAMPUS_CENTER, 16)
      return
    }

    const bounds = calculateMapBounds(visibleLocations)
    if (bounds) {
      const isMobile = typeof window !== "undefined" && window.innerWidth < 768
      map.fitBounds(bounds, {
        paddingTopLeft: isMobile ? [28, 150] : [40, 40],
        paddingBottomRight: isMobile ? [28, Math.round(window.innerHeight * 0.45)] : [40, 40],
        maxZoom: 18,
      })
    }
  }, [map, visibleLocations, visibleIdsKey])

  return null
}

interface MapSelectionControllerProps {
  selectedLocation: Location | null
  markerRefs: React.RefObject<Map<string, L.Marker>>
  polygonRefs: React.RefObject<Map<string, L.Polygon>>
  allLocations?: Location[]
  isRoutingActive?: boolean
}

function MapSelectionController({
  selectedLocation,
  markerRefs,
  polygonRefs,
  allLocations,
  isRoutingActive,
}: MapSelectionControllerProps) {
  const map = useMap()

  useEffect(() => {
    if (!selectedLocation || isRoutingActive) return
    if (!isMapAlive(map)) return

    let cancelled = false
    let rafId: number | null = null
    let moveEndHandler: (() => void) | null = null

    const scheduleOpenPopup = (
      getLayer: () => L.Layer | undefined,
      latlng?: L.LatLngExpression
    ) => {
      const openSafely = () => {
        if (cancelled || !isMapAlive(map)) return
        const layer = getLayer()
        if (!layer || !map.hasLayer(layer)) return
        if (typeof (layer as L.Layer & { openPopup?: (ll?: L.LatLngExpression) => void }).openPopup !== "function") {
          return
        }
        ;(layer as L.Layer & { openPopup: (ll?: L.LatLngExpression) => void }).openPopup(latlng)
      }

      moveEndHandler = () => {
        moveEndHandler = null
        // Defer out of Leaflet's synchronous moveend (e.g. triggered by _panAnim.stop())
        // so opening the new popup never re-entrantly removes another popup mid-_adjustPan().
        if (rafId !== null) cancelAnimationFrame(rafId)
        rafId = requestAnimationFrame(() => {
          rafId = null
          openSafely()
        })
      }
      map.once("moveend", moveEndHandler)
    }

    const cleanup = () => {
      cancelled = true
      if (moveEndHandler) {
        map.off("moveend", moveEndHandler)
        moveEndHandler = null
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const isMobile = typeof window !== "undefined" && window.innerWidth < 768
    const topPadding = isMobile ? 156 : 50
    const bottomPadding = isMobile ? Math.round(window.innerHeight * 0.52) : 50

    // 1. If location has its own outline, fit map to outline (auto-popup on desktop only)
    if (selectedLocation.outline) {
      const targetId = selectedLocation.id
      const targetLayer = polygonRefs.current?.get(targetId)
      closeOtherPopups(map, isMobile ? null : targetLayer)

      const bounds = calculateOutlineBounds(selectedLocation.outline)
      if (!isMobile) {
        const labelPos = getOutlineLabelPosition(selectedLocation.outline)
        scheduleOpenPopup(() => polygonRefs.current?.get(targetId), labelPos)
      }
      map.fitBounds(bounds, {
        paddingTopLeft: [48, topPadding],
        paddingBottomRight: [48, bottomPadding],
        maxZoom: 19,
        animate: true,
      })
      return cleanup
    }

    // 2. If location has a parent that has an outline, fit to parent's outline
    if (selectedLocation.parent_id && allLocations) {
      const parent = allLocations.find(
        (l) => l.id === selectedLocation.parent_id
      )
      if (parent?.outline) {
        const parentId = parent.id
        const targetLayer = polygonRefs.current?.get(parentId)
        closeOtherPopups(map, isMobile ? null : targetLayer)

        const bounds = calculateOutlineBounds(parent.outline)
        if (!isMobile) {
          const labelPos = getOutlineLabelPosition(parent.outline)
          scheduleOpenPopup(() => polygonRefs.current?.get(parentId), labelPos)
        }
        map.fitBounds(bounds, {
          paddingTopLeft: [48, topPadding],
          paddingBottomRight: [48, bottomPadding],
          maxZoom: 19,
          animate: true,
        })
        return cleanup
      }
    }

    // 3. If location has a standalone pin marker, center in the visible area
    if (
      isValidCoordinate(selectedLocation.lat, selectedLocation.lng) &&
      selectedLocation.lat != null &&
      selectedLocation.lng != null
    ) {
      const targetId = selectedLocation.id
      const targetLayer = markerRefs.current?.get(targetId)
      closeOtherPopups(map, isMobile ? null : targetLayer)

      const targetPos: [number, number] = [
        selectedLocation.lat,
        selectedLocation.lng,
      ]
      if (isMobile) {
        const zoom = Math.max(map.getZoom(), 17)
        const targetPoint = map.project(targetPos, zoom)
        const visibleOffsetY = Math.round(window.innerHeight * 0.14)
        const centerLatLng = map.unproject(
          L.point(targetPoint.x, targetPoint.y + visibleOffsetY),
          zoom
        )
        map.setView(centerLatLng, zoom, { animate: true })
      } else {
        scheduleOpenPopup(() => markerRefs.current?.get(targetId))
        map.setView(targetPos, Math.max(map.getZoom(), 17), { animate: true })
      }
      return cleanup
    }

    return cleanup
  }, [
    map,
    selectedLocation,
    markerRefs,
    polygonRefs,
    allLocations,
    isRoutingActive,
  ])

  return null
}

interface MapRouteControllerProps {
  isRoutingActive?: boolean
  route?: [number, number][] | null
}

function MapRouteController({
  isRoutingActive,
  route,
}: MapRouteControllerProps) {
  const map = useMap()

  useEffect(() => {
    if (!isRoutingActive || !route || route.length === 0) return
    const bounds = L.latLngBounds(route)
    map.fitBounds(bounds, {
      padding: [70, 70],
      maxZoom: 18,
      animate: true,
    })
  }, [isRoutingActive, route, map])

  return null
}

interface OutlineLabelsProps {
  outlines: Location[]
}

function OutlineLabels({ outlines }: OutlineLabelsProps) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  const [, setTick] = useState(0)

  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),
    moveend: () => setTick((t) => t + 1),
    resize: () => setTick((t) => t + 1),
  })

  // Only render code labels when zoomed in enough (zoom 17+)
  if (zoom < OUTLINE_LABEL_MIN_ZOOM) {
    return null
  }

  return (
    <>
      {outlines.map((location) => {
        if (!location.outline || !location.code) return null

        const bounds = calculateOutlineBounds(location.outline)
        const p1 = map.latLngToContainerPoint([bounds[0][0], bounds[0][1]])
        const p2 = map.latLngToContainerPoint([bounds[1][0], bounds[1][1]])
        const pixelWidth = Math.abs(p2.x - p1.x)
        const pixelHeight = Math.abs(p2.y - p1.y)

        // Only show if the polygon is wide enough on screen that the code fits
        if (!isOutlineWideEnough(pixelWidth, pixelHeight, location.code)) {
          return null
        }

        const labelPos = getOutlineLabelPosition(location.outline)

        const icon = L.divIcon({
          className: "pointer-events-none !bg-transparent !border-0",
          html: `<div class="outline-code-badge font-stencil pointer-events-none select-none">${escapeHtml(location.code)}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        })

        return (
          <Marker
            key={`label-${location.id}`}
            position={labelPos}
            icon={icon}
            interactive={false}
          />
        )
      })}
    </>
  )
}

export interface CampusMapProps {
  locations?: Location[]
  allLocations?: Location[]
  markers?: MapMarker[]
  pedestrianPaths?: PedestrianPath[]
  pedestrianRoute?: [number, number][] | null
  selectedLocation: Location | null
  isRoutingActive?: boolean
  onSelectLocation?: (location: Location) => void
  onUserLocationChange?: (coords: [number, number]) => void
  onToggleRouting?: (active: boolean) => void
  className?: string
  locateControlClassName?: string
  mapControlsClassName?: string
}

export default function CampusMap({
  locations,
  allLocations,
  markers,
  pedestrianPaths = [],
  pedestrianRoute = null,
  selectedLocation,
  isRoutingActive = false,
  onSelectLocation,
  onUserLocationChange,
  className = "",
  locateControlClassName,
  mapControlsClassName = "",
}: CampusMapProps) {
  const { notifyAppReady } = useStartupLoader()

  useEffect(() => {
    fixLeafletDefaultIcon()
    notifyAppReady()
  }, [notifyAppReady])

  let resolvedTheme: "light" | "dark" = "light"
  try {
    const themeCtx = useTheme()
    resolvedTheme = themeCtx.resolvedTheme
  } catch {
    // rendered outside theme provider (e.g. standalone test)
  }

  const markerRefs = useRef<Map<string, L.Marker>>(new Map())
  const polygonRefs = useRef<Map<string, L.Polygon>>(new Map())

  // Compute outlines to display from current locations and optional parent lookup
  const outlines = useMemo(() => {
    if (!locations) return []
    const parentLookup = new Map<string, Location>()
    if (allLocations) {
      for (const loc of allLocations) {
        parentLookup.set(loc.id, loc)
      }
    }
    const result = new Map<string, Location>()
    for (const loc of locations) {
      if (loc.outline) {
        result.set(loc.id, loc)
      } else if (loc.parent_id && parentLookup.has(loc.parent_id)) {
        const parent = parentLookup.get(loc.parent_id)!
        if (parent.outline) {
          result.set(parent.id, parent)
        }
      }
    }
    return Array.from(result.values())
  }, [locations, allLocations])

  // Compute display markers (locations without outlines, and not inside parent outline)
  const displayMarkers = useMemo(() => {
    if (markers) return markers
    if (!locations) return []
    return getMapMarkers(locations, allLocations)
  }, [markers, locations, allLocations])

  // Combine visible locations for bounds and center calculation
  const allVisibleLocations = useMemo(() => {
    return [...outlines, ...displayMarkers.map((m) => m.location)]
  }, [outlines, displayMarkers])

  const initialCenter = useMemo(() => {
    return calculateMapCenter(allVisibleLocations, DDU_CAMPUS_CENTER)
  }, [allVisibleLocations])

  const [basemapMode, setBasemapMode] = useState<BasemapMode>(DEFAULT_BASEMAP_MODE)

  const tileConfig = useMemo(() => {
    return getBasemapTileConfig(basemapMode, resolvedTheme)
  }, [basemapMode, resolvedTheme])

  // Effective coordinates for currently selected destination
  const destCoords = useMemo(() => {
    if (!selectedLocation) return null
    return getLocationEffectiveCoordinates(
      selectedLocation,
      allLocations || locations
    )
  }, [selectedLocation, allLocations, locations])

  // Memoized destination marker icon with font-sans
  const selectedBadgeIcon = useMemo(() => {
    if (!selectedLocation) return null
    return L.divIcon({
      className: "selected-dest-label",
      html: `<div>
        <span class="selected-dest-dot"></span>
        <span>${escapeHtml(selectedLocation.name)}</span>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    })
  }, [selectedLocation])

  return (
    <div
      data-testid="campus-map"
      className={`relative h-full w-full overflow-hidden ${className}`}
    >
      <MapContainer
        center={initialCenter}
        zoom={16}
        minZoom={CAMPUS_MAP_MIN_ZOOM}
        maxZoom={CAMPUS_MAP_MAX_ZOOM}
        scrollWheelZoom
        className={`h-full w-full z-0 ${mapControlsClassName}`}
      >
        <TileLayer
          key={`tile-${basemapMode === "satellite" ? "satellite" : `map-${resolvedTheme}`}`}
          attribution={tileConfig.attribution}
          url={tileConfig.url}
          maxZoom={tileConfig.maxZoom}
          maxNativeZoom={tileConfig.maxNativeZoom}
          keepBuffer={4}
          {...(tileConfig.subdomains ? { subdomains: tileConfig.subdomains } : {})}
        />

        <MapResizeController />
        <MapBoundsController visibleLocations={allVisibleLocations} />
        <MapSelectionController
          selectedLocation={selectedLocation}
          markerRefs={markerRefs}
          polygonRefs={polygonRefs}
          allLocations={allLocations}
          isRoutingActive={isRoutingActive}
        />
        <MapRouteController
          isRoutingActive={isRoutingActive}
          route={pedestrianRoute}
        />

        <Pane name="pedestrianPaths" style={{ zIndex: 350 }}>
          <PedestrianPathsLayer paths={pedestrianPaths} />
        </Pane>

        <Pane name="walkingRoute" style={{ zIndex: 450 }}>
        {isRoutingActive && pedestrianRoute && pedestrianRoute.length > 0 && (
          <Polyline
            positions={pedestrianRoute}
            pane="walkingRoute"
            pathOptions={{
              color: "var(--route)",
              weight: 7,
              opacity: 0.95,
              lineCap: "round",
              lineJoin: "round",
            }}
          />
        )}
        </Pane>

        {/* Selected Destination Tooltip Badge (Mockup Style: [ Health Center ]) */}
        {selectedLocation && destCoords && selectedBadgeIcon && (
          <Marker
            key={`selected-badge-${selectedLocation.id}`}
            position={[destCoords.lat, destCoords.lng]}
            icon={selectedBadgeIcon}
            interactive={false}
          />
        )}

        {/* Building outlines */}
        {outlines.map((location) => {
          if (!location.outline) return null
          const isSelected =
            selectedLocation?.id === location.id ||
            selectedLocation?.parent_id === location.id
          const positions = geoJsonToLeafletPositions(location.outline)
          const style = getOutlineStyle(location.category, isSelected, false)

          return (
            <Polygon
              key={`outline-${location.id}`}
              ref={(ref) => {
                if (ref) {
                  polygonRefs.current.set(location.id, ref)
                } else {
                  polygonRefs.current.delete(location.id)
                }
              }}
              positions={positions}
              pathOptions={{
                color: style.color,
                weight: isSelected ? 3.5 : style.weight,
                opacity: style.opacity,
                fillColor: style.fillColor,
                fillOpacity: style.fillOpacity,
                className: isSelected
                  ? "outline-selected-glow cursor-pointer"
                  : "cursor-pointer",
              }}
              eventHandlers={{
                click: () => onSelectLocation?.(location),
                mouseover: (e) => {
                  if (!isSelected) {
                    const layer = e.target as L.Polygon
                    layer.setStyle({
                      weight: style.weight + 1,
                      fillOpacity: Math.min(style.fillOpacity + 0.15, 0.9),
                    })
                  }
                },
                mouseout: (e) => {
                  if (!isSelected) {
                    const layer = e.target as L.Polygon
                    layer.setStyle({
                      weight: style.weight,
                      fillOpacity: style.fillOpacity,
                    })
                  }
                },
              }}
            >
              <Popup
                maxWidth={240}
                autoPanPaddingTopLeft={POPUP_AUTO_PAN_TOP_LEFT}
                autoPanPaddingBottomRight={POPUP_AUTO_PAN_BOTTOM_RIGHT}
              >
                <MapPopup location={location} />
              </Popup>
            </Polygon>
          )
        })}

        {/* Building code labels placed inside outlines */}
        <OutlineLabels outlines={outlines} />

        {/* Category-Colored Pins for standalone markers (Mockup style) */}
        {displayMarkers.map((marker) => {
          const isSelected = selectedLocation?.id === marker.id
          const pinIcon = createCategoryPinIcon(
            marker.location.category,
            isSelected
          )

          return (
            <Marker
              key={`marker-${marker.id}`}
              position={marker.position}
              icon={pinIcon}
              title={marker.location.name}
              alt={marker.location.name}
              ref={(ref) => {
                if (ref) {
                  markerRefs.current.set(marker.id, ref)
                } else {
                  markerRefs.current.delete(marker.id)
                }
              }}
              eventHandlers={{
                click: () => onSelectLocation?.(marker.location),
              }}
            >
              <Popup
                maxWidth={240}
                autoPanPaddingTopLeft={POPUP_AUTO_PAN_TOP_LEFT}
                autoPanPaddingBottomRight={POPUP_AUTO_PAN_BOTTOM_RIGHT}
              >
                <MapPopup location={marker.location} />
              </Popup>
            </Marker>
          )
        })}

        {/* Subtle Basemap Toggle (Satellite / Street Map) */}
        <div
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute bottom-[4.75rem] right-4 z-[400] flex flex-col items-end",
            locateControlClassName
              ? locateControlClassName
                  .replace("locate-control-peek", "basemap-control-peek")
                  .replace("locate-control-half", "basemap-control-half")
                  .replace("md:bottom-6", "md:bottom-[5.25rem]")
                  .replace("md:bottom-5", "md:bottom-[4.75rem]")
              : "md:bottom-[5.25rem]"
          )}
        >
          <GlassButton
            type="button"
            material="clear"
            pull={false}
            data-testid="basemap-toggle"
            onClick={() =>
              setBasemapMode((prev) => (prev === "satellite" ? "map" : "satellite"))
            }
            aria-pressed={basemapMode === "satellite"}
            aria-label={
              basemapMode === "satellite"
                ? "Switch to street map view"
                : "Switch to satellite imagery view"
            }
            title={
              basemapMode === "satellite"
                ? "Street map"
                : "Satellite view"
            }
            className="flex h-11 w-11 gap-0 items-center justify-center rounded-full border border-border bg-card/95 p-0 text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]"
          >
            {basemapMode === "satellite" ? (
              <MapIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            ) : (
              <Layers className="h-4 w-4 text-amber-foreground" aria-hidden="true" />
            )}
          </GlassButton>
        </div>

        {/* Floating Geolocation Control */}
        <LocateControl
          className={locateControlClassName}
          onLocationFound={onUserLocationChange}
        />
      </MapContainer>
    </div>
  )
}
