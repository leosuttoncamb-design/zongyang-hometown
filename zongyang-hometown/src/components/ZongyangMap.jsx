import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap, Polyline, Marker, Popup, Tooltip as LTooltip, ZoomControl } from 'react-leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import L from 'leaflet';
import * as turf from '@turf/turf';
import Modal from './Modal';
import Icon from './Icon';
import { towns, oldEastThreeTowns, getTownById, getOldTownsWithCoords } from '../data/townData';
import { groupRelicsByTown, getRelicsByTown, RELIC_LEVELS, RELIC_STATS } from '../data/relicsData';
import { collectDeviceInfo } from '../utils/deviceInfo';
import VILLAGE_INFO from '../data/villageInfo';

/* ── 乡镇名 → townData id 映射 ─────────── */
function buildNameMap() {
  const m = {};
  towns.forEach(t => { m[t.name] = t.id; });
  oldEastThreeTowns.forEach(t => { m[t.name] = t.id; });
  return m;
}
const NAME_TO_ID = buildNameMap();

/* ── 自定义图标（测距用） ─────────── */
const userIcon = L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;background:#3b82f6;border:3px solid white;border-radius:50%;box-shadow:0 0 5px rgba(0,0,0,0.5);"></div>`,
  iconSize: [18,18], iconAnchor: [9,9]
});
const townIcon = L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;background:#ef4444;border:3px solid white;border-radius:50%;box-shadow:0 0 5px rgba(0,0,0,0.5);"></div>`,
  iconSize: [18,18], iconAnchor: [9,9]
});

function findIdByGeoName(geoName) {
  if (NAME_TO_ID[geoName]) return NAME_TO_ID[geoName];
  // 模糊匹配：GeoJSON 里的名字可能和 townData 不完全一样
  for (const [name, id] of Object.entries(NAME_TO_ID)) {
    if (geoName.includes(name) || name.includes(geoName)) return id;
  }
  return null;
}

function getFeatureName(feature) {
  const props = feature?.properties || {};
  return props.name || props.NAME || props.Name || props.村名 || props.社区名 || props.village || props.villageName || '';
}

function getFeatureTownName(feature) {
  const props = feature?.properties || {};
  return props.townId || props.town_id || props.townshipId || props.township_id ||
    props.town || props.township || props.parent || props.parentName ||
    props.乡镇 || props.乡镇名 || props.乡镇名称 || props.镇 || props.镇名 || '';
}

// 村名归一化：地图 GeoJSON 写「新华社区/浮渡村」，官方名单写「新华居委会/浮渡村委会」，去掉后缀才能对上
function normalizeVillageName(name) {
  return String(name || '').trim().replace(/(村委会|居委会|社区|村|居)$/u, '');
}

function getVillageCode(feature) {
  const props = feature?.properties || {};
  return String(
    props.cun_code || props.cuncode || props.villageCode || props.code ||
    props.区划码 || props.adcode || ''
  ).trim();
}

// 水面行政单元（白荡湖、长江、菜籽湖、各赛湖等）：名称以 湖/江/水库 结尾且无 村/社区/居委会 等聚落后缀。
// 这些"村"其实是水域，应按水体渲染，避免水面被切成多块彩色行政区并重复标注。
function isWaterSurfaceName(name) {
  const n = String(name || '').trim();
  if (!n) return false;
  if (/(村|社区|居委会|居委|镇|乡)$/.test(n)) return false;
  return /(湖|江|水库)$/.test(n);
}

// ── 水面标签锚点：polylabel(极点/最大内切圆心)，保证标签落在水面内部 ──
// Leaflet 的 direction:'center' 取外接矩形中心，对弯曲的江/月牙湖会漂到岸上陆地
// （例如"长江"标到了长沙村的绿地上）。改用 polylabel 取多边形内部最深点放置标签。
function _segDistSq(px, py, a, b) {
  let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = px - x; dy = py - y;
  return dx * dx + dy * dy;
}
function _pointToPolyDist(x, y, polygon) {
  let inside = false, minSq = Infinity;
  for (const ring of polygon) {
    for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      minSq = Math.min(minSq, _segDistSq(x, y, a, b));
    }
  }
  return (inside ? 1 : -1) * Math.sqrt(minSq);
}
function _polyCell(x, y, h, polygon) {
  const d = _pointToPolyDist(x, y, polygon);
  return { x, y, h, d, max: d + h * Math.SQRT2 };
}
function _centroidCell(polygon) {
  let area = 0, x = 0, y = 0; const pts = polygon[0];
  for (let i = 0, len = pts.length, j = len - 1; i < len; j = i++) {
    const a = pts[i], b = pts[j], f = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * f; y += (a[1] + b[1]) * f; area += f * 3;
  }
  return area === 0 ? _polyCell(pts[0][0], pts[0][1], 0, polygon) : _polyCell(x / area, y / area, 0, polygon);
}
// polygon = [outerRing, ...holes]，每个 ring 为 [lng,lat][]；返回内部最深点 [lng,lat]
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
  for (let x = minX; x < maxX; x += cellSize) for (let y = minY; y < maxY; y += cellSize) queue.push(_polyCell(x + h, y + h, h, polygon));
  let best = _centroidCell(polygon);
  const bboxCell = _polyCell(minX + width / 2, minY + height / 2, 0, polygon);
  if (bboxCell.d > best.d) best = bboxCell;
  let guard = 0;
  while (queue.length && guard++ < 20000) {
    let bi = 0; for (let i = 1; i < queue.length; i++) if (queue[i].max > queue[bi].max) bi = i;
    const cell = queue.splice(bi, 1)[0];
    if (cell.d > best.d) best = cell;
    if (cell.max - best.d <= precision) continue;
    h = cell.h / 2;
    queue.push(_polyCell(cell.x - h, cell.y - h, h, polygon));
    queue.push(_polyCell(cell.x + h, cell.y - h, h, polygon));
    queue.push(_polyCell(cell.x - h, cell.y + h, h, polygon));
    queue.push(_polyCell(cell.x + h, cell.y + h, h, polygon));
  }
  return [best.x, best.y];
}
// 从 Polygon/MultiPolygon 取面积最大子多边形的 ring 列表
function _largestPolygonRings(geom) {
  if (!geom) return null;
  if (geom.type === 'Polygon') return geom.coordinates;
  if (geom.type === 'MultiPolygon') {
    let best = null, bestA = -1;
    for (const poly of geom.coordinates) {
      const r = poly[0]; if (!r) continue; let a = 0;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
      a = Math.abs(a / 2);
      if (a > bestA) { bestA = a; best = poly; }
    }
    return best;
  }
  return null;
}
// 返回水面要素的标签 L.latLng（内部最深点）；失败回退 null（沿用默认中心）
function waterLabelLatLng(feature) {
  try {
    const rings = _largestPolygonRings(feature?.geometry);
    if (!rings || !rings[0] || rings[0].length < 4) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of rings[0]) { if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; }
    const prec = Math.min(maxX - minX, maxY - minY) / 200 || 1e-5;
    const [lng, lat] = polylabel(rings, prec);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return L.latLng(lat, lng);
  } catch (e) { return null; }
}

function isFeatureInsideTown(feature, townFeature) {
  if (!feature || !townFeature) return false;
  try {
    const marker = turf.pointOnFeature(feature);
    return Boolean(marker && turf.booleanPointInPolygon(marker, townFeature));
  } catch {
    return false;
  }
}

function clipVillageFeatureToTown(feature, townFeature) {
  if (!feature || !townFeature) return null;
  try {
    const clipped = turf.intersect(turf.featureCollection([feature, townFeature]));
    if (!clipped || turf.area(clipped) < 1000) return null;
    return {
      ...clipped,
      properties: {
        ...(feature.properties || {}),
        ...(clipped.properties || {}),
        clippedToTown: true,
      },
    };
  } catch {
    return null;
  }
}

const GCJ_A = 6378245.0;
const GCJ_EE = 0.006693421622965943;

