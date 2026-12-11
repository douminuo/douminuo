/**
 * 파티 방어 상성·공격 커버리지 계산 (F4). 순수 함수 — DOM·chrome 없음. 콘텐츠 스크립트(partyMatchup)와 smoke 가 같이 씀.
 * 상성표는 레귤레이션과 무관해 상수로 둠 (JSON·생성 스크립트 없음).
 * 특성 키 = 사이트 한글 이름 (콘텐츠 스크립트는 abilityKoMap.json 을 못 읽음) — smoke 가 slug 와 대조.
 * 도구·테라는 반영 안 함 (사용자 결정 2026-11-18: 풍선은 일회용, 테라는 상황 따라).
 * 공격 = 기술 4칸 → 공격 타입 목록 (웨더볼 = 자기 날씨 특성, 대지의파동 = 파티 필드 메이커 — 사용자 2026-11-19), 171칸 = 2배 이상 마리 수.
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

  /** 특성 → 0 이 되는 공격 타입. 천정부지(메가저리더프) = 부유 포함 — 특공 상승은 상성과 무관 (사용자 2026-12-11). */
  var IMMUNE = {
    부유: 'ground', 천정부지: 'ground', 흙먹기: 'ground', 저수: 'water', 마중물: 'water', 건조피부: 'water',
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

  /** 공격 쪽 (F4 b, 사용자 결정 2026-11-19). 키 = 사이트 한글 특성 이름. */
  var TYPE_KO = {
    normal: '노말', fire: '불꽃', water: '물', electric: '전기', grass: '풀', ice: '얼음', fighting: '격투',
    poison: '독', ground: '땅', flying: '비행', psychic: '에스퍼', bug: '벌레', rock: '바위', ghost: '고스트',
    dragon: '드래곤', dark: '악', steel: '강철', fairy: '페어리'
  };
  var TYPE_EN = {};
  Object.keys(TYPE_KO).forEach(function (k) { TYPE_EN[TYPE_KO[k]] = k; });
  /** 웨더볼 = 자기 특성 날씨만 (날씨 깔이는 본인이 웨더볼을 씀). */
  var WEATHER = { 가뭄: 'fire', 끝의대지: 'fire', 메가솔라: 'fire', 진홍빛고동: 'fire', 잔비: 'water', 시작의바다: 'water', 모래날림: 'rock', 눈퍼뜨리기: 'ice' };
  /** 대지의파동 = 파티 안 필드 메이커 전부 (메가거북왕 + 사이코메이커 애써르 같은 서포트가 흔함 — 사용자 2026-11-19). */
  var TERRAIN = { 일렉트릭메이커: 'electric', 하드론엔진: 'electric', 그래스메이커: 'grass', 미스트메이커: 'fairy', 사이코메이커: 'psychic' };
  var SKIN = { 스카이스킨: 'flying', 프리즈스킨: 'ice', 페어리스킨: 'fairy', 일렉트릭스킨: 'electric' };
  var NORMALIZE = '노말스킨';
  /** 노말·격투 기술이 고스트에 맞음. 색안경은 뺌 (반감×2 = 1 → "2배 이상" 판정에 영향 없음). */
  var GHOST_HIT = { 배짱: 1, 심안: 1 };
  var RULE_MOVE = { freezedry: 'freezedry', flyingpress: 'flyingpress', thousandarrows: 'thousandarrows' };
  /** 고정 데미지 = 상성 무관이라 커버리지에서 뺌. */
  var FIXED = { seismictoss: 1, nightshade: 1, counter: 1, mirrorcoat: 1, metalburst: 1, superfang: 1, ruination: 1, endeavor: 1, finalgambit: 1 };

  /** smoke 전용 — 한글 키가 사이트 이름 맵에서 이 slug 로 풀려야 함. */
  var SLUG_OF = {
    부유: 'levitate', 흙먹기: 'earth-eater', 저수: 'water-absorb', 마중물: 'storm-drain', 건조피부: 'dry-skin',
    축전: 'volt-absorb', 피뢰침: 'lightning-rod', 전기엔진: 'motor-drive', 타오르는불꽃: 'flash-fire',
    노릇노릇바디: 'well-baked-body', 초식: 'sap-sipper', 두꺼운지방: 'thick-fat', 내열: 'heatproof',
    수포: 'water-bubble', 정화의소금: 'purifying-salt', 복슬복슬: 'fluffy', 필터: 'filter', 하드록: 'solid-rock',
    프리즘아머: 'prism-armor', 불가사의부적: 'wonder-guard',
    가뭄: 'drought', 끝의대지: 'desolate-land', 메가솔라: 'mega-sol', 진홍빛고동: 'orichalcum-pulse', 잔비: 'drizzle',
    시작의바다: 'primordial-sea', 모래날림: 'sand-stream', 눈퍼뜨리기: 'snow-warning', 일렉트릭메이커: 'electric-surge',
    하드론엔진: 'hadron-engine', 그래스메이커: 'grassy-surge', 미스트메이커: 'misty-surge', 사이코메이커: 'psychic-surge',
    스카이스킨: 'aerilate', 프리즈스킨: 'refrigerate', 페어리스킨: 'pixilate', 일렉트릭스킨: 'galvanize', 노말스킨: 'normalize',
    배짱: 'scrappy', 심안: 'minds-eye'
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

  /** 파티 필드 타입 — 슬롯 특성의 필드 메이커 (자기 포함, 파티 순, 중복 없음). */
  function partyTerrains(slots) {
    var SL = g.nuoSlotRead;
    var out = [];
    (slots || []).forEach(function (s) {
      var t = SL && !SL.isEmpty(s) ? TERRAIN[SL.ability(s)] : '';
      if (t && out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }

  /**
   * 슬롯 → 공격 항목 (스펙 §4.1). 변화기·타입 모르는 기술·고정 데미지는 뺌.
   * @param {string[]} terrains partyTerrains 결과
   * @returns {{type:string, move:string, rule:string}[]}
   */
  function attacks(slot, terrains) {
    var SL = g.nuoSlotRead;
    if (!SL || SL.isEmpty(slot)) return [];
    var ab = SL.ability(slot);
    var out = [];
    var i;
    for (i = 0; i < 4; i++) {
      var mv = SL.moveRow(slot, i);
      if (!mv || (mv.dc !== 'physical' && mv.dc !== 'special') || FIXED[mv.id]) continue;
      var list;
      if (mv.id === 'weatherball' && WEATHER[ab]) list = [WEATHER[ab]];
      else if (mv.id === 'terrainpulse' && terrains && terrains.length) list = terrains;
      else list = [mv.typeEn || TYPE_EN[mv.typeKo] || ''];
      list.forEach(function (t) {
        if (!CHART[t]) return;
        if (ab === NORMALIZE) t = 'normal';
        else if (t === 'normal' && SKIN[ab]) t = SKIN[ab];
        var rule = ab === NORMALIZE ? '' : RULE_MOVE[mv.id] || '';
        if (!rule && GHOST_HIT[ab] && (t === 'normal' || t === 'fighting')) rule = 'ghosthit';
        out.push({ type: t, move: mv.id, rule: rule });
      });
    }
    return out;
  }

  /** 공격 항목 → 방어 타입들(1~2) 배율. 특수 상성 기술·고스트 무시 반영 (스펙 §4.2). */
  function hitMult(atk, defs) {
    var m = 1;
    defs.forEach(function (d) {
      if (atk.rule === 'freezedry' && d === 'water') m *= 2;
      else if (atk.rule === 'flyingpress') m *= typeMult('fighting', [d]) * typeMult('flying', [d]);
      else if ((atk.rule === 'thousandarrows' && d === 'flying') || (atk.rule === 'ghosthit' && d === 'ghost')) m *= 1;
      else m *= typeMult(atk.type, [d]);
    });
    return m;
  }

  /**
   * 171칸 공격 커버리지 — 칸마다 2배 이상 내는 포켓몬 (스펙 §4.2).
   * @param {object[]} slots 화면 열 순서 그대로 (col = 이 배열 인덱스 — 방어표 열과 같게 호출자가 거름)
   * @returns {{a:string, b:string, hits:{col:number, mult:number}[]}[]} a ≤ b (TYPES 순), a === b = 단일 타입
   */
  function coverage(slots) {
    var terr = partyTerrains(slots);
    var atks = (slots || []).map(function (s) { return attacks(s, terr); });
    var out = [];
    TYPES.forEach(function (a, i) {
      TYPES.slice(i).forEach(function (b) {
        var defs = a === b ? [a] : [a, b];
        var hits = [];
        atks.forEach(function (list, col) {
          var top = 0;
          list.forEach(function (x) { top = Math.max(top, hitMult(x, defs)); });
          if (top >= 2) hits.push({ col: col, mult: top });
        });
        out.push({ a: a, b: b, hits: hits });
      });
    });
    return out;
  }

  function nameKey(s) { return String(s || '').replace(/\s+/g, ''); }
  /** 폼·성별 표기를 뗀 기본 이름 — `로토무 (히트)`·`에써르 ♂` → `로토무`·`에써르`. */
  function baseName(s) { return nameKey(String(s || '').replace(/\([^)]*\)|[♂♀]/g, '')); }

  /**
   * 도감 토글 (F4 b, 사용자 2026-11-19) — 사이트 도감 행 중 현재 레귤 출전 가능만.
   * 이름 맞추기: 공백 무시 정확 일치가 먼저. 정확히 안 맞는 레귤 이름(실측 2026-11-19 = 14개, 전부 폼·성별 표기 차이
   * — `로토무(폼체인지)`↔`로토무 (히트)`, `에써르(수컷)`↔`에써르 ♂`, `펌킨인(특대과종)`↔`펌킨인 (특대)`)만 기본 이름으로 맞춤.
   * 같은 기본 이름·같은 타입 행은 첫 행 하나로 접음 (성별·크기·거다이맥스 폼이 같은 칸에 여러 번 뜨지 않게).
   * 메가는 실측상 전부 `$spokemon_list` 에 있어 정확 일치로 잡힘.
   * @param {{kr:string, types:string[], sprite:string}[]} rows bridge 회신 (사이트 순서 유지)
   * @param {string[]} names 스피드표 한글 이름 (메가 포함)
   */
  function legalDex(rows, names) {
    var have = {};
    var exact = {};
    var loose = {};
    var seen = {};
    var out = [];
    rows = rows || [];
    rows.forEach(function (r) { have[nameKey(r && r.kr)] = 1; });
    (names || []).forEach(function (n) {
      if (have[nameKey(n)]) exact[nameKey(n)] = 1;
      else loose[baseName(n)] = 1;
    });
    rows.forEach(function (r) {
      if (!r || !r.kr || !(exact[nameKey(r.kr)] || loose[baseName(r.kr)])) return;
      var t = (r.types || []).map(function (x) { return String(x).toLowerCase(); }).filter(function (x) { return !!CHART[x]; });
      var k = baseName(r.kr) + '|' + t.slice().sort().join('/');
      if (!t.length || seen[k]) return;
      seen[k] = 1;
      out.push({ kr: String(r.kr), types: t, sprite: String(r.sprite || '') });
    });
    return out;
  }

  /** 타입 조합 a·b (단일 = a === b) 에 맞는 종 — 순서 무관 집합 일치, 단일은 타입 1개인 종만. */
  function dexForPair(dex, a, b) {
    return (dex || []).filter(function (p) {
      var t = p.types;
      return a === b ? t.length === 1 && t[0] === a : t.length === 2 && t.indexOf(a) >= 0 && t.indexOf(b) >= 0;
    });
  }

  g.nuoTypeMatchup = {
    TYPES: TYPES,
    TYPE_KO: TYPE_KO,
    partyTerrains: partyTerrains,
    attacks: attacks,
    hitMult: hitMult,
    coverage: coverage,
    legalDex: legalDex,
    dexForPair: dexForPair,
    defense: defense,
    fromSlot: fromSlot,
    grade: grade,
    summarize: summarize,
    _slugOf: SLUG_OF
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
