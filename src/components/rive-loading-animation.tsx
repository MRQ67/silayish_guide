"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { Alignment, EventType, Fit, Layout, useRive } from "@rive-app/react-webgl2"
import {
  fetchRiveLoadingBuffer,
  isRiveEventForAnimation,
  RIVE_ANIM_AFTER_LOADING,
  RIVE_ANIM_LOADING,
  RIVE_ARTBOARD_BG,
  RIVE_CYCLE_TIMEOUT_MS,
  RIVE_LOADING_ARTBOARD,
  RIVE_LOADING_SRC,
} from "@/lib/rive-loading"
import { cn } from "@/lib/utils"

export type RiveLoadingPhase = "loading" | "finishing-loading" | "after-loading" | "done"
export type RiveLoadingVariant = "fullscreen" | "inline"
export type RiveLoadingSize = "sm" | "md" | "lg" | "full"

export interface RiveLoadingAnimationProps {
  /** True while the operation is active; flipping false finishes the current "Loading" cycle and transitions cleanly to "After Loading". */
  isLoading: boolean
  /** Presentation mode: full-viewport startup overlay or compact inline indicator. */
  variant?: RiveLoadingVariant
  /** Square size preset for inline variant (ignored when variant="fullscreen"). */
  size?: RiveLoadingSize
  /** Accessible status label announced to screen readers. */
  label?: string
  /** Called once after "After Loading" completes (or immediately when reduced motion / load error). */
  onComplete?: () => void
  /** Optional class override for the outer container. */
  className?: string
  /** Custom test id hook. */
  testId?: string
}

const SIZE_CLASSES: Record<RiveLoadingSize, string> = {
  sm: "h-12 w-12 rounded-xl",
  md: "h-24 w-24 rounded-2xl",
  lg: "h-40 w-40 rounded-3xl",
  full: "h-full w-full",
}

const emptySubscribe = () => () => {}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {}
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
  mq.addEventListener("change", callback)
  return () => mq.removeEventListener("change", callback)
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

interface RiveCanvasPlayerProps {
  buffer: ArrayBuffer
  isLoading: boolean
  onReady: () => void
  onError: () => void
  onPhaseComplete: () => void
  onPhaseChange: (phase: RiveLoadingPhase) => void
}