function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(lng, lat) {
  let ret = -100.0 + 2.0 * lng + 3.0 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
  ret += (20.0 * Math.sin(6.0 * lng * Math.PI) + 20.0 * Math.sin(2.0 * lng * Math.PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(lat * Math.PI) + 40.0 * Math.sin(lat / 3.0 * Math.PI)) * 2.0 / 3.0;
  ret += (160.0 * Math.sin(lat / 12.0 * Math.PI) + 320 * Math.sin(lat * Math.PI / 30.0)) * 2.0 / 3.0;
  return ret;
}

function transformLng(lng, lat) {
  let ret = 300.0 + lng + 2.0 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
  ret += (20.0 * Math.sin(6.0 * lng * Math.PI) + 20.0 * Math.sin(2.0 * lng * Math.PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(lng * Math.PI) + 40.0 * Math.sin(lng / 3.0 * Math.PI)) * 2.0 / 3.0;
  ret += (150.0 * Math.sin(lng / 12.0 * Math.PI) + 300.0 * Math.sin(lng / 30.0 * Math.PI)) * 2.0 / 3.0;
  return ret;
}

function wgs84ToGcj02Coord(coord) {
  const [lng, lat, ...rest] = coord;
  if (outOfChina(lng, lat)) return coord;
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = lat / 180.0 * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - GCJ_EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / ((GCJ_A * (1 - GCJ_EE)) / (magic * sqrtMagic) * Math.PI);
  dLng = (dLng * 180.0) / (GCJ_A / sqrtMagic * Math.cos(radLat) * Math.PI);
  return [lng + dLng, lat + dLat, ...rest];
}

function transformCoordTree(coords) {
  if (!Array.isArray(coords)) return coords;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    return wgs84ToGcj02Coord(coords);
  }
  return coords.map(transformCoordTree);
}

function transformGeoJsonToGcj02(data) {
  if (!data) return data;
  const transformGeometry = (geometry) => {
    if (!geometry?.coordinates) return geometry;
    return { ...geometry, coordinates: transformCoordTree(geometry.coordinates) };
  };
  if (data.type === 'FeatureCollection') {
    return {
      ...data,
      features: (data.features || []).map((feature) => ({
        ...feature,
        geometry: transformGeometry(feature.geometry),
        properties: { ...(feature.properties || {}), coordSystem: 'gcj02' },
      })),
    };
  }
  if (data.type === 'Feature') {
    return {
      ...data,
      geometry: transformGeometry(data.geometry),
      properties: { ...(data.properties || {}), coordSystem: 'gcj02' },
    };
  }
  return data;
}

/* ── 文物古迹图层 ─────────────────────────
 * 文保名录只记录"所在乡镇"，不含精确坐标，因此按乡镇聚合，
 * 标记点落在乡镇中心（已转换为 GCJ-02 以对齐高德底图），并非文物本体位置。
 */
const RELIC_GROUPS = (() => {
  const grouped = groupRelicsByTown();
  const all = [...towns, ...oldEastThreeTowns];
  return Object.entries(grouped)
    .map(([townId, entry]) => {
      const town = all.find((t) => t.id === townId);
      if (!town || town.lat == null || town.lng == null) return null;
      const [lng, lat] = wgs84ToGcj02Coord([town.lng, town.lat]);
      return { townId, townName: town.name, position: [lat, lng], ...entry };
    })
    .filter(Boolean);
})();

function makeRelicIcon(count, level) {
  const color = RELIC_LEVELS[level]?.color || '#4b5563';
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;
      border-radius:50%;background:${color};color:#fff;font-size:13px;font-weight:700;
      border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);">${count}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function getVillageNames(town, officialVillages = []) {
  const officialNames = officialVillages
    .map((v) => v?.displayName || v?.name || v)
    .filter(Boolean);
  if (officialNames.length >= 3) return [...new Set(officialNames)];

  const text = [
    town?.villages,
    town?.deepInfo?.villages,
  ].filter(Boolean).join(' ');

  const matches = Array.from(text.matchAll(/[\p{Script=Han}𠙶]{1,12}(?:村|社区|居委会)/gu))
    .map((match) => match[0])
    .filter((name) => !/^下辖/.test(name));
  const unique = [...new Set(matches)].slice(0, 28);
  if (unique.length >= 3) return unique;

  return unique;
}

function makeSeededRandom(seedText) {
  let seed = 2166136261;
  for (const char of String(seedText || 'zongyang')) {
    seed ^= char.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed += 0x6D2B79F5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function generateVillagePartitions(town, townFeature, officialVillages = []) {
  if (!town || !townFeature) return null;
  const names = getVillageNames(town, officialVillages);
  if (!names.length) return null;

  try {
    const bbox = turf.bbox(townFeature);
    const [minLng, minLat, maxLng, maxLat] = bbox;
    const lngSpan = Math.max(maxLng - minLng, 0.0001);
    const latSpan = Math.max(maxLat - minLat, 0.0001);
    const random = makeSeededRandom(town.id);
    const points = [];
    const maxAttempts = names.length * 80;

    for (let attempt = 0; points.length < names.length && attempt < maxAttempts; attempt += 1) {
      const lng = minLng + (0.08 + random() * 0.84) * lngSpan;
      const lat = minLat + (0.08 + random() * 0.84) * latSpan;
      const point = turf.point([lng, lat], { name: names[points.length], townId: town.id });
      if (turf.booleanPointInPolygon(point, townFeature)) points.push(point);
    }

    if (points.length < Math.min(3, names.length)) return null;

    const diagram = turf.voronoi(turf.featureCollection(points), {
      bbox: [minLng, minLat, maxLng, maxLat],
    });
    if (!diagram?.features?.length) return null;

    const features = diagram.features
      .map((feature, index) => {
        if (!feature) return null;
        try {
          const clipped = turf.intersect(turf.featureCollection([feature, townFeature]));
          if (!clipped || turf.area(clipped) < 1000) return null;
          clipped.properties = {
            ...feature.properties,
            name: feature.properties?.name || names[index] || `村域${index + 1}`,
            townId: town.id,
            generated: true,
          };
          return clipped;
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    return features.length ? {
      type: 'FeatureCollection',
      properties: { generated: true, townId: town.id },
      features,
    } : null;
  } catch {
    return null;
  }
}

function filterVillageBounds(villageBounds, townId, townName, officialVillages = [], officialTownInfo = null, townFeature = null) {
  if (!villageBounds?.features?.length || !townId) return null;
  const normalizedTownName = String(townName || '').replace(/[乡镇]$/u, '');
  const officialCodes = new Set(
    officialVillages
      .map((v) => String(v?.code || v?.cun_code || v?.cuncode || '').trim())
      .filter(Boolean)
  );
  const streetCode = String(
    officialTownInfo?.streetCode ||
    officialVillages?.[0]?.code?.slice(0, 9) ||
    ''
  ).trim();

  const features = villageBounds.features.map((feature) => {
    const props = feature?.properties || {};
    const code = getVillageCode(feature);
    const isOfficialVillage = Boolean(code && officialCodes.has(code));
    if (townFeature) {
      if (!isOfficialVillage && !isFeatureInsideTown(feature, townFeature)) return null;
      return clipVillageFeatureToTown(feature, townFeature);
    }
    if (code && officialCodes.has(code)) return feature;
    if (code && streetCode && code.startsWith(streetCode)) return feature;
    if (props.townId === townId || props.town_id === townId || props.parentId === townId) return feature;
    const featureTown = String(getFeatureTownName(feature) || '');
    if (!featureTown) return null;
    const featureTownId = findIdByGeoName(featureTown);
    if (featureTownId === townId) return feature;
    return normalizedTownName && featureTown.includes(normalizedTownName) ? feature : null;
  }).filter(Boolean);
  return features.length ? { type: 'FeatureCollection', features } : null;
}

/* ── 飞行到 GeoJSON Feature 边界 ─────────── */
function FlyToBounds({ feature, trigger }) {
  const map = useMap();
  useEffect(() => {
    if (!feature) return;
    try {
      // 延迟 300ms 等待右侧侧边栏动画展开完成
      const timer = setTimeout(() => {
        map.invalidateSize({ animate: true }); // 更新地图尺寸
        const layer = L.geoJSON(feature);
        const bounds = layer.getBounds();
        if (bounds.isValid()) {
          // 手机窄屏：大 padding 会把乡镇挤成中间一小块，村名糊成一团；小屏收紧 padding 并允许多放大一级
          const narrow = typeof window !== 'undefined' && window.innerWidth < 1024;
          map.flyToBounds(bounds, {
            padding: narrow ? [18, 18] : [80, 80],
            duration: 0.8,
            maxZoom: narrow ? 14 : 13,
          });
        }
      }, 300);
      return () => clearTimeout(timer);
    } catch (e) { /* skip */ }
  }, [feature, trigger, map]);
  return null;
}

/* ── 飞行到单个村（点村名名单时） ─────────── */
function FlyToVillage({ feature }) {
  const map = useMap();
  useEffect(() => {
    if (!feature) return;
    try {
      const bounds = L.geoJSON(feature).getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [28, 28], duration: 0.7, maxZoom: 15 });
      }
    } catch (e) { /* skip */ }
  }, [feature, map]);
  return null;
}

/* ── 容器高度变化后刷新 Leaflet 尺寸（手机端选中乡镇时地图会变高） ── */
function InvalidateSize({ trigger }) {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => {
      try { map.invalidateSize({ animate: false }); } catch (e) { /* skip */ }
    }, 340);
    return () => clearTimeout(timer);
  }, [trigger, map]);
  return null;
}

/* ── 初始适配 ────────────────────────────── */
function FitBounds({ geojson, extraPoints, resetKey }) {
  const map = useMap();
  const fittedKey = useRef(null);
  useEffect(() => {
    if (!geojson || fittedKey.current === resetKey) return;
    const first = fittedKey.current === null;
    fittedKey.current = resetKey;
    const run = () => {
      try {
        // 关掉乡镇详情时容器高度刚变过，先让 Leaflet 重新量一次
        if (!first) map.invalidateSize({ animate: false });
        const bounds = L.geoJSON(geojson).getBounds();
        if (extraPoints) {
          extraPoints.forEach(p => { if (p.lat && p.lng) bounds.extend([p.lat, p.lng]); });
        }
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [10, 10] });
      } catch (e) { /* skip */ }
    };
    if (first) { run(); return undefined; }
    const timer = setTimeout(run, 380);
    return () => clearTimeout(timer);
  }, [geojson, extraPoints, map, resetKey]);
  return null;
}

