import { describe, expect, it } from "vitest"
import type { Polygon } from "./types"
import {
  geoJsonToLeafletPositions,
  getCategoryColors,
  getOutlineLabelPosition,
  getOutlineStyle,
  isOutlineWideEnough,
  isPointInRing,
} from "./outline-utils"

describe("label placement helper with concave shape", () => {
  // C-shaped concave polygon in [lng, lat] coordinates:
  // (0,0) -> (3,0) -> (3,1) -> (1,1) -> (1,2) -> (3,2) -> (3,3) -> (0,3) -> (0,0)
  const cShapeRing: [number, number][] = [
    [0, 0],
    [3, 0],
    [3, 1],
    [1, 1],
    [1, 2],
    [3, 2],
    [3, 3],
    [0, 3],
    [0, 0],
  ]

  const concavePolygon: Polygon = {
    type: "Polygon",
    coordinates: [cShapeRing],
  }

  it("verifies the bounding box midpoint of C-shape falls in the hollow exterior", () => {
    // Bounding box center is at [1.5, 1.5], which is outside the C-shape
    const bboxMidpoint: [number, number] = [1.5, 1.5]
    expect(isPointInRing(bboxMidpoint, cShapeRing)).toBe(false)
  })

  it("returns a pole of inaccessibility that is strictly inside the concave shape", () => {
    // getOutlineLabelPosition returns [lat, lng]
    const [labelLat, labelLng] = getOutlineLabelPosition(concavePolygon)

    // Verify coordinates are numbers
    expect(typeof labelLat).toBe("number")
    expect(typeof labelLng).toBe("number")

    // Verify the point is inside the ring
    const pointInside = isPointInRing([labelLng, labelLat], cShapeRing)
    expect(pointInside).toBe(true)
  })
})

describe("category color mapping", () => {
  it("maps academic category to campus green tones", () => {
    const colors = getCategoryColors("Academics")
    expect(colors.stroke).toBe("color-mix(in srgb, var(--outline-academics) 75%, black)")
    expect(colors.fill).toBe("var(--outline-academics)")
  })

  it("maps administration category to muted green tones", () => {
    const colors = getCategoryColors("Administration Building")
    expect(colors.stroke).toBe("color-mix(in srgb, var(--outline-administration) 75%, black)")
    expect(colors.fill).toBe("var(--outline-administration)")
  })

  it("maps student life category to muted green tones", () => {
    const colors = getCategoryColors("Student Life")
    expect(colors.stroke).toBe("color-mix(in srgb, var(--outline-student-life) 75%, black)")
    expect(colors.fill).toBe("var(--outline-student-life)")
  })

  it("maps healthcare / facilities category to amber tones", () => {
    const colors = getCategoryColors("Healthcare & Facilities")
    expect(colors.stroke).toBe("color-mix(in srgb, var(--outline-health) 75%, black)")
    expect(colors.fill).toBe("var(--outline-health)")
  })

  it("falls back to the campus accent for unknown or empty categories", () => {
    const emptyColors = getCategoryColors(null)
    expect(emptyColors.stroke).toBe("color-mix(in srgb, var(--outline-default) 75%, black)")
    expect(emptyColors.fill).toBe("var(--outline-default)")

    const unknownColors = getCategoryColors("Other Category")
    expect(unknownColors.stroke).toBe("color-mix(in srgb, var(--outline-default) 75%, black)")
    expect(unknownColors.fill).toBe("var(--outline-default)")
  })

  it("adjusts fillOpacity and border weights on hover and selected states", () => {
    const normal = getOutlineStyle("Academics", false, false)
    expect(normal.fillOpacity).toBe(0.36)
    expect(normal.weight).toBe(2.25)

    const hovered = getOutlineStyle("Academics", false, true)
    expect(hovered.fillOpacity).toBe(0.48)
    expect(hovered.weight).toBe(2.75)

    const selected = getOutlineStyle("Academics", true, false)
    expect(selected.fillOpacity).toBe(0.58)
    expect(selected.weight).toBe(3.5)
  })
})

describe("geoJsonToLeafletPositions", () => {
  it("converts Polygon coordinates from [lng, lat] to Leaflet [lat, lng]", () => {
    const polygon: Polygon = {
      type: "Polygon",
      coordinates: [
        [
          [41.836, 9.617],
          [41.837, 9.617],
          [41.837, 9.618],
          [41.836, 9.618],
          [41.836, 9.617],
        ],
      ],
    }

    const leafletPositions = geoJsonToLeafletPositions(polygon) as [
      number,
      number,
    ][][]
    expect(leafletPositions).toEqual([
      [
        [9.617, 41.836],
        [9.617, 41.837],
        [9.618, 41.837],
        [9.618, 41.836],
        [9.617, 41.836],
      ],
    ])
  })
})

describe("isOutlineWideEnough", () => {
  it("returns true when bounding box has sufficient width and height for code", () => {
    expect(isOutlineWideEnough(60, 25, "B-002")).toBe(true)
    expect(isOutlineWideEnough(100, 50, "HALL-A")).toBe(true)
  })

  it("returns false when bounding box is too narrow or too short", () => {
    // Required width for "B-002" is 5 * 8 + 14 = 54
    expect(isOutlineWideEnough(40, 30, "B-002")).toBe(false)
    expect(isOutlineWideEnough(70, 15, "B-002")).toBe(false)
  })

  it("returns false when code is missing or empty", () => {
    expect(isOutlineWideEnough(100, 100, null)).toBe(false)
    expect(isOutlineWideEnough(100, 100, undefined)).toBe(false)
    expect(isOutlineWideEnough(100, 100, "   ")).toBe(false)
  })
})
