// For each water-surface feature, replicate isFeatureInsideTown:
// pointOnFeature(feature) -> which township polygon contains it?
// This reveals, per water body, in which township(s) its label will render.
// Run in WGS84 (pre-GCJ) space — both villages and townships are raw geojson here,
// and the inside-test is invariant to the (monotone) GCJ shift for this purpose.
const fs = require('fs');
const turf = require('@turf/turf');
const base = 'D:/10993/zongyang-all/zongyang-hometown/public/data/';
const villages = JSON.parse(fs.readFileSync(base + 'zongyang_villages.geojson', 'utf8'));
const townships = JSON.parse(fs.readFileSync(base + 'zongyang_township_boundaries.geojson', 'utf8'));
const getName = (f) => (f.properties && (f.properties.name || f.properties.NAME)) || '';
const getCode = (f) => (f.properties && (f.properties.cun_code || f.properties.code)) || '';

function isWaterSurfaceName(name) {
  const n = String(name || '').trim();
  if (!n) return false;
  if (/(村|社区|居委会|居委|镇|乡)$/.test(n)) return false;
  return /(湖|江|水库)$/.test(n);
}

const towns = townships.features.filter((f) => getName(f));
const waters = villages.features.filter((f) => isWaterSurfaceName(getName(f)));
console.log('water features:', waters.length, '| townships:', towns.length, '\n');

const byName = {};
for (const w of waters) {
  const nm = getName(w);
  let pt = null;
  try { pt = turf.pointOnFeature(w); } catch (e) {}
  let host = '(none — point outside ALL townships)';
  if (pt) {
    for (const t of towns) {
      try { if (turf.booleanPointInPolygon(pt, t)) { host = getName(t); break; } } catch (e) {}
    }
  }
  const c = pt ? pt.geometry.coordinates : null;
  (byName[nm] = byName[nm] || []).push({ code: getCode(w), host, pt: c ? [c[0].toFixed(5), c[1].toFixed(5)] : null });
}

for (const nm of Object.keys(byName)) {
  console.log('=== ' + nm + ' (' + byName[nm].length + ' pieces) ===');
  for (const p of byName[nm]) console.log(`  code=${p.code} pointOnFeature=${p.pt ? '[' + p.pt + ']' : 'ERR'} -> host=${p.host}`);
  const hosts = [...new Set(byName[nm].map((p) => p.host))].filter((h) => !h.startsWith('(none'));
  console.log('  -> label will render in: ' + (hosts.length ? hosts.join(', ') : 'NOWHERE (all points outside townships)'));
}
