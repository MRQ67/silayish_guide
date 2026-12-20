// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import {
  createCategoryPinIcon,
  getCategoryBadgeClasses,
  getCategoryPinConfig,
} from "./category-pin-utils"

describe("category-pin-utils", () => {
  it("resolves campus green graduation cap for Academics", () => {
    const config = getCategoryPinConfig("Academics")
    expect(config.color).toBe("var(--outline-academics)")
    expect(config.iconSvg).toContain("svg")
  })

  it("resolves muted green landmark for Administration", () => {
    const config = getCategoryPinConfig("Administration")
    expect(config.color).toBe("var(--outline-administration)")
  })

  it("resolves amber heart-pulse for Healthcare", () => {
    const config = getCategoryPinConfig("Healthcare & Facilities")
    expect(config.color).toBe("var(--outline-health)")
  })

  it("resolves muted green for Dormitory / Student Life", () => {
    const config = getCategoryPinConfig("Student Life")
    expect(config.color).toBe("var(--outline-student-life)")
  })

  it("falls back to the campus accent for unknown/null category", () => {
    const configNull = getCategoryPinConfig(null)
    expect(configNull.color).toBe("var(--outline-default)")

    const configUnknown = getCategoryPinConfig("Random Custom")
    expect(configUnknown.color).toBe("var(--outline-default)")
  })

  it("creates Leaflet divIcon with expected dimensions and HTML", () => {
    const defaultPin = createCategoryPinIcon("Academics", false)
    expect(defaultPin.options.className).toContain("category-marker-pin")
    expect(defaultPin.options.iconSize).toEqual([30, 38])

    const selectedPin = createCategoryPinIcon("Academics", true)
    expect(selectedPin.options.iconSize).toEqual([36, 44])
  })

  it("caches divIcon instances to prevent unnecessary Leaflet DOM recreation", () => {
    const first = createCategoryPinIcon("Academics", false)
    const second = createCategoryPinIcon("Academics", false)
    expect(first).toBe(second)
  })

  it("provides tailored squircle badge color classes for categories", () => {
    const acad = getCategoryBadgeClasses("Academics")
    expect(acad.bg).toBe("bg-secondary")
    expect(acad.text).toBe("text-secondary-foreground")

    const admin = getCategoryBadgeClasses("Administration")
    expect(admin.bg).toBe("bg-secondary")

    const health = getCategoryBadgeClasses("Health Center")
    expect(health.bg).toBe("bg-secondary")

    const fallback = getCategoryBadgeClasses(null)
    expect(fallback.bg).toBe("bg-secondary")
  })
})
