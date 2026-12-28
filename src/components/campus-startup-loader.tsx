"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { RiveLoadingAnimation } from "@/components/rive-loading-animation"
import { RIVE_STARTUP_MAX_WAIT_MS, RIVE_STARTUP_MIN_LOADING_MS } from "@/lib/rive-loading"

interface StartupLoaderContextValue {
  notifyAppReady: () => void
}

const StartupLoaderContext = createContext<StartupLoaderContextValue>({
  notifyAppReady: () => {},
})

export function useStartupLoader() {
  return useContext(StartupLoaderContext)
}

export interface CampusStartupLoaderProps {
  children: React.ReactNode
}

/**
 * Orchestrates the one-time full-screen startup Rive animation while the
 * interactive campus map initializes. Plays "Loading" while loading is active,
 * transitions cleanly into "After Loading" once ready, fades out, and unmounts.
 */
export function CampusStartupLoader({ children }: CampusStartupLoaderProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [isDismissed, setIsDismissed] = useState(false)
  const readySignaledRef = useRef(false)
  const mountedAtRef = useRef<number>(0)
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const finishLoading = useCallback(() => {
    if (minTimerRef.current) {
      clearTimeout(minTimerRef.current)
      minTimerRef.current = null
    }
    if (maxTimerRef.current) {
      clearTimeout(maxTimerRef.current)
      maxTimerRef.current = null
    }
    setIsLoading(false)
  }, [])

  const notifyAppReady = useCallback(() => {
    if (readySignaledRef.current) return
    readySignaledRef.current = true
    const elapsed = performance.now() - mountedAtRef.current
    const remaining = Math.max(0, RIVE_STARTUP_MIN_LOADING_MS - elapsed)
    if (remaining === 0) {
      finishLoading()
      return
    }
    minTimerRef.current = setTimeout(() => {
      minTimerRef.current = null
      finishLoading()
    }, remaining)
  }, [finishLoading])

  useEffect(() => {
    mountedAtRef.current = performance.now()
    // Safety cap so slow third-party tiles never trap the startup overlay
    maxTimerRef.current = setTimeout(() => {
      maxTimerRef.current = null
      finishLoading()
    }, RIVE_STARTUP_MAX_WAIT_MS)
    return () => {
      if (minTimerRef.current) clearTimeout(minTimerRef.current)
      if (maxTimerRef.current) clearTimeout(maxTimerRef.current)
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current)
    }
  }, [finishLoading])

  const handleComplete = useCallback(() => {
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current)
    // Allow the 300ms opacity fade-out to finish before unmounting the overlay
    fadeTimerRef.current = setTimeout(() => {
      fadeTimerRef.current = null
      setIsDismissed(true)
    }, 320)
  }, [])

  return (
    <StartupLoaderContext.Provider value={{ notifyAppReady }}>
      {children}
      {!isDismissed && (
        <RiveLoadingAnimation
          variant="fullscreen"
          isLoading={isLoading}
          label="Loading DDU Asgobñi campus guide"
          onComplete={handleComplete}
          testId="startup-rive-loader"
        />
      )}
    </StartupLoaderContext.Provider>
  )
}
