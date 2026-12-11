'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console };
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'extension', 'tipLabels.js'), 'utf8'), ctx, { filename: 'tipLabels.js' });
const T = ctx.nuoTipLabels;

function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg + '\n  got ' + JSON.stringify(a) + '\n  exp ' + JSON.stringify(b));
}

eq([1.199951171875, 1.099853515625, 4 / 3, 0.875, 2.25, 2].map(T.fmtMul), ['1.2', '1.1', '1.33', '0.88', '2.25', '2'], 'fmtMul');

eq(T.powerTip({ base: 1, buffed: 2, cls: 'special', tips: { base: [{ n: '생명의구슬', t: '', m: 1.3 }], cond: [{ n: '변환자재', t: 'stab', m: 1.5 }] } }),
  [{ h: '기본', rows: [{ n: '생명의구슬', c: '', m: '×1.3' }], v: '1' }, { h: '조건부', rows: [{ n: '변환자재', c: '자속', m: '×1.5' }], v: '2' }], 'powerTip 기본 (v = 기본/버프 결정력)');
eq(T.powerTip({ base: 1, buffed: 1, tips: { base: [{ n: '근성', t: 'statusAtk', m: 1.5, p: '화염구슬' }], cond: [] } })[0].rows[0].c, '상태이상 공격 (화염구슬)', 'p 붙임');
eq(T.powerTip({ base: 1, buffed: 1, tips: { base: [{ n: '고대활성', t: '', m: 1.3, p: '부스트에너지' }], cond: [] } })[0].rows[0].c, '(부스트에너지)', '태그 없음 + p');
eq(T.powerTip({ base: 1, buffed: 1, tips: { base: [{ n: 'x', t: '없는태그', m: 2 }], cond: [] } })[0].rows[0].c, '', '모르는 태그');
eq(T.powerTip({ base: 1, buffed: 1, cls: 'physical', tips: { base: [], cond: [] } }), null, '빈 칸');
eq(T.powerTip({ base: 1, buffed: 1, tips: { base: [], cond: [{ n: 'a', t: 'sun', m: 1.5 }] } }).map(function (g) { return g.h; }), ['조건부'], '빈 묶음 없음');
eq(T.powerTip(null), null, 'null');

eq(T.bulkTip({ tips: [{ n: '멀티스케일', t: 'fullHp', side: 'BD', m: 2, on: false }] }),
  [{ h: '계산 미반영(조건부)', rows: [{ n: '멀티스케일', c: '풀 체력', m: '양내구 ×2' }] }], 'bulkTip 미적용');
eq(T.bulkTip({ tips: [
  { n: 'a', t: '', side: 'B', m: 1.5, on: false },
  { n: '돌격조끼', t: '', side: 'D', m: 1.5, on: true },
  { n: '탈', t: 'disguise', side: 'BD', m: 0.875, on: true }] }).map(function (g) { return g.h + ':' + g.rows.map(function (r) { return r.m; }).join(','); }),
  ['계산 반영:특수 ×1.5,양내구 ×0.88', '계산 미반영(조건부):물리 ×1.5'], 'bulkTip 순서');
// 미반영 묶음 = 조건부까지 넣은 최종 물리/특수 (v), 반영 묶음엔 없음
var withFull = T.bulkTip({ tips: [{ n: '자뭉열매', t: 'halfHpHeal', side: 'BD', m: 1.25, on: false }, { n: '돌격조끼', t: '', side: 'D', m: 1.5, on: true }] }, { physBuffed: 50000, specBuffed: 60000 });
eq([withFull[0].v, withFull[1].v], [undefined, '50000/60000'], 'bulkTip v (comp 숫자 없으면 반영 v 없음)');
var withComp = T.bulkTip({ physBuffed: 40000, specBuffed: 45000, tips: [{ n: '돌격조끼', t: '', side: 'D', m: 1.5, on: true }] }, null);
eq(withComp[0].v, '40000/45000', 'bulkTip 계산 반영 v = 카드 숫자');
eq(T.bulkTip({ tips: [] }), null, 'bulk 빈');
eq(T.bulkTip(null), null, 'bulk null');

console.log('smoke-tip-labels OK');
