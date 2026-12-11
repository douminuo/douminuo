/**
 * 계산기 결과 한 줄 (F3) — 순수 함수. 콘텐츠 스크립트 calcFill.js 의 복사 아이콘이 씀.
 *   고집 A32 구애머리띠 한카리아스 지진 → H32 B20 돌격조끼 한카리아스: 90~106 (49.2~57.9%) 난수 2타 (96.5%)
 *
 * 표기 규칙 (2026-11-18 사용자 결정):
 * - 0 인 칸은 안 씀. 성격 무보정 + 투자 0 = `무보정`. 성격이 붙었는데 투자 0 이면 0 을 씀 (`고집 A0`, `상승성격 H0 D0`).
 * - 성격 이름: 우리 자동입력(내 파티·박스)으로 넣었고 종·그 칸 배율이 지금과 같으면 그 슬롯의 성격 (명랑·개구쟁이 포함, 무보정 성격은 안 붙임).
 *   아니면(사이트 칸엔 배율만 있음) 공격측 x1.1 = 물리 `고집` / 특수 `조심` 만 추정 — 그 외 공격측 성격은 안 씀
 *   (x1.0 이면 HB 인지 명랑 AS 인지 알 수 없음). 수비측은 종마다 깎는 능력치가 달라 `상승성격` / `하락성격`.
 * - 손입력 공격 x0.9 는 이름이 없지만 무보정도 아니라 `A0` (사용자에게 묻지 않은 경우 — 규칙 "0 은 성격이 붙을 때만" 의 연장).
 * - `+` 표기 없음. 랭크는 앞(`+1`), 날씨·필드는 끝 괄호. 벽·도우미 같은 보조 토글·HP%·급소는 안 넣음.
 */
(function (g) {
  'use strict';

  var STAT_IX = { A: 1, B: 2, C: 3, D: 4 };

  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  /** memo = { speciesKo, natureKo, mul: [hp, atk, def, spa, spd, spe] } — 종·이 칸 배율이 같고 보정 성격일 때만 이름. */
  function rememberedNature(side, memo) {
    if (!memo || !memo.natureKo || memo.speciesKo !== side.nameKo || !memo.mul) return '';
    if (num(memo.mul[STAT_IX[side.cat]]) !== num(side.pers)) return '';
    for (var i = 1; i < memo.mul.length; i++) {
      if (num(memo.mul[i]) !== 1) return String(memo.natureKo);
    }
    return '';
  }

  function guessedNature(side, isAtk) {
    var p = num(side.pers);
    if (isAtk) return p === 1.1 ? (side.cat === 'C' ? '조심' : '고집') : '';
    return p === 1.1 ? '상승성격' : p === 0.9 ? '하락성격' : '';
  }

  function sideText(side, isAtk, memo) {
    var nat = rememberedNature(side, memo) || guessedNature(side, isAtk);
    var spKeys = isAtk ? [[side.cat, side.sp]] : [['H', side.hpSp], [side.cat, side.sp]];
    var stats = [];
    spKeys.forEach(function (k) { if (num(k[1]) > 0) stats.push(k[0] + num(k[1])); });
    if (!stats.length) {
      if (nat || num(side.pers) !== 1) stats = spKeys.map(function (k) { return k[0] + '0'; });
      else stats = ['무보정'];
    }
    var rank = num(side.rank);
    var parts = [rank ? (rank > 0 ? '+' : '') + rank : '', nat].concat(stats, [side.itemKo, side.abilityKo, side.nameKo]);
    if (isAtk) parts.push(side.moveKo);
    return parts.filter(function (s) { return !!s; }).join(' ');
  }

  /** 사이트 결과 첫 줄 `90 ~ 106 (49.2% ~ 57.9%)` → `90~106 (49.2~57.9%)`. */
  function shortRange(s) {
    return String(s || '').trim().replace(/%\s*~\s*/g, '~').replace(/\s*~\s*/g, '~');
  }

  /**
   * @param {object} att { nameKo, moveKo, cat:'A'|'C', sp, pers, itemKo, abilityKo, rank, weatherKo, fieldKo }
   * @param {object} def { nameKo, hpSp, cat:'B'|'D', sp, pers, itemKo, abilityKo, rank }
   * @param {object} memo { attacker?, defender? } — 자동입력 때 기억한 성격 (rememberedNature)
   * @param {string[]} dmg 사이트 인라인 결과 글자 [범위, 난수 16개, 판정] — 면역이면 판정 ''
   */
  function format(att, def, memo, dmg) {
    memo = memo || {};
    var out = sideText(att, true, memo.attacker) + ' → ' + sideText(def, false, memo.defender) + ': ' + shortRange(dmg[0]);
    var verdict = String(dmg[2] || '').trim();
    if (verdict) out += ' ' + verdict;
    var cond = [att.weatherKo, att.fieldKo].filter(function (s) { return !!s; });
    if (cond.length) out += ' (' + cond.join(', ') + ')';
    return out;
  }

  g.nuoCalcResultLine = { format: format };
})(typeof globalThis !== 'undefined' ? globalThis : self);
