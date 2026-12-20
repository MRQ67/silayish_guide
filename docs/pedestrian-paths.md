# Pedestrian path network assumptions

Each pedestrian path is stored as an independent GeoJSON `LineString` in
WGS84 longitude/latitude order. A path may describe a walkway, ramp, stairs,
or another traversable segment, with an explicit wheelchair accessibility
value and optional surface and notes.

## Connectivity foundation (Milestone 4A)

`pedestrian_graph_nodes` represents explicit junctions and entrance nodes.
`pedestrian_path_connections` attaches a node to an exact zero-based LineString
vertex index. Several path vertices may reference the same node to represent a
junction. Entrances retain their canonical `location_entrances` record and are
represented by one graph node per entrance. Existing path geometry is preserved;
no graph records are backfilled automatically.

The admin editor's “New junction” action creates an explicit node at a selected
path vertex; another vertex can then be explicitly linked to that junction.
Entrance links require the selected vertex to be within 2 meters of the
entrance. This tolerance validates an explicitly requested link only.
Geometric line crossings, visual closeness, and shared-looking endpoints do not
imply connectivity. The 2D representation has no automatic grade inference:
crossing paths at different levels remain separate unless an admin confirms a
real walkable connection. The optional node level is descriptive metadata.

Endpoint links plus internal shared-node links form the graph foundation.
Admin diagnostics flag disconnected endpoints, entrances, stale references or
position drift, T-junctions and interior crossings for review, wheelchair
metadata inconsistencies, and stairs marked wheelchair accessible. They do not
calculate routes or auto-connect intersections. Moving a connected vertex or
node beyond 2 meters, or deleting a connected vertex, is rejected until its
graph links are removed. Unlinking the final connection removes an entrance
node; junction nodes are retained. Entrance/location deletion remains
restricted while an entrance node is still linked.

Entrance accessibility is currently free-form text. It is shown to admins but
is not parsed into routing constraints; routing must not infer accessibility
from phrases in this field. The graph has no directionality metadata. Milestone
4B therefore treats active paths as traversable in both directions, matching
the campus walking-network assumption; the routing implementation documents
this directly.

Public routing uses Dijkstra over explicit shared nodes and vertex references.
It ignores inactive paths, rejects stale references, and never infers links from
coordinate proximity. Wheelchair routing excludes stairs and paths not
explicitly marked accessible. Entrance accessibility text is not interpreted,
so the interface reports that entrance accessibility is unknown. GPS may snap
only to a connected graph node within 35 meters; this connector is included in
displayed distance. Walking time is approximate at 80 m/min. Routes do not
generate turn-by-turn instructions. Production coverage depends on admins
explicitly linking traversable segments, junctions, and entrances; routing does
not repair incomplete connectivity.

## Admin data-entry checklist

Use the existing **Locations** and **Paths** admin screens. Record coordinates
only from an authoritative campus source or a verified on-site survey; do not
estimate an entrance or path from a map image. The data needed for a usable
route is:

1. Add a location entrance with its verified WGS84 latitude and longitude.
2. Draw each real pedestrian segment as an active LineString, including its
   actual turns. Choose the correct path type and explicitly set wheelchair
   accessibility from verified information.
3. Save the path, then link its exact first and last vertices. Link a building
   endpoint to the canonical entrance when it is within the enforced 2-meter
   tolerance. At a real junction, create a junction node on one path and reuse
   that same node for every connected path vertex.
4. Inspect endpoint, entrance, drift, crossing, accessibility, and disconnected
   section diagnostics. A crossing is not a connection until its walkability
   has been verified. Verify that the required origin and destination entrances
   are in the same connected section before promising a route.

The map editor records path geometry, while explicit connection controls record
graph topology. A path can be displayed without being routable. A connected
route between two entrances requires both entrance nodes and a chain of active
path segments joined by shared graph nodes. The current live data has no graph
nodes or path connections, so it is not yet possible to validate a real campus
route. Do not connect the existing entrance and path based on proximity alone;
their current separation exceeds the link tolerance.

## Conditions before enabling visitor walking directions

Keep the visitor action labeled **Check route status** and keep the unavailable
message in place until all of these conditions are met in the target Supabase
project:

1. The initial schema and entrance, pedestrian-path, graph-connectivity, and
   connectivity-integrity migrations are applied. Public read policies allow
   the app to read active paths and graph data; admin writes remain protected
   by authentication, authorization, and row-level security.
2. Administrators have entered verified entrances and active pedestrian path
   geometry for the intended route coverage. Accessibility flags are supported
   by verified campus information.
3. Every routable path endpoint is explicitly linked, entrance links satisfy
   the 2-meter integrity tolerance, and real shared junctions reuse the same
   graph node. No connection is inferred from proximity or line crossings.
4. Diagnostics have been reviewed and each intended origin/destination
   entrance pair is connected through active paths. Any disconnected sections
   are recorded as outside supported coverage.
5. Route tests pass in the target deployment for every supported origin and
   destination pair. Verify route geometry against the surveyed pedestrian
   network. Test wheelchair routes only where full path accessibility has been
   verified; entrance notes alone do not establish accessibility.
6. An authorized administrator and campus representative accept the tested
   coverage. Only then may visitor copy present those validated routes as
   available, and it must state the actual coverage without implying that all
   campus routes work.
