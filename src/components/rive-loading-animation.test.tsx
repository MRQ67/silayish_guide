// @vitest-environment jsdom
import React from "react"
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"
import { act, render, screen, waitFor } from "@testing-library/react"
import {
  fetchRiveLoadingBuffer,
  isRiveEventForAnimation,
  resetRiveLoadingBufferCache,
  RIVE_ANIM_AFTER_LOADING,
  RIVE_ANIM_LOADING,
  RIVE_LOADING_ARTBOARD,
} from "@/lib/rive-loading"

type Listener = (event: { data?: unknown }) => void
const listeners = new Map<string, Set<Listener>>()
const mockReset = vi.fn()
const mockPlay = vi.fn()
const mockPause = vi.fn()
const mockResize = vi.fn()
let lastOnLoad: (() => void) | undefined
let lastOnLoadError: (() => void) | undefined
let lastRiveParams: Record<string, unknown> | undefined
let mountCount = 0

const mockRiveInstance = {
  on: (event: string, fn: Listener) => {
    if (!listeners.has(event)) listeners.set(event, new Set())
    listeners.get(event)!.add(fn)
  },
  off: (event: string, fn: Listener) => {
    listeners.get(event)?.delete(fn)
  },
  reset: mockReset,
  play: mockPlay,
  pause: mockPause,
  resizeDrawingSurfaceToCanvas: mockResize,
}

function emit(event: string, data: unknown) {
  for (const fn of Array.from(listeners.get(event) ?? [])) {
    fn({ data })
  }
}

vi.mock("@rive-app/react-webgl2", () => {
  return {
    Alignment: { Center: "center" },
    Fit: { Contain: "contain" },
    EventType: { Loop: "loop", Stop: "stop" },
    Layout: class MockLayout {
      constructor(public opts: unknown) {}
    },
    useRive: (params: Record<string, unknown>) => {
      lastRiveParams = params
      lastOnLoad = params.onLoad as (() => void) | undefined
      lastOnLoadError = params.onLoadError as (() => void) | undefined
      const [readyRive] = React.useState(() => {
        mountCount++
        return mockRiveInstance
      })
      return {
        rive: readyRive,
        RiveComponent: (props: Record<string, unknown>) => (
          <canvas data-testid="mock-rive-canvas" {...props} />
        ),
      }
    },
  }
})

import { RiveLoadingAnimation } from "./rive-loading-animation"

