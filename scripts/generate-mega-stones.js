/**
 * Showdown data/items.ts → extension/megaStones.json (메가스톤 → 기본 종·메가 종, 소문자 영숫자 id).
 * F2 Showdown 가져오기가 "기본 종 @ 자기 스톤" 을 메가 종으로 바꿀 때 씀 (스펙 §4.4). champions mod 에 megaStone 덮어쓰기 없음 (2026-11-20 확인).
 * 한 스톤이 여러 종이면 byItem[item] 배열에 쌍을 다 둠.
 *   node scripts/generate-mega-stones.js [path/to/items.ts]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const URL_ITEMS = 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/items.ts';
const OUT = path.join(__dirname, '..', 'extension', 'megaStones.json');
const compact = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

async function main() {
  const src = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : await (await fetch(URL_ITEMS)).text();
  const byItem = {};
  const re = /^\t(\w+): \{([\s\S]*?)^\t\},?$/gm;
  let m;
  while ((m = re.exec(src))) {
    const ms = m[2].match(/megaStone:\s*\{([^}]*)\}/);
    if (!ms) continue;
    const pairs = [];
    const pr = /"([^"]+)":\s*"([^"]+)"/g;
    let p;
    while ((p = pr.exec(ms[1]))) pairs.push({ base: compact(p[1]), mega: compact(p[2]) });
    if (pairs.length) byItem[m[1]] = pairs;
  }
  const doc = { version: 1, source: URL_ITEMS, generatedAt: new Date().toISOString(), byItem };
  fs.writeFileSync(OUT, JSON.stringify(doc) + '\n', 'utf8');
  console.log('Wrote', OUT, 'stones:', Object.keys(byItem).length);
}
main().catch((e) => { console.error(e); process.exit(1); });
