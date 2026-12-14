/**
 * Build zongyang_water.geojson from downloaded OSM data.
 * Sources: baidanghu_ring.json (白荡湖), yangtze_bank.json (长江河岸)
 * Run: node scripts/build_water_geojson.js
 */

const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, '../public/data/zongyang_water.geojson');

const features = [];

// ── 1. 白荡湖 (Baidang Lake) ──────────────────────────
// baidanghu_ring.json is a flat array: [lon0,lat0, lon1,lat1, ...]
const baidangFlat = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'baidanghu_ring.json'), 'utf8').replace(/^﻿/, '')
);
if (baidangFlat.length >= 6) {
  const ring = [];
  for (let i = 0; i < baidangFlat.length - 1; i += 2) {
    ring.push([baidangFlat[i], baidangFlat[i + 1]]);
  }
  // Close ring if needed
  if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
    ring.push(ring[0]);
  }
  features.push({
    type: 'Feature',
    properties: { name: '白荡湖', waterType: 'lake' },
    geometry: { type: 'Polygon', coordinates: [ring] },
  });
  console.log(`白荡湖: ${ring.length} coordinate pairs`);
}

// ── 2. 长江河岸 (Yangtze River bank polygons) ─────────
// yangtze_bank.json is OSM JSON with elements[].geometry = [{lat,lon}, ...]
const yangtzeOsm = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'yangtze_bank.json'), 'utf8').replace(/^﻿/, '')
);
let ytCount = 0;
for (const el of (yangtzeOsm.elements || [])) {
  if (!el.geometry || el.geometry.length < 4) continue;
  const ring = el.geometry.map(pt => [pt.lon, pt.lat]);
  // Close ring if needed
  const first = ring[0], last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push(ring[0]);
  features.push({
    type: 'Feature',
    properties: { name: '长江', waterType: 'river', osmId: el.id },
    geometry: { type: 'Polygon', coordinates: [ring] },
  });
  ytCount++;
  console.log(`长江 way ${el.id}: ${ring.length} points, bbox lat[${el.bounds?.minlat?.toFixed(4)},${el.bounds?.maxlat?.toFixed(4)}] lng[${el.bounds?.minlon?.toFixed(4)},${el.bounds?.maxlon?.toFixed(4)}]`);
}
console.log(`长江: ${ytCount} bank polygons`);

// ── 3. Write output ────────────────────────────────────
const geojson = { type: 'FeatureCollection', features };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(geojson), 'utf8');
const kb = Math.round(fs.statSync(OUT).size / 1024);
console.log(`\nWrote ${OUT} (${kb} KB), ${features.length} features`);
