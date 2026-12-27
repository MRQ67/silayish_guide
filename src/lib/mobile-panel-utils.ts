export type SheetSnap = "peek" | "half" | "full"

export const MOBILE_SHEET_PEEK_HEIGHT = 104
export const MOBILE_SHEET_TOP_GAP = 88
export const MOBILE_SHEET_SNAP_ORDER: readonly SheetSnap[] = ["peek", "half", "full"]

export interface MobilePanelBounds {
  min: number
  max: number
}

export function getMobilePanelBounds(viewportHeight: number): MobilePanelBounds {
  const height = Number.isFinite(viewportHeight) ? Math.max(1, viewportHeight) : 1
  const min = Math.min(MOBILE_SHEET_PEEK_HEIGHT, Math.max(1, height - 16))
  return { min, max: Math.max(min, Math.round(height - MOBILE_SHEET_TOP_GAP)) }
}

export function getSheetSnapHeight(
  snap: SheetSnap,
  viewportHeight: number
): number {
  const bounds = getMobilePanelBounds(viewportHeight)
  if (snap === "peek") return bounds.min
  if (snap === "full") return bounds.max
  return clampMobilePanelHeight(viewportHeight * 0.46, viewportHeight)
}

export function clampMobilePanelHeight(
  height: number,
  viewportHeight: number
): number {
  const bounds = getMobilePanelBounds(viewportHeight)
  return Math.min(bounds.max, Math.max(bounds.min, Math.round(height)))
}

export function getNearestSheetSnap(
  height: number,
  viewportHeight: number
): SheetSnap {
  const snaps: [SheetSnap, number][] = MOBILE_SHEET_SNAP_ORDER.map((snap) => [
    snap,
    getSheetSnapHeight(snap, viewportHeight),
  ])
  return snaps.reduce((nearest, current) =>
    Math.abs(current[1] - height) < Math.abs(nearest[1] - height)
      ? current
      : nearest
  )[0]
}

/**
 * Resolves the final snap position when a drag/swipe ends.
 * Fast vertical flicks step to the next/previous snap; slow drags settle to the nearest of the 3 snaps.
 */
export function resolveSheetSnapOnRelease(
  currentHeight: number,
  viewportHeight: number,
  velocityPxPerMs = 0,
  dragDeltaHeight = 0
): SheetSnap {
  const clamped = clampMobilePanelHeight(currentHeight, viewportHeight)
  const nearest = getNearestSheetSnap(clamped, viewportHeight)
  if (Math.abs(velocityPxPerMs) >= 0.35 && Math.abs(dragDeltaHeight) >= 24) {
    const startSnap = getNearestSheetSnap(clamped - dragDeltaHeight, viewportHeight)
    const idx = MOBILE_SHEET_SNAP_ORDER.indexOf(startSnap)
    const nextIdx =
      velocityPxPerMs > 0
        ? Math.min(MOBILE_SHEET_SNAP_ORDER.length - 1, idx + 1)
        : Math.max(0, idx - 1)
    return MOBILE_SHEET_SNAP_ORDER[nextIdx]
  }
  return nearest
}
