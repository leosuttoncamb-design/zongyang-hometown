"""
Extract CHGIS historical boundary polygons for Zongyang-area administrative units.
Outputs GeoJSON files to public/data/historical/
Run: python scripts/extract_historical_geo.py
"""
import shapefile, json, os, math

OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'historical')
os.makedirs(OUT_DIR, exist_ok=True)

TIME_SHP = os.path.join(os.path.dirname(__file__), '..', '..', 'chgis_tmp', 'time_pref', 'v6_time_pref_pgn_utf_wgs84.shp')
CNTY_SHP = os.path.join(os.path.dirname(__file__), '..', '..', 'chgis_tmp', 'cnty_1911', 'v6_1911_cnty_pgn_utf.shp')


def xian80_gk19_to_wgs84(x, y):
    """Inverse Gauss-Kruger (Transverse Mercator) for the 1911 county shapefile.

    Its .prj is Xian_1980_GK_Zone_19 (CM=111E, False_Easting=19,500,000, meters) —
    NOT geographic degrees. Without this inverse projection the coordinates land in
    the Pacific (x ~ 20,000,000). The small Xian-1980 -> WGS84 datum shift (<100 m) is
    ignored; it is far below the downstream WGS84->GCJ02 display offset.
    """
    a = 6378140.0
    f = 1.0 / 298.257
    e2 = 2 * f - f * f
    ep2 = e2 / (1 - e2)
    FE = 19500000.0
    lon0 = math.radians(111.0)
    xp = x - FE
    mu = y / (a * (1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    phi1 = (mu
            + (3 * e1 / 2 - 27 * e1**3 / 32) * math.sin(2 * mu)
            + (21 * e1**2 / 16 - 55 * e1**4 / 32) * math.sin(4 * mu)
            + (151 * e1**3 / 96) * math.sin(6 * mu)
            + (1097 * e1**4 / 512) * math.sin(8 * mu))
    c1 = ep2 * math.cos(phi1)**2
    t1 = math.tan(phi1)**2
    n1 = a / math.sqrt(1 - e2 * math.sin(phi1)**2)
    r1 = a * (1 - e2) / (1 - e2 * math.sin(phi1)**2)**1.5
    d = xp / n1
    lat = phi1 - (n1 * math.tan(phi1) / r1) * (
        d**2 / 2
        - (5 + 3 * t1 + 10 * c1 - 4 * c1**2 - 9 * ep2) * d**4 / 24
        + (61 + 90 * t1 + 298 * c1 + 45 * t1**2 - 252 * ep2 - 3 * c1**2) * d**6 / 720)
    lon = lon0 + (
        d
        - (1 + 2 * t1 + c1) * d**3 / 6
        + (5 - 2 * c1 + 28 * t1 - 3 * c1**2 + 8 * ep2 + 24 * t1**2) * d**5 / 120) / math.cos(phi1)
    return math.degrees(lon), math.degrees(lat)


def shape_to_geojson_geom(shape, transform=None):
    """Convert pyshp shape to GeoJSON geometry dict.

    transform: optional callable (x, y) -> (lng, lat) applied to every vertex,
    used to reproject the projected (non-WGS84) county shapefile.
    """
    pts = shape.points
    parts = list(shape.parts) + [len(pts)]
    rings = []
    for i in range(len(parts) - 1):
        ring = []
        for p in pts[parts[i]:parts[i+1]]:
            x, y = (transform(p[0], p[1]) if transform else (p[0], p[1]))
            ring.append([round(x, 6), round(y, 6)])
        if len(ring) >= 4:
            rings.append(ring)
    if not rings:
        return None
    if len(rings) == 1:
        return {'type': 'Polygon', 'coordinates': rings}
    return {'type': 'MultiPolygon', 'coordinates': [[r] for r in rings]}


def simplify_coords(coords, tolerance=0.003):
    """Very simple Douglas-Peucker-like decimation to reduce file size."""
    if len(coords) <= 4:
        return coords
    result = [coords[0]]
    for i in range(1, len(coords) - 1):
        prev = result[-1]
        curr = coords[i]
        dx = curr[0] - prev[0]
        dy = curr[1] - prev[1]
        dist = math.sqrt(dx*dx + dy*dy)
        if dist >= tolerance:
            result.append(curr)
    result.append(coords[-1])
    return result


def simplify_geometry(geom, tolerance=0.003):
    """Simplify all rings in a geometry to reduce file size."""
    if geom is None:
        return None
    if geom['type'] == 'Polygon':
        rings = [simplify_coords(r, tolerance) for r in geom['coordinates']]
        rings = [r for r in rings if len(r) >= 4]
        if not rings:
            return None
        return {'type': 'Polygon', 'coordinates': rings}
    elif geom['type'] == 'MultiPolygon':
        polys = []
        for poly in geom['coordinates']:
            rings = [simplify_coords(r, tolerance) for r in poly]
            rings = [r for r in rings if len(r) >= 4]
            if rings:
                polys.append(rings)
        if not polys:
            return None
        return {'type': 'MultiPolygon', 'coordinates': polys}
    return geom


def extract_time_feature(idx, name_zh, name_py, era_label):
    """Extract a feature from the time-series shapefile by index."""
    sf = shapefile.Reader(TIME_SHP, encoding='utf-8')
    fields = [f[0] for f in sf.fields[1:]]
    rec = dict(zip(fields, list(sf.iterRecords())[idx]))
    shape = sf.shape(idx)
    geom = shape_to_geojson_geom(shape)
    geom = simplify_geometry(geom, tolerance=0.002)
    if geom is None:
        print(f'  WARNING: no geometry for {name_py} idx={idx}')
        return None
    return {
        'type': 'Feature',
        'properties': {
            'name': name_zh,
            'name_py': name_py,
            'era': era_label,
            'beg_yr': rec['BEG_YR'],
            'end_yr': rec['END_YR'],
            'type': rec['TYPE_PY'],
            'source': 'CHGIS_V6',
        },
        'geometry': geom,
    }


def extract_county_feature(idx, name_zh, name_py, era_label):
    """Extract a feature from the 1911 county shapefile by index."""
    sf = shapefile.Reader(CNTY_SHP, encoding='utf-8')
    fields = [f[0] for f in sf.fields[1:]]
    rec = dict(zip(fields, list(sf.iterRecords())[idx]))
    shape = sf.shape(idx)
    # County shapefile is Xian_1980_GK_Zone_19 (projected meters); reproject to WGS84.
    geom = shape_to_geojson_geom(shape, transform=xian80_gk19_to_wgs84)
    geom = simplify_geometry(geom, tolerance=0.001)
    if geom is None:
        print(f'  WARNING: no geometry for {name_py} idx={idx}')
        return None
    return {
        'type': 'Feature',
        'properties': {
            'name': name_zh,
            'name_py': name_py,
            'era': era_label,
            'beg_yr': 1644,
            'end_yr': 1911,
            'type': 'Xian',
            'source': 'CHGIS_V6_1911',
        },
        'geometry': geom,
    }


def save_geojson(features, filename, description):
    features = [f for f in features if f is not None]
    fc = {'type': 'FeatureCollection', 'features': features}
    path = os.path.join(OUT_DIR, filename)
    content = json.dumps(fc, ensure_ascii=False)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    kb = round(len(content.encode('utf-8')) / 1024)
    print(f'  → {filename} ({kb} KB, {len(features)} features) — {description}')


# ── ERA EXTRACTIONS ──────────────────────────────────────────────────

print('\n=== Extracting historical era boundaries ===\n')

# 1. 秦汉 / 魏晋南北朝: 庐江郡 (best available: Sui-era Lujiang Jun idx=3712)
#    CHGIS has no Han-era polygon; Sui Lujiang Jun is closest approximation
print('1. Han/Wei-Jin era — 庐江郡 (using Sui-era proxy)')
lujiang = extract_time_feature(3712, '庐江郡', 'Lujiang Jun', '汉—南北朝')
save_geojson([lujiang], 'era_han.geojson', '庐江郡 (Sui proxy, closest to Han-era boundary)')

# 2. 隋唐: 舒州 (idx=3746, 758-1195)
print('2. Sui-Tang era — 舒州')
shuzhou = extract_time_feature(3746, '舒州', 'Shu Zhou', '唐代')
save_geojson([shuzhou], 'era_sui_tang.geojson', '舒州 (Tang 758-1195 CE)')

# 3. 宋代: 安庆府 (idx=3747, 1196-1276)
print('3. Song era — 安庆府')
anqing_song = extract_time_feature(3747, '安庆府', 'Anqing Fu', '南宋')
save_geojson([anqing_song], 'era_song.geojson', '安庆府 (Song 1196-1276)')

# 4. 元代: 安庆路 (idx=3748, 1277-1360)
print('4. Yuan era — 安庆路')
anqing_yuan = extract_time_feature(3748, '安庆路', 'Anqing Lu', '元代')
save_geojson([anqing_yuan], 'era_yuan.geojson', '安庆路 (Yuan 1277-1360)')

# 5. 明清: 安庆府 (idx=3750, 1362-1911) + 桐城县 county (idx=349)
print('5. Ming-Qing era — 安庆府 + 桐城县')
anqing_ming = extract_time_feature(3750, '安庆府', 'Anqing Fu', '明清')
tongcheng = extract_county_feature(349, '桐城县', 'Tongcheng Xian', '明清')
save_geojson([anqing_ming, tongcheng], 'era_ming_qing.geojson', '安庆府 (Ming-Qing) + 桐城县')

# Combined song+yuan for convenience
print('6. Song-Yuan combined')
save_geojson([anqing_song, anqing_yuan], 'era_song_yuan.geojson', '安庆府/路 (Song+Yuan)')

# Composite: weijin uses same Lujiang Jun
print('7. Wei-Jin (same as Han)')
save_geojson([lujiang], 'era_weijin.geojson', '庐江郡 (same Sui proxy)')

print('\nDone. Files written to public/data/historical/')
print('Note: CHGIS has no pre-600 CE polygon data for this area.')
print('      Han/Wei-Jin era uses Sui-dynasty Lujiang Jun as best available approximation.')
