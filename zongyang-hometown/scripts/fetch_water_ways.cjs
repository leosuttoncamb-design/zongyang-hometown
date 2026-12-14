/**
 * Fetch OSM water way geometries and append to water GeoJSON.
 * Run: node scripts/fetch_water_ways.cjs
 */
const https = require('https');
const fs = require('fs');
const path = require('path');

const WAY_IDS = [
  86988935, 86988948, 392788112, 396741391,
  396834336, 585786320, 1253322135, 1044261464,
];

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 ZongyangMap/1.0' } }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function parseXmlWay(xmlStr) {
  // Simple regex-based extraction
  const nodeMatches = [...xmlStr.matchAll(/<node id="(\d+)" .*?lat="([\d.-]+)" lon="([\d.-]+)"/g)];
  const nodeMap = {};
  for (const [, id, lat, lon] of nodeMatches) {
    nodeMap[id] = [parseFloat(lon), parseFloat(lat)];
  }
  const ndRefs = [...xmlStr.matchAll(/<nd ref="(\d+)"\/>/g)].map(m => m[1]);
  const nameMatch = xmlStr.match(/k="name" v="([^"]+)"/);
  const name = nameMatch ? nameMatch[1] : '';
  const ring = ndRefs.map(ref => nodeMap[ref]).filter(Boolean);
  // Close ring
  if (ring.length > 2) {
    const first = ring[0], last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push(ring[0]);
  }
  return { name, ring };
}

async function main() {
  const features = [];
  for (const id of WAY_IDS) {
    try {
      const url = `https://api.openstreetmap.org/api/0.6/way/${id}/full`;
      const xml = await fetchUrl(url);
      const { name, ring } = parseXmlWay(xml);
      if (ring.length >= 4) {
        features.push({
          type: 'Feature',
          properties: { name: name || `water_${id}`, waterType: 'lake', osmId: id },
          geometry: { type: 'Polygon', coordinates: [ring] },
        });
        console.log(`Way ${id} "${name}": ${ring.length} pts`);
      } else {
        console.log(`Way ${id} "${name}": only ${ring.length} pts, skipped`);
      }
      await new Promise(r => setTimeout(r, 400));
    } catch (e) {
      console.log(`Way ${id}: error - ${e.message}`);
    }
  }

  // Append to existing water.geojson
  const waterFile = path.resolve(__dirname, '../public/data/zongyang_water.geojson');
  const existing = JSON.parse(fs.readFileSync(waterFile, 'utf8'));
  existing.features.push(...features);
  fs.writeFileSync(waterFile, JSON.stringify(existing), 'utf8');
  const kb = Math.round(fs.statSync(waterFile).size / 1024);
  console.log(`\nAppended ${features.length} extra water features. Total: ${existing.features.Count}. File: ${kb}KB`);
}
main().catch(console.error);