describe("rive-loading helpers", () => {
  beforeEach(() => {
    resetRiveLoadingBufferCache()
    vi.restoreAllMocks()
  })

  it("matches Loop and Stop event payloads accurately", () => {
    expect(isRiveEventForAnimation({ animation: "After Loading", type: "loop" }, "After Loading")).toBe(true)
    expect(isRiveEventForAnimation({ animation: "Loading", type: "loop" }, "After Loading")).toBe(false)
    expect(isRiveEventForAnimation(["After Loading"], "After Loading")).toBe(true)
    expect(isRiveEventForAnimation("After Loading", "After Loading")).toBe(true)
    expect(isRiveEventForAnimation(null, "After Loading")).toBe(false)
  })

  it("caches a single fetch and clears cache on failure so retries work", async () => {
    const ab = new ArrayBuffer(8)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValue({ ok: true, arrayBuffer: async () => ab })
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchRiveLoadingBuffer("/test.riv")).rejects.toThrow("500")
    const [b1, b2] = await Promise.all([
      fetchRiveLoadingBuffer("/test.riv"),
      fetchRiveLoadingBuffer("/test.riv"),
    ])
    expect(b1).toBe(ab)
    expect(b2).toBe(ab)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe("RiveLoadingAnimation", () => {
  beforeEach(() => {
    listeners.clear()
    mockReset.mockClear()
    mockPlay.mockClear()
    mockPause.mockClear()
    mockResize.mockClear()
    mountCount = 0
    lastOnLoad = undefined
    lastOnLoadError = undefined
    lastRiveParams = undefined
    resetRiveLoadingBufferCache()

    const ab = new ArrayBuffer(16)
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => ab })
    )
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("renders no duplicate startup logo placeholder while initializing", () => {
    render(<RiveLoadingAnimation isLoading variant="fullscreen" />)
    expect(screen.queryByText("Asgobñi")).toBeNull()
    expect(screen.queryByText("DDU")).toBeNull()
  })

  it("finishes Loading's cycle then resets Artboard 1 into After Loading on the same instance", async () => {
    vi.spyOn(performance, "now").mockReturnValue(1000)
    const onComplete = vi.fn()
    const { rerender } = render(
      <RiveLoadingAnimation isLoading variant="fullscreen" onComplete={onComplete} />
    )

    await waitFor(() => expect(screen.getByTestId("mock-rive-canvas")).toBeDefined())
    expect(lastRiveParams?.artboard).toBe(RIVE_LOADING_ARTBOARD)
    expect(lastRiveParams?.animations).toBe(RIVE_ANIM_LOADING)
    expect(lastRiveParams?.useOffscreenRenderer).toBe(true)

    act(() => {
      lastOnLoad?.()
    })
    expect(mountCount).toBe(1)

    // When loading finishes mid-cycle, wait for Loading's next Loop boundary
    rerender(<RiveLoadingAnimation isLoading={false} variant="fullscreen" onComplete={onComplete} />)
    expect(screen.getByTestId("rive-loading-animation").getAttribute("data-rive-phase")).toBe(
      "finishing-loading"
    )
    expect(mockReset).not.toHaveBeenCalled()

    // An After Loading event while still finishing Loading is ignored
    act(() => {
      emit("loop", { animation: RIVE_ANIM_AFTER_LOADING, type: "loop" })
    })
    expect(mockReset).not.toHaveBeenCalled()

    // Loading completes its cycle -> reset Artboard 1 cleanly into After Loading (same Rive instance)
    act(() => {
      emit("loop", { animation: RIVE_ANIM_LOADING, type: "loop" })
    })
    expect(mockReset).toHaveBeenCalledTimes(1)
    expect(mockReset).toHaveBeenCalledWith({
      artboard: RIVE_LOADING_ARTBOARD,
      animations: [RIVE_ANIM_AFTER_LOADING],
      autoplay: true,
    })
    expect(mockResize).toHaveBeenCalled()
    expect(mountCount).toBe(1)
    expect(screen.getByTestId("rive-loading-animation").getAttribute("data-rive-phase")).toBe(
      "after-loading"
    )

    // Trailing Loading loop event must NOT finish the loader
    act(() => {
      emit("loop", { animation: RIVE_ANIM_LOADING, type: "loop" })
    })
    expect(onComplete).not.toHaveBeenCalled()

    // Too-early After Loading event (<150ms) must NOT finish prematurely
    act(() => {
      emit("loop", { animation: RIVE_ANIM_AFTER_LOADING, type: "loop" })
    })
    expect(onComplete).not.toHaveBeenCalled()

    // After Loading finishes its full cycle -> pause & complete exactly once
    vi.spyOn(performance, "now").mockReturnValue(3000)
    act(() => {
      emit("loop", { animation: RIVE_ANIM_AFTER_LOADING, type: "loop" })
      emit("loop", { animation: RIVE_ANIM_AFTER_LOADING, type: "loop" })
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(mockPause).toHaveBeenCalledWith([RIVE_ANIM_LOADING, RIVE_ANIM_AFTER_LOADING])
  })

  it("supports reduced motion and gracefully completes without Rive canvas", async () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
    const onComplete = vi.fn()
    const { rerender } = render(
      <RiveLoadingAnimation isLoading variant="fullscreen" onComplete={onComplete} />
    )

    expect(screen.queryByTestId("mock-rive-canvas")).toBeNull()
    rerender(<RiveLoadingAnimation isLoading={false} variant="fullscreen" onComplete={onComplete} />)
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
  })

  it("handles Rive load errors gracefully and still calls onComplete", async () => {
    const onComplete = vi.fn()
    const { rerender } = render(
      <RiveLoadingAnimation isLoading variant="inline" size="sm" onComplete={onComplete} />
    )
    await waitFor(() => expect(screen.getByTestId("mock-rive-canvas")).toBeDefined())
    act(() => {
      lastOnLoadError?.()
    })
    rerender(
      <RiveLoadingAnimation isLoading={false} variant="inline" size="sm" onComplete={onComplete} />
    )
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
  })
})
