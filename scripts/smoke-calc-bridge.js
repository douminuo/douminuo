'use strict';

/**
 * 계산기 자동입력 전 구간 smoke — 슬롯 → SW(GET_CALC_PAYLOADS_FROM_SLOT) → calcFillBridge → 가짜 Nuxt state.
 * sw-snapshot.js 는 SW 페이로드까지만 봐서, 페이로드 ↔ bridge 해석이 어긋나는 버그
 * (수비 성격 배율 bc2352f, 사이코쇼크 8061f1a)는 여기서 잡는다.
 *   node scripts/smoke-calc-bridge.js                 고정 assert
 *   node scripts/smoke-calc-bridge.js --dump out.json  위 + "슬롯 → state" 전체 덤프 (리팩터 전후 비교, 비교 대상 = state 만)
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadSW, F, slot, stats, mv, EMPTY_MV } = require('./lib/swHarness');

const BRIDGE_SRC = fs.readFileSync(path.join(__dirname, '..', 'extension', 'calcFillBridge.js'), 'utf8');
const sw = loadSW(path.join(__dirname, '..', 'extension'));

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

/** 새 window 에 bridge 를 올림. post(msg) → bridge 응답 (없으면 undefined). */
function mountBridge(state, pathname) {
  const listeners = [];
  const results = [];
  const win = {
    console,
    location: { pathname: pathname || '/' },
    __NUXT__: state ? { state } : null,
    addEventListener(type, fn) {
      if (type === 'message') listeners.push(fn);
    },
    postMessage(data) {
      if (data && data.source === 'nuo-calc-page') results.push(data);
      else listeners.forEach((fn) => fn({ source: self, data }));
    },
  };
  vm.createContext(win);
  // bridge 안의 window = vm 전역 프록시 (win 과 다른 객체) — ev.source 가드가 이걸 비교함
  const self = vm.runInContext('this', win);
  win.window = self;
  vm.runInContext(BRIDGE_SRC, win);
  return function post(msg) {
    win.postMessage(msg);
    return results.pop();
  };
}

const DEX = ['니드킹', '마릴리', '킬가르도 (블레이드)', '킬가르도', '망나뇽', '마임맨', '하마돈'].map((kr, i) => ({ kr, id: 'p' + i }));

/** 페이지 공격 기술: null = 없음. */
function freshState(page, atkMove) {
  const s = { '$spokemon_list.champions': DEX };
  if (page === 'speed') {
    s['$sspeed.champions.attacker'] = {};
    s['$sspeed.champions.defender'] = {};
  } else {
    // cc·hp_percent = 사이트 계산기 양쪽에 늘 있는 칸 (2026-12-11 실측) — bridge 는 있는 칸에만 씀
    s['$scalculator.champions.attacker'] = { move: atkMove || '', cc: '', hp_percent: 100 };
    s['$scalculator.champions.defender'] = { cc: '', hp_percent: 100 };
  }
  return s;
}

/**
 * calcFill.orchestrateCalcFillFromSlot 과 같은 흐름 (메시지 V31 { side, payload, page }).
 * @returns {Promise<{ err: string } | { ok: boolean, error?: string, side: object }>}
 */
async function fill(slotData, side, page, atkMove, prevState, moveIndex, moveOnly) {
  const bg = await sw.send({ type: 'GET_CALC_PAYLOADS_FROM_SLOT', slot: slotData, side, page, moveIndex });
  if (!bg || !bg.ok) return { err: (bg && bg.error) || 'no_bg' };
  if (!bg.payload) return { err: 'no_valid_payload' };
  const state = prevState || freshState(page, atkMove);
  const r = mountBridge(state, page === 'speed' ? '/speed' : '/')({
    source: 'nuo-calc-ext', type: 'NUO_APPLY_CALC_V33', requestId: 'r', side, payload: bg.payload, page, moveOnly,
  });
  const key = page === 'speed' ? '$sspeed.champions.' + side : '$scalculator.champions.' + side;
  return { ok: !!(r && r.ok), error: r && r.error, side: state[key] };
}

