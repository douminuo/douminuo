/**
 * 팀빌더 카드 말풍선 데이터 — 계산 항목({n,t,m,p...})을 묶음/줄({h,rows:[{n,c,m}]})로 바꾼다.
 * 순수 변환만 (DOM/chrome 없음, 숫자 계산 없음). 문구 = 스펙 문구 표 (사용자 확정).
 */
(function (g) {
  'use strict';

  /** 태그 → 회색 문구. 모르는 태그는 문구 없음 (조용한 실패). */
  var TAG = {
    stab: '자속', facade: '객기 상태이상', se: '효과가 굉장할 때', resisted: '효과가 별로일 때',
    pinch: '체력 1/3 이하', sunHalf: '물 기술 반감', rainHalf: '불꽃 기술 반감',
    fieldElectric: '일렉트릭필드', fieldGrassy: '그래스필드', fieldPsychic: '사이코필드', fieldMisty: '미스트필드',
    sunAtk: '쾌청 공격', sunSpa: '쾌청 특공', flashFire: '불꽃 기술을 받은 뒤', analytic: '후공',
    toxicAtk: '맹독 공격', burnSpa: '화상 특공', plusMinus: '아군 플러스/마이너스 특공', pb: '2타',
    crit: '급소', pinch4: '체력 1/4 이하', fullHp: '풀 체력', atk: '공격', spa: '특공',
    acroNoItem: '도구 없음', acroLost: '도구를 잃은 뒤', gem: '일회성', burnHalf: '화상 공격 반감',
    sun: '쾌청', rain: '비', wball: '웨더볼 위력', tpulse: '대지의파동 위력', sand: '모래바람', snow: '눈',
    etAtk: '일렉트릭필드 공격', etSpa: '일렉트릭필드 특공', slowStart: '등장 후 5턴 공격',
    statusAtk: '상태이상 공격', stakeout: '교체한 상대', charge: '충전 상태',
    ruinDef: '상대 방어 하락', ruinSpd: '상대 특방 하락', status: '상태이상',
    hitPhys: '물리 공격을 맞은 뒤', hitSpec: '특수 공격을 맞은 뒤', disguise: '깨졌을 때'
  };
  var SIDE = { B: '물리', D: '특수', BD: '양내구' };

  /** 배율 표기: 소수 둘째 자리까지, 끝의 0 제거. '×' 는 붙이지 않음. */
  function fmtMul(m) {
    return String(Number(m.toFixed(2)));
  }

  function gray(it) {
    var s = TAG[it.t] || '';
    if (it.p) s += (s ? ' ' : '') + '(' + it.p + ')';
    return s;
  }

  function group(h, rows) {
    return rows.length ? { h: h, rows: rows } : null;
  }

  /** 묶음 배열 → 빈 묶음 제거, 전부 비면 null. */
  function pack(groups) {
    var out = [];
    for (var i = 0; i < groups.length; i++) if (groups[i]) out.push(groups[i]);
    return out.length ? out : null;
  }

  function powerRows(list) {
    var rows = [];
    for (var i = 0; list && i < list.length; i++) {
      rows.push({ n: list[i].n, c: gray(list[i]), m: '×' + fmtMul(list[i].m) });
    }
    return rows;
  }

  /** 결정력 칸({tips:{base,cond}}) → tip | null. */
  function powerTip(cell) {
    if (!cell || !cell.tips) return null;
    return pack([group('기본', powerRows(cell.tips.base)), group('조건부', powerRows(cell.tips.cond))]);
  }

  /** 내구력 결과({tips}) → tip | null. on = 이 호출의 buffed 숫자에 들어감. */
  function bulkTip(comp) {
    if (!comp || !comp.tips) return null;
    var on = [];
    var off = [];
    for (var i = 0; i < comp.tips.length; i++) {
      var it = comp.tips[i];
      (it.on ? on : off).push({ n: it.n, c: gray(it), m: (SIDE[it.side] || '') + ' ×' + fmtMul(it.m) });
    }
    return pack([group('계산 적용', on), group('계산 미적용', off)]);
  }

  g.nuoTipLabels = { fmtMul: fmtMul, powerTip: powerTip, bulkTip: bulkTip };
})(typeof globalThis !== 'undefined' ? globalThis : self);
