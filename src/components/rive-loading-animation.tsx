"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { Alignment, EventType, Fit, Layout, useRive } from "@rive-app/react-webgl2"
import {
  fetchRiveLoadingBuffer,
  isRiveEventForAnimation,
  RIVE_AFTER_LOADING_TIMEOUT_MS,
  RIVE_ANIM_AFTER_LOADING,
  RIVE_ANIM_LOADING,
  RIVE_ARTBOARD_BG,
  RIVE_LOADING_ARTBOARD,
  RIVE_LOADING_SRC,
} from "@/lib/rive-loading"
import { cn } from "@/lib/utils"

export type RiveLoadingPhase = "loading" | "after-loading" | "done"
export type RiveLoadingVariant = "fullscreen" | "inline"
export type RiveLoadingSize = "sm" | "md" | "lg" | "full"

export interface RiveLoadingAnimationProps {
  /** True while the operation is active; flipping false transitions seamlessly to "After Loading". */
  isLoading: boolean
  /** Presentation mode: full-viewport startup overlay or compact inline indicator. */
  variant?: RiveLoadingVariant
  /** Square size preset for inline variant (ignored when variant="fullscreen"). */
  size?: RiveLoadingSize
  /** Accessible status label announced to screen readers. */
  label?: string
  /** Called once after "After Loading" completes (or immediately when reduced motion / fallback). */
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

  const finishOnce = useCallback(
    (riveInstance?: { pause?: (names?: string | string[]) => void } | null) => {
      if (completedRef.current || !mountedRef.current) return
      completedRef.current = true
      clearFallbackTimer()
      phaseRef.current = "done"
      onPhaseChange("done")
      try {
        riveInstance?.pause?.([RIVE_ANIM_LOADING, RIVE_ANIM_AFTER_LOADING])
      } catch {
        // ignore if runtime already cleaned up
      }
      onPhaseComplete()
    },
    [clearFallbackTimer, onPhaseChange, onPhaseComplete]
  )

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

  // Ensure proper unmount cleanup of timers and listeners
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearFallbackTimer()
    }
  }, [clearFallbackTimer])

  // Subscribe to Rive Loop/Stop events to detect completion of a single "After Loading" pass
  useEffect(() => {
    if (!rive) return

    const handleLoop = (event: { data?: unknown }) => {
      if (phaseRef.current !== "after-loading") return
      if (!isRiveEventForAnimation(event.data, RIVE_ANIM_AFTER_LOADING)) return
      if (performance.now() - afterLoadingStartedAtRef.current < 150) return
      finishOnce(rive)
    }

    const handleStop = (event: { data?: unknown }) => {
      if (phaseRef.current !== "after-loading") return
      if (!isRiveEventForAnimation(event.data, RIVE_ANIM_AFTER_LOADING)) return
      if (performance.now() - afterLoadingStartedAtRef.current < 150) return
      finishOnce(rive)
    }

    rive.on(EventType.Loop, handleLoop)
    rive.on(EventType.Stop, handleStop)
    return () => {
      rive.off(EventType.Loop, handleLoop)
      rive.off(EventType.Stop, handleStop)
    }
  }, [rive, finishOnce])

  // Drive Loading <-> After Loading transitions on the SAME mounted Rive instance
  useEffect(() => {
    if (!rive || !loaded) return

    if (isLoading) {
      if (phaseRef.current === "loading") return
      clearFallbackTimer()
      completedRef.current = false
      phaseRef.current = "loading"
      onPhaseChange("loading")
      try {
        rive.stop(RIVE_ANIM_AFTER_LOADING)
        rive.play(RIVE_ANIM_LOADING)
      } catch {
        // ignore if runtime already cleaned up
      }
      return
    }

    // isLoading === false -> transition once to "After Loading"
    if (phaseRef.current !== "loading") return
    phaseRef.current = "after-loading"
    afterLoadingStartedAtRef.current = performance.now()
    onPhaseChange("after-loading")

    try {
      rive.stop(RIVE_ANIM_LOADING)
      rive.play(RIVE_ANIM_AFTER_LOADING)
    } catch {
      finishOnce(rive)
      return
    }

    // Safety fallback if the browser throttles requestAnimationFrame (e.g., background tab)
    clearFallbackTimer()
    fallbackTimerRef.current = setTimeout(() => {
      finishOnce(rive)
    }, RIVE_AFTER_LOADING_TIMEOUT_MS)
  }, [rive, loaded, isLoading, clearFallbackTimer, finishOnce, onPhaseChange])

  return (
    <RiveComponent
      aria-hidden="true"
      className="h-full w-full"
    />
  )
}

function BrandFallback({
  variant,
  size,
  label,
}: {
  variant: RiveLoadingVariant
  size: RiveLoadingSize
  label: string
}) {
  if (variant === "inline") {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <span
          aria-hidden="true"
          className={cn(
            "rounded-full border-2 border-[#e8eddf]/30 border-t-[#e8eddf] animate-spin motion-reduce:animate-none",
            size === "sm" ? "h-5 w-5" : "h-7 w-7"
          )}
        />
        <span className="sr-only">{label}</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 select-none">
      <div className="flex flex-col items-start leading-none">
        <span className="figma-logo-sub ml-5 -mb-2.5 text-[20px] font-normal tracking-[0.02em]">
          DDU
        </span>
        <span className="figma-logo-text text-[48px] font-normal leading-[0.95] tracking-[0.01em]">
          Asgobñi
        </span>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  )
}

/**
 * Reusable Rive loading indicator for both full-screen startup and compact inline states.
 * Renders the custom DDU Asgobñi animation ("Loading" -> "After Loading") on one mounted canvas.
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
              "h-full w-full transition-opacity duration-200",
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
        {(!showCanvas || !riveReady) && (
          <div className="absolute inset-0 flex items-center justify-center">
            <BrandFallback variant="inline" size={size} label={label} />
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
              "h-full w-full transition-opacity duration-200",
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
        {(!showCanvas || !riveReady) && (
          <div className="absolute inset-0 flex items-center justify-center">
            <BrandFallback variant="fullscreen" size="full" label={label} />
          </div>
        )}
      </div>
      <span className="sr-only">{isLoading ? label : "Loaded"}</span>
    </div>
  )
}
