"""Dissolve EDH province boundaries (CC BY-SA) into five board regions, over a
Natural Earth coastline (public domain). Writes site/map.json as SVG paths."""
import json, math, pathlib, re
from shapely import make_valid
from shapely.geometry import box, shape
from shapely.ops import unary_union

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, LON, LAT = 800, (-10.5, 45), (23.5, 56.5)
K = W / (LON[1] - LON[0])
KY = K / math.cos(math.radians(41))
H = round((LAT[1] - LAT[0]) * KY)
LABELS = {'italy': (11.5, 43.6), 'west': (0.4, 43.3), 'north': (1.2, 52.0), 'danube': (21.5, 45.0), 'south': (19.5, 30.2)}
# Model province name -> EDH boundary name, where they differ.
ALIAS = {'Bruttii et Lucania': 'Bruttium et Lucania', 'Crete': 'Creta', 'Cyrenaica': 'Cyrene', 'Lycia': 'Lycia et Pamphylia',
         'Raetia, Noricum, and Pannonia': 'Raetia', 'Sicily, Sardinia': 'Sicilia', 'Syria and Phoenicia': 'Syria', 'Thrace': 'Thracia'}


def xy(lon, lat): return round((lon - LON[0]) * K, 1), round((LAT[1] - lat) * KY, 1)


def path(geom):
  out = []
  for poly in getattr(geom, 'geoms', [geom]):
    if poly.geom_type != 'Polygon' or poly.area < 0.03: continue
    for ring in [poly.exterior, *(r for r in poly.interiors if abs(r.envelope.area) > 0.3)]:
      out.append('M' + 'L'.join('%g %g' % xy(*p[:2]) for p in ring.coords[:-1]) + 'Z')
  return ''.join(out)


def main():
  frame = box(LON[0], LAT[0], LON[1], LAT[1])
  prov = {}
  for f in json.loads((ROOT / 'data/map/provinces.json').read_text())['features']:
    name = re.sub(r' \(.*', '', f['properties']['province'])
    prov[name.lower()] = make_valid(shape(f['geometry']))
  regions = {k: v for k, v in json.loads((ROOT / 'pipeline/regions.json').read_text()).items() if k[0] != '_'}
  paths, points = {}, {}
  for key, r in regions.items():
    shapes = []
    for p in r['provinces']:
      g = prov.get(ALIAS.get(p, p).lower())
      if g is None: print('no boundary for', p); continue
      pt = g.intersection(frame).representative_point(); points[p] = xy(pt.x, pt.y); shapes.append(g)
    merged = unary_union([s.buffer(0.04) for s in shapes]).buffer(-0.03)
    paths[key] = path(merged.intersection(frame).simplify(0.06))
  land = unary_union([make_valid(shape(f['geometry'])).intersection(frame)
                      for f in json.loads((ROOT / 'data/map/land.json').read_text())['features']])
  out = dict(width=W, height=H, land=path(land.simplify(0.06)), regions=paths, points=points,
             labels={k: xy(*v) for k, v in LABELS.items()})
  (ROOT / 'site/map.json').write_text(json.dumps(out))
  print(W, H, {k: len(v) for k, v in paths.items()}, 'land', len(out['land']))


if __name__ == '__main__':
  main()
