// Parse scripts/_dialect_doc.txt (《新华字典》上的枞阳话, A–Z) into structured entries.
// Each source entry looks like:  <字>，[①]读作<拼音>，<词性>。<释义>。例如：<例句>。[枞阳注释]
// Entries are delimited by a clean 1–3 char headword followed by "，[①-⑨]?读作".
// Section headers "X部" mark the pinyin-initial groups.
const fs = require('fs');
const ROOT = 'D:/10993/zongyang-all/zongyang-hometown';
const SRC = ROOT + '/scripts/_dialect_doc.txt';

let text = fs.readFileSync(SRC, 'utf8').replace(/\r/g, '');

// ── 造字区（PUA）还原 ──
// 原稿把两个生僻字存在 SimSun 私用区，导出后成了不可见的 U+E0xx / U+E8xx。
// 按 SimSun 字形渲染比对 + 上下文还原：
//   U+E083 → 𠙶（𠙶山镇，音同「藕」，本站 townData 已统一用此字）
//   U+E82A → 㧐（sǒng，推）
const PUA_FIX = { '\uE083': '\u{20676}', '\uE82A': '\u{39D0}' };
text = text.replace(/[\uE000-\uF8FF]/gu, (c) => PUA_FIX[c] || '□');

// mark section headers: "A部" .. "Z部"  →  \n#A#\n
text = text.replace(/([A-Z])部/g, '\n#$1#\n');

// find every entry head: (boundary)(headword)，[①-⑨]?读作(pinyin up to ，or。)
// headword = 1..3 code points, none of which are punctuation / latin / digits / markers
const HW = '[^\\n。！？：；，、\u201c\u201d\u2018\u2019（）()【】…#A-Za-z0-9①②③④⑤⑥⑦⑧⑨\\s]';
const re = new RegExp(`(${HW}{1,3})，[①②③④⑤⑥⑦⑧⑨]?读作\\s*([^，。\\n]{1,16})`, 'gu');

const heads = [];
let m;
while ((m = re.exec(text)) !== null) {
  heads.push({ hwStart: m.index, hwText: m[1], pinyin: m[2].trim(), pyEnd: m.index + m[0].length });
}

// assign letters by tracking the nearest preceding #X# marker
const markerRe = /#([A-Z])#/g;
const markers = [];
let mm;
while ((mm = markerRe.exec(text)) !== null) markers.push({ idx: mm.index, letter: mm[1] });
const letterAt = (pos) => {
  let cur = '?';
  for (const k of markers) { if (k.idx < pos) cur = k.letter; else break; }
  return cur;
};

// 原稿里的拼音笔误 / 多余空格
const PINYIN_FIX = { 'fà n': 'fàn', 'róngg': 'róng' };

const entries = [];
for (let i = 0; i < heads.length; i++) {
  const h = heads[i];
  const end = i + 1 < heads.length ? heads[i + 1].hwStart : text.length;
  let def = text.slice(h.pyEnd, end);
  // drop leading separator and any section marker / trailing compile note
  def = def.replace(/#([A-Z])#/g, '').replace(/^[，。\s]+/, '')
    .replace(/（汪宝[\s\S]*$/, '').trim();
  const pinyin = PINYIN_FIX[h.pinyin] || h.pinyin.replace(/\s+/g, '');
  entries.push({ letter: letterAt(h.hwStart), char: h.hwText, pinyin, def });
}

// diagnostics
const byLetter = {};
for (const e of entries) (byLetter[e.letter] = byLetter[e.letter] || []).push(e);
console.log('TOTAL entries:', entries.length);
console.log('letters:', Object.keys(byLetter).sort().map((l) => `${l}:${byLetter[l].length}`).join('  '));
const isCJK = (s) => /^[\u3400-\u9fff\u{20000}-\u{2FFFF}]+$/u.test(s);
const suspicious = entries.filter((e) => !isCJK(e.char) || [...e.char].length > 2);
console.log('suspicious headwords:', suspicious.map((e) => `${e.letter}|${e.char}|${e.pinyin}`).join('  ') || 'none');
const oddPinyin = entries.filter((e) => !/^[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹ]+$/.test(e.pinyin));
console.log('odd pinyin:', oddPinyin.map((e) => `${e.char}|${e.pinyin}`).join('  ') || 'none');
console.log('leftover □:', entries.filter((e) => /□/.test(e.char + e.def)).length);

// ── derive a short 词性 badge from the leading clause ──
const POS = ['名词', '动词', '形容词', '副词', '量词', '代词', '介词', '连词', '助词',
  '数量词', '数词', '象声词', '拟声词', '叹词', '指事字', '会意字', '象形字'];
// 允许前缀：①  /  "或xìn，"（焮 一类的又读）
const posRe = new RegExp('^(?:[①-⑨]|或[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹ]+，)?\\s*(' + POS.join('|') + ')');
for (const e of entries) {
  const mm2 = e.def.match(posRe);
  e.pos = mm2 ? mm2[1] : '';
}
console.log('no pos:', entries.filter((e) => !e.pos).map((e) => e.char).join('') || 'none');

// ── write the app data module ──
const banner = `// 《新华字典》里的枞阳话 — A–Z 方言字词字典（共 ${entries.length} 条）
// 数据来源：《新华字典》上的枞阳话（汪宝 编辑整理，内部资料）。
// 由 scripts/_parse_dialect_dict.cjs 从原始文档自动解析生成，请勿手工编辑。
`;
const body = entries.map((e) => '  ' + JSON.stringify({
  char: e.char, pinyin: e.pinyin, pos: e.pos, letter: e.letter, def: e.def,
})).join(',\n');
fs.writeFileSync(ROOT + '/src/data/dialectDict.js',
  banner + 'export const dialectDict = [\n' + body + ',\n];\n', 'utf8');
console.log('wrote src/data/dialectDict.js');

// also JSON for review
fs.writeFileSync(ROOT + '/scripts/_dialect_dict.json',
  JSON.stringify(entries, null, 0), 'utf8');
console.log('wrote _dialect_dict.json');
