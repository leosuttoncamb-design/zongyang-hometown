// Inspect water-surface admin units in the village geojson:
// for each, report code, point count, bbox center, centroid, and whether the
// bbox center (what Leaflet direction:'center' uses for the label) lands INSIDE
// the polygon. Also locate 长沙村 for proximity to the mislabeled 长江.
const fs = require('fs');
const path = require('path');
const turf = require('@turf/turf');

const gj = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'zongyang_villages.geojson'), 'utf8'));

function isWaterSurfaceName(name) {
  const n = String(name || '').trim();
  if (!n) return false;
  if (/(村|社区|居委会|居委|镇|乡)$/.test(n)) return false;
  return /(湖|江|水库)$/.test(n);
}
const getName = (f) => (f.properties && (f.properties.name || f.properties.NAME)) || '';
const getCode = (f) => (f.properties && (f.properties.cun_code || f.properties.code)) || '';

// flatten polygon/multipolygon outer rings into arrays of [lng,lat]
function outerRings(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') return [geom.coordinates[0]];
  if (geom.type === 'MultiPolygon') return geom.coordinates.map((p) => p[0]);
  return [];
}
function bbox(rings) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of rings) for (const [x, y] of r) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}
function centroid(rings) {
  // area-weighted centroid of largest ring
  let big = rings[0], bestA = -1;
  for (const r of rings) {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a = Math.abs(a / 2);
    if (a > bestA) { bestA = a; big = r; }
  }
  let cx = 0, cy = 0, A = 0;
  for (let i = 0, j = big.length - 1; i < big.length; j = i++) {
    const f = big[j][0] * big[i][1] - big[i][0] * big[j][1];
    A += f; cx += (big[j][0] + big[i][0]) * f; cy += (big[j][1] + big[i][1]) * f;
  }
  A *= 0.5;
  if (Math.abs(A) < 1e-12) return [big[0][0], big[0][1]];
  return [cx / (6 * A), cy / (6 * A)];
}
function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    const hit = (yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}
function pointInAny(pt, rings) { return rings.some((r) => pointInRing(pt, r)); }

const waters = [];
let changsha = null;
for (const f of gj.features) {
  const nm = getName(f);
  if (nm === '长沙村') changsha = f;
  if (!isWaterSurfaceName(nm)) continue;
  const rings = outerRings(f.geometry);
  const bb = bbox(rings);
  const ce = centroid(rings);
  const pts = rings.reduce((s, r) => s + r.length, 0);
  waters.push({
    name: nm, code: getCode(f), pts,
    bboxCenter: [bb.cx.toFixed(5), bb.cy.toFixed(5)],
    bboxCenterInside: pointInAny([bb.cx, bb.cy], rings),
    centroid: [ce[0].toFixed(5), ce[1].toFixed(5)],
    centroidInside: pointInAny(ce, rings),
    spanKm: (((bb.maxX - bb.minX) * 92) ).toFixed(1) + 'x' + (((bb.maxY - bb.minY) * 111)).toFixed(1),
  });
}

