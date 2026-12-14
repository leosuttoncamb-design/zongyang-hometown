// Extract namesake-village coordinates from the project's own village data
// (WGS84; the app applies the GCJ02 transform at render). Scans points + polygons
// across current villages, village points, and the former (east-three) villages.
const fs = require('fs');
const BASE = 'D:/10993/zongyang-all/zongyang-hometown/public/data/';
const FILES = ['zongyang_village_points.geojson', 'zongyang_villages.geojson', 'zongyang_former_villages.geojson'];

function repCoord(geom) {
  if (!geom) return null;
  if (geom.type === 'Point') return geom.coordinates;
  // gather all positions from (Multi)Polygon / (Multi)LineString rings → average
  const pts = [];
  const walk = (a) => {
    if (typeof a[0] === 'number') { pts.push(a); return; }
    a.forEach(walk);
  };
  walk(geom.coordinates);
  if (!pts.length) return null;
  const s = pts.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0]);
  return [s[0] / pts.length, s[1] / pts.length];
}

const targets = ['铁铜', '仪山', '老湾', '后方', '白湖'];
const out = {};
for (const f of FILES) {
  const gj = JSON.parse(fs.readFileSync(BASE + f, 'utf8'));
  for (const feat of (gj.features || [])) {
    const p = feat.properties || {};
    const label = (p.cun || '') + '|' + (p.fullname || '');
    for (const t of targets) {
      if (!label.includes(t)) continue;
      const c = repCoord(feat.geometry);
      if (!c) continue;
      (out[t] = out[t] || []).push({
        src: f.replace('zongyang_', '').replace('.geojson', ''),
        xiang: p.xiang || '', cun: p.cun || '',
        lng: +c[0].toFixed(4), lat: +c[1].toFixed(4),
      });
    }
  }
}
for (const t of targets) {
  console.log(`\n### ${t}  (${(out[t] || []).length} hit)`);
  for (const h of (out[t] || []).slice(0, 10)) console.log(`   ${h.lng}, ${h.lat}  [${h.src}] ${h.xiang} / ${h.cun}`);
}
