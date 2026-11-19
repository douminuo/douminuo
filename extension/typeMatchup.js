/**
 * 파티 방어 상성 계산 (F4). 순수 함수 — DOM·chrome 없음. 콘텐츠 스크립트(partyMatchup)와 smoke 가 같이 씀.
 * 상성표는 레귤레이션과 무관해 상수로 둠 (JSON·생성 스크립트 없음).
 * 특성 키 = 사이트 한글 이름 (콘텐츠 스크립트는 abilityKoMap.json 을 못 읽음) — smoke 가 slug 와 대조.
 * 도구·테라는 반영 안 함 (사용자 결정 2026-11-18: 풍선은 일회용, 테라는 상황 따라).
 */
(function (g) {
  'use strict';

  var TYPES = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground',
    'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];

  /** 공격 → 방어 → 배율 (1 은 생략). */
  var CHART = {
    normal: { rock: 0.5, ghost: 0, steel: 0.5 },
    fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
    water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
    electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
    grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
    ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
    fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
    poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
    ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
    flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
    psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
    bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
    rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
    ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
    dragon: { dragon: 2, steel: 0.5, fairy: 0 },
    dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
    steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
    fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 }
  };

  /** 특성 → 0 이 되는 공격 타입. */
  var IMMUNE = {
    부유: 'ground', 흙먹기: 'ground', 저수: 'water', 마중물: 'water', 건조피부: 'water',
    축전: 'electric', 피뢰침: 'electric', 전기엔진: 'electric', 타오르는불꽃: 'fire', 노릇노릇바디: 'fire', 초식: 'grass'
  };
  /** 특성 → 공격 타입별 곱. 복슬복슬 접촉 반감은 타입 무관이라 뺌. */
  var SCALE = {
    두꺼운지방: { fire: 0.5, ice: 0.5 }, 내열: { fire: 0.5 }, 수포: { fire: 0.5 }, 정화의소금: { ghost: 0.5 },
    건조피부: { fire: 1.25 }, 복슬복슬: { fire: 2 }
  };
  /** 효과굉장(타입 배율 > 1)일 때 ×0.75. */
  var SE_CUT = { 필터: 1, 하드록: 1, 프리즘아머: 1 };
  var WONDER = '불가사의부적'; // 원더가드 사이트 표기

  /** smoke 전용 — 한글 키가 사이트 이름 맵에서 이 slug 로 풀려야 함. */
  var SLUG_OF = {
    부유: 'levitate', 흙먹기: 'earth-eater', 저수: 'water-absorb', 마중물: 'storm-drain', 건조피부: 'dry-skin',
    축전: 'volt-absorb', 피뢰침: 'lightning-rod', 전기엔진: 'motor-drive', 타오르는불꽃: 'flash-fire',
    노릇노릇바디: 'well-baked-body', 초식: 'sap-sipper', 두꺼운지방: 'thick-fat', 내열: 'heatproof',
    수포: 'water-bubble', 정화의소금: 'purifying-salt', 복슬복슬: 'fluffy', 필터: 'filter', 하드록: 'solid-rock',
    프리즘아머: 'prism-armor', 불가사의부적: 'wonder-guard'
  };

  function typeMult(atk, defs) {
    var m = 1;
    var i;
    for (i = 0; i < defs.length; i++) {
      var v = CHART[atk][defs[i]];
      if (v !== undefined) m *= v;
    }
    return m;
  }

  /**
   * @param {string[]} types 방어 타입 (소문자 영문, 1~2개)
   * @param {string} abilityKo 특성 한글 이름 — 규칙에 없으면 타입만
   */
  function defense(types, abilityKo) {
    var ab = String(abilityKo || '');
    return TYPES.map(function (a) {
      var base = typeMult(a, types);
      var m = base;
      if (ab === WONDER) {
        if (m <= 1) m = 0;
      } else if (IMMUNE[ab] === a) {
        m = 0;
      } else {
        if (SE_CUT[ab] && m > 1) m *= 0.75;
        if (SCALE[ab] && SCALE[ab][a]) m *= SCALE[ab][a];
      }
      return { mult: m, ability: m !== base ? ab : '' };
    });
  }

  /** 슬롯 → defense 결과. 빈 슬롯·타입 없음 = null. 타입·특성 = nuoSlotRead (호출 시점 조회). */
  function fromSlot(slot) {
    var SL = g.nuoSlotRead;
    if (!SL) return null;
    var types = SL.types(slot).filter(function (k) { return !!CHART[k]; });
    if (!types.length) return null;
    return defense(types, SL.ability(slot));
  }

  /** 색·집계 판정 — 두 구간 사이 값은 1 에서 먼 쪽 (사용자 결정 2026-11-18: 필터 1.5 = 2배, 3 = 4배). */
  function grade(m) {
    if (m === 0) return 'immune';
    if (m < 0.5) return 'quarter';
    if (m < 1) return 'half';
    if (m === 1) return 'neutral';
    if (m <= 2) return 'double';
    return 'quad';
  }

  /** 타입별 약점(>1)·반감(<1, 0 포함) 마리 수, hot = 약점 − 반감 ≥ 2 (사용자 결정 2026-11-18). */
  function summarize(cols) {
    return TYPES.map(function (t, i) {
      var weak = 0;
      var resist = 0;
      cols.forEach(function (rows) {
        var m = rows[i].mult;
        if (m > 1) weak++;
        else if (m < 1) resist++;
      });
      return { weak: weak, resist: resist, hot: weak - resist >= 2 };
    });
  }

  g.nuoTypeMatchup = {
    TYPES: TYPES,
    defense: defense,
    fromSlot: fromSlot,
    grade: grade,
    summarize: summarize,
    _slugOf: SLUG_OF
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
