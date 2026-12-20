# Campus Guide production readiness

## Release status

### Ready

- The final local production build, lint, TypeScript check, and automated test suite passed.
- Internal route calculation is gated by the server-only `DDU_WALKING_DIRECTIONS_ENABLED` setting, which defaults to `false`; the visitor action checks status and cannot calculate a route while the flag is off.
- The visitor app loaded with the live Supabase data in a local production server. Browser checks exercised search, category filtering, location details, saved locations, services, route-status fallback, and opening/canceling a location report dialog.
- Homepage metadata and the internal routing action describe the visitor product as a directory and route-status check. Missing route data is reported as an unavailable status; public text no longer suggests full campus route coverage or exposes internal migration names.
- At 1440, 1280, 768, 390, and 360 CSS-pixel widths, the browser reported no document-level horizontal overflow. The map and mobile sheet rendered at the tested widths. The final 390 and 360 px builds show mobile search and category filters in the initial half-sheet state.
- Admin locations, categories, paths, and reports routes redirected unauthenticated requests to `/admin/login?error=not_authorized`.
- Code review found server-side `requireAdmin` checks on admin pages/actions and admin-only database policies. No policy changes were made.

### Blocked

- **Real campus walking directions:** the live routing graph has zero graph nodes and zero path connections. The existing data has one active path and one entrance; their nearest separation is about 38.4 meters, outside the enforced 2-meter entrance-link tolerance. There is no verified route to test.
- **Administrator end-to-end verification:** no authorized admin credentials were available. The protected screens and write actions could not be exercised in the browser.
- **Report submission:** the report form was opened and canceled in the browser. No report was submitted because this environment uses live Supabase data and test submissions would create production records.

### Needs human validation

- Confirm campus entrance coordinates, traversable paths, junctions, and accessibility information from an authoritative campus source or an on-site survey.
- Have an authorized administrator complete location, category, entrance, path, and report workflows in the target deployment.
- Test keyboard and screen-reader use end to end and conduct acceptance testing with campus visitors, including users who cannot operate the map.

## Administrator routing checklist

1. **Verify entrances.** In the location editor, record each real building entrance as WGS84 latitude/longitude from an authoritative campus survey or source. Identify the entrance clearly and record known accessibility information. Do not estimate coordinates from a screenshot or map tile.
2. **Map pedestrian geometry.** In Paths, draw each real traversable segment as a LineString in longitude/latitude order, including actual turns. Mark whether it is active and classify it as walkway, ramp, stairs, or other.
3. **Record accessibility.** Set wheelchair accessibility only from verified information. Stairs are excluded from wheelchair routes. The entrance accessibility notes are descriptive and are not interpreted as routing constraints.
4. **Connect path endpoints.** Save the path, then explicitly link its first and last vertices to graph nodes. Link an entrance endpoint to its canonical entrance node only when the surveyed coordinates satisfy the enforced 2-meter tolerance.
5. **Connect real junctions.** At a verified walkable junction, create one junction node on a path vertex and reuse that same node for every path vertex that connects there. Do not connect a visual crossing or nearby line unless it is confirmed as a real walkable connection. The application does not infer connectivity from proximity.
6. **Resolve diagnostics.** Review missing endpoints, unconnected entrances, stale references, coordinate drift, geometric crossings/T-junctions, accessibility inconsistencies, stairs flags, and disconnected network sections. Treat crossings and disconnected sections as review prompts; never auto-connect them.
7. **Test route coverage.** Confirm that the origin and destination entrance nodes are in one connected active network section. Test the required pair in ordinary and wheelchair routing where verified access metadata supports it. Confirm the route geometry against the campus path and that an unavailable route remains clearly explained when no valid route exists.

The data model and admin editor behavior are described in [pedestrian-paths.md](pedestrian-paths.md). The map editor stores geometry; the graph editor stores explicit topology. Both must be complete for a route to work. The concise deployment steps are in [release-checklist.md](release-checklist.md).

## Browser evidence

Screenshots were captured from the local production build using the live campus read data. The 390 and 360 px screenshots include the final mobile search visibility adjustment; the other widths are unchanged by that mobile-only adjustment.

- [1440 desktop](evidence/phase4-1440.png)
- [1280 laptop](evidence/phase4-1280.png)
- [768 tablet](evidence/phase4-768.png)
- [390 mobile](evidence/phase4-390.png)
- [360 small mobile](evidence/phase4-360.png)
- [360 expanded bottom sheet](evidence/phase4-360-expanded.png)
- [360 Services tab](evidence/phase4-360-services.png)

The report dialog was measured within the viewport at 390 pixels. On desktop and the final 390 px build, search for “Library” returned the Central University Library; Academics filtering reduced the unsearched list to four matching locations. Selecting the Library opened its details. “Save place” added it to Saved. “Check route status” showed the missing-graph explanation and external map fallback. On the final 360 px build the report dialog received focus at its required text field and returned focus to its trigger when canceled. No report was submitted.

## Security and deployment notes

- Only `.env.example` is tracked. `.env.local` is local and untracked. Its variable names include Supabase URL/publishable key, CARTO basemap key, and a service-role key; their values were not printed or added to this document.
- Application source reads the Supabase URL and publishable key. No application source use of `SUPABASE_SERVICE_ROLE_KEY` was found, so the unused key was removed from `.env.example`. Do not provision it for this app unless future reviewed server code requires it; never expose it through `NEXT_PUBLIC_*`, client bundles, logs, or source control. `DDU_WALKING_DIRECTIONS_ENABLED` is server configuration, defaults off, and should remain false for this release.
- Admin page and server-action authorization uses `requireAdmin`; the proxy also verifies admin sessions. Keep database row-level policies enabled and deploy the existing migrations before enabling administrator writes.
- Keep secrets in the deployment platform’s server-side secret store. Configure the Supabase project URL and publishable key, plus the optional basemap key if the chosen tile provider requires it. Check that map tiles and Supabase requests are permitted by the deployment’s network/CSP configuration.
- No production database records or policies were changed during this phase.
