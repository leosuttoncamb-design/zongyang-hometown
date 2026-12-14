const https = require('https');

// Overpass query: get township-level admin boundaries (admin_level=8) in 枞阳县
// Also get the former east three towns area (now under 铜陵市郊区)
const query = `
[out:json][timeout:120];
(
  area["name"="枞阳县"]["boundary"="administrative"]->.zy;
  rel["boundary"="administrative"]["admin_level"~"^(7|8|9)$"](area.zy);
  area["name"="郊区"]["boundary"="administrative"]->.jq;
  rel["boundary"="administrative"]["admin_level"~"^(7|8|9)$"]["name"~"老洲|陈瑶湖|周潭"](area.jq);
);
out geom;
`;

const postData = 'data=' + encodeURIComponent(query);

const options = {
  hostname: 'overpass-api.de',
  path: '/api/interpreter',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': Buffer.byteLength(postData),
    'User-Agent': 'ZongyangProject/1.0',
  },
};

console.log('Fetching township boundaries from Overpass API...');

const req = https.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      const elements = json.elements || [];
      console.log('Total relations found: ' + elements.length);

      // Convert to GeoJSON
      const currentFeatures = [];
      const formerFeatures = [];
      const formerNames = ['老洲镇', '陈瑶湖镇', '周潭镇', '老洲', '陈瑶湖', '周潭'];

      elements.forEach((el) => {
        if (el.type !== 'relation' || !el.members) return;
        const name = (el.tags && el.tags.name) || 'unknown';
        console.log('  Found: ' + name + ' (admin_level=' + (el.tags && el.tags.admin_level) + ', id=' + el.id + ')');

        // Build polygon from outer members
        const outerWays = el.members.filter(m => m.type === 'way' && m.role === 'outer' && m.geometry);
        if (outerWays.length === 0) return;

        // Collect all coordinate rings
        const rings = outerWays.map(w => w.geometry.map(p => [p.lon, p.lat]));

        // Try to merge rings into closed polygons
        const merged = mergeRings(rings);

        const feature = {
          type: 'Feature',
          properties: {
            name: name,
            admin_level: el.tags && el.tags.admin_level,
            osm_id: el.id,
          },
          geometry: merged.length === 1
            ? { type: 'Polygon', coordinates: [merged[0]] }
            : { type: 'MultiPolygon', coordinates: merged.map(r => [r]) },
        };

        if (formerNames.some(fn => name.includes(fn))) {
          formerFeatures.push(feature);
        } else {
          currentFeatures.push(feature);
        }
      });

      // Save current township boundaries
      const currentGeo = { type: 'FeatureCollection', features: currentFeatures };
      require('fs').writeFileSync(
        'public/data/zongyang_township_boundaries.geojson',
        JSON.stringify(currentGeo, null, 2),
        'utf8'
      );
      console.log('Saved ' + currentFeatures.length + ' current township boundaries');

      // Save former east three towns
      const formerGeo = { type: 'FeatureCollection', features: formerFeatures };
      require('fs').writeFileSync(
        'public/data/former_east_three_towns.geojson',
        JSON.stringify(formerGeo, null, 2),
        'utf8'
      );
      console.log('Saved ' + formerFeatures.length + ' former east three towns boundaries');

    } catch (e) {
      console.error('Parse error:', e.message);
      console.error('Raw response (first 500 chars):', data.slice(0, 500));
    }
  });
});

req.on('error', (e) => console.error('Request error:', e.message));
req.write(postData);
req.end();

// Helper: merge disconnected way segments into closed rings
function mergeRings(segments) {
  if (segments.length === 0) return [];
  const unused = segments.map(s => [...s]);
  const result = [];

  while (unused.length > 0) {
    let ring = unused.shift();
    let changed = true;
    while (changed) {
      changed = false;
      const first = ring[0];
      const last = ring[ring.length - 1];
      // Check if ring is closed
      if (Math.abs(first[0] - last[0]) < 0.00001 && Math.abs(first[1] - last[1]) < 0.00001) break;
      for (let i = 0; i < unused.length; i++) {
        const seg = unused[i];
        const sFirst = seg[0];
        const sLast = seg[seg.length - 1];
        if (Math.abs(last[0] - sFirst[0]) < 0.00001 && Math.abs(last[1] - sFirst[1]) < 0.00001) {
          ring = ring.concat(seg.slice(1));
          unused.splice(i, 1);
          changed = true;
          break;
        } else if (Math.abs(last[0] - sLast[0]) < 0.00001 && Math.abs(last[1] - sLast[1]) < 0.00001) {
          ring = ring.concat(seg.reverse().slice(1));
          unused.splice(i, 1);
          changed = true;
          break;
        } else if (Math.abs(first[0] - sLast[0]) < 0.00001 && Math.abs(first[1] - sLast[1]) < 0.00001) {
          ring = seg.concat(ring.slice(1));
          unused.splice(i, 1);
          changed = true;
          break;
        } else if (Math.abs(first[0] - sFirst[0]) < 0.00001 && Math.abs(first[1] - sFirst[1]) < 0.00001) {
          ring = seg.reverse().concat(ring.slice(1));
          unused.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    result.push(ring);
  }
  return result;
}
