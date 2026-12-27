export type BasemapMode = "satellite" | "map"

export interface TileLayerConfig {
  url: string
  subdomains: string
  maxZoom: number
  maxNativeZoom: number
  attribution: string
}

export const CAMPUS_MAP_MIN_ZOOM = 14
export const CAMPUS_MAP_MAX_ZOOM = 20
export const DEFAULT_BASEMAP_MODE: BasemapMode = "satellite"

const ESRI_WORLD_IMAGERY_CONFIG: TileLayerConfig = {
  url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  subdomains: "",
  // Verified via Esri tilemap API & pixel variance around DDU (9.6178, 41.8362):
  // z=15..19 return real high-res imagery (10/10 tiles); z=20+ return grey placeholder tiles.
  maxNativeZoom: 19,
  maxZoom: CAMPUS_MAP_MAX_ZOOM,
  attribution:
    'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
}

let hasWarnedMissingCartoKey = false

/**
 * Resets the warning flag for missing CARTO key (used in tests).
 */
export function resetCartoWarning(): void {
  hasWarnedMissingCartoKey = false
}

/**
 * Returns the verified default Esri World Imagery satellite TileLayer config.
 */
export function getSatelliteTileLayerConfig(): TileLayerConfig {
  return ESRI_WORLD_IMAGERY_CONFIG
}

/**
 * Builds the Leaflet street/map TileLayer configuration.
 * - When a CARTO API key is provided: uses CARTO raster tiles (Positron in light mode, Dark Matter in dark mode)
 *   with maxNativeZoom 18 (verified: z=19 & z=20 return HTTP 403) and overzoom up to maxZoom 20.
 * - When the key is missing or empty: falls back to standard OpenStreetMap tiles with
 *   maxNativeZoom 19 (verified: z=20 returns HTTP 400) and overzoom up to maxZoom 20.
 *   In development mode, logs one console warning and avoids watermarked tiles.
 */
export function getTileLayerConfig(
  cartoKey: string | undefined = process.env.NEXT_PUBLIC_CARTO_BASEMAPS_KEY,
  theme: "light" | "dark" = "light"
): TileLayerConfig {
  const trimmedKey = cartoKey?.trim()
  const variant = theme === "dark" ? "dark_all" : "light_all"

  if (trimmedKey) {
    return {
      url: `https://{s}.basemaps.cartocdn.com/rastertiles/${variant}/{z}/{x}/{y}.png?key=${encodeURIComponent(trimmedKey)}`,
      subdomains: "abcd",
      maxNativeZoom: 18,
      maxZoom: CAMPUS_MAP_MAX_ZOOM,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }
  }

  if (process.env.NODE_ENV === "development" && !hasWarnedMissingCartoKey) {
    console.warn(
      "[map-config] NEXT_PUBLIC_CARTO_BASEMAPS_KEY is missing. Falling back to OpenStreetMap tiles."
    )
    hasWarnedMissingCartoKey = true
  }

  return {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    subdomains: "abc",
    maxNativeZoom: 19,
    maxZoom: CAMPUS_MAP_MAX_ZOOM,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }
}

/**
 * Selects the TileLayer config for either satellite (default) or street map view.
 */
export function getBasemapTileConfig(
  mode: BasemapMode = DEFAULT_BASEMAP_MODE,
  theme: "light" | "dark" = "light",
  cartoKey: string | undefined = process.env.NEXT_PUBLIC_CARTO_BASEMAPS_KEY
): TileLayerConfig {
  return mode === "satellite"
    ? getSatelliteTileLayerConfig()
    : getTileLayerConfig(cartoKey, theme)
}

export const DEFAULT_TILE_CONFIG: TileLayerConfig = getSatelliteTileLayerConfig()

export const OUTLINE_LABEL_MIN_ZOOM = 17
