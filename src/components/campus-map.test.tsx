// @vitest-environment jsdom
import React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, render } from "@testing-library/react"
import type { Location } from "@/lib/types"

const mockMoveEndHandlers = new Set<() => void>()
const mockClosePopup = vi.fn()
const mockFitBounds = vi.fn()
const mockSetView = vi.fn()
const mockOpenPopupById = new Map<string, ReturnType<typeof vi.fn>>()
const capturedPopupOptions: Array<{
  autoPanPaddingTopLeft?: unknown
  autoPanPaddingBottomRight?: unknown
}> = []

const mockLayers = new Set<object>()
const mockContainer = document.createElement("div")
document.body.appendChild(mockContainer)

const mockMap = {
  _popup: null as null | { _source?: object },
  getContainer: () => mockContainer,
  getSize: () => ({ x: 900, y: 700 }),
  getZoom: () => 16,
  project: (ll: [number, number]) => ({ x: ll[0] * 10, y: ll[1] * 10 }),
  unproject: (pt: { x: number; y: number }) => [pt.x / 10, pt.y / 10],
  hasLayer: (layer: object) => mockLayers.has(layer),
  closePopup: (popup?: { _source?: object }) => {
    mockClosePopup(popup)
    if (!popup || mockMap._popup === popup) {
      mockMap._popup = null
    }
  },
  once: (event: string, fn: () => void) => {
    if (event === "moveend") mockMoveEndHandlers.add(fn)
  },
  off: (event: string, fn: () => void) => {
    if (event === "moveend") mockMoveEndHandlers.delete(fn)
  },
  fitBounds: (...args: unknown[]) => {
    mockFitBounds(...args)
    // Simulate synchronous moveend fired by Leaflet's _panAnim.stop()
    for (const fn of Array.from(mockMoveEndHandlers)) {
      mockMoveEndHandlers.delete(fn)
      fn()
    }
  },
  setView: (...args: unknown[]) => {
    mockSetView(...args)
    for (const fn of Array.from(mockMoveEndHandlers)) {
      mockMoveEndHandlers.delete(fn)
      fn()
    }
  },
  invalidateSize: vi.fn(),
}

vi.mock("react-leaflet", async () => {
  const ReactActual = await import("react")
  return {
    MapContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="mock-map-container">{children}</div>
    ),
    TileLayer: () => null,
    Pane: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Polyline: () => null,
    Polygon: () => null,
    Popup: (props: {
      autoPanPaddingTopLeft?: unknown
      autoPanPaddingBottomRight?: unknown
      children: React.ReactNode
    }) => {
      capturedPopupOptions.push({
        autoPanPaddingTopLeft: props.autoPanPaddingTopLeft,
        autoPanPaddingBottomRight: props.autoPanPaddingBottomRight,
      })
      return <>{props.children}</>
    },
    Marker: ReactActual.forwardRef(function MockMarker(
      props: { title?: string; children?: React.ReactNode },
      ref: React.ForwardedRef<object>
    ) {
      const id = props.title ?? "unknown"
      const instanceRef = ReactActual.useRef<{ openPopup: ReturnType<typeof vi.fn> } | null>(null)
      if (!instanceRef.current) {
        const openSpy = vi.fn(() => {
          mockMap._popup = { _source: instanceRef.current! }
        })
        mockOpenPopupById.set(id, openSpy)
        instanceRef.current = { openPopup: openSpy }
      }
      ReactActual.useEffect(() => {
        const inst = instanceRef.current!
        mockLayers.add(inst)
        if (typeof ref === "function") ref(inst)
        else if (ref) ref.current = inst
        return () => {
          mockLayers.delete(inst)
          if (typeof ref === "function") ref(null)
          else if (ref) ref.current = null
        }
      }, [ref])
      return <>{props.children}</>
    }),
    useMap: () => mockMap,
    useMapEvents: () => mockMap,
  }
})

vi.mock("@/components/locate-control", () => ({
  LocateControl: () => null,
}))