// 장난꾸러기(방어↑ 특공↓) 하마돈: 방어 SP 2, 특방 SP 32
const hippo = slot(6, {
  name: { id: 'hippowdon', db_en: 'hippowdon', smogon_id: 'hippowdon', name: 'Hippowdon', kr: '하마돈', types: ['Ground'] },
  name_kr: '하마돈', sprite: '', first_type: 'ground',
  personality: { name: '장난꾸러기', up: '방어', down: '특공', display: '장난꾸러기' },
  stats: stats([2, 0, 2, 0, 32, 0], [215, 132, 154, 79, 124, 67]),
  moves: [mv('earthquake', 'Earthquake', '지진', 'Ground', '땅', 100, 'Physical'), EMPTY_MV, EMPTY_MV, EMPTY_MV],
});
const FIX = Object.assign({}, F, { hippo });

const ATK_MOVES = {
  physical: { damage_class: 'Physical', name: { id: 'earthquake' } },
  special: { damage_class: 'Special', name: { id: 'psychic' } },
  psyshock: { damage_class: 'Special', name: { id: 'psyshock' } },
  secretsword: { damage_class: 'Special', name: { id: 'secretsword' } },
  none: null,
};

async function run() {
  // --- 고정 assert ---
  let r = await fill(hippo, 'defender', 'calc', ATK_MOVES.special);
  assert(r.ok && r.side.effort === 32 && r.side.personality === 1, 'hippo vs special: ' + JSON.stringify([r.side && r.side.effort, r.side && r.side.personality]));
  r = await fill(hippo, 'defender', 'calc', ATK_MOVES.physical);
  assert(r.ok && r.side.effort === 2 && r.side.personality === 1.1, 'hippo vs physical: ' + JSON.stringify([r.side.effort, r.side.personality]));
  r = await fill(hippo, 'defender', 'calc', ATK_MOVES.psyshock);
  assert(r.ok && r.side.effort === 2 && r.side.personality === 1.1, 'hippo vs psyshock: ' + JSON.stringify([r.side.effort, r.side.personality]));
  // 신비의칼: 2026-11-30 사이트 패치로 방어 칸 (게임과 같음).
  r = await fill(hippo, 'defender', 'calc', ATK_MOVES.secretsword);
  assert(r.ok && r.side.effort === 2 && r.side.personality === 1.1, 'hippo vs secretsword (site = def): ' + JSON.stringify([r.side.effort, r.side.personality]));
  // 공격측: 물리기 슬롯 → 공격 칸 (마릴리 고집 = 공격 1.1), 특수기 슬롯 → 특공 칸 (마임맨)
  r = await fill(F.azumarill, 'attacker', 'calc');
  assert(r.ok && r.side.effort === 32 && r.side.personality === 1.1, 'azumarill attacker: ' + JSON.stringify([r.side.effort, r.side.personality]));
  r = await fill(F.mrmime_single_en_item, 'attacker', 'calc');
  assert(r.ok && r.side.effort === 32 && r.side.personality === 1, 'mrmime attacker: ' + JSON.stringify([r.side.effort, r.side.personality]));
  // 스피드: 망나뇽 스피드 SP 32
  r = await fill(F.dragonite, 'attacker', 'speed');
  assert(r.ok && r.side.effort === 32, 'dragonite speed attacker: ' + JSON.stringify(r.side && r.side.effort));
  r = await fill(F.dragonite, 'defender', 'speed');
  assert(r.ok && r.side.effort === 32, 'dragonite speed defender: ' + JSON.stringify(r.side && r.side.effort));

  // 상태이상 구슬 (2026-12-11): cc = 구슬 상태 (면역이면 없음), 구슬 없으면 비움. hp_percent = 특성이 바뀔 때만 100.
  const withMon = (base, pk) => Object.assign({}, base, { pokemon: Object.assign({}, base.pokemon, pk) });
  const FLAME = { en: 'Flame Orb', kr: '화염구슬' };
  const TOXIC = { en: 'Toxic Orb', kr: '맹독구슬' };
  const site = freshState('calc');
  Object.assign(site['$scalculator.champions.attacker'], { cc: { en: 'Toxic', kr: '맹독' }, hp_percent: 33, ability: { en: 'torrent', kr: '급류' } });
  r = await fill(withMon(F.azumarill, { equipment: FLAME, ability: '근성' }), 'attacker', 'calc', null, site);
  assert(r.ok && r.side.cc && r.side.cc.en === 'Burn' && r.side.hp_percent === 100, 'flame orb guts: ' + JSON.stringify([r.side.cc, r.side.hp_percent]));
  r = await fill(F.azumarill, 'attacker', 'calc', null, site);
  assert(r.ok && r.side.cc === '' && r.side.hp_percent === 100, 'no orb clears cc: ' + JSON.stringify([r.side.cc, r.side.hp_percent]));
  site['$scalculator.champions.attacker'].hp_percent = 33; // 사이트 watcher 가 내린 것처럼
  r = await fill(F.azumarill, 'attacker', 'calc', null, site);
  assert(r.side.hp_percent === 33, 'same ability keeps hp 33: ' + r.side.hp_percent);
  r = await fill(withMon(F.azumarill, { equipment: TOXIC }), 'defender', 'calc', ATK_MOVES.physical);
  assert(r.ok && r.side.cc && r.side.cc.en === 'Toxic', 'toxic orb defender: ' + JSON.stringify(r.side.cc));
  // 면역: 독 타입 니드킹 + 맹독구슬, 수의베일 + 화염구슬
  r = await fill(withMon(F.nidoking, { equipment: TOXIC }), 'attacker', 'calc');
  assert(r.ok && !r.side.cc, 'poison type immune: ' + JSON.stringify(r.side.cc));
  r = await fill(withMon(F.azumarill, { equipment: FLAME, ability: '수의베일' }), 'attacker', 'calc');
  assert(r.ok && !r.side.cc, 'water veil immune: ' + JSON.stringify(r.side.cc));
  r = await fill(withMon(F.azumarill, { equipment: FLAME, ability: '서투름' }), 'attacker', 'calc');
  assert(r.ok && !r.side.cc, 'klutz = orb inert: ' + JSON.stringify(r.side.cc));

  // 공격 기술 고르기 = 슬롯만 (CALC_MOVE_PICK_PLAN): 위력 변동 → 그 기술 위력 40, 글자만 친 기술·변화기만 → 몸통박치기
  const atkMove = async (s) => (await fill(s, 'attacker', 'calc')).side;
  r = await atkMove(F.variable_only);
  assert(r.move.name.id === 'gyroball' && r.move.name.basePower === 40 && r.move.name.category === 'Physical' && r.effort === 32, 'variable only: ' + JSON.stringify([r.move.name, r.effort]));
  r = await atkMove(F.text_then_variable);
  assert(r.move.name.id === 'grassknot' && r.move.name.category === 'Special' && r.effort === 32, 'text + variable: ' + JSON.stringify([r.move.name, r.effort]));
  for (const k of ['text_only', 'status_only']) {
    r = await atkMove(F[k]);
    assert(r.move.name.id === 'tackle', k + ' = tackle: ' + JSON.stringify(r.move.name));
  }
  // 위력 고정이 위력 변동보다 먼저 (순서 무관)
  const mixed = JSON.parse(JSON.stringify(F.variable_only));
  mixed.pokemon.moves[3] = mv('ironhead', 'Iron Head', '아이언헤드', 'Steel', '강철', 80, 'Physical');
  r = await atkMove(mixed);
  assert(r.move.name.id === 'ironhead' && r.move.name.basePower === 80, 'fixed before variable: ' + JSON.stringify(r.move.name));
  // F1 기술 칩 (2026-12-12): moveIndex = 그 칸 공격 기술. 물리→특수면 칸·성격도 특수 기준 (고집 = 공격↑ 특공↓).
  // 변화기·빈 칸·범위 밖·문자열은 지금처럼 첫 공격 기술.
  const chipMime = slot(5, {
    name: { id: 'mrmime', db_en: 'mr-mime', smogon_id: 'mrmime', name: 'Mr. Mime', kr: '마임맨', types: ['Psychic', 'Fairy'] },
    name_kr: '마임맨', sprite: '', first_type: 'psychic', second_type: 'fairy',
    personality: { name: '고집', up: '공격', down: '특공', display: '고집' },
    stats: stats([0, 32, 0, 2, 0, 32], [125, 85, 85, 110, 140, 142]),
    moves: [mv('earthquake', 'Earthquake', '지진', 'Ground', '땅', 100, 'Physical'), mv('psychic', 'Psychic', '사이코키네시스', 'Psychic', '에스퍼', 90, 'Special'),
      mv('calmmind', 'Calm Mind', '명상', 'Psychic', '에스퍼', 0, 'Status'), EMPTY_MV],
  });
  const chip = async (mi) => (await fill(chipMime, 'attacker', 'calc', null, null, mi)).side;
  r = await chip(undefined);
  assert(r.move.name.id === 'earthquake' && r.effort === 32 && r.personality === 1.1, 'chip no index: ' + JSON.stringify([r.move.name.id, r.effort, r.personality]));
  r = await chip(1);
  assert(r.move.name.id === 'psychic' && r.move.name.kr === '사이코키네시스' && r.effort === 2 && r.personality === 0.9, 'chip index 1: ' + JSON.stringify([r.move.name.id, r.effort, r.personality]));
  for (const mi of [2, 3, 7, '1', 1.5, -1]) {
    r = await chip(mi);
    assert(r.move.name.id === 'earthquake', 'chip fallback ' + JSON.stringify(mi) + ': ' + r.move.name.id);
  }
  // 칩 클릭 = moveOnly (사용자 2026-12-12 B안): 기술 + 그 기술 분류의 능력치·개체값·성격 칸만 슬롯 값, 나머지는 사용자가 바꾼 값 유지.
  // (사이트 드롭다운으로 물리→특수를 바꾸면 능력치 칸이 공격 SP 그대로 남음 — 실측 2026-12-12. 칩은 슬롯 특공 SP 로 다시 씀.)
  const hand = (await fill(chipMime, 'attacker', 'calc')).side;
  Object.assign(hand, { level: 77, hp_percent: 40, cc: { en: 'Paralysis', kr: '마비' }, rankup: 2,
    ability: { en: 'Filter', kr: '필터' }, equipment: { en: 'Leftovers', kr: '먹다남은음식' }, weather: { en: 'Rain', kr: '비' } });
  const handState = freshState('calc');
  handState['$scalculator.champions.attacker'] = hand;
  const nameBefore = hand.name;
  r = await fill(chipMime, 'attacker', 'calc', null, handState, 1, true);
  assert(r.ok && r.side.move.name.id === 'psychic' && r.side.effort === 2 && r.side.personality === 0.9, 'moveOnly switches cell: ' + JSON.stringify([r.side.move.name.id, r.side.effort, r.side.personality]));
  assert(r.side.name === nameBefore && r.side.level === 77 && r.side.hp_percent === 40 && r.side.cc.kr === '마비' && r.side.rankup === 2 &&
    r.side.ability.kr === '필터' && r.side.equipment.kr === '먹다남은음식' && r.side.weather.kr === '비', 'moveOnly keeps hand edits: ' + JSON.stringify(r.side));
  // 수비측 다시 채우기 (사용자 2026-12-12): 공격 기술 분류가 바뀌면 수비 내구 칸(SP·개체값·성격)만 슬롯 값, 같은 칸이면 손댄 값 그대로.
  {
    const st = freshState('calc', ATK_MOVES.physical);
    const post = mountBridge(st);
    const dpl = (await sw.send({ type: 'GET_CALC_PAYLOADS_FROM_SLOT', slot: hippo, side: 'defender', page: 'calc' })).payload;
    const send = (extra) => post(Object.assign({ source: 'nuo-calc-ext', type: 'NUO_APPLY_CALC_V33', requestId: 'r', side: 'defender', payload: dpl, page: 'calc' }, extra));
    const att = st['$scalculator.champions.attacker'];
    const def = st['$scalculator.champions.defender'];
    send({});
    assert(def.effort === 2 && def.personality === 1.1, 'def fill physical: ' + JSON.stringify([def.effort, def.personality]));
    Object.assign(def, { hp_effort: 5, level: 60, ability: { en: 'Filter', kr: '필터' }, effort: 10 });
    const defName = def.name;
    r = send({ moveOnly: true });
    assert(r.ok && def.effort === 10, 'def same cell keeps hand SP: ' + def.effort);
    att.move = ATK_MOVES.special;
    r = send({ moveOnly: true });
    assert(r.ok && def.effort === 32 && def.personality === 1, 'def follows special: ' + JSON.stringify([def.effort, def.personality]));
    assert(def.name === defName && def.hp_effort === 5 && def.level === 60 && def.ability.kr === '필터', 'def refill keeps hand edits: ' + JSON.stringify(def));
    att.move = ATK_MOVES.psyshock;
    send({ moveOnly: true });
    assert(def.effort === 2 && def.personality === 1.1, 'def follows psyshock: ' + JSON.stringify([def.effort, def.personality]));
    def.effort = 10;
    send({ moveOnly: true, force: true });
    assert(def.effort === 2, 'def force rewrites same cell: ' + def.effort);
  }
  // 영문 slug 문자열 이름 + 분류·위력 있음 → 골라짐, id 풀림
  const slugName = JSON.parse(JSON.stringify(F.text_only));
  slugName.pokemon.moves[0] = { name: 'play-rough', name_kr: '', type: '페어리', power: 90, damage_class: 'Physical' };
  r = await atkMove(slugName);
  assert(r.move.name.id === 'playrough' && r.move.name.name === 'Play Rough' && r.move.name.type === 'Fairy', 'english slug string: ' + JSON.stringify(r.move.name));
  assert(sw.net.every((l) => l.indexOf('pokeapi.co/api/v2/move/') === -1), 'no PokéAPI move fetch: ' + JSON.stringify(sw.net));

  // bridge 단독 오류 코드 — 매퍼(mapCalcFillError)가 아는 코드
  const bg = await sw.send({ type: 'GET_CALC_PAYLOADS_FROM_SLOT', slot: hippo, side: 'defender', page: 'calc' });
  const msg = { source: 'nuo-calc-ext', type: 'NUO_APPLY_CALC_V33', requestId: 'r', side: 'defender', payload: bg.payload, page: 'calc' };
  // 옛 타입 V32 은 무시 (페이지에 남은 옛 bridge 와 섞이지 않게)
  r = mountBridge(freshState('calc', ATK_MOVES.physical))(Object.assign({}, msg, { type: 'NUO_APPLY_CALC_V32' }));
  assert(r === undefined, 'V32 must be ignored: ' + JSON.stringify(r));
  // 빈 칸 = SW 응답 실패 (화면 문구는 calcFill 의 mapCalcFillError)
  const empty = await sw.send({ type: 'GET_CALC_PAYLOADS_FROM_SLOT', slot: F.meta_only, side: 'defender', page: 'calc' });
  assert(empty && !empty.ok && empty.error === 'empty_slot', 'empty slot code: ' + JSON.stringify(empty));
  const noDex = freshState('calc', ATK_MOVES.physical);
  noDex['$spokemon_list.champions'] = [{ kr: '없는종', id: 'x' }];
  r = mountBridge(noDex)(msg);
  assert(r && !r.ok && r.error === 'species_not_in_def_dex', 'unknown species code: ' + JSON.stringify(r));
  r = mountBridge(null)(msg);
  assert(r && r.error === 'nuxt_state_not_found', 'no nuxt code: ' + JSON.stringify(r));

  // F3 읽기: 사이코쇼크 = 수비 B 칸, 특수 = 공격 C 칸, {en,kr} 칸 → 한글
  const rs = freshState('calc', { damage_class: 'Special', name: { id: 'psyshock', kr: '사이코쇼크' } });
  Object.assign(rs['$scalculator.champions.attacker'], { name: { kr: '마임맨' }, effort: 32, personality: 1.1, rankup: 0,
    equipment: { en: 'Choice Specs', kr: '구애안경' }, ability: '', weather: { en: 'Rain', kr: '비' }, field: '' });
  Object.assign(rs['$scalculator.champions.defender'], { name: { kr: '하마돈' }, hp_effort: 32, effort: 2, personality: 1 });
  r = mountBridge(rs)({ source: 'nuo-calc-ext', type: 'NUO_READ_CALC_V1', requestId: 'q' });
  assert(r && r.ok && r.type === 'NUO_CALC_READ_RESULT' && r.attacker.cat === 'C' && r.attacker.moveKo === '사이코쇼크' &&
    r.attacker.itemKo === '구애안경' && r.attacker.weatherKo === '비' && r.defender.cat === 'B' && r.defender.hpSp === 32,
    'read calc: ' + JSON.stringify(r));
  r = mountBridge(null)({ source: 'nuo-calc-ext', type: 'NUO_READ_CALC_V1', requestId: 'q' });
  assert(r && !r.ok && r.error === 'vue_calc_not_found', 'read calc no nuxt: ' + JSON.stringify(r));

  // --- 회귀 점검 (CHANGELOG 버그 수정, 2026-11-10) ---
  // 2.0.1 우격다짐·이판사판·연속기 타수: 공격측 move.name(기술 객체)에 부가효과·반동·타수가 실려야 사이트가 보정함.
  // 기대값 = 게임 규칙: 불꽃엄니 = 화상·풀죽음 부가효과, 플레어드라이브 = 반동기, 고드름침 = 2~5타.
  const oneMove = (m) => slot(1, {
    name: { id: 'nidoking', db_en: 'nidoking', smogon_id: 'nidoking', name: 'Nidoking', kr: '니드킹', types: ['Poison', 'Ground'] },
    name_kr: '니드킹', sprite: '', first_type: 'poison', second_type: 'ground',
    stats: stats([0, 32, 0, 0, 0, 0], [156, 154, 97, 105, 95, 105]), moves: [m, EMPTY_MV, EMPTY_MV, EMPTY_MV],
  });
  r = await atkMove(oneMove(mv('firefang', 'Fire Fang', '불꽃엄니', 'Fire', '불꽃', 65, 'Physical')));
  assert(r.move.name.id === 'firefang' && r.move.name.secondaries, 'fire fang secondaries: ' + JSON.stringify(r.move.name));
  r = await atkMove(oneMove(mv('flareblitz', 'Flare Blitz', '플레어드라이브', 'Fire', '불꽃', 120, 'Physical')));
  assert(r.move.name.id === 'flareblitz' && r.move.name.recoil, 'flare blitz recoil: ' + JSON.stringify(r.move.name));
  r = await atkMove(oneMove(mv('iciclespear', 'Icicle Spear', '고드름침', 'Ice', '얼음', 25, 'Physical')));
  assert(JSON.stringify(r.move.name.multihit) === '[2,5]', 'icicle spear multihit: ' + JSON.stringify(r.move.name));

  // 1.4.0 날씨·필드: 공격측 특성의 날씨·필드가 계산기 칸에 {en,kr} 로. 이름 = 게임 한국어 표기 (모래바람·일렉트릭필드).
  const sandHippo = JSON.parse(JSON.stringify(hippo));
  sandHippo.pokemon.ability = '모래날림';
  r = await fill(sandHippo, 'attacker', 'calc');
  assert(r.ok && r.side.weather && r.side.weather.kr === '모래바람' && r.side.weather.en === 'Sand', 'sand stream weather: ' + JSON.stringify(r.side && r.side.weather));
  const surge = JSON.parse(JSON.stringify(F.nidoking));
  surge.pokemon.ability = '일렉트릭메이커';
  r = await fill(surge, 'attacker', 'calc');
  assert(r.ok && r.side.field && r.side.field.kr === '일렉트릭필드' && r.side.field.en === 'Electric Terrain', 'electric surge field: ' + JSON.stringify(r.side && r.side.field));

  // 2.0.2 계산기 오류 문구 영문 코드: SW 응답·bridge·calcFill 이 낼 수 있는 코드마다 mapCalcFillError 가 한글 문구 (원문과 다름).
  // 기대값 = 매퍼 표 자체. 코드 출처: background GET_CALC_PAYLOADS_FROM_SLOT / calcPayload reject / calcFillBridge error: / calcFill·calcFillShared reject.
  const shared = { console, setTimeout: () => 0 }; // 로드 시 hydration 폴백 타이머(12초)는 안 돌림
  shared.globalThis = shared.self = shared.window = shared;
  vm.createContext(shared);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'extension', 'calcFillShared.js'), 'utf8'), shared);
  const CODES = ['calc_payload_unavailable', 'empty_slot', 'no_species',
    'no_valid_payload', 'nuxt_state_not_found', 'calc_dex_not_ready', 'speed_state_not_found', 'vue_calc_not_found',
    'species_not_in_dex', 'species_not_in_def_dex', 'species_not_in_speed_dex', 'species_not_in_speed_def_dex',
    'calc_apply_timeout', 'bridge_inject_failed', ''];
  const unmapped = CODES.filter((c) => { const m = shared.mapCalcFillError(c); return m === c || !/[가-힣]/.test(m); });
  assert(unmapped.length === 0, 'calc error codes without Korean text: ' + JSON.stringify(unmapped));

  // --- 덤프 ---
  const dumpAt = process.argv.indexOf('--dump');
  if (dumpAt !== -1) {
    const out = {};
    for (const [k, s] of Object.entries(FIX)) {
      out['calc attacker ' + k] = await fill(s, 'attacker', 'calc');
      for (const [mk, m] of Object.entries(ATK_MOVES)) out['calc defender ' + k + ' vs ' + mk] = await fill(s, 'defender', 'calc', m);
      for (const side of ['attacker', 'defender']) out['speed ' + side + ' ' + k] = await fill(s, side, 'speed');
    }
    fs.writeFileSync(process.argv[dumpAt + 1], JSON.stringify(out, null, 1));
    console.log('dumped', Object.keys(out).length, 'cases');
  }
  console.log('smoke-calc-bridge: ok');
}
run().catch((e) => { console.error(e); process.exit(1); });