// ---- polylabel (pole of inaccessibility), Mapbox algorithm, self-contained ----
function getSegDistSq(px, py, a, b) {
  let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = px - x; dy = py - y;
  return dx * dx + dy * dy;
}
function pointToPolyDist(x, y, polygon) {
  let inside = false, minSq = Infinity;
  for (const ring of polygon) {
    for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      minSq = Math.min(minSq, getSegDistSq(x, y, a, b));
    }
  }
  return (inside ? 1 : -1) * Math.sqrt(minSq);
}
function makeCell(x, y, h, polygon) {
  const d = pointToPolyDist(x, y, polygon);
  return { x, y, h, d, max: d + h * Math.SQRT2 };
}
function centroidCell(polygon) {
  let area = 0, x = 0, y = 0; const pts = polygon[0];
  for (let i = 0, len = pts.length, j = len - 1; i < len; j = i++) {
    const a = pts[i], b = pts[j], f = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * f; y += (a[1] + b[1]) * f; area += f * 3;
  }
  return area === 0 ? makeCell(pts[0][0], pts[0][1], 0, polygon) : makeCell(x / area, y / area, 0, polygon);
}
function polylabel(polygon, precision) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of polygon[0]) {
    if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1];
  }
  const width = maxX - minX, height = maxY - minY, cellSize = Math.min(width, height);
  if (cellSize === 0) return [minX, minY];
  let h = cellSize / 2;
  const queue = [];
  for (let x = minX; x < maxX; x += cellSize) for (let y = minY; y < maxY; y += cellSize) queue.push(makeCell(x + h, y + h, h, polygon));
  let best = centroidCell(polygon);
  const bboxCell = makeCell(minX + width / 2, minY + height / 2, 0, polygon);
  if (bboxCell.d > best.d) best = bboxCell;
  while (queue.length) {
    let bi = 0; for (let i = 1; i < queue.length; i++) if (queue[i].max > queue[bi].max) bi = i;
    const cell = queue.splice(bi, 1)[0];
    if (cell.d > best.d) best = cell;
    if (cell.max - best.d <= precision) continue;
    h = cell.h / 2;
    queue.push(makeCell(cell.x - h, cell.y - h, h, polygon));
    queue.push(makeCell(cell.x + h, cell.y - h, h, polygon));
    queue.push(makeCell(cell.x - h, cell.y + h, h, polygon));
    queue.push(makeCell(cell.x + h, cell.y + h, h, polygon));
  }
  return [best.x, best.y];
}

console.log('=== WATER-SURFACE FEATURES (' + waters.length + ') ===');
let pofFails = 0, plFails = 0;
for (const f of gj.features) {
  const nm = getName(f);
  if (!isWaterSurfaceName(nm)) continue;
  const rings = outerRings(f.geometry);
  const bb = bbox(rings);
  const ce = centroid(rings);
  let pof = null, pofInside = false;
  try {
    const p = turf.pointOnFeature(f);
    pof = p.geometry.coordinates;
    pofInside = pointInAny(pof, rings);
  } catch (e) { pof = ['ERR', e.message]; }
  if (!pofInside) pofFails++;
  const pl = polylabel(rings, Math.min(bb.maxX - bb.minX, bb.maxY - bb.minY) / 200);
  const plInside = pointInAny(pl, rings);
  if (!plInside) plFails++;
  console.log(`${nm.padEnd(5)} code=${getCode(f)} bboxC.inside=${pointInAny([bb.cx, bb.cy], rings)} pof.inside=${pofInside} | polylabel=[${pl[0].toFixed(5)},${pl[1].toFixed(5)}] inside=${plInside}`);
}
console.log(`\n>>> turf.pointOnFeature outside count: ${pofFails}/14`);
console.log(`>>> polylabel outside count: ${plFails}/14 (want 0)`);

if (changsha) {
  const rings = outerRings(changsha.geometry);
  const bb = bbox(rings);
  console.log('\n=== 长沙村 ===');
  console.log(`code=${getCode(changsha)} bboxCenter=[${bb.cx.toFixed(5)}, ${bb.cy.toFixed(5)}] bbox=[${bb.minX.toFixed(4)},${bb.minY.toFixed(4)} .. ${bb.maxX.toFixed(4)},${bb.maxY.toFixed(4)}]`);
  // which 长江 features' bbox-center lands inside 长沙村?
  for (const f of gj.features) {
    if (getName(f) !== '长江') continue;
    const wr = outerRings(f.geometry);
    const wb = bbox(wr);
    const onChangsha = pointInAny([wb.cx, wb.cy], rings);
    console.log(`  长江 code=${getCode(f)} bboxCenter=[${wb.cx.toFixed(5)},${wb.cy.toFixed(5)}] landsOn长沙村=${onChangsha}`);
  }
}
