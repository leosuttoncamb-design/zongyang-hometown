// Run without installing npm packages. Check references and M4A headers, not pronunciation.
import { readdirSync, readFileSync } from 'node:fs';
import { dialectCategories, dialectWordCount } from '../src/data/dialectWords.js';
import { dialectDict } from '../src/data/dialectDict.js';

const directory = new URL('../public/dialect-audio/', import.meta.url);
const files = new Set(readdirSync(directory).filter(name => /\.m4a$/i.test(name)));
const errors = [];
const ids = new Set();
const used = new Map();
let total = 0;

for (const { id, label, words } of dialectCategories) {
  if (!id || ids.has(id)) errors.push(`Missing or repeated category ID: ${label}`);
  ids.add(id);
  for (const { w, ipa, audio } of words) {
    total++;
    const entry = `${label} / ${w}`;
    if (!w?.trim() || !ipa?.trim()) errors.push(`Missing word or IPA: ${entry}`);
    if (!files.has(audio)) {
      errors.push(`Missing recording for ${entry}: ${audio}`);
      continue;
    }
    if (used.has(audio)) errors.push(`${audio} referenced by ${used.get(audio)} and ${entry}`);
    used.set(audio, entry);
    const bytes = readFileSync(new URL(encodeURIComponent(audio), directory));
    if (bytes.toString('ascii', 4, 8) !== 'ftyp' || !bytes.includes('moov') || !bytes.includes('mdat')) {
      errors.push(`Invalid M4A header or missing media boxes: ${audio}`);
    }
  }
}
if (!total || total !== dialectWordCount) errors.push(`Found ${total} entries, expected ${dialectWordCount}`);
for (const file of files) if (!used.has(file)) errors.push(`Unreferenced recording: ${file}`);
for (const item of dialectDict) {
  if (!item.char || !item.pinyin || !item.def) errors.push(`Incomplete dictionary entry: ${item.char}`);
}
console.log(`${ids.size} categories, ${total} entries, ${files.size} recordings, ${dialectDict.length} dictionary entries`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}
