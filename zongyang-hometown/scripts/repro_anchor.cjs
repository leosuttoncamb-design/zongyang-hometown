// Reproduce the runtime clip (turf.intersect 长江 ∩ 汤沟镇) + waterLabelLatLng(polylabel)
// to confirm the computed label anchor is a valid INTERIOR point of the clipped water polygon.
const fs = require('fs');
const turf = require('@turf/turf');
const base = 'D:/10993/zongyang-all/zongyang-hometown/public/data/';
const villages = JSON.parse(fs.readFileSync(base + 'zongyang_villages.geojson', 'utf8'));
const townships = JSON.parse(fs.readFileSync(base + 'zongyang_township_boundaries.geojson', 'utf8'));
const getName = (f) => (f.properties && (f.properties.name || f.properties.NAME)) || '';
const getCode = (f) => (f.properties && (f.properties.cun_code || f.properties.code)) || '';

// ---- copy of the component's polylabel + waterLabelLatLng ----
function _segDistSq(px, py, a, b) { let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y; if (dx !== 0 || dy !== 0) { const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy); if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; } } dx = px - x; dy = py - y; return dx * dx + dy * dy; }
function _pointToPolyDist(x, y, polygon) { let inside = false, minSq = Infinity; for (const ring of polygon) for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; minSq = Math.min(minSq, _segDistSq(x, y, a, b)); } return (inside ? 1 : -1) * Math.sqrt(minSq); }
function _polyCell(x, y, h, p) { const d = _pointToPolyDist(x, y, p); return { x, y, h, d, max: d + h * Math.SQRT2 }; }
function _centroidCell(polygon) { let area = 0, x = 0, y = 0; const pts = polygon[0]; for (let i = 0, len = pts.length, j = len - 1; i < len; j = i++) { const a = pts[i], b = pts[j], f = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * f; y += (a[1] + b[1]) * f; area += f * 3; } return area === 0 ? _polyCell(pts[0][0], pts[0][1], 0, polygon) : _polyCell(x / area, y / area, 0, polygon); }
function polylabel(polygon, precision) { let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; for (const p of polygon[0]) { if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; } const width = maxX - minX, height = maxY - minY, cellSize = Math.min(width, height); if (cellSize === 0) return [minX, minY]; let h = cellSize / 2; const queue = []; for (let x = minX; x < maxX; x += cellSize) for (let y = minY; y < maxY; y += cellSize) queue.push(_polyCell(x + h, y + h, h, polygon)); let best = _centroidCell(polygon); const bboxCell = _polyCell(minX + width / 2, minY + height / 2, 0, polygon); if (bboxCell.d > best.d) best = bboxCell; let guard = 0; while (queue.length && guard++ < 20000) { let bi = 0; for (let i = 1; i < queue.length; i++) if (queue[i].max > queue[bi].max) bi = i; const cell = queue.splice(bi, 1)[0]; if (cell.d > best.d) best = cell; if (cell.max - best.d <= precision) continue; h = cell.h / 2; queue.push(_polyCell(cell.x - h, cell.y - h, h, polygon)); queue.push(_polyCell(cell.x + h, cell.y - h, h, polygon)); queue.push(_polyCell(cell.x - h, cell.y + h, h, polygon)); queue.push(_polyCell(cell.x + h, cell.y + h, h, polygon)); } return [best.x, best.y]; }
function _largestPolygonRings(geom) { if (!geom) return null; if (geom.type === 'Polygon') return geom.coordinates; if (geom.type === 'MultiPolygon') { let best = null, bestA = -1; for (const poly of geom.coordinates) { const r = poly[0]; if (!r) continue; let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; a = Math.abs(a / 2); if (a > bestA) { bestA = a; best = poly; } } return best; } return null; }
function waterLabelLatLng(feature) { try { const rings = _largestPolygonRings(feature && feature.geometry); if (!rings || !rings[0] || rings[0].length < 4) return null; let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; for (const p of rings[0]) { if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; } const prec = Math.min(maxX - minX, maxY - minY) / 200 || 1e-5; const [lng, lat] = polylabel(rings, prec); if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null; return { lat, lng }; } catch (e) { return null; } }

function pir(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1]; if (((yi > pt[1]) !== (yj > pt[1])) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
function insideGeom(pt, geom) { const rings = geom.type === 'Polygon' ? geom.coordinates : geom.coordinates.flat(); return rings.some((r) => pir(pt, r)); }

const town = townships.features.find((f) => getName(f) === '汤沟镇');
const townFeat = { type: 'Feature', properties: {}, geometry: town.geometry };
console.log('汤沟镇 found:', !!town);

for (const f of villages.features) {
  if (getName(f) !== '长江') continue;
  let clipped;
  try { clipped = turf.intersect(turf.featureCollection([f, townFeat])); } catch (e) { clipped = null; }
  if (!clipped) { console.log(`长江 ${getCode(f)}: clip=null (not in 汤沟镇)`); continue; }
  const area = turf.area(clipped);
  if (area < 1000) { console.log(`长江 ${getCode(f)}: clip area<1000 dropped`); continue; }
  const merged = { ...clipped, properties: { ...f.properties, clippedToTown: true } };
  const anchor = waterLabelLatLng(merged);
  const inside = anchor ? insideGeom([anchor.lng, anchor.lat], merged.geometry) : false;
  console.log(`长江 ${getCode(f)}: clip OK area=${(area / 1e6).toFixed(2)}km2 type=${merged.geometry.type} anchor=${anchor ? '[' + anchor.lng.toFixed(5) + ',' + anchor.lat.toFixed(5) + ']' : 'NULL'} insideClipped=${inside}`);
}
