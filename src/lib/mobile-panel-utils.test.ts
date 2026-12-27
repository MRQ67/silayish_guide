import { describe, expect, it } from "vitest"
import {
  clampMobilePanelHeight,
  getMobilePanelBounds,
  getNearestSheetSnap,
  getSheetSnapHeight,
  resolveSheetSnapOnRelease,
} from "./mobile-panel-utils"

describe("mobile panel sizing", () => {
  it("enforces exact peek and full bounds synced with mobile sheet CSS", () => {
    expect(getMobilePanelBounds(600)).toEqual({ min: 104, max: 512 })
    expect(getSheetSnapHeight("peek", 600)).toBe(104)
    expect(getSheetSnapHeight("half", 600)).toBe(276)
    expect(getSheetSnapHeight("full", 600)).toBe(512)
    expect(clampMobilePanelHeight(20, 600)).toBe(104)
    expect(clampMobilePanelHeight(900, 600)).toBe(512)
  })

  it("classifies nearby snap labels and clamps continuous drag heights", () => {
    expect(getNearestSheetSnap(110, 600)).toBe("peek")
    expect(getNearestSheetSnap(300, 600)).toBe("half")
    expect(getNearestSheetSnap(480, 600)).toBe("full")
    expect(clampMobilePanelHeight(380, 600)).toBe(380)
  })

  it("always settles to one of the 3 snaps on release, respecting fast flicks", () => {
    expect(resolveSheetSnapOnRelease(310, 600, 0, 34)).toBe("half")
    expect(resolveSheetSnapOnRelease(440, 600, 0, 160)).toBe("full")
    expect(resolveSheetSnapOnRelease(140, 600, 0, -130)).toBe("peek")
    expect(resolveSheetSnapOnRelease(330, 600, 0.8, 54)).toBe("full")
    expect(resolveSheetSnapOnRelease(220, 600, -0.8, -56)).toBe("peek")
  })
})