function RiveCanvasPlayer({
  buffer,
  isLoading,
  onReady,
  onError,
  onPhaseComplete,
  onPhaseChange,
}: RiveCanvasPlayerProps) {
  const layout = useMemo(
    () => new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
    []
  )

  const phaseRef = useRef<RiveLoadingPhase>("loading")
  const afterLoadingStartedAtRef = useRef<number>(0)
  const completedRef = useRef(false)
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [loaded, setLoaded] = useState(false)
  const mountedRef = useRef(true)

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      clearTimeout(fallbackTimerRef.current)
      fallbackTimerRef.current = null
    }
  }, [])

  const { rive, RiveComponent } = useRive(
    {
      buffer,
      artboard: RIVE_LOADING_ARTBOARD,
      animations: RIVE_ANIM_LOADING,
      autoplay: true,
      useOffscreenRenderer: true,
      layout,
      onLoad: () => {
        if (!mountedRef.current) return
        setLoaded(true)
        onReady()
      },
      onLoadError: () => {
        if (!mountedRef.current) return
        onError()
      },
    },
    {
      shouldResizeCanvasToContainer: true,
    }
  )

  const finishOnce = useCallback(() => {
    if (completedRef.current || !mountedRef.current) return
    completedRef.current = true
    clearFallbackTimer()
    phaseRef.current = "done"
    onPhaseChange("done")
    try {
      rive?.pause?.([RIVE_ANIM_LOADING, RIVE_ANIM_AFTER_LOADING])
    } catch {
      // ignore if runtime already cleaned up
    }
    onPhaseComplete()
  }, [rive, clearFallbackTimer, onPhaseChange, onPhaseComplete])

  /**
   * Resets Artboard 1 on the SAME mounted Rive instance to play "After Loading"
   * from clean artboard defaults. Simply stopping "Loading" and playing
   * "After Loading" leaves stale keyframe state that hides the "ñ" glyph.
   */
  const startAfterLoading = useCallback(() => {
    if (!rive || !mountedRef.current) return
    if (phaseRef.current === "after-loading" || phaseRef.current === "done") return

    clearFallbackTimer()
    phaseRef.current = "after-loading"
    afterLoadingStartedAtRef.current = performance.now()
    onPhaseChange("after-loading")

    try {
      rive.reset({
        artboard: RIVE_LOADING_ARTBOARD,
        animations: [RIVE_ANIM_AFTER_LOADING],
        autoplay: true,
      })
      rive.resizeDrawingSurfaceToCanvas?.()
    } catch {
      finishOnce()
      return
    }

    // Safety fallback if the browser throttles requestAnimationFrame (e.g. background tab)
    fallbackTimerRef.current = setTimeout(() => {
      finishOnce()
    }, RIVE_CYCLE_TIMEOUT_MS)
  }, [rive, clearFallbackTimer, finishOnce, onPhaseChange])

  // Ensure proper unmount cleanup of timers
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearFallbackTimer()
    }
  }, [clearFallbackTimer])

  // Listen for Loop/Stop events to:
  // 1) transition from "finishing-loading" -> "after-loading" at the end of "Loading"'s cycle
  // 2) finish "after-loading" cleanly after exactly one full cycle
  useEffect(() => {
    if (!rive) return

    const handleLoop = (event: { data?: unknown }) => {
      if (phaseRef.current === "finishing-loading") {
        if (!isRiveEventForAnimation(event.data, RIVE_ANIM_LOADING)) return
        startAfterLoading()
        return
      }
      if (phaseRef.current === "after-loading") {
        if (!isRiveEventForAnimation(event.data, RIVE_ANIM_AFTER_LOADING)) return
        if (performance.now() - afterLoadingStartedAtRef.current < 150) return
        finishOnce()
      }
    }

    const handleStop = (event: { data?: unknown }) => {
      if (phaseRef.current === "finishing-loading") {
        if (!isRiveEventForAnimation(event.data, RIVE_ANIM_LOADING)) return
        startAfterLoading()
        return
      }
      if (phaseRef.current === "after-loading") {
        if (!isRiveEventForAnimation(event.data, RIVE_ANIM_AFTER_LOADING)) return
        if (performance.now() - afterLoadingStartedAtRef.current < 150) return
        finishOnce()
      }
    }

    rive.on(EventType.Loop, handleLoop)
    rive.on(EventType.Stop, handleStop)
    return () => {
      rive.off(EventType.Loop, handleLoop)
      rive.off(EventType.Stop, handleStop)
    }
  }, [rive, startAfterLoading, finishOnce])

  // Drive Loading <-> Finishing <-> After Loading on the SAME mounted Rive instance
  useEffect(() => {
    if (!rive || !loaded) return

    if (isLoading) {
      if (phaseRef.current === "loading") return
      clearFallbackTimer()
      completedRef.current = false
      const wasPlayingAfter =
        phaseRef.current === "after-loading" || phaseRef.current === "done"
      phaseRef.current = "loading"
      onPhaseChange("loading")
      try {
        if (wasPlayingAfter) {
          rive.reset({
            artboard: RIVE_LOADING_ARTBOARD,
            animations: [RIVE_ANIM_LOADING],
            autoplay: true,
          })
          rive.resizeDrawingSurfaceToCanvas?.()
        } else {
          rive.play(RIVE_ANIM_LOADING)
        }
      } catch {
        // ignore if runtime already cleaned up
      }
      return
    }

    // isLoading === false -> let the current "Loading" cycle finish on its loop boundary
    if (phaseRef.current !== "loading") return
    phaseRef.current = "finishing-loading"
    onPhaseChange("finishing-loading")

    // Safety fallback if the browser throttles requestAnimationFrame in a background tab
    clearFallbackTimer()
    fallbackTimerRef.current = setTimeout(() => {
      startAfterLoading()
    }, RIVE_CYCLE_TIMEOUT_MS)
  }, [rive, loaded, isLoading, clearFallbackTimer, startAfterLoading, onPhaseChange])

  return (
    <RiveComponent
      aria-hidden="true"
      className="h-full w-full"
    />
  )
}