/* ── 测距直线渲染与适配 ──────────────────── */
function DistanceLine({ userLoc, townLoc, distanceKm, userCity }) {
  const map = useMap();
  useEffect(() => {
    if (userLoc && townLoc) {
      const bounds = L.latLngBounds([userLoc, townLoc]);
      const timer = setTimeout(() => {
        map.invalidateSize({ animate: true });
        map.flyToBounds(bounds, { padding: [80, 80], duration: 1.2, maxZoom: 10 });
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [userLoc, townLoc, map]);

  if (!userLoc || !townLoc) return null;

  // 计算中点坐标用于显示距离标签
  const midLat = (userLoc[0] + townLoc[0]) / 2;
  const midLng = (userLoc[1] + townLoc[1]) / 2;

  const distIcon = L.divIcon({
    className: '',
    html: `<div style="background:white; border:2px solid #c9a227; color:#a68520; padding:2px 8px; border-radius:12px; font-weight:bold; font-size:11px; white-space:nowrap; transform:translate(-50%, -50%); box-shadow:0 2px 4px rgba(0,0,0,0.2);">${distanceKm} km</div>`,
    iconSize: [0, 0]
  });

  return (
    <>
      <Polyline positions={[userLoc, townLoc]} color="#c9a227" weight={3} dashArray="6 6" />
      <Marker position={[midLat, midLng]} icon={distIcon} zIndexOffset={1000} interactive={false} />
      <Marker position={userLoc} icon={userIcon}>
        <LTooltip permanent direction="bottom" className="font-heading font-semibold text-xs border-none shadow-sm">{userCity || '您的位置'}</LTooltip>
      </Marker>
      <Marker position={townLoc} icon={townIcon}>
        <LTooltip permanent direction="top" className="font-heading font-semibold text-xs border-none shadow-sm">镇政府</LTooltip>
      </Marker>
    </>
  );
}

/* ── 详情区块 ────────────────────────────── */
function Section({ icon, title, text }) {
  if (!text || text === '资料暂缺') return null;
  return (
    <div className="bg-white rounded-xl p-3 shadow-sm border border-jade/10">
      <h4 className="font-heading text-sm font-semibold text-jade-dark flex items-center gap-1.5 mb-1.5">
        <Icon name={icon} className="h-4 w-4" /> {title}
      </h4>
      <p className="text-xs text-ink leading-relaxed whitespace-pre-wrap">{text}</p>
    </div>
  );
}


/* ══════════════════════════════════════════
   ZongyangMap 主组件
   ══════════════════════════════════════════ */
export default function ZongyangMap({ onSelectTown, selectedTown }) {
  const [boundary, setBoundary] = useState(null);
  const [townshipBounds, setTownshipBounds] = useState(null);
  const [villageBounds, setVillageBounds] = useState(null);
  const [villageNameGroups, setVillageNameGroups] = useState(null);
  const [formerBounds, setFormerBounds] = useState(null);
  const [waterGeo, setWaterGeo] = useState(null);
  const [showBoundaries, setShowBoundaries] = useState(true);
  const [showFormer, setShowFormer] = useState(true); // 默认显示原东三镇（老洲/陈瑶湖/周潭，2018年划出）
  const [showRelics, setShowRelics] = useState(false); // 文物古迹图层
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedDeepTown, setSelectedDeepTown] = useState(null); // 深度阅读模式的选中镇
  const [selectedVillage, setSelectedVillage] = useState(null); // 选中的村庄
  const selectedVillageLayerRef = useRef(null); // 当前选中村庄的 Leaflet layer
  const villageLayersRef = useRef(new Map());  // 归一化村名 → { layer, feature, name }，供名单点击定位
  const [villageFocus, setVillageFocus] = useState(null); // 名单点击后要飞过去的村 feature
  const [townFitTick, setTownFitTick] = useState(0);      // 递增以让地图重新框住整个乡镇
  const [countyFitTick, setCountyFitTick] = useState(0);  // 递增以让地图退回全县视野
  const mapWrapRef = useRef(null);      // 手机端：点村名名单时把地图滚回视野
  const villageCardRef = useRef(null);  // 手机端：点地图村块时把村情卡片滚进视野

  // 换乡镇就丢掉旧的村图层登记。必须在渲染期做：写成 effect 会晚于子图层挂载，反而把新登记清空
  const registeredTownRef = useRef(null);
  if (registeredTownRef.current !== selectedTown) {
    registeredTownRef.current = selectedTown;
    villageLayersRef.current = new Map();
  }

  const [isMobileView, setIsMobileView] = useState(typeof window !== 'undefined' && window.innerWidth < 1024);
  useEffect(() => {
    const handler = () => setIsMobileView(window.innerWidth < 1024);
    window.addEventListener('resize', handler, { passive: true });
    return () => window.removeEventListener('resize', handler);
  }, []);

  // 测距状态
  const [userLoc, setUserLoc] = useState(null);
  const [userCity, setUserCity] = useState(''); 
  const [measuringTown, setMeasuringTown] = useState(null);
  const [distanceKm, setDistanceKm] = useState(0);
  const [isLocating, setIsLocating] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [showManual, setShowManual] = useState(false);

  // 带 sessionStorage 缓存的 GeoJSON 加载工具（缓存已转换的坐标，避免重复计算）
  const loadGeoJsonCached = useCallback((url, cacheKey, transform = true) => {
    return new Promise((resolve) => {
      try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) { resolve(JSON.parse(cached)); return; }
      } catch {}
      fetch(url)
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (!d) { resolve(null); return; }
          const result = transform ? transformGeoJsonToGcj02(d) : d;
          try { sessionStorage.setItem(cacheKey, JSON.stringify(result)); } catch {}
          resolve(result);
        })
        .catch(() => resolve(null));
    });
  }, []);

  // 加载县界
  useEffect(() => {
    loadGeoJsonCached('/data/zongyang_boundary.geojson', 'zy_boundary_v2')
      .then(d => d && setBoundary(d));
  }, [loadGeoJsonCached]);

  // 加载乡镇边界
  useEffect(() => {
    loadGeoJsonCached('/data/zongyang_township_boundaries.geojson', 'zy_township_v2')
      .then(d => { if (d?.features?.length > 0) setTownshipBounds(d); });
  }, [loadGeoJsonCached]);

  // 加载村级边界（优先按需加载：先等乡镇边界）
  useEffect(() => {
    Promise.all([
      loadGeoJsonCached('/data/zongyang_villages.geojson', 'zy_villages_v2'),
      loadGeoJsonCached('/data/zongyang_former_villages.geojson', 'zy_fmr_villages_v2'),
    ]).then(([currentVillages, formerVillages]) => {
      const features = [
        ...(currentVillages?.features || []),
        ...(formerVillages?.features || []),
      ];
      if (features.length > 0) {
        setVillageBounds({
          type: 'FeatureCollection',
          properties: { sources: ['zongyang_villages.geojson', 'zongyang_former_villages.geojson'] },
          features,
        });
      }
    });
  }, [loadGeoJsonCached]);

  // 加载真实村/社区名单
  useEffect(() => {
    loadGeoJsonCached('/data/zongyang_village_names.json', 'zy_village_names_v2', false)
      .then(d => { if (d?.towns) setVillageNameGroups(d.towns); });
  }, [loadGeoJsonCached]);

  // 加载原东三镇边界
  useEffect(() => {
    loadGeoJsonCached('/data/former_east_three_towns.geojson', 'zy_former_bounds_v2')
      .then(d => { if (d?.features?.length > 0) setFormerBounds(d); });
  }, [loadGeoJsonCached]);

  // 加载水体轮廓（白荡湖、长江河岸等 — OSM 真实数据，用于覆盖村级图层的水体碎片区域）
  useEffect(() => {
    loadGeoJsonCached('/data/zongyang_water.geojson', 'zy_water_v1')
      .then(d => { if (d?.features?.length > 0) setWaterGeo(d); });
  }, [loadGeoJsonCached]);


  const selected = useMemo(() => selectedTown ? getTownById(selectedTown) : null, [selectedTown]);
  const selectedRelics = useMemo(() => selectedTown ? getRelicsByTown(selectedTown) : [], [selectedTown]);

  const selectedVillageInfo = useMemo(() => {
    if (!selectedVillage?.name) return null;
    const name = selectedVillage.name;
    if (VILLAGE_INFO[name]) return VILLAGE_INFO[name];
    const stripped = name.replace(/(社区社区|居委会|村委会|社区|村)$/, '');
    return VILLAGE_INFO[stripped] || null;
  }, [selectedVillage]);
  // 合并所有乡镇（含东三镇）到统一列表
  const allTowns = useMemo(() => [...towns, ...oldEastThreeTowns], []);
  const filtered = useMemo(() => allTowns.filter(t => t.name.includes(search)), [search, allTowns]);
  const oldOnMap = getOldTownsWithCoords();

  const selectedOfficialTownInfo = useMemo(
    () => villageNameGroups?.[selectedTown] || null,
    [villageNameGroups, selectedTown]
  );
  const selectedOfficialVillages = useMemo(
    () => selectedOfficialTownInfo?.villages || [],
    [selectedOfficialTownInfo]
  );

  // 找到选中乡镇对应的 GeoJSON feature（用于飞行定位）
  const selectedFeature = useMemo(() => {
    if (!selectedTown) return null;
    const town = getTownById(selectedTown);
    if (!town) return null;
    // 在乡镇边界中找
    if (townshipBounds) {
      const f = townshipBounds.features.find(feat =>
        findIdByGeoName(feat.properties.name) === selectedTown
      );
      if (f) return f;
    }
    // 在原东三镇边界中找
    if (formerBounds) {
      const f = formerBounds.features.find(feat =>
        findIdByGeoName(feat.properties.name) === selectedTown
      );
      if (f) return f;
    }
    return null;
  }, [selectedTown, townshipBounds, formerBounds]);

  const selectedVillageBounds = useMemo(() => {
    if (!selectedTown || !selected) return null;
    const realVillageBounds = filterVillageBounds(
      villageBounds,
      selectedTown,
      selected.name,
      selectedOfficialVillages,
      selectedOfficialTownInfo,
      selectedFeature
    );
    if (realVillageBounds) {
      return { data: realVillageBounds, generated: false };
    }
    return null;
  }, [selectedTown, selected, selectedFeature, villageBounds, selectedOfficialVillages, selectedOfficialTownInfo]);

  // 工具方法：上报数据到后台
  const reportLocation = useCallback(async (lat, lng, city, distance) => {
    try {
      const deviceInfo = await collectDeviceInfo();
      await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'measure',
          lat,
          lng,
          city,
          targetTown: selected?.name,
          distance,
          ...deviceInfo,
          referrer: document.referrer || null,
        })
      });
      return;

      await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'measure', lat, lng, city, targetTown: selected?.name, distance,
          screenWidth: window.screen?.width || null,
          screenHeight: window.screen?.height || null,
          screenColorDepth: window.screen?.colorDepth || null,
          language: navigator.language || null,
          platform: navigator.userAgentData?.platform || navigator.platform || null,
          cookieEnabled: navigator.cookieEnabled ?? null,
          doNotTrack: navigator.doNotTrack || null,
          connectionType: navigator.connection?.type || navigator.connection?.effectiveType || null,
          deviceMemory: navigator.deviceMemory || null,
          hardwareConcurrency: navigator.hardwareConcurrency || null,
          touchPoints: navigator.maxTouchPoints ?? null,
          referrer: document.referrer || null,
        })
      });
    } catch (e) {}
  }, [selected]);

  // 当选择不同乡镇时，重置测距状态，让地图能重新自动飞行到新乡镇
  useEffect(() => {
    if (measuringTown && selectedTown !== measuringTown) {
      setMeasuringTown(null);
    }
  }, [selectedTown, measuringTown]);

  // 切换乡镇时重置选中的村庄
  useEffect(() => {
    setSelectedVillage(null);
    selectedVillageLayerRef.current = null;
    setVillageFocus(null);
  }, [selectedTown]);

  // 县界兜底样式
  const boundaryStyle = { color: '#1b4332', weight: 3.5, fillColor: 'transparent', fillOpacity: 0, dashArray: null };
  const selectedTownOutlineStyle = {
    color: '#0f3f2f',
    weight: 4.2,
    opacity: 0.96,
    fillColor: 'transparent',
    fillOpacity: 0,
    dashArray: null,
  };

  // 乡镇边界样式（根据是否选中变化；OSM中废弃/改名的乡镇淡化显示）
  const getTownshipStyle = useCallback((feature) => {
    const fId = findIdByGeoName(feature.properties?.name || '');
    if (!fId) {
      // OSM 旧名称（金社镇、白柳镇、雨坛镇等已废弃）：仅画轮廓线，不填色
      return { color: '#2d6a4f', weight: 0.6, fillColor: 'transparent', fillOpacity: 0, opacity: 0.25 };
    }
    const isSelected = fId === selectedTown;
    if (isSelected) {
      return { color: '#1b4332', weight: 3, fillColor: '#52b788', fillOpacity: 0.25 };
    }
    return { color: '#2d6a4f', weight: 1.5, fillColor: '#52b788', fillOpacity: 0.06 };
  }, [selectedTown]);

  // 原东三镇边界样式（金色风格）
  const getFormerStyle = useCallback((feature) => {
    const fId = findIdByGeoName(feature.properties?.name || '');
    const isSelected = fId && fId === selectedTown;
    if (isSelected) {
      return {
        color: '#a68520',
        weight: 3,
        fillColor: '#e6c85e',
        fillOpacity: 0.25,
      };
    }
    return {
      color: '#c9a227',
      weight: 1.5,
      fillColor: '#e6c85e',
      fillOpacity: 0.08,
    };
  }, [selectedTown]);

  // 每个水体名称只保留一个标注（取范围最大的水面要素），避免 白荡湖×3 / 长江×N 重复
  const waterLabelRepCodes = useMemo(() => {
    const feats = selectedVillageBounds?.data?.features || [];
    const byName = new Map();
    for (const f of feats) {
      const nm = getFeatureName(f);
      if (!isWaterSurfaceName(nm)) continue;
      const arr = byName.get(nm) || [];
      arr.push(f);
      byName.set(nm, arr);
    }
    const reps = new Set();
    for (const arr of byName.values()) {
      let best = arr[0], bestScore = -1;
      for (const f of arr) {
        const score = JSON.stringify(f.geometry?.coordinates || 0).length;
        if (score > bestScore) { bestScore = score; best = f; }
      }
      reps.add(getVillageCode(best) || getFeatureName(best));
    }
    return reps;
  }, [selectedVillageBounds]);

  // 村级分区样式：仅在选中某个乡镇后渲染
  const getVillageStyle = useCallback((feature) => {
    const palette = ['#d8f3dc', '#c7ead4', '#b7e4c7', '#e9f5db', '#cfe8d6'];
    const name = getFeatureName(feature);
    // 水面单元：按水体渲染——无内部分界线、统一水蓝填充，消除"三角形切块"与绿蓝撞色
    if (isWaterSurfaceName(name)) {
      return { color: '#5BA4D0', weight: 0, opacity: 0, fillColor: '#5BA4D0', fillOpacity: 0.45 };
    }
    let colorIndex = 0;
    for (const char of String(name)) colorIndex += char.charCodeAt(0);
    return {
      color: selectedVillageBounds?.generated ? '#f1cf55' : '#1f7a68',
      weight: selectedVillageBounds?.generated ? 1.4 : 1.15,
      opacity: 0.72,
      fillColor: palette[colorIndex % palette.length],
      fillOpacity: selectedVillageBounds?.generated ? 0.38 : 0.15,
      dashArray: selectedVillageBounds?.generated ? '4 4' : null,
    };
  }, [selectedVillageBounds]);

  // 高亮某个村的图层，并把上一个选中村恢复原样（地图点击与名单点击共用）
  const highlightVillageLayer = useCallback((layer, feature) => {
    if (!layer) return;
    if (selectedVillageLayerRef.current && selectedVillageLayerRef.current !== layer) {
      selectedVillageLayerRef.current.setStyle(
        getVillageStyle(selectedVillageLayerRef.current.feature)
      );
    }
    layer.setStyle({
      color: '#d97706',
      weight: 2.5,
      opacity: 0.95,
      fillColor: '#fef3c7',
      fillOpacity: 0.52,
      dashArray: null,
    });
    if (layer.bringToFront) layer.bringToFront();
    selectedVillageLayerRef.current = layer;
  }, [getVillageStyle]);

  // 点击地图上的乡镇边界 → 选中
  const onEachTownship = useCallback((feature, layer) => {
    const name = feature?.properties?.name || '';
    const id = findIdByGeoName(name);
    // OSM 中废弃/改名的乡镇：不显示标注也不绑定交互
    if (!id) return;
    layer.bindTooltip(name, { permanent: true, direction: 'center', className: 'township-label' });
    layer.on('click', () => onSelectTown(id));
    layer.on('mouseover', () => layer.setStyle({ fillOpacity: 0.18, weight: 2.5 }));
    layer.on('mouseout', () => {
      if (id !== selectedTown) layer.setStyle({ fillOpacity: 0.06, weight: 1.5 });
    });
  }, [onSelectTown, selectedTown]);

  const onEachVillage = useCallback((feature, layer) => {
    const name = getFeatureName(feature) || '村级分区';
    // 水面单元：每个水体只标注一次，且不参与点击/悬停（它是水域，不是可查询的村）
    if (isWaterSurfaceName(name)) {
      const code = getVillageCode(feature) || name;
      if (waterLabelRepCodes.has(code)) {
        // 标签锚点取水面内部最深点（polylabel），避免默认外接矩形中心漂到岸上陆地
        const anchor = waterLabelLatLng(feature);
        if (anchor) {
          layer.getCenter = () => anchor;                                   // permanent tooltip 取 getCenter 定位
          layer.on('add', () => { try { layer.openTooltip(anchor); } catch (e) {} }); // 兜底：显式按锚点重定位
        }
        layer.bindTooltip(name, { permanent: true, direction: 'center', className: 'village-label water-label' });
      }
      return;
    }
    // 登记图层，详情面板里的村名名单靠它定位/高亮
    villageLayersRef.current.set(normalizeVillageName(name), { layer, feature, name });
    layer.bindTooltip(name, {
      permanent: true,
      direction: 'center',
      className: 'village-label',
    });
    layer.on('click', (event) => {
      event.originalEvent?.stopPropagation?.();
      highlightVillageLayer(layer, feature);
      setSelectedVillage({ name, townName: selected?.name, from: 'map' });
    });
    layer.on('mouseover', () => {
      if (selectedVillageLayerRef.current !== layer) {
        layer.setStyle({ fillOpacity: 0.68, weight: 2.4 });
      }
    });
    layer.on('mouseout', () => {
      if (selectedVillageLayerRef.current !== layer) {
        layer.setStyle(getVillageStyle(feature));
      }
    });
  }, [getVillageStyle, highlightVillageLayer, selected, selectedVillageBounds, waterLabelRepCodes]);

  // 村/社区名单：官方名单优先（更全、写法规范），缺失时退回地图上真实存在的村块名
  const villageChips = useMemo(() => {
    const official = selectedOfficialVillages
      .map(v => v?.displayName || v?.name)
      .filter(Boolean);
    if (official.length) return official;
    const feats = selectedVillageBounds?.data?.features || [];
    return [...new Set(feats.map(getFeatureName).filter(n => n && !isWaterSurfaceName(n)))];
  }, [selectedOfficialVillages, selectedVillageBounds]);

  // 哪些村在地图上画得出来（画不出来的名字只展示，不做成可点定位）
  const mappedVillageNames = useMemo(() => {
    const feats = selectedVillageBounds?.data?.features || [];
    return new Set(
      feats.map(f => normalizeVillageName(getFeatureName(f))).filter(Boolean)
    );
  }, [selectedVillageBounds]);

  // 点名单里的村 → 地图飞过去并高亮；手机端把地图滚回视野
  const focusVillage = useCallback((displayName) => {
    const entry = villageLayersRef.current.get(normalizeVillageName(displayName));
    if (entry) {
      highlightVillageLayer(entry.layer, entry.feature);
      setVillageFocus(entry.feature);
      setSelectedVillage({ name: entry.name, townName: selected?.name, from: 'list' });
    } else {
      setSelectedVillage({ name: displayName, townName: selected?.name, from: 'list' });
    }
    if (entry && isMobileView && mapWrapRef.current) {
      const headerH = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')
      ) || 56;
      const top = mapWrapRef.current.getBoundingClientRect().top + window.scrollY - headerH - 8;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, [highlightVillageLayer, selected, isMobileView]);

  // 退出单村视角，重新框住整个乡镇
  const clearVillageFocus = useCallback(() => {
    if (selectedVillageLayerRef.current) {
      selectedVillageLayerRef.current.setStyle(
        getVillageStyle(selectedVillageLayerRef.current.feature)
      );
      selectedVillageLayerRef.current = null;
    }
    setSelectedVillage(null);
    setVillageFocus(null);
    setTownFitTick(t => t + 1);
  }, [getVillageStyle]);

  // 手机端：在地图上点了村块 → 把下面的村情卡片带进视野（从名单点进来的不滚，否则和"滚回地图"打架）
  useEffect(() => {
    if (!isMobileView || selectedVillage?.from !== 'map') return;
    const timer = setTimeout(() => {
      villageCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 140);
    return () => clearTimeout(timer);
  }, [selectedVillage, isMobileView]);

  const onEachFormer = useCallback((feature, layer) => {
    if (feature.properties && feature.properties.name) {
      if (!feature.properties.name.includes('老洲')) {
        layer.bindTooltip(feature.properties.name, {
          permanent: true,
          direction: 'center',
          className: 'former-label',
        });
      }
      layer.on('click', () => {
        const id = findIdByGeoName(feature.properties.name);
        if (id) onSelectTown(id);
      });
      layer.on('mouseover', () => {
        layer.setStyle({ fillOpacity: 0.18, weight: 2.5 });
      });
      layer.on('mouseout', () => {
        const fId = findIdByGeoName(feature.properties.name);
        if (fId !== selectedTown) {
          layer.setStyle({ fillOpacity: 0.06, weight: 1.5 });
        }
      });
    }
  }, [onSelectTown, selectedTown]);

  // 手动输入位置
  const handleManualLocate = useCallback(async () => {
    if (!manualInput.trim() || !selected) return;
    setIsLocating(true);
    
    // 尝试解析经纬度 (如 31.23,121.47)
    const parts = manualInput.split(/,|，/);
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      const lat = parseFloat(parts[0]);
      const lng = parseFloat(parts[1]);
      setUserLoc([lat, lng]);
      setUserCity('您指定的坐标');
      setMeasuringTown(selected.id);
      const dist = L.latLng([lat, lng]).distanceTo([selected.lat, selected.lng]);
      const distStr = (dist / 1000).toFixed(1);
      setDistanceKm(distStr);
      setIsLocating(false);
      setShowManual(false);
      
      // 异步获取地名并上报
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`);
        const data = await res.json();
        const city = data?.address?.city || data?.address?.town || data?.address?.county || data?.address?.state || '该坐标点';
        setUserCity(city);
        reportLocation(lat, lng, city, distStr);
      } catch (e) {
        reportLocation(lat, lng, '该坐标点', distStr);
      }
      return;
    }

    // 否则调用 OSM API 搜索城市名
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(manualInput)}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        setUserLoc([lat, lng]);
        
        // 提取简短名称
        let shortName = manualInput.split(' ')[0].split(',')[0];
        setUserCity(shortName);
        
        setMeasuringTown(selected.id);
        const dist = L.latLng([lat, lng]).distanceTo([selected.lat, selected.lng]);
        const distStr = (dist / 1000).toFixed(1);
        setDistanceKm(distStr);
        setShowManual(false);
        
        reportLocation(lat, lng, shortName, distStr);
      } else {
        alert("找不到该位置，请尝试输入更准确的城市名或直接输入纬度,经度（如: 31.23,121.47）");
      }
    } catch (e) {
      alert("搜索失败，请重试");
    }
    setIsLocating(false);
  }, [manualInput, selected]);

  // 开始测量距离
  const handleMeasure = useCallback(() => {
    if (!selected) return;

    if (userLoc) {
      // 已经有坐标，直接计算
      setMeasuringTown(selected.id);
      const dist = L.latLng(userLoc).distanceTo([selected.lat, selected.lng]);
      const distStr = (dist / 1000).toFixed(1);
      setDistanceKm(distStr);
      reportLocation(userLoc[0], userLoc[1], userCity, distStr);
      return;
    }

    if (!navigator.geolocation) {
      alert('您的浏览器不支持地理定位。');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const loc = [pos.coords.latitude, pos.coords.longitude];
        setUserLoc(loc);
        setMeasuringTown(selected.id);
        const dist = L.latLng(loc).distanceTo([selected.lat, selected.lng]);
        const distStr = (dist / 1000).toFixed(1);
        setDistanceKm(distStr);
        
        // 反向地理编码获取城市名
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${loc[0]}&lon=${loc[1]}&zoom=10&addressdetails=1`);
          const data = await res.json();
          const city = data?.address?.city || data?.address?.town || data?.address?.county || data?.address?.state || '您当前所在区域';
          setUserCity(city);
          reportLocation(loc[0], loc[1], city, distStr);
        } catch (e) {
          setUserCity('您当前位置');
          reportLocation(loc[0], loc[1], '您当前位置', distStr);
        }
        
        setIsLocating(false);
      },
      (err) => {
        alert('无法获取您的位置，请检查浏览器定位权限。');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [selected, userLoc]);

  return (
    <section id="interactive-map" className="py-4 md:py-10 px-4 md:px-6 max-w-7xl mx-auto scroll-mt-20">
      {/* 标签样式 */}
      <style>{`
        .township-label {
          background: rgba(45,106,79,0.85) !important;
          color: #fff !important;
          border: none !important;
          border-radius: 4px !important;
          padding: 2px 6px !important;
          font-size: 11px !important;
          font-weight: 600 !important;
          font-family: 'Noto Sans SC', system-ui, sans-serif !important;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important;
          white-space: nowrap !important;
          pointer-events: none !important;
        }
        .township-label::before { display: none !important; }
        .former-label {
          background: rgba(201,162,39,0.85) !important;
          color: #fff !important;
          border: none !important;
          border-radius: 4px !important;
          padding: 2px 6px !important;
          font-size: 11px !important;
          font-weight: 600 !important;
          font-family: 'Noto Sans SC', system-ui, sans-serif !important;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important;
          white-space: nowrap !important;
          pointer-events: none !important;
        }
        .former-label::before { display: none !important; }
        .village-label {
          background: rgba(255, 250, 230, 0.92) !important;
          color: #174235 !important;
          border: 1px solid rgba(241,207,85,0.65) !important;
          border-radius: 999px !important;
          padding: 2px 7px !important;
          font-size: 10px !important;
          font-weight: 800 !important;
          font-family: 'Noto Sans SC', system-ui, sans-serif !important;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12) !important;
          white-space: nowrap !important;
          pointer-events: none !important;
        }
        .village-label::before { display: none !important; }
        .leaflet-interactive { cursor: pointer !important; }
      `}</style>

      {/* 标题 */}
      <div className="flex flex-col md:flex-row items-center md:items-end justify-center gap-2 md:gap-3 mb-3 md:mb-4 relative">
        <div className="flex items-center gap-2 md:gap-3 flex-wrap justify-center md:justify-start">
          <h2 className="section-title font-heading text-xl md:text-3xl font-bold text-ink mb-0 whitespace-nowrap">
            枞阳县乡镇地图
          </h2>
          {/* 历史版图切换已按需求移除 */}
          {(
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden bg-jade text-cream rounded-full w-8 h-8 flex items-center justify-center shadow-sm active:scale-95 transition-transform flex-shrink-0"
              aria-label="打开乡镇列表"
            >
              <span className="text-sm">☰</span>
            </button>
          )}
        </div>
        {<p className="hidden md:block text-ink-muted text-sm mb-1">点击地图区域或左侧列表探索乡镇详情，选中乡镇后显示真实村/社区名单</p>}
      </div>

      {/* 当前地图区（历史版图模式下隐藏） */}
      {/* 当前地图（历史模式时完全卸载，释放 Leaflet 内存） */}
      {<div className="flex flex-col lg:flex-row gap-4 relative">

        {/* ── 移动端侧栏遮罩 ─────────────── */}
        {sidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 z-[998] bg-black/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── 左侧栏 ───────────────────────────────────────── */}
        <div className={`
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          fixed lg:static top-0 left-0 z-[999] lg:z-auto
          w-72 lg:w-60 h-full lg:h-auto bg-cream lg:bg-transparent
          shadow-2xl lg:shadow-none transition-transform duration-300
          flex flex-col lg:max-h-[620px] overflow-hidden
        `}>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden absolute top-3 right-3 text-ink-muted text-lg">✕</button>

          {/* 搜索 */}
          <div className="p-3 pt-10 lg:pt-3">
            <input
              type="text" placeholder="搜索乡镇..." value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-cream-dark/40 border border-jade/10 text-sm
                         focus:outline-none focus:border-jade/30 placeholder:text-ink-muted/50"
            />
          </div>

          {/* 乡镇分类列表 */}
          <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
            
            {/* 图层开关 */}
            <div className="mb-4 pb-2 border-b border-jade/10 space-y-1">
              <p className="text-xs text-ink-muted px-2 font-semibold mb-2">图层控制</p>
              <label className="flex items-center gap-2 text-sm cursor-pointer px-2 py-1 hover:bg-cream-dark/50 rounded transition-colors">
                <input type="checkbox" checked={showBoundaries} onChange={e => setShowBoundaries(e.target.checked)} className="accent-jade w-4 h-4" />
                <span className="text-ink-muted">显示边界</span>
              </label>
              <p className="text-[11px] text-ink-muted/70 px-2 leading-relaxed">
                村/社区名单会在点击某个乡镇后自动展开
              </p>
              <label className="flex items-center gap-2 text-sm cursor-pointer px-2 py-1 hover:bg-cream-dark/50 rounded transition-colors">
                <input type="checkbox" checked={showFormer} onChange={e => {
                  setShowFormer(e.target.checked);
                  // 如果关闭历史图层时选中的是原东三镇，则清空选中状态
                  if (!e.target.checked && oldEastThreeTowns.find(t => t.id === selectedTown)) {
                    onSelectTown(null);
                  }
                }} className="accent-[#c9a227] w-4 h-4" />
                <span className="text-ink-muted">显示原东三镇</span>
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer px-2 py-1 hover:bg-cream-dark/50 rounded transition-colors">
                <input type="checkbox" checked={showRelics} onChange={e => setShowRelics(e.target.checked)} className="accent-[#b91c1c] w-4 h-4" />
                <span className="text-ink-muted">文物古迹（{RELIC_STATS.total}处）</span>
              </label>
              {showRelics && (
                <div className="px-2 pt-1 space-y-1">
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {Object.values(RELIC_LEVELS).map(lv => (
                      <span key={lv.key} className="flex items-center gap-1 text-[11px] text-ink-muted">
                        <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: lv.color }} />
                        {lv.label}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] text-ink-muted/70 leading-relaxed">
                    国保 {RELIC_STATS.national} · 省保 {RELIC_STATS.provincial} · 市保 {RELIC_STATS.municipal} · 县保 {RELIC_STATS.county}；
                    标记按所在乡镇聚合，落在乡镇中心，非文物本体坐标
                  </p>
                </div>
              )}
            </div>

            {/* 绿色：当前乡镇 */}
            <p className="text-xs text-jade-dark px-2 pb-1 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-jade inline-block"></span>当前枞阳县乡镇（{towns.length}）
            </p>
            {towns.filter(t => t.name.includes(search)).map(t => (
              <button key={t.id}
                onClick={() => { onSelectTown(t.id); setSidebarOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all
                  ${selectedTown === t.id
                    ? 'bg-jade/10 border-l-4 border-jade-dark font-semibold text-jade-dark'
                    : 'hover:bg-cream-dark/50 border-l-4 border-transparent text-ink'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm">{t.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${t.type === '乡' ? 'bg-gold/10 text-gold-dark' : 'bg-jade/10 text-jade'}`}>{t.type}</span>
                </div>
              </button>
            ))}

            {/* 金色：原东三镇 */}
            {showFormer && (
              <>
                <p className="text-xs text-[#a68520] px-2 pt-3 pb-1 font-semibold flex items-center gap-1.5 border-t border-jade/10 mt-2">
                  <span className="w-2 h-2 rounded-full bg-[#c9a227] inline-block"></span>原东三镇（{oldEastThreeTowns.length}）
                </p>
                {oldEastThreeTowns.filter(t => t.name.includes(search)).map(t => (
                  <button key={t.id}
                    onClick={() => { onSelectTown(t.id); setSidebarOpen(false); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all
                      ${selectedTown === t.id
                        ? 'bg-gold-faint/30 border-l-4 border-[#a68520] font-semibold text-[#a68520]'
                        : 'hover:bg-cream-dark/50 border-l-4 border-transparent text-ink'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-sm">{t.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gold/10 text-gold-dark">原枞阳</span>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>

        {/* ── 地图 ──────────────────────────── */}
        <div
          ref={mapWrapRef}
          className={`w-full lg:flex-1 ${selected ? 'h-[64vh]' : 'h-[52vh]'} min-h-[280px] md:h-auto md:min-h-[550px] lg:min-h-[620px] rounded-2xl overflow-hidden shadow-card relative border-4 border-[#c9a227]/80`}
        >
          <MapContainer center={[30.87, 117.40]} zoom={10} minZoom={3} maxZoom={16} zoomSnap={0.5}
            maxBounds={[[28.5, 114.0], [33.5, 120.0]]} maxBoundsViscosity={0.8}
            style={{ height: '100%', width: '100%', minHeight: '350px' }} zoomControl={false}>

            <ZoomControl position="bottomright" />

            <TileLayer 
              url="https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}"
              subdomains={['1', '2', '3', '4']}
              attribution='&copy; 高德地图' 
            />

            {boundary && !measuringTown && <FitBounds geojson={boundary} extraPoints={oldOnMap} resetKey={countyFitTick} />}
            {selectedFeature && !measuringTown && <FlyToBounds feature={selectedFeature} trigger={townFitTick} />}
            {villageFocus && <FlyToVillage feature={villageFocus} />}
            <InvalidateSize trigger={selected ? selected.id : 'none'} />

            {measuringTown && selectedTown === measuringTown && userLoc && selected?.lat && selected?.lng && (
              <DistanceLine userLoc={userLoc} townLoc={[selected.lat, selected.lng]} distanceKm={distanceKm} userCity={userCity} />
            )}

            {showBoundaries && townshipBounds && (
              <GeoJSON
                key={`township-bounds-${selectedTown || 'none'}`}
                data={townshipBounds}
                style={getTownshipStyle}
                onEachFeature={onEachTownship}
              />
            )}

            {showBoundaries && selectedVillageBounds?.data && (
              <GeoJSON
                key={`village-bounds-${selectedTown}-${selectedVillageBounds.generated ? 'generated' : 'real'}`}
                data={selectedVillageBounds.data}
                style={getVillageStyle}
                onEachFeature={onEachVillage}
              />
            )}

            {waterGeo && selectedVillageBounds?.data && (
              <GeoJSON
                key="water-overlay"
                data={waterGeo}
                style={() => ({
                  color: '#1565C0',
                  weight: 1.2,
                  opacity: 0.7,
                  fillColor: '#5BA4D0',
                  fillOpacity: 0.72,
                  interactive: false,
                })}
                interactive={false}
              />
            )}

            {showBoundaries && selectedVillageBounds?.data && selectedFeature && (
              <GeoJSON
                key={`selected-town-outline-${selectedTown}`}
                data={selectedFeature}
                style={() => selectedTownOutlineStyle}
                interactive={false}
              />
            )}

            {showBoundaries && showFormer && formerBounds && (
              <GeoJSON
                key={`former-bounds-${selectedTown || 'none'}`}
                data={formerBounds}
                style={getFormerStyle}
                onEachFeature={onEachFormer}
              />
            )}

            {showBoundaries && showFormer && (
              <Marker
                position={[30.855, 117.705]}
                icon={L.divIcon({
                  className: '',
                  html: '<div class="former-label" style="transform:translate(-50%, -50%);">老洲镇</div>',
                  iconSize: [0, 0]
                })}
                interactive={false}
              />
            )}

            {showRelics && RELIC_GROUPS.map((group) => (
              <Marker
                key={`relic-${group.townId}`}
                position={group.position}
                icon={makeRelicIcon(group.relics.length, group.top)}
                zIndexOffset={800}
              >
                <Popup maxWidth={320} minWidth={250}>
                  <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                    <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>
                      {group.townName} · 文物保护单位 {group.relics.length} 处
                    </div>
                    {group.relics.map((relic) => (
                      <div key={relic.id} style={{ padding: '5px 0', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{
                            background: RELIC_LEVELS[relic.level].color, color: '#fff',
                            borderRadius: 4, padding: '1px 5px', fontSize: 10, fontWeight: 700, flexShrink: 0,
                          }}>
                            {RELIC_LEVELS[relic.level].short}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: 13 }}>{relic.name}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#666', marginTop: 2, lineHeight: 1.5 }}>
                          {relic.type} · {relic.era}
                          <br />
                          {relic.address}
                        </div>
                      </div>
                    ))}
                    <div style={{
                      fontSize: 10, color: '#999', marginTop: 8,
                      borderTop: '1px solid rgba(0,0,0,0.07)', paddingTop: 5, lineHeight: 1.5,
                    }}>
                      标记按乡镇聚合，位于乡镇中心，非文物本体实际坐标
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

            {boundary && !townshipBounds && (
              <GeoJSON data={boundary} style={() => boundaryStyle} />
            )}

          </MapContainer>
        </div>

        {/* 移动端地图下方提示文字 */}
        <div className="lg:hidden text-center mt-3">
          {!selected ? (
            <p className="text-jade font-medium text-sm animate-pulse">点击地图上的乡镇区域查看详情</p>
          ) : (
            <p className="text-jade-dark text-sm leading-relaxed">
              已选中 <strong>{selected.name}</strong>，地图上是它下辖的各村<br />
              <span className="text-ink-muted text-xs">点村块看村情 · 下滑看乡镇详情</span>
            </p>
          )}
        </div>

        {/* ── 右侧详情 / 移动端底部抽屉 ──── */}
        <AnimatePresence mode="wait">
          {selected && (
            <motion.div key={selected.id}
              initial={isMobileView ? { opacity: 0, y: 14 } : { opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={isMobileView ? { opacity: 0, y: 14 } : { opacity: 0, x: 30 }}
              transition={{ duration: 0.22 }}
              className="w-full lg:w-80 bg-cream rounded-2xl shadow-card border border-jade/10 overflow-hidden flex flex-col lg:max-h-[620px]"
            >
              {/* 头部 */}
              <div className="relative h-24 flex items-end px-5 pb-3"
                style={{ background: selected.currentBelong
                  ? 'linear-gradient(135deg,#c9a227,#a68520)'
                  : 'linear-gradient(135deg,#1b4332,#2d6a4f,#52b788)' }}>
                <button onClick={() => {
                  onSelectTown(null);
                  setMeasuringTown(null);
                  setCountyFitTick(t => t + 1); // 关掉详情就退回全县视野，不然地图停在刚才那个乡镇
                }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center text-xs">✕</button>
                <div>
                  <h3 className="text-xl font-heading font-bold text-cream">{selected.name}</h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] bg-white/20 text-cream px-2 py-0.5 rounded-full">{selected.type}</span>
                    {selected.currentBelong && (
                      <span className="text-[10px] bg-white/20 text-cream px-2 py-0.5 rounded-full">
                        原东三镇 · 现属{selected.currentBelong}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 内容 */}
              <div className="flex-1 overflow-visible lg:overflow-y-auto px-5 pt-4 pb-6 lg:pb-4 space-y-3">

                {/* ── 村庄详情面板 ── */}
                {selectedVillage && (
                  <div ref={villageCardRef} className="bg-amber-50 rounded-xl border border-amber-200 overflow-hidden scroll-mt-20 scroll-mb-20">
                    <div className="bg-gradient-to-r from-amber-500 to-orange-400 px-3 py-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Icon name="home" className="h-4 w-4 text-white" />
                        <h4 className="font-heading font-bold text-white text-sm tracking-wide">{selectedVillage.name}</h4>
                      </div>
                      <button
                        onClick={clearVillageFocus}
                        title="返回乡镇全貌"
                        className="w-5 h-5 rounded-full bg-white/20 hover:bg-white/40 text-white text-[10px] flex items-center justify-center flex-shrink-0"
                      >✕</button>
                    </div>
                    <div className="px-3 py-2.5 space-y-2">
                      {selectedVillageInfo ? (
                        <>
                          <div>
                            <div className="text-[10px] text-amber-700 font-semibold flex items-center gap-1 mb-1">
                              <Icon name="culture-history" className="h-3.5 w-3.5" /> 地名来历
                            </div>
                            <p className="text-xs text-ink leading-relaxed">{selectedVillageInfo.nameOrigin}</p>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <div className="bg-white rounded-lg p-2 border border-amber-100">
                              <div className="text-[9px] text-ink-muted mb-0.5">地形</div>
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                <Icon name="map" className="h-3.5 w-3.5" />
                                {selectedVillageInfo.terrain}
                              </div>
                            </div>
                            <div className="bg-white rounded-lg p-2 border border-amber-100">
                              <div className="text-[9px] text-ink-muted mb-0.5">道路</div>
                              <div className="text-[11px] font-semibold text-amber-700">已硬化</div>
                            </div>
                          </div>
                          <p className="text-[10px] text-ink-muted leading-relaxed">{selectedVillageInfo.roads}</p>
                        </>
                      ) : (
                        <p className="text-xs text-ink-muted italic py-1">该村详细资料暂缺，欢迎补充。</p>
                      )}
                    </div>
                  </div>
                )}

                {/* 测距功能区 */}
                {selected.lat && selected.lng && (
                  <div className="bg-cream-dark/50 rounded-lg p-3 shadow-sm border border-jade/5">
                    <button onClick={handleMeasure} disabled={isLocating}
                      className="w-full bg-jade hover:bg-jade-dark text-cream text-base font-bold py-3.5 rounded-lg shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                      <Icon name={isLocating ? 'clock' : 'current-location'} className="h-[18px] w-[18px]" />
                      <span>{isLocating ? '定位中...' : '测一测家乡和我的距离'}</span>
                    </button>
                    
                    <div className="mt-3 text-center">
                      <button onClick={() => setShowManual(!showManual)} className="text-[11px] text-ink-muted hover:text-jade underline decoration-dashed transition-colors">
                        定位到了国外/不准？点此手动输入真实位置
                      </button>
                    </div>
                    
                    {showManual && (
                      <div className="mt-2 flex gap-2">
                        <input type="text" value={manualInput} onChange={e => setManualInput(e.target.value)} 
                          placeholder="城市名(如:上海) 或 纬度,经度(如:31.2,121.4)"
                          className="flex-1 px-2 py-1 text-xs rounded border border-jade/20 focus:outline-none focus:border-jade bg-white" />
                        <button onClick={handleManualLocate} disabled={isLocating}
                          className="bg-jade text-cream px-3 py-1 text-xs rounded hover:bg-jade-dark whitespace-nowrap">确定</button>
                      </div>
                    )}

                    {userLoc && measuringTown === selected.id && (
                      <div className="mt-2 text-center text-xs text-jade-dark bg-jade/10 p-2 rounded animate-pulse-once">
                        您当前在 <strong>{userCity || '该区域'}</strong>，距 <strong>{selected.name}</strong> 直线约 <span className="text-base font-bold">{distanceKm}</span> 公里
                      </div>
                    )}
                  </div>
                )}

                {(selected.area || selected.population) && (
                  <div className="grid grid-cols-2 gap-2">
                    {selected.area && selected.area !== '资料暂缺' && (
                      <div className="bg-jade/5 rounded-lg p-2 text-center">
                        <div className="text-[10px] text-ink-muted">面积</div>
                        <div className="text-xs font-semibold text-jade-dark mt-0.5">{selected.area}</div>
                      </div>
                    )}
                    {selected.population && (
                      <div className="bg-jade/5 rounded-lg p-2 text-center">
                        <div className="text-[10px] text-ink-muted">人口</div>
                        <div className="text-xs font-semibold text-jade-dark mt-0.5">{selected.population}</div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── 所辖村 / 社区名单 ── */}
                {villageChips.length > 0 && (
                  <div className="hidden lg:block bg-white/70 rounded-xl border border-jade/10 p-3">
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <h4 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-jade-dark">
                        <Icon name="home" className="h-4 w-4" />
                        所辖村/社区（{villageChips.length}）
                      </h4>
                      <span className="text-[10px] text-ink-muted/70 flex-shrink-0">点名字在地图上定位</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {villageChips.map((name) => {
                        const active = normalizeVillageName(selectedVillage?.name) === normalizeVillageName(name);
                        const mapped = mappedVillageNames.has(normalizeVillageName(name));
                        return (
                          <button
                            key={name}
                            onClick={() => focusVillage(name)}
                            className={`px-2 py-1 rounded-full text-[11px] border transition-colors ${
                              active
                                ? 'bg-amber-400 text-white border-amber-500 font-semibold'
                                : mapped
                                  ? 'bg-jade/10 text-jade-dark border-jade/20 active:bg-jade/20'
                                  : 'bg-cream-dark/40 text-ink-muted border-transparent'
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                    {mappedVillageNames.size === 0 && (
                      <p className="text-[10px] text-ink-muted/70 mt-2 leading-relaxed">
                        该乡镇暂无村级边界数据，名单来自民政部行政区划代码，点击只展开村情。
                      </p>
                    )}
                  </div>
                )}

                {/* --- 深度探究按钮 --- */}
                {selected.deepInfo && (
                  <div className="hidden lg:block text-center mt-4 mb-2">
                    <button
                      onClick={() => setSelectedDeepTown(selected)}
                      className="w-full relative overflow-hidden group rounded-xl border-2 border-purple-300 bg-purple-50 text-purple-900 shadow-sm hover:shadow-md hover:border-purple-400 transition-all duration-300 transform hover:-translate-y-0.5"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-100 to-fuchsia-100 transform -translate-x-full group-hover:translate-x-0 transition-transform duration-500"></div>
                      <div className="px-4 py-3 text-center relative z-10 flex flex-col items-center justify-center">
                        <span className="font-heading font-bold text-sm tracking-widest flex items-center gap-2">
                          <Icon name="culture-history" className="h-4 w-4" /> 探索 {selected.name} 详细志略
                        </span>
                        <span className="text-[10px] text-purple-700/70 mt-1">名字来历 • 美食 • 村落 • 会战</span>
                      </div>
                    </button>
                    <div className="text-[11px] text-purple-600 mt-1.5 font-semibold animate-bounce">
                      点我！探索深层次的家乡底蕴
                    </div>
                  </div>
                )}
                {/* ------------------- */}

                {selected.governmentAddress && (
                  <div className="hidden lg:block bg-cream-dark/30 rounded-lg p-2.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-ink mb-0.5">
                      <Icon name="location-pin" className="h-3.5 w-3.5" />
                      {selected.governmentName || '镇政府'}
                    </div>
                    <div className="text-ink-muted">{selected.governmentAddress}</div>
                    <div className="text-ink-muted/60 mt-1 text-[10px]">
                      坐标来源：{selected.coordSource}
                    </div>
                  </div>
                )}

                <Section icon="list" title="简介" text={selected.description} />
                <Section icon="natural-scenery" title="自然景色" text={selected.nature} />
                <Section icon="culture-history" title="人文历史" text={selected.history} />
                <Section icon="location-pin" title="代表景点" text={selected.landmarks} />

                {selected.famousPeople?.length > 0 && (
                  <div className="border-l-4 border-jade/30 pl-3 py-0.5">
                    <h4 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-jade-dark mb-1">
                      <Icon name="profile" className="h-4 w-4" />
                      代表人物
                    </h4>
                    {selected.famousPeople.map((p, i) => (
                      <div key={i} className="flex gap-2 items-start mb-1.5">
                        <span className="w-6 h-6 rounded-full bg-jade/10 text-jade-dark text-[10px] flex items-center justify-center font-bold flex-shrink-0">{p.name[0]}</span>
                        <div>
                          <span className="text-xs font-semibold">{p.name}</span>
                          <span className="text-[11px] text-ink-muted ml-1">{p.description}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selected.surnames?.length > 0 && (
                  <div className="border-l-4 border-jade/30 pl-3 py-0.5">
                    <h4 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-jade-dark mb-1">
                      <Icon name="clans-family" className="h-4 w-4" />
                      主要姓氏
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      {selected.surnames.map((s, i) => (
                        <span key={i} className="px-2 py-0.5 bg-jade/10 text-jade-dark text-xs rounded-full">{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                <Section icon="intangible-heritage" title="文化特色" text={selected.culture} />

                {selectedRelics.length > 0 && (
                  <div className="border-l-4 border-[#b91c1c]/30 pl-3 py-0.5">
                    <h4 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-jade-dark mb-1.5">
                      <Icon name="intangible-heritage" className="h-4 w-4" />
                      文物保护单位（{selectedRelics.length}）
                    </h4>
                    <div className="space-y-1.5">
                      {selectedRelics.map((relic) => (
                        <div key={relic.id} className="flex items-start gap-1.5">
                          <span
                            className="shrink-0 mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                            style={{ background: RELIC_LEVELS[relic.level].color }}
                          >
                            {RELIC_LEVELS[relic.level].short}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs text-ink font-medium leading-snug">{relic.name}</p>
                            <p className="text-[10px] text-ink-muted/70 leading-snug">
                              {relic.type} · {relic.era}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selected.sources && (
                  <div className="pt-2 border-t border-jade/10">
                    <p className="flex items-center gap-1 text-[10px] text-ink-muted/50 italic">
                      <Icon name="attachment" className="h-3 w-3" />
                      资料来源：{selected.sources.join(' | ')}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>}

      {/* ── 图例（历史模式下隐藏） ─────────── */}
      {<div className="mt-5 hidden lg:flex flex-wrap items-center justify-between text-[11px] text-ink-muted/60 px-1 gap-y-2">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full" style={{ background: 'linear-gradient(135deg,#2d6a4f,#52b788)' }}></span>
            当前枞阳县乡镇
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full" style={{ background: 'linear-gradient(135deg,#c9a227,#e6c85e)' }}></span>
            原东三镇
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-3 rounded-sm border-2 border-jade" style={{ background: 'rgba(82,183,136,0.25)' }}></span>
            选中高亮
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-3 rounded-sm border border-[#f1cf55]" style={{ background: 'rgba(216,243,220,0.65)' }}></span>
            村级分区
          </span>
        </div>
        <span>底图 © 高德地图 | 边界数据：OpenStreetMap</span>
      </div>}

      {/* ── 深度阅读模式弹窗 (Deep Info Modal) ── */}
      <Modal isOpen={!!selectedDeepTown} onClose={() => setSelectedDeepTown(null)}>
        {selectedDeepTown && selectedDeepTown.deepInfo && (
          <div className="flex flex-col h-full max-h-[85vh] md:max-h-[80vh] overflow-hidden bg-[#faf8f5]">
            
            {/* 顶栏：返回按钮与标题 */}
            <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-jade/10 bg-white shadow-sm z-10">
              <button
                onClick={() => setSelectedDeepTown(null)}
                className="flex items-center gap-2 text-jade hover:text-jade-dark transition-colors px-3 py-1.5 rounded-lg hover:bg-jade/5 font-medium text-sm"
              >
                ← 返回概览
              </button>
              <h2 className="font-heading text-xl md:text-2xl font-bold text-ink tracking-widest">{selectedDeepTown.name}志略</h2>
              <div className="w-[88px]"></div> {/* 占位以保持标题居中 */}
            </div>

            {/* 长文滚动区 */}
            <div className="flex-1 overflow-y-auto px-6 py-8 md:px-12 md:py-10">
              <div className="max-w-3xl mx-auto space-y-12">
                
                {/* 1. 溯源与沿革 */}
                {selectedDeepTown.deepInfo.historyOrigin && (
                  <section>
                    <h3 className="flex items-center justify-center gap-3 text-2xl font-heading font-bold text-jade-dark mb-6">
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                      溯源与沿革
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                    </h3>
                    <div className="space-y-4 text-ink leading-loose text-justify text-[15px] md:text-base selection:bg-jade/20">
                      {selectedDeepTown.deepInfo.historyOrigin.map((p, i) => (
                        <p key={i} className="indent-8">{p}</p>
                      ))}
                    </div>
                  </section>
                )}

                {/* 2. 村落星布 */}
                {selectedDeepTown.deepInfo.villages && (
                  <section>
                    <h3 className="flex items-center justify-center gap-3 text-2xl font-heading font-bold text-jade-dark mb-6">
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                      村落星布
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                    </h3>
                    <div className="bg-white p-5 rounded-xl border border-jade/10 shadow-sm">
                      <p className="text-ink leading-relaxed text-sm md:text-[15px] indent-8">
                        {selectedDeepTown.deepInfo.villages}
                      </p>
                    </div>
                  </section>
                )}

                {/* 3. 风物与珍馐 */}
                {selectedDeepTown.deepInfo.food && (
                  <section>
                    <h3 className="flex items-center justify-center gap-3 text-2xl font-heading font-bold text-jade-dark mb-6">
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                      风物与珍馐
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {selectedDeepTown.deepInfo.food.map((p, i) => {
                        const titleMatch = p.match(/^【(.*?)】(.*)$/);
                        if (titleMatch) {
                          return (
                            <div key={i} className="bg-orange-50/50 p-4 rounded-xl border border-orange-900/10">
                              <h4 className="font-bold text-orange-900 mb-2 text-[15px]">{titleMatch[1]}</h4>
                              <p className="text-ink/80 text-sm leading-relaxed text-justify">{titleMatch[2]}</p>
                            </div>
                          );
                        }
                        return <p key={i} className="text-ink">{p}</p>;
                      })}
                    </div>
                  </section>
                )}

                {/* 4. 金戈铁马 */}
                {selectedDeepTown.deepInfo.battles && selectedDeepTown.deepInfo.battles.length > 0 && (
                  <section>
                    <h3 className="flex items-center justify-center gap-3 text-2xl font-heading font-bold text-jade-dark mb-6">
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                      金戈铁马
                      <span className="w-12 h-[1px] bg-jade/30"></span>
                    </h3>
                    <div className="space-y-4">
                      {selectedDeepTown.deepInfo.battles.map((p, i) => {
                        const titleMatch = p.match(/^【(.*?)】(.*)$/);
                        if (titleMatch) {
                          return (
                            <div key={i} className="relative pl-6 border-l-2 border-[#a68520]">
                              <div className="absolute left-[-5px] top-1.5 w-2 h-2 rounded-full bg-[#a68520]"></div>
                              <h4 className="font-bold text-[#a68520] mb-1.5">{titleMatch[1]}</h4>
                              <p className="text-ink/80 text-sm leading-relaxed text-justify">{titleMatch[2]}</p>
                            </div>
                          );
                        }
                        return <p key={i} className="text-ink">{p}</p>;
                      })}
                    </div>
                  </section>
                )}

              </div>
              
              {/* 尾部印章装饰 */}
              <div className="mt-16 pb-8 flex justify-center opacity-30 pointer-events-none">
                <div className="w-16 h-16 border-[3px] border-red-800 text-red-800 rounded flex items-center justify-center transform -rotate-12">
                  <span className="font-heading font-bold text-xl" style={{ writingMode: 'vertical-rl' }}>
                    {selectedDeepTown.name}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* 历史版图功能已按需求整体移除 */}

    </section>
  );
}