vi.mock("@/components/pedestrian-paths-layer", () => ({
  PedestrianPathsLayer: () => null,
}))

import CampusMap from "./campus-map"

const locA: Location = {
  id: "loc-a",
  name: "Library A",
  code: "B-001",
  type: "building",
  lat: 9.61,
  lng: 41.84,
}

const locB: Location = {
  id: "loc-b",
  name: "Clinic B",
  code: "B-002",
  type: "facility",
  lat: 9.62,
  lng: 41.85,
}

describe("CampusMap popup selection lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockMoveEndHandlers.clear()
    mockOpenPopupById.clear()
    mockLayers.clear()
    capturedPopupOptions.length = 0
    mockMap._popup = null
    if (!mockContainer.isConnected) document.body.appendChild(mockContainer)
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 900 })
  })

  it("closes previous popup before moving and defers openPopup out of synchronous moveend", () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafQueue.push(cb)
      return rafQueue.length
    })
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {})

    const { rerender } = render(
      <CampusMap locations={[locA, locB]} allLocations={[locA, locB]} selectedLocation={locA} />
    )

    // Synchronous moveend must NOT synchronously call openPopup
    expect(mockOpenPopupById.get("Library A")).not.toHaveBeenCalled()
    act(() => {
      rafQueue.splice(0).forEach((cb) => cb(16))
    })
    expect(mockOpenPopupById.get("Library A")).toHaveBeenCalledTimes(1)

    // Selecting B closes A's popup BEFORE starting move to B
    rerender(
      <CampusMap locations={[locA, locB]} allLocations={[locA, locB]} selectedLocation={locB} />
    )
    expect(mockClosePopup).toHaveBeenCalledTimes(1)
    expect(mockOpenPopupById.get("Clinic B")).not.toHaveBeenCalled()

    act(() => {
      rafQueue.splice(0).forEach((cb) => cb(32))
    })
    expect(mockOpenPopupById.get("Clinic B")).toHaveBeenCalledTimes(1)
  })

  it("uses referentially stable autoPan padding arrays across re-renders", () => {
    const { rerender } = render(
      <CampusMap locations={[locA, locB]} allLocations={[locA, locB]} selectedLocation={null} />
    )
    const firstTopLeft = capturedPopupOptions[0]?.autoPanPaddingTopLeft
    const firstBottomRight = capturedPopupOptions[0]?.autoPanPaddingBottomRight

    rerender(
      <CampusMap locations={[locA, locB]} allLocations={[locA, locB]} selectedLocation={locA} />
    )
    const afterTopLeft = capturedPopupOptions[capturedPopupOptions.length - 1]?.autoPanPaddingTopLeft
    const afterBottomRight =
      capturedPopupOptions[capturedPopupOptions.length - 1]?.autoPanPaddingBottomRight

    expect(afterTopLeft).toBe(firstTopLeft)
    expect(afterBottomRight).toBe(firstBottomRight)
  })

  it("cancels pending popup opening when rapidly switching locations or unmounting", () => {
    const rafCallbacks = new Map<number, FrameRequestCallback>()
    let nextId = 1
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextId++
      rafCallbacks.set(id, cb)
      return id
    })
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      rafCallbacks.delete(id)
    })

    const { rerender, unmount } = render(
      <CampusMap locations={[locA, locB]} allLocations={[locA, locB]} selectedLocation={locA} />
    )
    rerender(
      <CampusMap locations={[locA, locB]} allLocations={[locA, locB]} selectedLocation={locB} />
    )

    // Library A's queued openPopup was cancelled; only Clinic B remains
    act(() => {
      for (const cb of Array.from(rafCallbacks.values())) cb(16)
    })
    expect(mockOpenPopupById.get("Library A")).not.toHaveBeenCalled()
    expect(mockOpenPopupById.get("Clinic B")).toHaveBeenCalledTimes(1)

    // Detach map container before unmounting; no error should occur
    mockContainer.remove()
    expect(() => unmount()).not.toThrow()
  })
})
