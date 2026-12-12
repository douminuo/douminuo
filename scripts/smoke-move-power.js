'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const fmtCommonPath = path.join(root, 'extension', 'fmtCommon.js');
const shareToRawPath = path.join(root, 'extension', 'shareToRaw.js');
const simplePath = path.join(root, 'extension', 'simpleMovePower.js');
const moveTags = JSON.parse(fs.readFileSync(path.join(root, 'extension', 'moveTags.json'), 'utf8'));
const { koNamesForSmoke } = require('./lib/koNamesForSmoke');

const ctx = { globalThis: {}, self: {}, console };
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'extension', 'slotRead.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(fmtCommonPath, 'utf8'), ctx);
vm.runInContext(fs.readFileSync(shareToRawPath, 'utf8'), ctx);
vm.runInContext(fs.readFileSync(simplePath, 'utf8'), ctx);
// 결정력은 슬롯 분석 입구(slotAnalysis) 경유 — SW analyzeSlot 과 같은 조립.
for (const f of ['formatter.js', 'attackerFormOverride.js', 'slotAnalysis.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'extension', f), 'utf8'), ctx, { filename: f });
}
const names = koNamesForSmoke(ctx);

// 사이트 2026-11-30 배율: ut = 타입도구·철주먹·이판사판·-스킨·달인의띠, mk = 주얼·우격다짐·애널라이즈·고대활성. pr = 사이트 zt (pokeRound).
const UT = 4915 / 4096;
const MK = 5325 / 4096;
const pr = (v, m) => ((((v * ((m * 4096) >>> 0)) >>> 0) + 2047) / 4096) >>> 0;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// 픽스처는 짧게 slot.ability·slot.equipment 로 씀 → 사이트 모양(pokemon 안, name 필수)으로 옮겨 넘김.
function cmp(slot, types) {
  const p = Object.assign({ name: 'smoke' }, slot.pokemon);
  if (slot.ability !== undefined) p.ability = slot.ability;
  if (slot.equipment !== undefined) p.equipment = slot.equipment;
  return ctx.nuoSlotAnalysis.analyze({ pokemon: p }, { names, moveTags, types }).movePowers;
}

const firePunch = {
  name: 'Fire Punch',
  power: '75',
  damage_class: 'physical',
  type: 'Fire',
};
const slot = {
  pokemon: {
    moves: [firePunch],
    stats: {
      attack: { real: 100 },
      special_attack: { real: 100 },
    },
  },
  ability: { name: 'Tough Claws' },
};

const row = cmp(slot, ['fire']);
// 사이트 결정력 구조: floor(위력 u[배율마다 floor] × 실수치 l × 최종 d).
const wantTough = Math.floor(Math.floor(75 * 1.3) * 100 * 1.5);
assert(row[0].buffed === wantTough, 'tough claws buffed: got ' + row[0].buffed + ' want ' + wantTough);
assert(row[0].base === row[0].buffed, 'tough claws base equals buffed');
assert(row[0].cls === 'physical', 'fire punch cls is physical');

// 달인의띠·브레인포스: 약점 상정으로 buffed 만, 노말기는 제외. 사이트 곱 순서 = 자속 → … → 달인의띠(4915/4096) → 브레인포스 (2026-11-30)
const beltMon = { pokemon: { moves: [firePunch, { name: 'Body Slam', power: '85', damage_class: 'physical', type: 'Normal' }], stats: { attack: { real: 100 } } }, equipment: { name: 'Expert Belt' } };
const belt = cmp(Object.assign({}, beltMon, { ability: null }), ['fire']);
assert(belt[0].base === Math.floor(75 * 100 * 1.5), 'expert belt base: got ' + belt[0].base);
assert(belt[0].buffed === Math.floor(75 * 100 * (1.5 * (4915 / 4096))), 'expert belt buffed: got ' + belt[0].buffed);
assert(belt[1].base === belt[1].buffed, 'expert belt skips normal move');
const neuro = cmp(Object.assign({}, beltMon, { ability: { name: 'Neuroforce' } }), ['fire']);
assert(neuro[0].buffed === Math.floor(75 * 100 * (1.5 * (4915 / 4096) * 1.25)), 'belt + neuroforce buffed: got ' + neuro[0].buffed);

// 타오르는불꽃: 불꽃기 실수치 ×1.5 는 buffed 만 (게임은 불꽃기를 받아야 켜짐). 사이트 실측 2026-11-13 히드런 특공 182 화염방사 = 36855.
const flashFire = cmp(
  {
    pokemon: { moves: [{ name: 'Flamethrower', power: '90', damage_class: 'special', type: 'Fire' }, { name: 'Earth Power', power: '90', damage_class: 'special', type: 'Ground' }], stats: { special_attack: { real: 182 } } },
    ability: { name: 'Flash Fire' },
  },
  ['fire', 'steel']
);
// 타오르는불꽃은 계산에서 뺌 (사용자 결정 2026-12-11) — 기본 = 버프
assert(flashFire[0].buffed === 24570, 'flash fire removed: buffed = base 24570, got ' + flashFire[0].buffed);
assert(flashFire[0].base === 24570, 'flash fire base (site no-ability 24570): got ' + flashFire[0].base);
assert(flashFire[1].base === flashFire[1].buffed, 'flash fire skips non-fire move');

// 사이트 실측 2026-11-13 (REA 2차). 하이드로스팀: 쾌청에서 ×0.5 가 아니라 ×1.5 (굽이치는물결 특공 177, 가뭄).
const hydro = cmp(
  { pokemon: { moves: [{ name: 'Hydro Steam', power: '80', damage_class: 'special', type: 'Water' }], stats: { special_attack: { real: 177 } } }, ability: { name: 'Drought' } },
  ['water', 'dragon']
);
assert(hydro[0].base === 21240 && hydro[0].buffed === 31860, 'hydro steam sun (site 21240→31860): ' + JSON.stringify(hydro[0]));
// 애크러뱃: 도구 없으면 위력 110 (파이어로 공격 133). 도구 있으면 base 55, buffed 110 (도구를 잃은 뒤 — 사용자 결정 2026-12-11).
const acroMv = { name: 'Acrobatics', power: '55', damage_class: 'physical', type: 'Flying' };
const acro = cmp({ pokemon: { moves: [acroMv], stats: { attack: { real: 133 } } } }, ['fire', 'flying']);
assert(acro[0].base === 21945 && acro[0].buffed === 21945, 'acrobatics no item (site 21945): ' + JSON.stringify(acro[0]));
const acroItem = cmp({ pokemon: { moves: [acroMv], stats: { attack: { real: 133 } } }, equipment: { name: 'Charcoal' } }, ['fire', 'flying']);
assert(acroItem[0].base === 10972 && acroItem[0].buffed === 21945, 'acrobatics with item (site 10972, buffed 110): ' + JSON.stringify(acroItem[0]));
// 속임수: 상대 공격으로 계산 → 상대가 없는 결정력은 비움.
const foul = cmp({ pokemon: { moves: [{ name: 'Foul Play', power: '95', damage_class: 'physical', type: 'Dark' }], stats: { attack: { real: 100 } } } }, ['dark']);
assert(foul[0] === null, 'foul play power blank: ' + JSON.stringify(foul[0]));

// 포톤가이저: 공격 > 특공이면 물리로 계산 → cls 도 physical (요약의 실능치 가림이 이걸 봄)
const photon = { name: 'Photon Geyser', power: '100', damage_class: 'special', type: 'Psychic' };
const pg = cmp({ pokemon: { moves: [photon], stats: { attack: { real: 180 }, special_attack: { real: 133 } } } }, ['psychic']);
assert(pg[0].cls === 'physical', 'photon geyser atk>spa cls: got ' + pg[0].cls);

const sheer = cmp(Object.assign({}, slot, { ability: { name: 'Sheer Force' } }), ['fire']);
const wantSheer = Math.floor(pr(75, MK) * 100 * 1.5);
assert(sheer[0].buffed === wantSheer, 'sheer force buffed');
assert(sheer[0].base === sheer[0].buffed, 'sheer base equals buffed');

// 부가효과 여러 개(`secondaries: [...]`) 기술도 우격다짐 대상 — 불꽃엄니.
const fireFang = { name: 'fire-fang', power: '65', damage_class: 'physical', type: 'Fire' };
const sheerFang = cmp({ pokemon: { moves: [fireFang], stats: { attack: { real: 100 } } }, ability: { name: 'Sheer Force' } }, ['fire']);
assert(sheerFang[0].buffed === Math.floor(pr(65, MK) * 100 * 1.5), 'sheer force + fire fang (secondaries[]): got ' + sheerFang[0].buffed);

const firePunchKo = {
  name_kr: '불꽃펀치',
  power: '75',
  damage_class: 'physical',
  type: 'Fire',
};
const koRow = cmp(
  {
    pokemon: {
      moves: [firePunchKo],
      stats: { attack: { real: 100 }, special_attack: { real: 100 } },
    },
    ability: { name: 'Tough Claws' },
  },
  ['fire']
);
assert(koRow[0].buffed === wantTough, 'tough claws + Korean move name');

// 스마트누오 표기 한글명만 있는 기술 (moveKoFallback) → moveTags 태그 적용.
function koOnly(nameKr, power, dc, type, ability) {
  return cmp(
    {
      pokemon: {
        moves: [{ name_kr: nameKr, power: power, damage_class: dc, type: type }],
        stats: { attack: { real: 100 }, special_attack: { real: 100 } },
      },
      ability: { name: ability },
    },
    ['normal']
  )[0];
}
assert(koOnly('암석액스', '65', 'physical', 'Rock', 'Sharpness').buffed === Math.floor(65 * 1.5) * 100, 'sharpness + 암석액스 (site ko)');
assert(koOnly('에어커터', '60', 'special', 'Flying', 'Sharpness').buffed === Math.round(60 * 1.5) * 100, 'sharpness + 에어커터 (site ko)');
assert(koOnly('맹독엄니', '50', 'physical', 'Poison', 'Strong Jaw').buffed === Math.round(50 * 1.5) * 100, 'strong jaw + 맹독엄니 (site ko)');
assert(koOnly('드래곤클로', '80', 'physical', 'Dragon', 'Tough Claws').buffed === Math.round(80 * 1.3) * 100, 'tough claws + 드래곤클로 (site ko)');

const bullet = {
  name: 'Bullet Punch',
  power: '40',
  damage_class: 'physical',
  type: 'Steel',
};
const techSlot = {
  pokemon: {
    moves: [bullet],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Technician' },
};
const techRow = cmp(techSlot, ['steel']);
const techWant = Math.floor(Math.floor(40 * 1.5) * 100 * 1.5);
assert(techRow[0].buffed === techWant, 'technician');
assert(techRow[0].base === techRow[0].buffed, 'technician no split');

const wild = {
  name: 'Wild Charge',
  power: '90',
  damage_class: 'physical',
  type: 'Electric',
};
const rec = {
  pokemon: {
    moves: [wild],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Reckless' },
};
const recRow = cmp(rec, ['electric']);
const wantRec = Math.floor(90 * UT * 100 * 1.5);
assert(recRow[0].buffed === wantRec, 'reckless');
assert(recRow[0].base === recRow[0].buffed, 'reckless no split');

const ft = {
  name: 'Flamethrower',
  power: '90',
  damage_class: 'special',
  type: 'Fire',
};
const droughtSlot = {
  pokemon: {
    moves: [ft],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Drought' },
};
const dr = cmp(droughtSlot, ['fire']);
const wantDroughtBuffed = Math.floor(90 * 100 * (1.5 * 1.5));
const wantDroughtBase = Math.floor(90 * 100 * 1.5);
assert(dr[0].buffed === wantDroughtBuffed, 'drought buffed');
assert(dr[0].base === wantDroughtBase, 'drought base without sun mul: got ' + dr[0].base + ' want ' + wantDroughtBase);
assert(dr[0].base < dr[0].buffed, 'drought base < buffed');
assert(dr[0].cls === 'special', 'flamethrower cls is special');

const tb = {
  name: 'Thunderbolt',
  power: '90',
  damage_class: 'special',
  type: 'Electric',
};
const surgeSlot = {
  pokemon: {
    moves: [tb],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Electric Surge' },
};
const sur = cmp(surgeSlot, ['electric']);
const wantSurgeBuffed = Math.floor(90 * 100 * (1.5 * 1.3));
const wantSurgeBase = Math.floor(90 * 100 * 1.5);
assert(sur[0].buffed === wantSurgeBuffed, 'electric surge buffed');
assert(sur[0].base === wantSurgeBase, 'electric surge base');
assert(sur[0].base < sur[0].buffed, 'surge split');

const tackle = {
  name: 'Tackle',
  power: '40',
  damage_class: 'physical',
  type: 'Normal',
};
const normSlot = {
  pokemon: {
    moves: [tackle],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Normalize' },
};
const normRow = cmp(normSlot, ['normal']);
const normWant = Math.floor(40 * UT * 100 * 1.5);
assert(normRow[0].buffed === normWant, 'normalize');
assert(normRow[0].base === normRow[0].buffed, 'normalize no split');

const pbSlot = {
  pokemon: {
    moves: [firePunch],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Parental Bond' },
};
const pbRow = cmp(pbSlot, ['fire']);
// 부자유친 = 사이트 L + pokeRound(L, 0.25): 11250 + 2812.
const pbWant = 11250 + 2812;
assert(pbRow[0].buffed === pbWant, 'parental bond');
assert(pbRow[0].base === pbRow[0].buffed, 'parental bond no conditional split');

const rockHeadSlot = {
  pokemon: {
    moves: [
      {
        name: 'Double-Edge',
        power: '120',
        damage_class: 'physical',
        type: 'Normal',
      },
    ],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Rock Head' },
};
const rh = cmp(rockHeadSlot, ['normal']);
assert(rh[0].base === rh[0].buffed, 'rock head single display cell');

const tackleRuin = {
  name: 'Tackle',
  power: '40',
  damage_class: 'physical',
  type: 'Normal',
};
const swordSlot = {
  pokemon: {
    moves: [tackleRuin],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Sword of Ruin' },
};
const sw = cmp(swordSlot, ['normal']);
const swordWant = Math.floor(40 * 100 * (1.5 * (4 / 3)));
assert(sw[0].buffed === swordWant, 'sword of ruin ×4/3 phys: got ' + sw[0].buffed + ' want ' + swordWant);
assert(sw[0].base === sw[0].buffed, 'sword ruin no base split');

const beadsSlot = {
  pokemon: {
    moves: [ft],
    stats: { attack: { real: 100 }, special_attack: { real: 100 } },
  },
  ability: { name: 'Beads of Ruin' },
};
const bd = cmp(beadsSlot, ['fire']);
const beadsWant = Math.floor(90 * 100 * (1.5 * (4 / 3)));
assert(bd[0].buffed === beadsWant, 'beads of ruin ×4/3 spec');
assert(bd[0].base === bd[0].buffed, 'beads ruin no base split');

// 무조건 급소 — 예: 트릭플라워(flowertrick). moveTags 에 alwaysCrit 있어야 함.
const flowerTrick = { name: 'Flower Trick', type: 'Grass', power: 70, damage_class: 'physical' };
const critRow = cmp({ pokemon: { moves: [flowerTrick], stats: { attack: { real: 100 }, special_attack: { real: 100 }, defense: { real: 100 } } } }, ['normal']);
const wantCrit = Math.floor(70 * 100 * 1.5);
assert(critRow[0].base === wantCrit, '트릭플라워 무조건 급소: base got ' + critRow[0].base + ' want ' + wantCrit);
assert(critRow[0].base === critRow[0].buffed, '무조건 급소: base === buffed(조건부 아님)');

// 변환자재/리베로 — 타입 안 맞는 기술도 buffed 에서는 자속.
const waterGun = { name: 'Water Gun', type: 'Water', power: 40, damage_class: 'special' };
const proteanSlot = { pokemon: { moves: [waterGun], stats: { attack: { real: 100 }, special_attack: { real: 100 }, defense: { real: 100 } } }, ability: { name: 'Protean' } };
const proteanRow = cmp(proteanSlot, ['normal']); // 자연 타입 = 노말(물 아님) → 자연 STAB 없음
const wantProteanBase = 40 * 100;
const wantProteanBuffed = Math.floor(40 * 100 * 1.5);
assert(proteanRow[0].base === wantProteanBase, '변환자재 base(자속 없음): got ' + proteanRow[0].base);
assert(proteanRow[0].buffed === wantProteanBuffed, '변환자재 buffed(자속 반영): got ' + proteanRow[0].buffed);

// 변환자재인데 이미 자연 STAB 인 경우 — 중복 곱 안 되는지.
const proteanNaturalStab = cmp(proteanSlot, ['water']);
assert(proteanNaturalStab[0].base === proteanNaturalStab[0].buffed, '변환자재 + 자연 STAB: base === buffed(중복 곱 없음)');

// 챔피언스 재분류 (moveTags.json champions mod overlay) — 사이트 슬롯 기술 모양(name=영문 slug + name_kr).
const stats100 = { attack: { real: 100 }, special_attack: { real: 100 } };
const dragonClawKo = { name: 'dragon-claw', name_kr: '드래곤클로', power: '80', damage_class: 'physical', type: 'Dragon' };
const sharpRow = cmp({ pokemon: { moves: [dragonClawKo], stats: stats100 }, ability: { name: 'Sharpness' } }, ['dragon']);
const wantSharp = Math.floor(Math.floor(80 * 1.5) * 100 * 1.5);
assert(sharpRow[0].buffed === wantSharp, '예리함 + 드래곤클로(챔스 slicing): got ' + sharpRow[0].buffed + ' want ' + wantSharp);

const doubleShockKo = { name: 'double-shock', name_kr: '전광쌍격', power: '120', damage_class: 'physical', type: 'Electric' };
const fistRow = cmp({ pokemon: { moves: [doubleShockKo], stats: stats100 }, ability: { name: 'Iron Fist' } }, ['electric']);
const wantFist = Math.floor(120 * UT * 100 * 1.5);
assert(fistRow[0].buffed === wantFist, '철주먹 + 전광쌍격(챔스 punch): got ' + fistRow[0].buffed + ' want ' + wantFist);

// 챔피언스 신규 메가 특성 (사이트 한글명으로 매칭).
const ft2 = { name: 'flamethrower', power: '90', damage_class: 'special', type: 'Fire' };
const megaSol = cmp({ pokemon: { moves: [ft2], stats: stats100 }, ability: '메가솔라' }, ['grass']);
assert(megaSol[0].base === Math.floor(90 * 100 * 1.5), '메가솔라 쾌청 base 반영: got ' + megaSol[0].base);
assert(megaSol[0].base === megaSol[0].buffed, '메가솔라 조건부 아님');

const weatherBall = { name: 'weather-ball', power: '50', damage_class: 'special', type: 'Normal' };
const megaSolWb = cmp({ pokemon: { moves: [weatherBall], stats: stats100 }, ability: '메가솔라' }, ['grass']);
assert(megaSolWb[0].base === Math.floor(100 * 100 * 1.5), '메가솔라 웨더볼 = 불꽃 100 × 쾌청: got ' + megaSolWb[0].base);
assert(megaSolWb[0].base === megaSolWb[0].buffed, '메가솔라 웨더볼 조건부 아님');

// 웨더볼·대지의파동: 특성 날씨/필드 따라감 — base = 원래(노말 50), buffed = 날씨/필드 타입 100.
const wbCase = (ab, types) => cmp({ pokemon: { moves: [weatherBall], stats: stats100 }, ability: ab }, types)[0];
const wbDrizzle = wbCase('잔비', ['water']);
assert(wbDrizzle.base === 50 * 100, '잔비 웨더볼 base 노말 50: got ' + wbDrizzle.base);
assert(wbDrizzle.buffed === Math.floor(100 * 100 * (1.5 * 1.5)), '잔비 웨더볼 buffed 물 100×비×자속: got ' + wbDrizzle.buffed);
const wbChloro = wbCase('엽록소', ['grass']);
assert(wbChloro.buffed === Math.floor(100 * 100 * 1.5) && wbChloro.base === 5000, '엽록소 웨더볼 쾌청: ' + JSON.stringify(wbChloro));
const wbSolar = wbCase('선파워', ['fire']);
assert(wbSolar.buffed === Math.floor(100 * Math.floor(100 * 1.5) * (1.5 * 1.5)), '선파워 웨더볼 쾌청+특공: ' + JSON.stringify(wbSolar));
const wbSand = wbCase('모래날림', ['rock']);
assert(wbSand.buffed === Math.floor(100 * 100 * 1.5), '모래날림 웨더볼 바위 100 자속: ' + JSON.stringify(wbSand));
const wbNone = wbCase('철주먹', ['normal']);
assert(wbNone.base === wbNone.buffed && wbNone.base === Math.floor(50 * 100 * 1.5), '무관 특성 웨더볼 노말: ' + JSON.stringify(wbNone));
const wbDelta = wbCase('델타스트림', ['dragon']);
assert(wbDelta.buffed === 50 * 100, '델타스트림 웨더볼 노말 그대로: ' + JSON.stringify(wbDelta));
const ffOnly = cmp({ pokemon: { moves: [ft2], stats: stats100 }, ability: '엽록소' }, ['grass'])[0];
assert(ffOnly.base === ffOnly.buffed, '엽록소는 웨더볼 외 기술 영향 없음');

const terrainPulse = { name: 'terrain-pulse', power: '50', damage_class: 'special', type: 'Normal' };
const tp = cmp({ pokemon: { moves: [terrainPulse], stats: stats100 }, ability: '일렉트릭메이커' }, ['electric'])[0];
assert(tp.base === 50 * 100, '일렉트릭메이커 대지의파동 base 노말: ' + JSON.stringify(tp));
assert(tp.buffed === Math.floor(100 * 100 * (1.5 * 1.3)), '일렉트릭메이커 대지의파동 전기 100×필드×자속: ' + JSON.stringify(tp));

const moonblast = { name: 'moonblast', power: '95', damage_class: 'special', type: 'Fairy' };
const misty = cmp({ pokemon: { moves: [moonblast, terrainPulse], stats: stats100 }, ability: '미스트메이커' }, ['fairy']);
assert(misty[0].base === misty[0].buffed, '미스트필드는 페어리 위력 보정 없음: ' + JSON.stringify(misty[0]));
assert(misty[1].buffed === Math.floor(100 * 100 * 1.5), '미스트메이커 대지의파동 = 페어리 100 자속, 필드 보정 없음: ' + JSON.stringify(misty[1]));

const fireMane = cmp({ pokemon: { moves: [ft2], stats: stats100 }, ability: '불꽃의갈기' }, ['fire']);
assert(fireMane[0].buffed === Math.floor(Math.floor(90 * 1.5) * 100 * 1.5), '불꽃의갈기: got ' + fireMane[0].buffed);

const hyperVoice = { name: 'hyper-voice', power: '90', damage_class: 'special', type: 'Normal' };
const dragonize = cmp({ pokemon: { moves: [hyperVoice], stats: stats100 }, ability: '드래곤스킨' }, ['water', 'dragon']);
assert(dragonize[0].buffed === Math.floor(90 * UT * 100 * 1.5), '드래곤스킨(드래곤 자속): got ' + dragonize[0].buffed);

// 사이트 계산창 실측 (2026-10-23, 우격다짐·이판사판은 2026-11-30 패치 뒤 다시 잼): 실수치 = Lv50 SP32 무보정.
const one = (mv, atk, ab, types, extra) =>
  cmp(Object.assign({ pokemon: { moves: [mv], stats: { attack: { real: atk }, special_attack: { real: atk } } }, ability: ab }, extra || {}), types)[0];
assert(one(fireFang, 154, '우격다짐', ['poison', 'ground']).buffed === 13090, '니드킹 우격다짐 불꽃엄니 = 사이트 13090');
const flareBlitz = { name: 'flare-blitz', power: '120', damage_class: 'physical', type: 'Fire' };
assert(one(flareBlitz, 136, '이판사판', ['fire', 'flying']).buffed === 29374, '리자몽 이판사판 플레어드라이브 = 사이트 29374');
const icicleSpear = { name: 'icicle-spear', power: '25', damage_class: 'physical', type: 'Ice' };
assert(one(icicleSpear, 147, '', ['water', 'ice']).buffed === 27560, '파르셀 고드름침 5타 = 사이트 27560');

// 트리플악셀 = 단계 합 (20·40·60 각각 floor).
const tripleAxel = { name: 'triple-axel', power: '20', damage_class: 'physical', type: 'Ice' };
assert(one(tripleAxel, 100, '', ['ice']).buffed === 3000 + 6000 + 9000, '트리플악셀 단계 합');
// 부자유친은 연속기엔 미적용.
assert(one(icicleSpear, 100, '부자유친', ['normal']).buffed === 2500 * 5, '부자유친 + 연속기 = 타수만');

// 진홍빛고동: 쾌청 → buffed 만 공격 ×4/3 실수치 floor.
const oriA = one(flareBlitz, 100, '진홍빛고동', ['fighting']);
assert(oriA.base === 12000 && oriA.buffed === Math.floor(120 * 133 * 1.5), '진홍빛고동: ' + JSON.stringify(oriA));

// 플레이트·주얼 (최종 d), 종 한정 도구 (실수치 ×2).
assert(one(flareBlitz, 100, '', ['normal'], { equipment: '불구슬플레이트' }).buffed === Math.floor(120 * 100 * UT), '불구슬플레이트');
assert(one(flareBlitz, 100, '', ['normal'], { equipment: '불꽃주얼' }).buffed === Math.floor(120 * 100 * MK), '불꽃주얼');
const thunder = { name: 'thunderbolt', power: '90', damage_class: 'special', type: 'Electric' };
const lbSlot = (nameKr) => cmp({ pokemon: { name_kr: nameKr, moves: [thunder], stats: stats100 }, equipment: '전기구슬' }, ['electric'])[0];
assert(lbSlot('피카츄').buffed === Math.floor(90 * 200 * 1.5), '전기구슬 피카츄 특공 ×2');
assert(lbSlot('라이츄').buffed === Math.floor(90 * 100 * 1.5), '전기구슬 다른 종 = 효과 없음');

// 바디프레스 = 방어 실수치, 공격 배율(구애머리띠·천하장사) 안 붙음.
const bodyPress = { name: 'body-press', power: '80', damage_class: 'physical', type: 'Fighting' };
const bpSlot = (extra) =>
  cmp(Object.assign({ pokemon: { moves: [bodyPress], stats: { attack: { real: 100 }, defense: { real: 150 }, special_attack: { real: 100 } } } }, extra), ['fighting'])[0];
assert(bpSlot({ equipment: '구애머리띠' }).buffed === Math.floor(80 * 150 * 1.5), '바디프레스 + 구애머리띠 = 효과 없음: ' + JSON.stringify(bpSlot({ equipment: '구애머리띠' })));
assert(bpSlot({ ability: '천하장사' }).buffed === Math.floor(80 * 150 * 1.5), '바디프레스 + 천하장사 = 효과 없음');

// 주얼 = 조건부 (한 번 쓰면 사라짐): base 미반영, buffed 만 ×1.3.
const gem = cmp({ pokemon: { moves: [firePunch], stats: { attack: { real: 100 } } }, equipment: '불꽃주얼' }, ['fire'])[0];
assert(gem.base === Math.floor(75 * 100 * 1.5) && gem.buffed === Math.floor(75 * 100 * (1.5 * MK)), '불꽃주얼 조건부: ' + JSON.stringify(gem));
// 플레이트는 그대로 항시.
const plate = cmp({ pokemon: { moves: [firePunch], stats: { attack: { real: 100 } } }, equipment: '불구슬플레이트' }, ['fire'])[0];
assert(plate.base === plate.buffed && plate.base === Math.floor(75 * 100 * (1.5 * UT)), '플레이트 항시: ' + JSON.stringify(plate));
// 슬로스타트 = 조건부: base 그대로, buffed = 공격 반감.
const ss = cmp({ pokemon: { moves: [firePunch], stats: { attack: { real: 101 } } }, ability: '슬로스타트' }, ['normal'])[0];
assert(ss.base === 75 * 101 && ss.buffed === 75 * 50, '슬로스타트 조건부: ' + JSON.stringify(ss));

// --- 회귀 점검 (CHANGELOG 2.0.1 도구 반영, 2026-11-10) ---
// 기대값 = 게임 규칙 (배율은 modifiers.json 이 아니라 규칙에서): 굵은뼈 = 탕구리·텅구리 공격 ×2, 심해의이빨 = 진주몽 특공 ×2,
// 금강옥·백옥·백금옥·마음의물방울 = 디아루가·펄기아·기라티나·라티아스/라티오스의 드래곤 + 각 타입 기술 ×1.2 (최종 d — 사이트 곱 순서 (자속 × 1.2)).
// 다른 종이면 효과 없음. 실수치 100, 자속 1.5.
const SPECIES_ITEMS = [
  // [도구, 맞는 종, 기술, 타입, 맞는 종 기대, 다른 종(피카츄) 기대]
  ['굵은뼈', '텅구리', { name: 'earthquake', power: '100', damage_class: 'physical', type: 'Ground' }, ['ground'], Math.floor(100 * 200 * 1.5), Math.floor(100 * 100 * 1.5)],
  ['굵은뼈', '탕구리', { name: 'earthquake', power: '100', damage_class: 'physical', type: 'Ground' }, ['ground'], Math.floor(100 * 200 * 1.5), Math.floor(100 * 100 * 1.5)],
  ['심해의이빨', '진주몽', { name: 'surf', power: '90', damage_class: 'special', type: 'Water' }, ['water'], Math.floor(90 * 200 * 1.5), Math.floor(90 * 100 * 1.5)],
];
const ORBS = [['금강옥', '디아루가', 'Steel'], ['백옥', '펄기아', 'Water'], ['백금옥', '기라티나', 'Ghost'], ['마음의물방울', '라티오스', 'Psychic'], ['마음의물방울', '라티아스', 'Psychic']];
ORBS.forEach(([item, sp, t2]) => {
  [{ name: 'dragon-pulse', power: '85', damage_class: 'special', type: 'Dragon' }, { name: 'orb-' + t2, power: '85', damage_class: 'special', type: t2 }].forEach((m) => {
    SPECIES_ITEMS.push([item, sp, m, ['dragon', t2.toLowerCase()], Math.floor(85 * 100 * (1.5 * UT)), Math.floor(85 * 100 * 1.5)]);
  });
});
SPECIES_ITEMS.forEach(([item, sp, m, types, want, wantOther]) => {
  const got = (nameKr) => cmp({ pokemon: { name_kr: nameKr, moves: [m], stats: stats100 }, equipment: item }, types)[0];
  const hit = got(sp);
  assert(hit.base === want && hit.buffed === want, item + ' ' + sp + ' ' + m.type + ': ' + JSON.stringify(hit) + ' want ' + want);
  const miss = got('피카츄');
  assert(miss.base === wantOther && miss.buffed === wantOther, item + ' 다른 종 = 효과 없음: ' + JSON.stringify(miss));
});
// 하드론엔진: 일렉트릭필드에서 특공 ×4/3 (5461/4096) — 조건부라 buffed 만, 실수치 floor. 비전기 특수기로 필드 기술 보정과 분리.
const hadron = one({ name: 'dragon-pulse', power: '85', damage_class: 'special', type: 'Dragon' }, 100, '하드론엔진', ['electric', 'dragon']);
assert(hadron.base === Math.floor(85 * 100 * 1.5) && hadron.buffed === Math.floor(85 * Math.floor(100 * 4 / 3) * 1.5), '하드론엔진: ' + JSON.stringify(hadron));
// 바위나르기: 바위 기술 ×1.5 (항시). 위력 100 — 위력·실수치 어느 단계에 곱해도 같은 값.
const payload = one({ name: 'stone-edge', power: '100', damage_class: 'physical', type: 'Rock' }, 100, '바위나르기', ['flying', 'dark']);
assert(payload.base === 15000 && payload.buffed === 15000, '바위나르기: ' + JSON.stringify(payload));
assert(one(flareBlitz, 100, '바위나르기', ['flying', 'dark']).buffed === 12000, '바위나르기 비바위 기술 = 효과 없음');
// 1.4.0 사이코필드 = 1.3배 (9세대 필드 보정, 1.5배 아님): 사이코메이커 + 에스퍼 기술.
const psySurge = one({ name: 'psychic', power: '90', damage_class: 'special', type: 'Psychic' }, 100, '사이코메이커', ['psychic']);
assert(psySurge.buffed === Math.floor(90 * 100 * (1.5 * 1.3)), '사이코메이커 필드 1.3: ' + JSON.stringify(psySurge));

// 사이트 실측 2026-11-30 (패치 뒤, 수비 = 잠만보, SP32 무보정). 조건부 특성은 사이트가 늘 켜므로 buffed 와 비교.
const six = (h, a, b, c, d, sp) => ({ hp: { real: h }, attack: { real: a }, defense: { real: b }, special_attack: { real: c }, special_defense: { real: d }, speed: { real: sp } });
const pz = six(160, 132, 122, 187, 127, 142); // 폴리곤Z
const one6 = (mv, st, ab, types, item) => cmp({ pokemon: { moves: [mv], stats: st }, ability: ab, equipment: item || '' }, types)[0];
const triAttack = { name: 'tri-attack', power: '80', damage_class: 'special', type: 'Normal' };
const tbolt = { name: 'thunderbolt', power: '90', damage_class: 'special', type: 'Electric' };
assert(one6(triAttack, pz, '애널라이즈', ['normal']).buffed === 29172, '폴리곤Z 애널라이즈 트라이어택 = 사이트 29172');
assert(one6(triAttack, pz, '고대활성', ['normal']).buffed === 29160, '폴리곤Z 고대활성(특공 최고) = 사이트 29160');
assert(one6(tbolt, pz, '전기로바꾸기', ['normal']).buffed === 33660, '폴리곤Z 전기로바꾸기 10만볼트 = 사이트 33660');
assert(one6(tbolt, pz, '잠복', ['normal']).buffed === 33660, '폴리곤Z 잠복 = 사이트 33660');
const tinted = one6(tbolt, pz, '색안경', ['normal']);
assert(tinted.base === 16830 && tinted.buffed === 33660, '색안경 = 사이트 16830(잠만보 등배) / 반감 상정 ×2: ' + JSON.stringify(tinted));
const sylv = six(170, 117, 117, 162, 182, 112);
assert(one6(hyperVoice, sylv, '페어리스킨', ['fairy']).buffed === 26242, '님피아 페어리스킨 하이퍼보이스 = 사이트 26242');
assert(one6(hyperVoice, sylv, '드래곤스킨', ['fairy']).buffed === 17495, '님피아 드래곤스킨 하이퍼보이스 = 사이트 17495');
const zard = six(153, 136, 130, 161, 137, 152);
assert(one6({ name: 'high-jump-kick', power: '130', damage_class: 'physical', type: 'Fighting' }, zard, '이판사판', ['fire', 'flying']).buffed === 21215, '리자몽 이판사판 무릎차기(자폭) = 사이트 21215');
assert(one6({ name: 'flamethrower', power: '90', damage_class: 'special', type: 'Fire' }, zard, '맹화', ['fire', 'flying'], '목탄').buffed === 39121, '리자몽 목탄 화염방사(맹화 HP⅓) = 사이트 39121');
assert(one6(flareBlitz, zard, '맹화', ['fire', 'flying'], '힘의머리띠').buffed === 40386, '리자몽 힘의머리띠 플레어드라이브(맹화) = 사이트 40386');
assert(one6({ name: 'mach-punch', power: '40', damage_class: 'physical', type: 'Fighting' }, six(180, 192, 115, 107, 117, 97), '철주먹', ['fighting']).buffed === 13823, '노보청 철주먹 마하펀치 = 사이트 13823');
// 스나이퍼 = 급소 ×2.25 (사이트 급소 토글 실측 2026-11-30 리자몽 화염방사 48903 = floor(90×161×1.5×2.25)). 우리는 확정 급소기만.
assert(one6({ name: 'storm-throw', power: '60', damage_class: 'physical', type: 'Fighting' }, zard, '스나이퍼', ['fire', 'flying']).base === Math.floor(60 * 136 * 2.25), '스나이퍼 + 확정 급소기');
const facade = { name: 'facade', power: '70', damage_class: 'physical', type: 'Normal' };
const guts = one6(facade, zard, '근성', ['normal']);
assert(guts.base === 70 * 136 * 1.5 && guts.buffed === 140 * 204 * 1.5, '근성 = buffed 만 공격 ×1.5 + 객기 ×2: ' + JSON.stringify(guts));
const tox = one6(facade, zard, '독폭주', ['normal']);
assert(tox.base === 70 * 136 * 1.5 && tox.buffed === 280 * 136 * 1.5, '독폭주 ×2 + 객기 상태이상 ×2 = buffed 만 ×4: ' + JSON.stringify(tox));
assert(one6(tbolt, pz, '독폭주', ['normal']).buffed === 16830, '독폭주 = 특수기 제외');
// 상태이상 구슬 (사용자 결정 2026-12-11): 화염구슬 = 화상, 맹독구슬 = 맹독 확정 (면역 제외).
// 짝 맞는 특성 배율·객기 ×2 = base 에도, 화상 물리 반감 = buffed 만 (근성·객기 제외).
const bodySlam = { name: 'body-slam', power: '85', damage_class: 'physical', type: 'Normal' };
const eq = (got, base, buffed, msg) => assert(got.base === base && got.buffed === buffed, msg + ': ' + JSON.stringify(got));
eq(one6(facade, zard, '근성', ['normal'], '화염구슬'), 140 * 204 * 1.5, 140 * 204 * 1.5, '근성 + 화염구슬 객기 = base 에도');
eq(one6(bodySlam, zard, '근성', ['normal'], '화염구슬'), 85 * 204 * 1.5, 85 * 204 * 1.5, '근성 + 화염구슬 = 반감 없음');
eq(one6(bodySlam, zard, '', ['normal'], '화염구슬'), 85 * 136 * 1.5, 85 * 68 * 1.5, '화염구슬 물리 = buffed 만 반감');
eq(one6(facade, zard, '', ['normal'], '화염구슬'), 140 * 136 * 1.5, 140 * 136 * 1.5, '화염구슬 객기 = ×2, 반감 없음');
eq(one6(tbolt, pz, '', ['normal'], '화염구슬'), 16830, 16830, '화염구슬 특수기 = 반감 없음');
// 사이트 실측 2026-12-11 (리자몽 방어 130): 바디프레스 10400 → 화상 5200
eq(one6({ name: 'body-press', power: '80', damage_class: 'physical', type: 'Fighting' }, zard, '', ['normal'], '화염구슬'), 10400, 5200, '화염구슬 바디프레스 = buffed 반감 (사이트 5200)');
eq(one6(facade, zard, '독폭주', ['normal'], '맹독구슬'), 280 * 136 * 1.5, 280 * 136 * 1.5, '독폭주 + 맹독구슬 객기 = base 에도 ×4');
eq(one6(bodySlam, zard, '독폭주', ['normal'], '화염구슬'), 85 * 136 * 1.5, 170 * 68 * 1.5, '독폭주 + 화염구슬 = 짝 아님, 화상 반감은 buffed');
eq(one6(tbolt, pz, '열폭주', ['normal'], '화염구슬'), 135 * 187, 135 * 187, '열폭주 + 화염구슬 = base 에도 ×1.5');
eq(one6(bodySlam, zard, '근성', ['fire'], '화염구슬'), 85 * 136, 85 * 204, '불꽃 타입 = 화상 안 걸림 (근성 buffed 상정만)');
eq(one6(bodySlam, zard, '수의베일', ['normal'], '화염구슬'), 85 * 136 * 1.5, 85 * 136 * 1.5, '수의베일 = 화상 안 걸림');
eq(one6(bodySlam, zard, '근성', ['poison'], '맹독구슬'), 85 * 136, 85 * 204, '독 타입 = 맹독 안 걸림');
// 특상 = 등장 시 특공 +1 → 상시 특공 ×1.5 (사이트 목록엔 아직 없음, 사용자 결정 2026-12-01)
const so = one6(tbolt, pz, '특상', ['normal']);
assert(so.base === 90 * Math.floor(187 * 1.5) && so.buffed === so.base, '특상 = 상시 특공 ×1.5: ' + JSON.stringify(so));

// 카드 말풍선 항목 (tips): 배율을 곱한 자리에서 기록 — base 에 곱해짐 = base, buffed 에만 = cond. 순서 무시, n|t|m 집합 비교.
const tipKey = (arr) => (arr || []).map((e) => e.n + '|' + e.t + '|' + e.m).sort().join(',');
const tipEq = (got, base, cond, msg) => {
  assert(got && got.tips, msg + ': tips 없음 ' + JSON.stringify(got));
  const gb = tipKey(got.tips.base), gc = tipKey(got.tips.cond);
  assert(gb === tipKey(base.map((s) => ({ n: s[0], t: s[1], m: s[2] }))), msg + ' base: ' + gb);
  assert(gc === tipKey(cond.map((s) => ({ n: s[0], t: s[1], m: s[2] }))), msg + ' cond: ' + gc);
};
const iceBeam = { name: 'ice-beam', power: '90', damage_class: 'special', type: 'Ice' };
const hydroPump = { name: 'hydro-pump', power: '110', damage_class: 'special', type: 'Water' };
const gren = cmp({ pokemon: { moves: [iceBeam, hydroPump], stats: stats100 }, ability: '변환자재', equipment: '생명의구슬' }, ['water', 'dark']);
tipEq(gren[0], [['생명의구슬', '', 1.3]], [['변환자재', 'stab', 1.5]], '개굴닌자 냉동빔');
tipEq(gren[1], [['생명의구슬', '', 1.3]], [], '개굴닌자 하이드로펌프 = 원래 자속');
tipEq(one6(firePunch, zard, '', ['dragon', 'flying'], '구애머리띠'), [['구애머리띠', 'atk', 1.5]], [], '망나뇽 구애머리띠');
tipEq(one6({ name: 'earthquake', power: '100', damage_class: 'physical', type: 'Ground' }, zard, '철주먹', ['ground']), [], [], '철주먹 지진');
tipEq(one6(ft2, zard, '맹화', ['fire', 'flying']), [], [['맹화', 'pinch', 1.5]], '맹화 화염방사');
tipEq(cmp({ pokemon: { moves: [weatherBall], stats: stats100 }, ability: '가뭄', equipment: '목탄' }, ['normal'])[0], [], [['가뭄', 'sun', 1.5], ['가뭄', 'wball', 2], ['목탄', '', UT]], '가뭄 목탄 웨더볼');
tipEq(wbCase('엽록소', ['grass']), [], [['엽록소', 'sun', 1.5], ['엽록소', 'wball', 2]], '엽록소 웨더볼');
const gutsOrb = one6(facade, zard, '근성', ['normal'], '화염구슬');
tipEq(gutsOrb, [['근성', 'statusAtk', 1.5], ['화염구슬', 'facade', 2]], [], '근성 화염구슬 객기');
assert(gutsOrb.tips.base.some((e) => e.n === '근성' && e.p === '화염구슬'), '근성 줄 p = 화염구슬: ' + JSON.stringify(gutsOrb.tips));
tipEq(one6(bodySlam, zard, '', ['dragon'], '화염구슬'), [], [['화염구슬', 'burnHalf', 0.5]], '화염구슬 물리 반감');
tipEq(one6(bodySlam, zard, '부자유친', ['dragon']), [['부자유친', 'pb', 1.25]], [], '부자유친 단타');
tipEq(one6(bodySlam, zard, '재앙의검', ['dragon']), [['재앙의검', 'ruinDef', 4 / 3]], [], '재앙의검 물리');
const lbMon = (sp) => cmp({ pokemon: { name_kr: sp, moves: [tbolt], stats: stats100 }, equipment: '전기구슬' }, ['electric'])[0];
tipEq(lbMon('피카츄'), [['전기구슬', 'spa', 2]], [], '전기구슬 피카츄');
tipEq(lbMon('라이츄'), [], [], '전기구슬 라이츄');

// 애크러뱃 (사용자 결정 2026-12-11): 도구 있으면 buffed 만 위력 110 (도구를 잃은 뒤), 없으면 둘 다 110.
const acroF = { name: 'acrobatics', power: '55', damage_class: 'physical', type: 'Flying' };
const acroHeld = one6(acroF, stats100, '', ['flying'], '먹다남은음식');
eq(acroHeld, Math.floor(55 * 100 * 1.5), 110 * 100 * 1.5, '애크러뱃 도구 있음');
tipEq(acroHeld, [], [['애크러뱃', 'acroLost', 2]], '애크러뱃 도구 있음 tips');
const acroBare = one6(acroF, stats100, '', ['flying']);
eq(acroBare, 110 * 100 * 1.5, 110 * 100 * 1.5, '애크러뱃 도구 없음');
tipEq(acroBare, [['애크러뱃', 'acroNoItem', 2]], [], '애크러뱃 도구 없음 tips');
// 고대활성/쿼크차지 + 부스트에너지 (사용자 결정 2026-12-11): 최고 능력치 배율을 base 에도 (태그 atk/spa, p 부스트에너지).
const pqA = six(100, 200, 100, 100, 100, 100);
const proBe = one6(bodySlam, pqA, '고대활성', ['dragon'], '부스트에너지');
eq(proBe, 85 * pr(200, MK), 85 * pr(200, MK), '고대활성 + 부스트에너지 = base 에도');
tipEq(proBe, [['고대활성', 'atk', MK]], [], '고대활성 + 부스트에너지 tips');
assert(proBe.tips.base[0].p === '부스트에너지', '고대활성 줄 p = 부스트에너지: ' + JSON.stringify(proBe.tips));
const proBare = one6(bodySlam, pqA, '고대활성', ['dragon']);
eq(proBare, 85 * 200, 85 * pr(200, MK), '고대활성 부스트에너지 없음 = buffed 만');
tipEq(proBare, [], [['고대활성', 'sunAtk', MK]], '고대활성 부스트에너지 없음 tips');
tipEq(one6(bodySlam, pqA, '쿼크차지', ['dragon']), [], [['쿼크차지', 'etAtk', MK]], '쿼크차지 부스트에너지 없음 tips');
const quarkBeSpa = one6(triAttack, pz, '쿼크차지', ['normal'], '부스트에너지');
assert(quarkBeSpa.base === 29160 && quarkBeSpa.buffed === 29160, '쿼크차지 + 부스트에너지 특공 = base 에도 29160: ' + JSON.stringify(quarkBeSpa));
tipEq(quarkBeSpa, [['쿼크차지', 'spa', MK]], [], '쿼크차지 + 부스트에너지 특공 tips');

// 2026-12-11 감사로 추가 (사용자 확정 문구). 랭크 +1 = ×1.5, +2 = ×2 (실수치에 floor).
eq(one6(tbolt, stats100, '발끈', ['normal']), 90 * 100, 90 * 150, '발끈 = buffed 만 특공 ×1.5');
tipEq(one6(tbolt, stats100, '발끈', ['normal']), [], [['발끈', 'halfHpSpa', 1.5]], '발끈 tips');
tipEq(one6(tbolt, stats100, '다운로드', ['normal']), [], [['다운로드', 'dlSpa', 1.5]], '다운로드 특수');
tipEq(one6(bodySlam, stats100, '다운로드', ['dragon']), [], [['다운로드', 'dlAtk', 1.5]], '다운로드 물리');
eq(one6(bodySlam, stats100, '불요의검', ['dragon']), 85 * 100, 85 * 150, '불요의검 = buffed 만 공격 ×1.5');
tipEq(one6(bodySlam, stats100, '불요의검', ['dragon']), [], [['불요의검', 'onceAtk', 1.5]], '불요의검 tips');
const gk = { name: 'giga-drain', power: '75', damage_class: 'special', type: 'Grass' };
eq(one6(gk, stats100, '넘치는씨', ['bug']), 75 * 100, Math.floor(75 * 100 * 1.3), '넘치는씨 = buffed 만 풀 ×1.3');
tipEq(one6(gk, stats100, '넘치는씨', ['bug']), [], [['넘치는씨', 'seedSower', 1.3]], '넘치는씨 tips');
const lv = one6(hyperVoice, stats100, '촉촉보이스', ['water', 'fairy']);
eq(lv, Math.floor(90 * 100 * 1.5), Math.floor(90 * 100 * 1.5), '촉촉보이스 하이퍼보이스 = 물 자속');
tipEq(lv, [['촉촉보이스', 'stab', 1.5]], [], '촉촉보이스 tips');
eq(one6(bodySlam, stats100, '', ['dragon'], '약점보험'), 85 * 100, 85 * 200, '약점보험 = buffed 만 ×2');
tipEq(one6(tbolt, stats100, '', ['normal'], '약점보험'), [], [['약점보험', 'wpHit', 2]], '약점보험 tips');
const flowerTrickKr = { name: 'flower-trick', name_kr: '트릭플라워', power: '70', damage_class: 'physical', type: 'Grass' };
tipEq(one6(flowerTrickKr, stats100, '', ['grass']), [['트릭플라워', 'crit', 1.5]], [], '확정 급소 기술 줄 = 기술 이름');
// 서투름: 도구 효과 없음, 말풍선은 그 도구 자리에 서투름 줄
const klutzBand = one6(bodySlam, stats100, '서투름', ['dragon'], '구애머리띠');
eq(klutzBand, 85 * 100, 85 * 100, '서투름 + 구애머리띠 = 도구 없음');
tipEq(klutzBand, [['서투름', 'klutzAtk', 1]], [], '서투름 tips');
assert(klutzBand.tips.base[0].p === '구애머리띠', '서투름 p = 도구');

console.log('smoke-move-power: ok');
