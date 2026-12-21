"""Build web/public/world.json: one simplified SVG path per country (Natural Earth 1:50m,
public domain) in the Natural Earth projection, plus a centroid for small countries."""

import json
import sys
from pathlib import Path

import geopandas as gpd
import shapely

src = Path(sys.argv[1] if len(sys.argv) > 1 else "data/raw/naturalearth/ne_50m_admin_0_countries.geojson")
out = Path("web/public/world.json")
W = 1000.0

g = gpd.read_file(src)[["ISO_A2_EH", "geometry"]]
g = g[g.geometry.notna()]
g = g.to_crs("+proj=natearth +lon_0=11 +datum=WGS84")
g["geometry"] = g.geometry.clip_by_rect(-1.8e7, -6.2e6, 1.8e7, 9.2e6)  # drop Antarctica's bulk
minx, miny, maxx, maxy = g.total_bounds
s = W / (maxx - minx)
H = round((maxy - miny) * s)


def path(geom) -> str:
    geom = shapely.simplify(geom, 14000, preserve_topology=True)
    parts = []
    polys = getattr(geom, "geoms", [geom])
    for p in polys:
        if p.is_empty or p.area < 2.5e8:
            continue
        for ring in [p.exterior, *p.interiors]:
            pts = [(round((x - minx) * s), round((maxy - y) * s)) for x, y in ring.coords]
            parts.append("M" + "L".join(f"{x:g},{y:g}" for x, y in pts) + "Z")
    return "".join(parts)


countries = {}
for code, geom in zip(g["ISO_A2_EH"], g.geometry):
    if not code or code == "-99" or geom is None or geom.is_empty:
        continue
    c = geom.representative_point()
    entry = countries.setdefault(code, {"d": "", "c": None})
    entry["d"] += path(geom)
    entry["c"] = [round((c.x - minx) * s, 1), round((maxy - c.y) * s, 1)]
# Places that Natural Earth folds into another country: a centroid only, so the maps can ring them.
EXTRA = {"GI": (-5.35, 36.14), "MQ": (-61.02, 14.64), "RE": (55.53, -21.12), "SJ": (15.65, 78.22)}
pts = gpd.GeoSeries(gpd.points_from_xy([v[0] for v in EXTRA.values()], [v[1] for v in EXTRA.values()]), crs="EPSG:4326").to_crs(g.crs)
for code, pt in zip(EXTRA, pts):
    countries.setdefault(code, {"d": "", "c": [round((pt.x - minx) * s, 1), round((maxy - pt.y) * s, 1)]})
out.write_text(json.dumps({"w": W, "h": H, "countries": countries}, separators=(",", ":")))
print(out, f"{out.stat().st_size / 1024:.0f} KB", len(countries), "countries")
