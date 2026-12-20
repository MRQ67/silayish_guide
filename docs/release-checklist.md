# Controlled directory release checklist

## Before deployment

- [ ] Deploy this release as a campus directory: search, category filters, location details, saved places, and campus services.
- [ ] Confirm visitor copy says **Check route status** and clearly says walking routes are unavailable. Do not describe campus routing as operational or complete.
- [ ] Keep the external Google Maps link labeled as external. It is a fallback for locations with coordinates, not proof of internal route coverage.
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; set `NEXT_PUBLIC_CARTO_BASEMAPS_KEY` only if required by the selected basemap configuration. Do not provision or expose a service-role key for this codebase.
- [ ] Keep server-only `DDU_WALKING_DIRECTIONS_ENABLED=false` for this directory release.
- [ ] Check Supabase migration status read-only. Confirm all repository migrations are applied, including `20261013000000_initial_schema.sql`, `20261013_security_hardening.sql`, `20261014_schema_fixes.sql`, `20261108000000_add_location_entrances.sql`, `20261110000000_add_pedestrian_paths.sql`, `20261111000000_add_pedestrian_graph_connectivity.sql`, and `20261112000000_pedestrian_connectivity_integrity.sql`. If any required migration is unapplied, stop and handle it through the separately authorized database change process.
- [ ] Confirm admin routes redirect unauthenticated users to login and that existing server-side authorization and RLS policies remain enabled.
- [ ] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` against the release commit.
- [ ] Smoke-test the directory at desktop and mobile sizes. Verify search, filters, details, save/unsave, services, the route-status explanation, and the report dialog. Do not submit a test report to production data.

## Walking directions remain disabled until every gate passes

1. An authorized administrator has entered campus-surveyed entrance coordinates and actual pedestrian LineString geometry for the stated coverage.
2. Path types and wheelchair accessibility are verified. Entrance accessibility notes are not treated as routing constraints.
3. Every supported route endpoint has an explicit graph link. Entrance links satisfy the 2 m integrity tolerance, and each real junction reuses one graph node. Crossings and nearby paths are never connected automatically.
4. Admin diagnostics have been reviewed. Every advertised origin/destination entrance pair is in one connected active graph component; intentionally disconnected areas are excluded from the stated coverage.
5. Ordinary routes are tested against the surveyed campus paths for every supported origin/destination pair. Wheelchair routes are tested only where path accessibility is verified, and the app's unknown entrance-accessibility limitation is acceptable.
6. Tests pass against the target Supabase deployment with the same RLS behavior used by visitors, and an authorized administrator plus a campus representative accept the route coverage.

Until all six gates pass, retain the route-status wording and unavailable message, and keep `DDU_WALKING_DIRECTIONS_ENABLED=false`. When enabling a future route release, change the server-only flag through deployment configuration and describe only the tested areas and pairs; never imply campus-wide coverage based on partial connectivity.

## Current release disposition

**GO:** directory-only controlled release, subject to normal deployment approval.

**NO-GO:** advertising or enabling internal walking directions. Current live routing data has zero graph nodes and zero path connections, so there is no verified campus route to test.
