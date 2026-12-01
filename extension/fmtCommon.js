/**
 * formatter.js · simpleMovePower.js · showdownPaste.js 공통: 이름 비교 키·종 한정 도구 판정.
 * 라벨 읽기 = slotRead.js, 도구·특성·기술 이름 → slug·규칙 = koNames.js. SW: slotRead → shareToRaw → fmtCommon → koNames → … 순서.
 */
(function (g) {
  'use strict';

  function normalizeMatchKey(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ');
  }

  /**
   * 종 한정 도구(전기구슬·굵은뼈 등): rule.speciesKo 의 종명 중 하나가 speciesText 에 들어 있어야 적용.
   * speciesKo 없는 rule·null 은 항상 true. formatter.js / simpleMovePower.js 공용.
   */
  function ruleFitsSpecies(rule, speciesText) {
    if (!rule || !Array.isArray(rule.speciesKo)) return true;
    var t = String(speciesText || '');
    var i;
    for (i = 0; i < rule.speciesKo.length; i++) {
      if (t.indexOf(rule.speciesKo[i]) !== -1) return true;
    }
    return false;
  }

  /**
   * 고대활성·쿼크차지가 올리는 능력치: 공격·방어·특공·특방·스피드 중 최고, 동률이면 이 순서 앞쪽 (게임 규칙).
   * realByLetter = { A, B, C, D, S } 실수치. 하나라도 비면 '' (배율 없음). 내구력·결정력 공용.
   */
  function highestAtkFamilyLetter(realByLetter) {
    var order = 'ABCDS';
    var win = '';
    var maxV = -Infinity;
    var i;
    for (i = 0; i < order.length; i++) {
      var v = realByLetter && realByLetter[order.charAt(i)];
      if (v == null || isNaN(v)) return '';
      if (v > maxV) {
        maxV = v;
        win = order.charAt(i);
      }
    }
    return win;
  }

  g.nuoFmtCommon = {
    normalizeMatchKey: normalizeMatchKey,
    ruleFitsSpecies: ruleFitsSpecies,
    highestAtkFamilyLetter: highestAtkFamilyLetter,
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
