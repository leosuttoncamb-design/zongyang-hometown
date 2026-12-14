import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const SOURCE_URL = 'https://storage.googleapis.com/play_public/supported_devices.csv';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outputFile = path.join(projectRoot, 'data', 'android-device-map.json');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && char === ',') {
      row.push(field);
      field = '';
      continue;
    }

    if (!inQuotes && (char === '\n' || char === '\r')) {
      if (char === '\r' && next === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      continue;
    }

    field += char;
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function normalizeKey(value) {
  if (!value) return null;
  const key = String(value)
    .replace(/^\uFEFF/, '')
    .replace(/^"+|"+$/g, '')
    .trim();
  if (!key || key === '-') return null;
  return key.toUpperCase();
}

function clean(value) {
  if (!value) return '';
  return String(value).replace(/^\uFEFF/, '').trim();
}

function makeDisplayName(brand, marketingName, model) {
  const name = marketingName || model;
  if (!brand || !name) return name || brand || '';
  if (name.toLowerCase().startsWith(brand.toLowerCase())) return name;
  return `${brand} ${name}`;
}

function scoreEntry(entry) {
  let score = 0;
  if (entry.brand) score += 1;
  if (entry.name) score += 2;
  if (entry.device) score += 1;
  if (entry.model) score += 1;
  if (entry.name && entry.model && entry.name !== entry.model) score += 4;
  return score;
}

function put(models, keyValue, entry) {
  const key = normalizeKey(keyValue);
  if (!key || key.length < 2) return;

  const current = models[key];
  if (!current || scoreEntry(entry) > scoreEntry(current)) {
    models[key] = entry;
  }
}

const response = await fetch(SOURCE_URL);
if (!response.ok) {
  throw new Error(`Failed to download ${SOURCE_URL}: HTTP ${response.status}`);
}

const buffer = await response.arrayBuffer();
const text = new TextDecoder('utf-16le').decode(buffer);
const rows = parseCsv(text).filter((row) => row.some((field) => clean(field)));
const [header, ...records] = rows;
const headerText = header.map(clean).join(',');

if (!headerText.includes('Retail Branding') || !headerText.includes('Marketing Name')) {
  throw new Error(`Unexpected CSV header: ${headerText}`);
}

const models = {};
let rowCount = 0;

for (const record of records) {
  const [retailBranding, marketingName, device, model] = record.map(clean);
  if (!retailBranding && !marketingName && !device && !model) continue;

  const entry = {
    brand: retailBranding || '',
    name: marketingName || model || device || '',
    device: device || '',
    model: model || '',
    displayName: makeDisplayName(retailBranding, marketingName, model || device),
  };

  put(models, model, entry);
  put(models, device, entry);
  rowCount += 1;
}

fs.mkdirSync(path.dirname(outputFile), { recursive: true });
fs.writeFileSync(
  outputFile,
  `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    source: SOURCE_URL,
    rowCount,
    keyCount: Object.keys(models).length,
    models,
  })}\n`,
  'utf8'
);

console.log(`Wrote ${outputFile}`);
console.log(`Rows: ${rowCount}`);
console.log(`Keys: ${Object.keys(models).length}`);
