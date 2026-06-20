# Online Solar Pack — Map-Based Site Capture: Build Specification

**Document:** SPEC-MAP-01
**Status:** For build (prototype stays offline; this guides the real app)
**Date:** 16 June 2026
**Owner:** Dev (with QAQC, Legal on imagery licensing)

## 1. Decision & rationale
Primary site input becomes **draw-on-map**: the user enters a coordinate, the map centres there over satellite imagery, and they draw the boundary, ponds, buildings and blockages directly. **`.kml` import becomes the secondary/fallback path.**

**Stack: Leaflet + Leaflet-Geoman + Esri World Imagery.** Chosen over the alternatives for concrete reasons:
- **Google Maps/Earth — rejected.** Google deprecated its Maps **Drawing library (Aug 2025)**; it becomes unavailable ~**May 2026**. Google is also pay-per-load with no free product embedding. A draw workflow built on it would be dead on arrival.
- **Mapbox GL v2+ — rejected.** License lock-in to Mapbox-hosted tiles + pricing beyond 50k loads/month.
- **Leaflet + Leaflet-Geoman — chosen.** Free, no vendor lock-in, mature drawing/editing (vertex edit, drag, snapping), GeoJSON export. **MapLibre GL + MapTiler** is the documented upgrade path if vector tiles / 3-D terrain are later needed.

*(Sources: Google Maps Drawing deprecation notice; Mapbox GL pricing/license; Leaflet/Leaflet-Geoman docs; Esri World Imagery terms.)*

## 2. Libraries (pin versions at build)
| Component | Library | Notes |
|---|---|---|
| Map engine | Leaflet ^1.9 | from CDN or bundled |
| Draw/edit | @geoman-io/leaflet-geoman-free ^2.x | polygons, rectangles, markers, edit, drag, snap |
| Satellite basemap | Esri World Imagery tile layer | `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` |
| Labels overlay (opt) | Esri Reference / OSM | place names over imagery |
| Geometry | reuse `engine/kml.js` (area/centroid/perimeter), `engine/contour.js` (slope/contours) | shared with KML path |

## 3. UX flow
1. **Locate** — user types lat/lon (or place search, or "use my location"); map flies to it at ~zoom 16 on satellite imagery.
2. **Draw boundary** — Geoman polygon tool; on finish, the boundary area/centroid/perimeter compute instantly (kml.js functions on the drawn ring).
3. **Draw features** — user adds polygons and picks a **type** from a layer palette before/after drawing: *Pond / kolam (FPV)*, *Building / house (exclude +20 m)*, *Road / river (exclude)*, *Forest / sensitive (exclude)*, *Soil / cleared (ground PV)*. Each becomes a tagged feature.
4. **Edit** — drag vertices, move, delete; all readouts (areas, FPV, usable ground, map colours) update live.
5. **Terrain** — on boundary finish, sample the DEM over the boundary (see §6) → contour lines + >10° exclusion drawn and netted out of usable ground.
6. **Result** — the same Free-Screening outputs as today (area breakdown, FPV area, centroid → GSA fetch, verdict). Drawn geometry can be **exported to .kml** for records.

## 4. Data model — drawn shapes → SITEGEO
Geoman emits a GeoJSON `FeatureCollection`. Each feature carries `properties.kind` set from the layer palette. Convert to the internal placemark shape and reuse the existing pipeline:

```
geojson.features → [{ name: props.label||props.kind, coords: ring_lonlat, kind: props.kind }]
                 → KML.buildSiteGeo(boundaryFeat, otherFeats)
                 → CONTOUR.analyze(boundary.coords)  // slope >10°, contours
                 → SITEGEO  (identical object the app already consumes)
```
This means **no change to the engine, area logic, or render code** — the map is just a second producer of `SITEGEO`, alongside the KML parser. `kind` values map 1:1 to the existing classifier (`water` / `exclude` / `ground`).

