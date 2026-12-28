/**
 * Verified metadata and shared buffer loader for public/DDU_Asgobñi_loading_animation.riv.
 *
 * Inspected via the official @rive-app/webgl2 runtime (`rive.contents`):
 * - Main artboard: "Artboard 1" (500×500; explicit selection required to avoid embedded "Watermark" artboard)
 * - Animations on "Artboard 1": "Loading" (2.0s loop) and "After Loading" (2.0s loop)
 * - State machine on "Artboard 1": "State Machine 1" (0 inputs; stays in "Loading" with no transition to "After Loading")
 *
 * Because both animations are looping timelines and State Machine 1 has no inputs,
 * playback is driven sequentially: play "Loading" -> stop "Loading" + play "After Loading"
 * -> complete after one full pass of "After Loading" (detected via EventType.Loop / EventType.Stop).
 */

export const RIVE_LOADING_SRC = "/DDU_Asgob%C3%B1i_loading_animation.riv"
export const RIVE_LOADING_ARTBOARD = "Artboard 1"
export const RIVE_ANIM_LOADING = "Loading"
export const RIVE_ANIM_AFTER_LOADING = "After Loading"
export const RIVE_ARTBOARD_BG = "#282828"
export const RIVE_AFTER_LOADING_TIMEOUT_MS = 2400
export const RIVE_STARTUP_MIN_LOADING_MS = 700
export const RIVE_STARTUP_MAX_WAIT_MS = 2500

let cachedBufferPromise: Promise<ArrayBuffer> | null = null

/**
 * Fetches and caches the raw .riv ArrayBuffer once per browser session so
 * multiple loader mounts do not re-download the asset.
 * Clears the cached promise if the request fails so future retries succeed.
 */
export function fetchRiveLoadingBuffer(
  src: string = RIVE_LOADING_SRC
): Promise<ArrayBuffer> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Rive loading buffer is browser-only"))
  }
  if (!cachedBufferPromise) {
    cachedBufferPromise = fetch(src)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch Rive asset (${res.status})`)
        }
        return res.arrayBuffer()
      })
      .catch((err) => {
        cachedBufferPromise = null
        throw err
      })
  }
  return cachedBufferPromise
}

export function resetRiveLoadingBufferCache(): void {
  cachedBufferPromise = null
}

/**
 * Matches Rive EventType.Loop (`{ animation: string, type: string }`) and
 * EventType.Stop (`string[]` or `string`) payloads against a target animation name.
 */
export function isRiveEventForAnimation(
  data: unknown,
  animationName: string
): boolean {
  if (!data) return false
  if (typeof data === "string") return data === animationName
  if (Array.isArray(data)) return data.includes(animationName)
  if (typeof data === "object") {
    const record = data as { animation?: unknown }
    return record.animation === animationName
  }
  return false
}
