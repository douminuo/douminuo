'use strict';

/**
 * 계산 결과 한 줄 (calcResultLine.js) — 표기 규칙 = 2026-11-18 사용자 결정 (파일 머리 주석).
 *   node scripts/smoke-calc-result-line.js
 */

const assert = require('assert');
require('../extension/calcResultLine.js');
const L = globalThis.nuoCalcResultLine;

const atk = (o) => Object.assign({ nameKo: '한카리아스', moveKo: '지진', cat: 'A', sp: 0, pers: 1, itemKo: '', abilityKo: '', rank: 0, weatherKo: '', fieldKo: '' }, o);
const def = (o) => Object.assign({ nameKo: '한카리아스', hpSp: 0, cat: 'B', sp: 0, pers: 1, itemKo: '', abilityKo: '', rank: 0 }, o);
const DMG = ['90 ~ 106 (49.2% ~ 57.9%)', '(90, 91, 91, 93, 94, 94, 96, 97, 99, 99, 100, 102, 102, 103, 105, 106)', '난수 2타 (96.5%)'];
const line = (a, d, memo, dmg) => L.format(atk(a), def(d), memo || {}, dmg || DMG);

// 무보정 양쪽 + 결과 줄 줄임
assert.strictEqual(line({}, {}), '무보정 한카리아스 지진 → 무보정 한카리아스: 90~106 (49.2~57.9%) 난수 2타 (96.5%)');

// 0 칸 생략, 손입력 x1.1 = 물리 고집 / 특수 조심, 도구·특성
assert.strictEqual(
  line({ sp: 32, pers: 1.1, itemKo: '구애머리띠' }, { hpSp: 32, sp: 20, itemKo: '돌격조끼' }),
  '고집 A32 구애머리띠 한카리아스 지진 → H32 B20 돌격조끼 한카리아스: 90~106 (49.2~57.9%) 난수 2타 (96.5%)'
);
assert.strictEqual(line({ cat: 'C', sp: 32, pers: 1.1 }, { cat: 'D', hpSp: 2 }).split(' → ')[0], '조심 C32 한카리아스 지진');
assert.strictEqual(line({}, { cat: 'D', sp: 2 }).split(' → ')[1].split(':')[0], 'D2 한카리아스');
// 성격 있는데 투자 0 = 0 표기
assert.strictEqual(line({ pers: 1.1 }, {}).split(' → ')[0], '고집 A0 한카리아스 지진');
// 손입력 공격 x0.9 = 성격 이름 없음, 무보정도 아님 → A0
assert.strictEqual(line({ pers: 0.9 }, {}).split(' → ')[0], 'A0 한카리아스 지진');
// 수비 손입력 = 상승성격 / 하락성격, 투자 0 이면 H0 B0
assert.strictEqual(line({}, { pers: 1.1 }).split(' → ')[1].split(':')[0], '상승성격 H0 B0 한카리아스');
assert.strictEqual(line({}, { cat: 'D', pers: 0.9, hpSp: 32 }).split(' → ')[1].split(':')[0], '하락성격 H32 한카리아스');

// 자동입력 기억 = 실제 성격 이름 (종·배율이 맞을 때만). mul = [hp, atk, def, spa, spd, spe]
const JOLLY = { speciesKo: '한카리아스', natureKo: '명랑', mul: [1, 1, 1, 0.9, 1, 1.1] };
assert.strictEqual(line({ sp: 32 }, {}, { attacker: JOLLY }).split(' → ')[0], '명랑 A32 한카리아스 지진');
assert.strictEqual(line({}, {}, { attacker: JOLLY }).split(' → ')[0], '명랑 A0 한카리아스 지진');
// 종이 다르면 기억 안 씀
assert.strictEqual(line({ nameKo: '따라큐', sp: 32 }, {}, { attacker: JOLLY }).split(' → ')[0], 'A32 따라큐 지진');
// 배율을 손으로 바꿨으면 (명랑 공격 1.0 인데 칸 1.1) 기억 안 씀 → 고집 추정
assert.strictEqual(line({ sp: 32, pers: 1.1 }, {}, { attacker: JOLLY }).split(' → ')[0], '고집 A32 한카리아스 지진');
// 수비 기억: 특방 깎은 개구쟁이 메가보만다, 투자 0
const NAUGHTY = { speciesKo: '메가보만다', natureKo: '개구쟁이', mul: [1, 1.1, 1, 1, 0.9, 1] };
assert.strictEqual(line({}, { nameKo: '메가보만다', cat: 'D', pers: 0.9 }, { defender: NAUGHTY }).split(' → ')[1].split(':')[0], '개구쟁이 H0 D0 메가보만다');
// 무보정 성격(성실 등) 기억 = 이름 안 붙임
const HARDY = { speciesKo: '한카리아스', natureKo: '노력', mul: [1, 1, 1, 1, 1, 1] };
assert.strictEqual(line({}, {}, { attacker: HARDY }).split(' → ')[0], '무보정 한카리아스 지진');

// 랭크 앞, 날씨·필드 끝, 특성
assert.strictEqual(
  line({ rank: 1, sp: 32, abilityKo: '모래헤치기', weatherKo: '모래바람', fieldKo: '그래스필드' }, { rank: -1 }),
  '+1 A32 모래헤치기 한카리아스 지진 → -1 무보정 한카리아스: 90~106 (49.2~57.9%) 난수 2타 (96.5%) (모래바람, 그래스필드)'
);
// 숫자 칸이 문자열이어도
assert.strictEqual(line({ sp: '32', pers: '1.1' }, { hpSp: '0' }).split(' → ')[0], '고집 A32 한카리아스 지진');

// 면역 (판정 줄 비어 있음), 확정 1타
assert.strictEqual(line({}, {}, {}, ['0 ~ 0 (0% ~ 0%)', '(0)', '']).split(': ')[1], '0~0 (0~0%)');
assert.strictEqual(line({}, {}, {}, ['391 ~ 462 (213.7% ~ 252.5%)', '(…)', '확정 1타']).split(': ')[1], '391~462 (213.7~252.5%) 확정 1타');

console.log('smoke-calc-result-line: ok');