/**
 * Reusable Rive loading indicator for both full-screen startup and compact inline states.
 * Renders only the neutral artboard background while Rive initializes (no duplicate logo placeholder),
 * then plays "Loading" -> finishes its cycle -> resets Artboard 1 into "After Loading" so all characters render cleanly.
 */
export function RiveLoadingAnimation({
  isLoading,
  variant = "fullscreen",
  size = "md",
  label = "Loading DDU Asgobñi",
  onComplete,
  className,
  testId = "rive-loading-animation",
}: RiveLoadingAnimationProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  )

  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null)
  const [riveReady, setRiveReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [phase, setPhase] = useState<RiveLoadingPhase>(isLoading ? "loading" : "done")
  const fallbackCompletedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  // Load the shared .riv buffer once in the browser (skipped for reduced motion)
  useEffect(() => {
    if (!mounted || prefersReducedMotion) return
    let active = true
    fetchRiveLoadingBuffer(RIVE_LOADING_SRC)
      .then((arr) => {
        if (active) setBuffer(arr)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [mounted, prefersReducedMotion])

  // Immediately complete when reduced motion is enabled or asset failed to load
  useEffect(() => {
    if (isLoading) {
      fallbackCompletedRef.current = false
      return
    }
    if (!prefersReducedMotion && !failed) return
    if (fallbackCompletedRef.current) return
    fallbackCompletedRef.current = true
    const id = setTimeout(() => {
      setPhase("done")
      onCompleteRef.current?.()
    }, 0)
    return () => clearTimeout(id)
  }, [isLoading, prefersReducedMotion, failed])

  const handlePhaseComplete = useCallback(() => {
    onCompleteRef.current?.()
  }, [])

  const showCanvas = mounted && !prefersReducedMotion && !failed && buffer !== null

  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid={testId}
        data-rive-phase={phase}
        style={{ backgroundColor: RIVE_ARTBOARD_BG }}
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden",
          SIZE_CLASSES[size],
          className
        )}
      >
        {showCanvas && (
          <div
            className={cn(
              "h-full w-full transition-opacity duration-150",
              riveReady ? "opacity-100" : "opacity-0"
            )}
          >
            <RiveCanvasPlayer
              buffer={buffer}
              isLoading={isLoading}
              onReady={() => setRiveReady(true)}
              onError={() => setFailed(true)}
              onPhaseComplete={handlePhaseComplete}
              onPhaseChange={setPhase}
            />
          </div>
        )}
        <span className="sr-only">{isLoading ? label : "Loaded"}</span>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={isLoading ? label : "DDU Asgobñi ready"}
      data-testid={testId}
      data-rive-phase={phase}
      style={{ backgroundColor: RIVE_ARTBOARD_BG }}
      className={cn(
        "fixed inset-0 z-[900] flex flex-col items-center justify-center transition-opacity duration-300 ease-out",
        phase === "done" ? "pointer-events-none opacity-0" : "opacity-100",
        className
      )}
    >
      <div className="relative aspect-square w-[min(76vw,380px)] max-w-[90vh]">
        {showCanvas && (
          <div
            className={cn(
              "h-full w-full transition-opacity duration-150",
              riveReady ? "opacity-100" : "opacity-0"
            )}
          >
            <RiveCanvasPlayer
              buffer={buffer}
              isLoading={isLoading}
              onReady={() => setRiveReady(true)}
              onError={() => setFailed(true)}
              onPhaseComplete={handlePhaseComplete}
              onPhaseChange={setPhase}
            />
          </div>
        )}
      </div>
      <span className="sr-only">{isLoading ? label : "Loaded"}</span>
    </div>
  )
}