## 5. Layer / tag taxonomy
| Palette layer | `kind` | System action |
|---|---|---|
| Site boundary | `boundary` | area, centroid, 20 m setback, perimeter |
| Pond / lake / kolam | `water` | FPV usable area (× shore-offset factor) |
| Building / house | `exclude` | remove + 20 m buffer |
| Road / river / drain | `exclude` | remove + setback |
| Forest / sensitive | `exclude` | remove; flag for EIA/SIA |
| Soil / cleared land | `ground` | ground-mount PV area |

## 6. Terrain / DEM (folds in the deferred contour work)
- **Production:** sample **SRTM 30 m** (or Copernicus GLO-30) on a grid over the drawn boundary — via OpenTopoData (`/v1/srtm30m?locations=…`, 1k calls/day public; self-host for scale), Open-Elevation, or hosted **AWS Terrarium** terrain tiles (decode RGB→elevation, no per-call cost — the "host the raster" pattern, consistent with the GSA decision).
- **Algorithm (already built — `engine/contour.js`):** grid → slope per cell (finite differences in metres) → cells > **10°** delineated and excluded → marching-squares contour lines at 5 m intervals. Returns `excludedAc`, `exclCells`, `contours`, `maxSlope`, `meanSlope`, `elevMin/Max`. Node-validated.
- **Wire-in:** `SITEGEO.slopeAc = terrain.excludedAc` (replaces the assumed 8%); render contours (thin lines) + >10° zones (hatched) on the Leaflet map; net excluded slope out of usable ground.

## 7. KML — retained as secondary
Keep the KML drop (boundary + ground-conditions) on the same screen, visibly secondary. It remains the path for **cadastral/surveyed** boundaries (a drawn polygon on imagery is screening-grade, not a title boundary). The two producers share `buildSiteGeo`, so outputs are identical in shape.

## 8. Licensing & compliance (Legal/QAQC)
- **Imagery, not code, is the cost/compliance item.** Esri World Imagery is free for light use **with attribution** ("Esri, Maxar, Earthstar Geographics"); a commercial product at scale should run on an **ArcGIS Location Platform** key (free tier, then paid) or MapTiler/Bing with their terms. Do not strip attribution.
- **Screening-grade disclaimer** on any area/figure derived from a drawn polygon; bankable area requires the surveyed title/KML and a licensed survey.
- DEM elevation is also screening-grade (30 m); a bankable earthworks/grading study needs the site topo survey (Stage 3), as already specified.

## 9. Non-functional
- Compute **areas in a projected CRS** (local metres), never Web-Mercator degrees, for accurate hectares (kml.js already does this).
- Boundary self-intersection check; warn on invalid polygons.
- Mobile-friendly drawing (tap to add vertices); undo/redo.
- Persist drawn GeoJSON with the project; allow re-edit.

## 10. Acceptance criteria
- AC-1: Entering a coordinate centres the map on satellite imagery at the site.
- AC-2: Drawing a boundary yields area within ±2% of the same polygon's KML area (cross-check both producers).
- AC-3: Tagging a polygon "pond" moves its area into FPV; "house" removes it + a 20 m buffer.
- AC-4: Boundary completion triggers DEM sampling; >10° zones are delineated and netted from usable ground.
- AC-5: Drawn geometry exports to valid `.kml` and re-imports identically.
- AC-6: Esri attribution is visible; removing the basemap key falls back gracefully to OSM.

## 11. Phasing
1. Leaflet + Esri basemap + coordinate locate.
2. Geoman boundary draw → area/centroid → GSA fetch (reuse).
3. Feature palette + tagging → FPV/exclude/ground → SITEGEO (reuse).
4. DEM sampling + contour/slope overlay (wire `contour.js`).
5. KML export/import parity; persistence; production imagery key.

## 12. Open items
- Choose production imagery account (ArcGIS Location Platform vs MapTiler) — Legal to confirm terms for a paid SaaS.
- Confirm DEM source for Malaysia at scale (self-hosted SRTM/Copernicus vs API quota).
- Place-search provider (Esri/Nominatim) and its usage terms.

---
*Companion: `01_Architecture_Specification.md` (GeoService), `engine/kml.js`, `engine/contour.js`.*
