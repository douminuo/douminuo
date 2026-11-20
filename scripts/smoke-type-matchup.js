'use strict';

/**
 * extension/typeMatchup.js smoke — 방어 상성·특성·판정·집계 (스펙 2026-11-18 party-type-matchup).
 *   node scripts/smoke-type-matchup.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const EXT = path.join(__dirname, '..', 'extension');
const ctx = { console, URL };
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'slotRead.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'typeMatchup.js'), 'utf8'), ctx);
const TM = ctx.nuoTypeMatchup;

function assert(cond, msg) { if (!cond) throw new Error(msg); }
const eq = (got, want, msg) => assert(JSON.stringify(got) === JSON.stringify(want), msg + ': got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want));
const at = (rows, t) => rows[TM.TYPES.indexOf(t)];

eq(TM.TYPES.length, 18, '18 타입');

// 타입만 (2026-11-18 포케챔스 표와 같음)
const gyara = TM.defense(['water', 'flying'], '');
eq(at(gyara, 'electric'), { mult: 4, ability: '' }, '갸라도스 전기');
eq(at(gyara, 'ground').mult, 0, '갸라도스 땅');
eq(at(gyara, 'ice').mult, 1, '갸라도스 얼음');
eq(at(TM.defense(['steel', 'psychic'], ''), 'poison').mult, 0, '메타그로스 독');
eq(at(TM.defense(['steel', 'dragon'], ''), 'grass').mult, 0.25, '브리두라스 풀');
eq(at(TM.defense(['normal'], ''), 'ghost').mult, 0, '고스트→노말');
eq(at(TM.defense(['ghost'], ''), 'normal').mult, 0, '노말→고스트');
eq(at(TM.defense(['ground'], ''), 'flying').mult, 1, '비행→땅');

// 특성
eq(at(TM.defense(['dragon'], '부유'), 'ground'), { mult: 0, ability: '부유' }, '부유');
const marill = TM.defense(['water', 'fairy'], '두꺼운지방');
eq(at(marill, 'fire'), { mult: 0.25, ability: '두꺼운지방' }, '두꺼운지방 불꽃 (불꽃→페어리 = 1)');
eq(at(TM.defense(['water', 'dragon'], '두꺼운지방'), 'fire').mult, 0.125, '두꺼운지방 0.125');
eq(at(marill, 'ice'), { mult: 0.25, ability: '두꺼운지방' }, '두꺼운지방 얼음');
eq(at(marill, 'grass'), { mult: 2, ability: '' }, '두꺼운지방 무관 타입');
const filt = TM.defense(['grass', 'flying'], '필터');
eq(at(filt, 'ice'), { mult: 3, ability: '필터' }, '필터 4→3');
eq(at(filt, 'fire'), { mult: 1.5, ability: '필터' }, '필터 2→1.5');
eq(at(filt, 'ground'), { mult: 0, ability: '' }, '필터 0 그대로');
eq(at(TM.defense(['grass'], '두꺼운지방'), 'fire'), { mult: 1, ability: '두꺼운지방' }, '두꺼운지방 2→1');
const dry = TM.defense(['water'], '건조피부');
eq(at(dry, 'water'), { mult: 0, ability: '건조피부' }, '건조피부 물');
eq(at(dry, 'fire'), { mult: 0.625, ability: '건조피부' }, '건조피부 불꽃');
eq(at(TM.defense(['water', 'dragon'], '건조피부'), 'fire').mult, 0.3125, '건조피부 0.3125');
eq(at(TM.defense(['normal'], '복슬복슬'), 'fire').mult, 2, '복슬복슬');
const wg = TM.defense(['bug', 'ghost'], '불가사의부적');
eq(at(wg, 'water'), { mult: 0, ability: '불가사의부적' }, '원더가드 등배→0');
eq(at(wg, 'fire'), { mult: 2, ability: '' }, '원더가드 약점 그대로');
eq(at(wg, 'normal'), { mult: 0, ability: '' }, '원더가드 원래 0');
eq(TM.defense(['water'], '없는특성'), TM.defense(['water'], ''), '모르는 특성 = 타입만');

// 판정 (스펙 §3.4 — 1 에서 먼 쪽)
eq([0, 0.125, 0.3125, 0.25, 0.5, 0.625, 1, 1.25, 1.5, 2, 2.5, 3, 4].map(TM.grade),
  ['immune', 'quarter', 'quarter', 'quarter', 'half', 'half', 'neutral', 'double', 'double', 'double', 'quad', 'quad', 'quad'], 'grade');

// fromSlot
const SL = ctx.nuoSlotRead;
const mk = (t1, t2, ab) => ({ pokemon: { name: { kr: 'x' }, first_type: t1, second_type: t2, ability: ab } });
eq(TM.fromSlot({}), null, '빈 슬롯');
eq(TM.fromSlot({ pokemon: { name: '' } }), null, '이름 없는 슬롯');
eq(TM.fromSlot(mk('', '', '')), null, '타입 없음');
eq(TM.fromSlot(mk('Water', 'flying', '')), TM.defense(['water', 'flying'], ''), '대문자 타입');
eq(TM.fromSlot(mk('dragon', '', { kr: '부유', en: 'Levitate' })), TM.defense(['dragon'], '부유'), '특성 객체');
eq(TM.fromSlot(mk('dragon', 'dragon', ' 부유 ')), TM.defense(['dragon'], '부유'), '중복 타입·공백 특성');
// 종을 바꾸면 사이트는 first_type 만 갱신 — 옛 second_type 이 남음 (2026-11-18 실측: 갸라도스 → 킬가르도 = steel/flying). 도감 행 name.types 우선.
const aegi = { pokemon: { name: { kr: '킬가르도', types: ['Steel', 'Ghost'] }, first_type: 'steel', second_type: 'flying', ability: '' } };
eq(TM.fromSlot(aegi), TM.defense(['steel', 'ghost'], ''), '도감 행 types 우선');
eq(SL.types(aegi), ['steel', 'ghost'], 'slotRead.types');
eq(SL.types({ pokemon: { name: { kr: 'x', types: [] }, first_type: 'Ground' } }), ['ground'], 'types 비면 first_type');
eq(SL.types({}), [], '빈 슬롯 types');
assert(SL, 'slotRead 로드');

// 집계 (0 은 반감에 셈, hot = 약점 − 반감 ≥ 2)
const water = TM.defense(['water'], '');
const ground = TM.defense(['ground'], '');
const grass = TM.defense(['grass'], '');
const e = TM.TYPES.indexOf('electric');
eq(TM.summarize([water, water, water, ground])[e], { weak: 3, resist: 1, hot: true }, '약점3 반감1');
eq(TM.summarize([water, water, water, ground, grass])[e], { weak: 3, resist: 2, hot: false }, '약점3 반감2');
eq(TM.summarize([filt, filt])[TM.TYPES.indexOf('fire')], { weak: 2, resist: 0, hot: true }, '필터 1.5 도 약점');
eq(TM.summarize([TM.defense(['grass'], '두꺼운지방')])[TM.TYPES.indexOf('fire')], { weak: 0, resist: 0, hot: false }, '1배는 집계 안 함');
eq(TM.summarize([]).length, 18, '빈 파티 집계');

// 특성 한글 키 ↔ 사이트 이름 맵 (표기가 바뀌면 여기서 걸림)
// 메가솔라처럼 PokeAPI 맵에 없는 챔피언스 특성은 modifiers.json nameKo 에서 (2026-11-19)
const modAb = require(path.join(EXT, 'modifiers.json')).abilities;
const byMod = {};
Object.keys(modAb).forEach((slug) => { if (modAb[slug].nameKo) byMod[modAb[slug].nameKo] = slug; });
const byKo = Object.assign({}, byMod, require(path.join(EXT, 'abilityKoFallback.json')).byKo, require(path.join(EXT, 'abilityKoMap.json')).byKo);
Object.keys(TM._slugOf).forEach((ko) => eq(byKo[ko], TM._slugOf[ko], '특성 이름 ' + ko));

// ── 공격 커버리지 (스펙 2026-11-19 party-attack-coverage)
const mv = (id, type, dc) => ({ name: { id: id, type: type }, damage_class: dc || 'Physical' });
const mon = (ab, moves, types) => ({ pokemon: { name: { kr: 'x', types: types || ['Normal'] }, ability: ab, moves: moves } });
const types = (list) => list.map((x) => x.type);
const best = (slot, defs, terr) => Math.max(0, ...TM.attacks(slot, terr || []).map((x) => TM.hitMult(x, defs)));

eq(Object.keys(TM.TYPE_KO || {}).length, 18, 'TYPE_KO 18');
// 제외: 변화기·글자만 친 기술·고정 데미지·빈 칸
eq(TM.attacks(mon('', [mv('protect', 'Normal', 'Status'), { name: '사이코쇼크', name_kr: '', type: '', power: 0, damage_class: '' },
  mv('seismictoss', 'Fighting'), null]), []), [], '제외');
eq(TM.attacks({}, []), [], '빈 슬롯');
// 타입: 영문, 비면 한글
eq(types(TM.attacks(mon('', [mv('earthquake', 'Ground'), { name: { id: 'surf' }, type: '물', damage_class: 'Special' }]), [])), ['ground', 'water'], '영문·한글 타입');
// 웨더볼 = 자기 날씨 특성
eq(types(TM.attacks(mon('가뭄', [mv('weatherball', 'Normal', 'Special')]), [])), ['fire'], '가뭄 웨더볼');
eq(types(TM.attacks(mon('잔비', [mv('weatherball', 'Normal', 'Special')]), [])), ['water'], '잔비 웨더볼');
eq(types(TM.attacks(mon('메가솔라', [mv('weatherball', 'Normal', 'Special')]), [])), ['fire'], '메가솔라 웨더볼');
eq(types(TM.attacks(mon('', [mv('weatherball', 'Normal', 'Special')]), ['water'])), ['normal'], '날씨 없음 = 노말 (파티 필드 무관)');
// 대지의파동 = 파티 필드 메이커
const tp = mon('메가런처', [mv('terrainpulse', 'Normal', 'Special')]);
eq(TM.partyTerrains([mon('사이코메이커', []), tp, mon('그래스메이커', []), mon('사이코메이커', []), {}]), ['psychic', 'grass'], 'partyTerrains');
eq(types(TM.attacks(tp, ['psychic', 'grass'])), ['psychic', 'grass'], '대지의파동 둘');
eq(types(TM.attacks(tp, [])), ['normal'], '필드 없음 = 노말');
// 스킨·노말스킨
eq(types(TM.attacks(mon('스카이스킨', [mv('return', 'Normal'), mv('earthquake', 'Ground')]), [])), ['flying', 'ground'], '스카이스킨');
eq(types(TM.attacks(mon('페어리스킨', [mv('weatherball', 'Normal', 'Special')]), [])), ['fairy'], '날씨 없는 웨더볼 + 스킨');
eq(types(TM.attacks(mon('노말스킨', [mv('thunderbolt', 'Electric', 'Special')]), [])), ['normal'], '노말스킨');
// 배짱·심안
eq(best(mon('배짱', [mv('closecombat', 'Fighting')]), ['ghost']), 1, '배짱 격투→고스트 1');
eq(best(mon('심안', [mv('return', 'Normal')]), ['ghost', 'normal']), 1, '심안 노말→고스트/노말');
eq(best(mon('', [mv('return', 'Normal')]), ['ghost']), 0, '특성 없음 노말→고스트 0');
// 특수 상성 기술
const fd = mon('', [mv('freezedry', 'Ice', 'Special')]);
eq(best(fd, ['water', 'flying']), 4, '프리즈드라이 물/비행');
eq(best(fd, ['water']), 2, '프리즈드라이 물');
const fp = mon('', [mv('flyingpress', 'Fighting')]);
eq(best(fp, ['grass', 'fighting']), 4, '플라잉프레스 풀/격투');
eq(best(fp, ['steel']), 1, '플라잉프레스 강철');
const ta = mon('', [mv('thousandarrows', 'Ground')]);
eq(best(ta, ['flying']), 1, '사우전드애로 비행');
eq(best(ta, ['flying', 'steel']), 2, '사우전드애로 비행/강철');
// coverage
const cov = TM.coverage([mon('', [mv('thunderbolt', 'Electric', 'Special')]), mon('', []), mon('', [mv('icebeam', 'Ice', 'Special'), mv('surf', 'Water', 'Special')])]);
eq(cov.length, 171, '171칸');
eq(cov.filter((c) => c.a === c.b).length, 18, '대각선 18');
eq([cov[0].a, cov[0].b, cov[1].b, cov[18].a, cov[18].b], ['normal', 'normal', 'fire', 'fire', 'fire'], '칸 순서');
const cell = (a, b) => cov.find((c) => c.a === a && c.b === b);
eq(cell('water', 'flying').hits, [{ col: 0, mult: 4 }], '물/비행 (냉동빔 1·파도타기 0.5 = 안 셈)');
eq(cell('water', 'grass').hits, [], '물/풀 0마리');
eq(cell('flying', 'flying').hits.map((h) => h.col), [0, 2], '단일 비행 = 파티 순');
eq(cell('ground', 'flying').hits, [{ col: 2, mult: 4 }], '땅/비행 (전기 0)');
eq(cell('water', 'water').hits, [{ col: 0, mult: 2 }], '단일 물');
eq(cell('steel', 'steel').hits, [], '강철 0마리');
assert(cov.every((c) => c.hits.every((h) => h.col !== 1)), '기술 없는 슬롯(col 1)은 안 셈');

// ── 도감 토글 (스펙 §3.5)
const rows = [
  { kr: '킬가르도', types: ['Steel', 'Ghost'], sprite: 's1' },
  { kr: '단칼빙', types: ['Steel', 'Ghost'], sprite: 's2' },
  { kr: '메가 갸라도스', types: ['Water', 'Dark'], sprite: 's3' },
  { kr: '킬가르도', types: ['Steel', 'Ghost'], sprite: 'dup' },
  { kr: '하마돈', types: ['Ground'], sprite: '' },
  { kr: '이상한것', types: [], sprite: '' },
  { kr: '로토무', types: ['Electric', 'Ghost'], sprite: '' },
  { kr: '로토무 (히트)', types: ['Electric', 'Fire'], sprite: '' },
  { kr: '로토무 (워시)', types: ['Electric', 'Water'], sprite: '' },
  { kr: '에써르 ♂', types: ['Psychic', 'Normal'], sprite: '' },
  { kr: '에써르 ♀', types: ['Psychic', 'Normal'], sprite: '' },
  { kr: '킬가르도 (블레이드)', types: ['Steel', 'Ghost'], sprite: '' }
];
const dex = TM.legalDex(rows, ['킬가르도', '메가갸라도스', '하마돈', '이상한것', '레귤에만있음', '로토무', '로토무(폼체인지)', '에써르(수컷)']);
eq(dex.map((p) => p.kr), ['킬가르도', '메가 갸라도스', '하마돈', '로토무', '로토무 (히트)', '로토무 (워시)', '에써르 ♂'],
  'legalDex 레귤만·공백 무시·중복 첫 행·타입 없음 뺌·폼 표기 차이 = 기본 이름 (같은 타입 접음)');
eq(dex[0].types, ['steel', 'ghost'], 'legalDex 타입 소문자');
eq(TM.dexForPair(dex, 'ghost', 'steel').map((p) => p.kr), ['킬가르도'], 'dexForPair 순서 무관');
eq(TM.dexForPair(dex, 'ground', 'ground').map((p) => p.kr), ['하마돈'], 'dexForPair 단일');
eq(TM.dexForPair(dex, 'steel', 'steel'), [], 'dexForPair 단일은 타입 1개만');
eq(TM.legalDex(null, null), [], 'legalDex 빈 입력');

console.log('smoke-type-matchup OK');
