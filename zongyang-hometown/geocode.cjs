const https = require('https');
const towns = ['藕山镇','钱桥镇','会宫镇','钱铺镇','项铺镇','金社镇','白梅乡','陈瑶湖镇'];
let i = 0;
function go() {
  if (i >= towns.length) return;
  const n = towns[i++];
  const q = encodeURIComponent(n + ' 枞阳县');
  const url = 'https://nominatim.openstreetmap.org/search?q=' + q + '&format=json&limit=1';
  https.get(url, { headers: { 'User-Agent': 'ZongyangProject/1.0' } }, (r) => {
    let d = '';
    r.on('data', (c) => d += c);
    r.on('end', () => {
      try {
        const j = JSON.parse(d);
        if (j.length > 0) console.log(n + ' lat=' + j[0].lat + ' lon=' + j[0].lon);
        else console.log(n + ' NOT_FOUND');
      } catch (e) { console.log(n + ' PARSE_ERROR'); }
      setTimeout(go, 1300);
    });
  }).on('error', () => { console.log(n + ' ERROR'); setTimeout(go, 1300); });
}
go();
