/**
 * 결정력: 스마트누오 계산기 potential 이식 — floor(위력 u × 실수치 l × 최종배율 d) × 타수.
 *   u = 위력 특성(테크니션·태그·우격·애널라이즈·타입특성) 순차 floor, 철주먹·이판사판·-스킨은 floor 뒤 ×4915/4096,
 *   l = 실수치 특성·구애·종 한정 도구 순차 floor,
 *   d = 자속·생명의구슬·힘의머리띠·[맹화]·타입도구/플레이트/주얼·날씨·필드·급소·재앙·[충전·달인의띠/브레인포스/색안경 — buffed 만] (floor 없이 곱).
 *   배율 값 = 사이트 2026-11-30 패치 (타입도구 4915/4096, 주얼·우격다짐 5325/4096, 힘의머리띠 4505/4096).
 * computeMovePowers: { base, buffed, cls } — base 는 조건부 특성 효과 제외(표기용). cls 는 physical|special.
 * 한글 기술명·도구·특성 → koNames.js 해석기(names) — 사이트 표기 우선.
 * 맹화·모래의힘·선파워: HP·실제 날씨는 보지 않고 배율만 적용.
 * 날씨·필드: 이 포켓몬 특성의 setsWeather / setsTerrain 만 반영.
 *
 * 비표준 공격 스탯(분자): Body Press(bodypress)=방어 실수치, 물리·STAB 등은 그대로.
 * Photon Geyser(photongeyser)=공격·특공 중 더 큰 쪽; 동률(atk<=spa)은 특수 취급. 유효 물리/특수에 맞춰 도구·맹화 등 분기.
 */
(function (global) {
  'use strict';

  var SL = global.nuoSlotRead;
  var FC = global.nuoFmtCommon;

  /** 한글 타입명 → PokeAPI type.name */
  var TYPE_KO_TO_EN = {
    노말: 'normal',
    불꽃: 'fire',
    물: 'water',
    전기: 'electric',
    풀: 'grass',
    얼음: 'ice',
    격투: 'fighting',
    독: 'poison',
    땅: 'ground',
    비행: 'flying',
    에스퍼: 'psychic',
    벌레: 'bug',
    바위: 'rock',
    고스트: 'ghost',
    드래곤: 'dragon',
    악: 'dark',
    강철: 'steel',
    페어리: 'fairy',
    스텔라: 'stellar',
  };

  function normalizeTypeToEn(t) {
    if (t == null || t === '') return '';
    var s = String(t).trim();
    if (!s) return '';
    var low = s.toLowerCase();
    if (/^[a-z]+$/.test(low) && low.length <= 12) return low;
    return TYPE_KO_TO_EN[s] || TYPE_KO_TO_EN[s.replace(/\s/g, '')] || '';
  }

  function num(v, fallback) {
    var n = parseFloat(v);
    if (isNaN(n) || n <= 0) return fallback;
    return n;
  }

  function showdownMoveIdFromMove(mv, names) {
    if (mv == null || typeof mv !== 'object' || Array.isArray(mv)) {
      return names.move(mv);
    }
    // 사이트 기술 칸: name = { id, name(영문), kr, … } 객체 또는 '', name_kr = 한글. 영문 → 한글 순.
    var order = [mv.name && typeof mv.name === 'object' ? mv.name.name : '', mv.name, mv.name_kr];
    var seen = {};
    var i;
    for (i = 0; i < order.length; i++) {
      var t = SL.label(order[i]);
      if (!t || seen[t]) continue;
      seen[t] = true;
      var id = names.move(t);
      if (id) return id;
    }
    return '';
  }

  function getMoveTags(moveTagsBundle, mv, names, moveId) {
    var out = {};
    if (!moveTagsBundle || !moveTagsBundle.moves || typeof moveTagsBundle.moves !== 'object') return out;
    var id = arguments[3] != null ? arguments[3] : showdownMoveIdFromMove(mv, names);
    if (!id) return out;
    var row = moveTagsBundle.moves[id];
    if (!row || typeof row !== 'object') return out;
    var k;
    for (k in row) {
      if (!Object.prototype.hasOwnProperty.call(row, k)) continue;
      var v = row[k];
      if (v) out[k] = true;
    }
    return out;
  }

  /** 확정 급소 기술(트릭플라워 등) 배율 — base/buffed 양쪽에 처음부터 반영(조건부 아님). */
  var CRIT_POWER_MUL = 1.5;

  /** 쾌청·비: 불꽃·물 위력 보정(공격기준). strongwinds 등은 빈 객체 */
  var WEATHER_TYPE_POWER_MUL = {
    sun: { fire: 1.5, water: 0.5 },
    rain: { water: 1.5, fire: 0.5 },
    sand: {},
    snow: {},
    strongwinds: {},
  };

  /** 웨더볼·대지의파동이 날씨/필드에서 바뀌는 타입 (strongwinds 는 변화 없음). */
  var WEATHER_BALL_TYPE = { sun: 'fire', rain: 'water', sand: 'rock', snow: 'ice' };
  var TERRAIN_PULSE_TYPE = { electric: 'electric', grassy: 'grass', misty: 'fairy', psychic: 'psychic' };

  /**
   * 지형: 해당 타입 위력(지면에 있다고 상정).
   * F52 (2026-05-24): 8세대 너프 후 모든 필드 보정 1.3 으로 통일. 옛 코드의 psychic 1.5 는 7세대까지의 값.
   */
  var TERRAIN_TYPE_POWER_MUL = {
    electric: { electric: 1.3 },
    grassy: { grass: 1.3 },
    misty: { dragon: 0.5 }, // 미스트필드 = 드래곤 반감 (사이트 결정력도 ×0.5)
    psychic: { psychic: 1.3 },
  };

  /** 사이트 fe() 와 같은 4096 고정소수점 곱 (부자유친 2타째 ×0.25). */
  function pokeRound(v, mul) {
    var m = (mul * 4096) >>> 0;
    return ((((v * m) >>> 0) + 2047) / 4096) >>> 0;
  }

  /**
   * 카드 말풍선 항목 기록 — 배율을 곱한 바로 그 자리에서 { n: 규칙 nameKo, t: 태그, m: 배율, p?: 원인 도구 } 를 넣음.
   * 숫자와 말풍선이 어긋나지 않게 계산과 같은 조건문 안에서만 기록 (문구는 tipLabels.js). nameKo 없는 규칙은 건너뜀.
   */
  function tipPush(list, rule, t, m, p) {
    if (!rule || !rule.nameKo) return;
    var e = { n: rule.nameKo, t: t, m: m };
    if (p) e.p = p;
    list.push(e);
  }

  /** 같은 n+t+m 은 한 줄 (total·powerG 가 여러 번 불림), skip[n|t] 는 뺌. */
  function tipUniq(list, skip) {
    var out = [];
    var seen = {};
    var i;
    for (i = 0; i < list.length; i++) {
      var e = list[i];
      var k = e.n + '|' + e.t;
      if (skip && skip[k]) continue;
      if (seen[k + '|' + e.m]) continue;
      seen[k + '|' + e.m] = true;
      out.push(e);
    }
    return out;
  }

  /** base = base 계산에서 곱해진 항목, cond = buffed 에서만 곱해진 항목 (base 에 같은 n+t 가 있으면 뺌). */
  function tipsOf(tb, tc) {
    var base = tipUniq(tb, null);
    var skip = {};
    var i;
    for (i = 0; i < base.length; i++) skip[base[i].n + '|' + base[i].t] = true;
    return { base: base, cond: tipUniq(tc, skip) };
  }

  /** 조건부 실수치(condAtkMulPhysical/condSpaMulSpecial) 태그 — 같은 키를 여러 특성이 쓰므로 함께 든 키로 가름. */
  function condStatTag(ar, spa) {
    var s = spa ? 'Spa' : 'Atk';
    if (ar.needsStatus) return 'statusAtk';
    // 규칙에 적힌 태그 (modifiers.json tipTag — 문자열 또는 { atk, spa }: 다운로드처럼 쪽마다 다른 문구)
    if (ar.tipTag) return typeof ar.tipTag === 'string' ? ar.tipTag : ar.tipTag[spa ? 'spa' : 'atk'] || '';
    if (ar.tipCondStat) return ar.tipCondStat + s;
    if (ar.setsWeather === 'sun') return 'sun' + s;
    if (ar.setsTerrain === 'electric') return 'et' + s;
    if (ar.condAtkMulPhysical != null && ar.condSpaMulSpecial != null) return 'stakeout';
    // shortcut: fallback 은 플러스/마이너스(spa)/슬로스타트(atk)만 가정, 새 condAtkMulPhysical/condSpaMulSpecial 특성을 넣으면 여기 분기 추가
    return spa ? 'plusMinus' : 'slowStart';
  }

  var ACRO_TIP_RULE = { nameKo: '애크러뱃' };

  var TERRAIN_TIP_TAG = { electric: 'fieldElectric', grassy: 'fieldGrassy', psychic: 'fieldPsychic', misty: 'fieldMisty' };

  /**
   * F8: 한 번의 호출로 base 와 buffed 결정력을 동시에 계산.
   * - 스마트누오 결정력(potential) 구조: 실수치 l·위력 u 는 배율마다 floor, 최종 d 는 floor 없이 곱, floor(u*l*d).
   * - 조건부 곱(맹화·모래의힘·setsWeather/setsTerrain·spaBoostInSun·condAtk/SpaMul*) 은 Buffed 에만 적용.
   * - 조건부가 하나도 매치 안 되면 base === buffed.
   *
   * @returns {{ base: number, buffed: number, cls: 'physical'|'special', tips: { base: object[], cond: object[] } }|null}
   *   tips = 카드 말풍선 항목 (base 계산에서 곱한 것 / buffed 에서만 곱한 것).
   *   cls 는 호출자(ruin 보정 분기)가 활용. null 이면 변화기/위력 0/비공격기.
   */
  function oneMovePowerInternalDual(
    mv,
    atkReal,
    spaReal,
    defReal,
    speciesTypesEn,
    itemRule,
    abilityRule,
    moveTagsBundle,
    names
  ) {
    // === Step 1: 입력 검증 — mv·power·damage_class null/0/status 조기 리턴 ===
    if (!mv || typeof mv !== 'object') return null;
    var p = mv.power;
    if (p == null || p === '') return null;
    var pnum = parseInt(p, 10);
    if (isNaN(pnum) || pnum <= 0) return null;

    var cls = String(mv.damage_class || '').toLowerCase();
    if (cls === 'status') return null;

    var isPhys = cls === 'physical';
    var isSpec = cls === 'special';
    if (!isPhys && !isSpec) return null;

    // === Step 2: stat 결정 — photongeyser(공특 최대치)·bodypress(방어)·일반 ===
    var moveId = arguments[9] != null ? arguments[9] : showdownMoveIdFromMove(mv, names);

    // 웨더볼·대지의파동: 특성의 날씨/필드를 따라감 — 조건부(깔기·날씨 의존 특성)라 base 는 원래 기술,
    // buffed 는 날씨/필드 타입·위력 100 으로 다시 계산. 메가솔라(selfWeather)는 아래 Step 3 에서 base 까지.
    var ar0 = abilityRule || {};
    if (!mv.nuoResolved) {
      var fixType = '';
      var ar2 = ar0;
      if (moveId === 'weatherball' && !ar0.selfWeather) {
        var condW = ar0.setsWeather || ar0.impliesWeather;
        fixType = WEATHER_BALL_TYPE[condW] || '';
        // impliesWeather(엽록소 등)는 결정력 날씨 보정이 없으므로 웨더볼 계산에서만 깔린 것으로 둠.
        if (fixType) ar2 = Object.assign({}, ar0, { setsWeather: condW });
      } else if (moveId === 'terrainpulse') {
        fixType = TERRAIN_PULSE_TYPE[ar0.setsTerrain || ar0.condTerrain] || '';
      }
      if (fixType) {
        var plain = oneMovePowerInternalDual(
          Object.assign({}, mv, { nuoResolved: true }),
          atkReal, spaReal, defReal, speciesTypesEn, itemRule, ar0, moveTagsBundle, names, moveId
        );
        var boosted = oneMovePowerInternalDual(
          Object.assign({}, mv, { nuoResolved: true, power: 100, type: fixType }),
          atkReal, spaReal, defReal, speciesTypesEn, itemRule, ar2, moveTagsBundle, names, moveId
        );
        if (!plain || !boosted) return plain || boosted;
        // 묶음 = 기록 위치: base 는 plain 것, buffed 숫자의 나머지(바뀐 타입의 도구·날씨 등)는 조건부.
        var wpow = [];
        tipPush(wpow, ar0, moveId === 'weatherball' ? 'wball' : 'tpulse', 100 / pnum);
        return {
          base: plain.base,
          buffed: boosted.buffed,
          cls: plain.cls,
          tips: tipsOf(plain.tips.base, boosted.tips.cond.concat(boosted.tips.base, wpow)),
        };
      }
    }

    var stat;
    if (moveId === 'photongeyser') {
      var pa = atkReal != null && !isNaN(atkReal) ? atkReal : null;
      var ps = spaReal != null && !isNaN(spaReal) ? spaReal : null;
      if (pa == null && ps == null) return null;
      if (pa == null) {
        isPhys = false;
        isSpec = true;
        stat = ps;
      } else if (ps == null) {
        isPhys = true;
        isSpec = false;
        stat = pa;
      } else if (pa > ps) {
        isPhys = true;
        isSpec = false;
        stat = pa;
      } else {
        isPhys = false;
        isSpec = true;
        stat = ps;
      }
    } else if (moveId === 'bodypress') {
      stat = defReal;
      if (stat == null || isNaN(stat)) return null;
    } else {
      stat = isPhys ? atkReal : spaReal;
      if (stat == null || isNaN(stat)) return null;
    }

    // === Step 3: 기술 타입 결정 ===
    var moveTypeEn = normalizeTypeToEn(mv.type);
    if (!moveTypeEn) return null;

    var ar = abilityRule || {};
    var ir = itemRule || {};
    var tb = []; // base 계산에서 곱한 항목
    var tc = []; // buffed 에서만 곱한 항목
    // 메가솔라 웨더볼: 항상 쾌청 기준 (날씨 ×1.5 는 아래 selfWeather 단계).
    if (moveId === 'weatherball' && WEATHER_BALL_TYPE[ar.selfWeather]) {
      tipPush(tb, ar, 'wball', 100 / pnum);
      pnum = 100;
      moveTypeEn = WEATHER_BALL_TYPE[ar.selfWeather];
    }

    // -스킨·노말스킨: 타입부터 바꿈 — 이후 타입 특성·도구·자속·날씨는 바뀐 타입 기준.
    var ateMul = 1;
    // shortcut: 노말스킨은 사이트처럼 잠재파워·웨더볼 등 5개를 빼지 않음 — 챔피언스 사용자 생기면 (BACKLOG §7).
    if (ar.normalizeAllMoves) {
      moveTypeEn = 'normal';
      ateMul = num(ar.normalizePowerMul, 1.2);
    } else if (ar.ateType && moveTypeEn === 'normal') {
      moveTypeEn = String(ar.ateType).toLowerCase().trim();
      ateMul = num(ar.atePowerMul, 1.2);
    }

    var tags = getMoveTags(moveTagsBundle, mv, names, moveId);
    // 촉촉보이스(soundToType): 소리 기술이 물 타입 — 이후 자속·도구·날씨는 물 기준 (게임 규칙, 2026-12-11 추가).
    // 그래서 생긴 자속만 줄로 (원래 자속이면 평범한 자속이라 줄 없음).
    if (ar.soundToType && tags.sound) {
      var lvFrom = moveTypeEn;
      moveTypeEn = String(ar.soundToType).toLowerCase().trim();
      if (speciesTypesEn.indexOf(moveTypeEn) !== -1 && speciesTypesEn.indexOf(lvFrom) === -1) tipPush(tb, ar, 'stab', 1.5);
    }
    var abBoostT = ar.boostType != null ? String(ar.boostType).toLowerCase().trim() : '';
    var abTypeHit = !!abBoostT && moveTypeEn === abBoostT;

    // === Step 4: 실수치 l — 사이트처럼 배율마다 floor (특성 → 조건부 특성 → 도구) ===
    // 강철술사·수포(typedMulOnStat)는 사이트에 없음 — Showdown 처럼 실수치 보정 자리에 둠.
    // 바디프레스는 방어 실수치 — 공격 배율(구애머리띠·천하장사·진홍빛고동 등)은 안 붙음 (Showdown ModifyDef).
    var atkStat = isPhys && moveId !== 'bodypress';
    var lBase = stat;
    if (atkStat && ar.atkMulPhysical != null) {
      lBase = Math.floor(lBase * num(ar.atkMulPhysical, 1));
      tipPush(tb, ar, 'atk', num(ar.atkMulPhysical, 1));
    }
    if (isSpec && ar.spaMulSpecial != null) {
      lBase = Math.floor(lBase * num(ar.spaMulSpecial, 1));
      tipPush(tb, ar, 'spa', num(ar.spaMulSpecial, 1));
    }
    if (abTypeHit && ar.typedMulOnStat) {
      lBase = Math.floor(lBase * num(ar.typedPowerMul, 1));
      tipPush(tb, ar, '', num(ar.typedPowerMul, 1));
    }
    // powerMulRound (우격다짐·애널라이즈·고대활성/쿼크차지): 사이트가 floor 대신 pokeRound(4096 고정소수점) — 2026-11-30.
    function rmul(v, m) {
      return ar.powerMulRound ? pokeRound(v, m) : Math.floor(v * m);
    }
    // 근성 + 구슬 = 상태이상 확정 → 조건부 공격 배율을 base 에도 (buffed 는 lBase 를 이어받음). 사이트도 상태 칸이 차 있으면 곱함.
    // 고대활성/쿼크차지 + 부스트에너지(condStatInBase) = 공격·특공 둘 다 base 에도, 태그 atk/spa (p = 도구 이름).
    var condAtkInBase = (ar.statusMet || ar.condStatInBase) && atkStat && ar.condAtkMulPhysical != null;
    var condSpaInBase = ar.condStatInBase && isSpec && ar.condSpaMulSpecial != null;
    if (condAtkInBase) {
      lBase = rmul(lBase, num(ar.condAtkMulPhysical, 1));
      tipPush(tb, ar, ar.condStatInBase ? 'atk' : condStatTag(ar, false), num(ar.condAtkMulPhysical, 1), ir.nameKo);
    }
    if (condSpaInBase) {
      lBase = rmul(lBase, num(ar.condSpaMulSpecial, 1));
      tipPush(tb, ar, 'spa', num(ar.condSpaMulSpecial, 1), ir.nameKo);
    }
    var lBuffed = lBase;
    if (isSpec && ar.spaBoostInSun != null) {
      lBuffed = Math.floor(lBuffed * num(ar.spaBoostInSun, 1.5));
      tipPush(tc, ar, 'sunSpa', num(ar.spaBoostInSun, 1.5));
    }
    // 타오르는불꽃은 뺌 — 피뢰침·초식처럼 받은 기술로 오르는 특성은 계산하지 않음 (사용자 결정 2026-12-11, 그 전엔 buffed 만 ×1.5).
    // 조건부 실수치 (buffed 만): 근성(상태이상)·잠복(교체 직후 상대)·플러스/마이너스(더블 짝)·진홍빛고동·하드론엔진·슬로스타트·고대활성/쿼크차지·
    // 발끈(체력 절반)·다운로드(상대 내구)·불요의검(등장 1회) — 2026-12-11 감사로 추가.
    if (atkStat && ar.condAtkMulPhysical != null && !condAtkInBase) {
      lBuffed = rmul(lBuffed, num(ar.condAtkMulPhysical, 1));
      tipPush(tc, ar, condStatTag(ar, false), num(ar.condAtkMulPhysical, 1));
    }
    if (isSpec && ar.condSpaMulSpecial != null && !condSpaInBase) {
      lBuffed = rmul(lBuffed, num(ar.condSpaMulSpecial, 1));
      tipPush(tc, ar, condStatTag(ar, true), num(ar.condSpaMulSpecial, 1));
    }
    // list = 기록할 목록 (base 호출만 — 도구 실수치는 양쪽에 같이 곱해짐)
    function itemStat(l, list) {
      if (atkStat && ir.atkMulPhysical != null) {
        l = Math.floor(l * num(ir.atkMulPhysical, 1));
        if (list) tipPush(list, ir, 'atk', num(ir.atkMulPhysical, 1));
      }
      if (isSpec && ir.spaMulSpecial != null) {
        l = Math.floor(l * num(ir.spaMulSpecial, 1));
        if (list) tipPush(list, ir, 'spa', num(ir.spaMulSpecial, 1));
      }
      return l;
    }
    lBase = itemStat(lBase, tb);
    lBuffed = itemStat(lBuffed, null);
    // 약점보험(condStatMul): 약점을 맞으면 공격·특공 +2 → 그 기술이 쓰는 쪽 ×2, buffed 만 (사용자 결정 2026-12-11). 바디프레스(방어)는 제외.
    if (ir.condStatMul != null && (atkStat || isSpec)) {
      lBuffed = Math.floor(lBuffed * num(ir.condStatMul, 1));
      tipPush(tc, ir, ir.tipTag || '', num(ir.condStatMul, 1));
    }
    // 화염구슬 화상 = 물리기 실수치 ×0.5, 도구 배율 뒤 (사이트 "화상(근성 아님)" 자리). buffed 만 — base 는 사이트 결정력처럼
    // 반감 없음 (사용자 결정 2026-12-11). 바디프레스도 반감 (게임·사이트 같음). 근성·객기는 반감 없음 — 객기는 6세대부터 게임 규칙,
    // 사이트는 객기도 반감 (실측 2026-12-11 리자몽 객기 9520 → 화상 4760, 게임대로 둠). 사이트는 근성 바디프레스에도 ×1.5 — 게임은 공격만이라 안 따름.
    if (ar.heldStatus === 'burn' && isPhys && !ar.ignoresBurnAtk && moveId !== 'facade') {
      lBuffed = Math.floor(lBuffed * 0.5);
      tipPush(tc, ir, 'burnHalf', 0.5);
    }

    // === Step 5: 위력 u — 사이트 G() 처럼 배율마다 floor. 특성은 하나라 그 안 순서는 무관 ===
    // 철주먹·이판사판·-스킨·노말스킨 = 사이트 aa: 위력 floor 를 다 끝낸 뒤 ×4915/4096 (정수화 없음, 2026-11-30).
    function powerG(c, buffed) {
      var aa = 1;
      var tl = buffed ? tc : tb;
      // 객기 = 상태이상이면 위력 2배 — 구슬로 확정이면 base·buffed, 아니면 상태이상 상정 특성(근성·독폭주)의 buffed 만.
      // 사이트는 smogon moveBP(140)를 위력 E 로 받으므로 다른 위력 보정보다 먼저.
      // 객기 줄 이름 = 구슬로 확정이면 그 구슬, 아니면 상태이상 상정 특성.
      if ((ar.heldStatus || (buffed && ar.impliesStatus)) && moveId === 'facade') {
        c *= 2;
        tipPush(tl, ar.heldStatus ? ir : ar, 'facade', 2);
      }
      if (ar.powerMul != null && !ar.ifSheerForceMove) {
        var cap = ar.ifBasePowerAtMost;
        if (cap == null || c <= cap) {
          c = Math.floor(c * num(ar.powerMul, 1));
          tipPush(tl, ar, '', num(ar.powerMul, 1));
        }
      }
      // boostIfMoveTags: all = 태그 전부, any = 태그 중 하나 (이판사판: 반동 또는 무릎차기류 자폭).
      var btags = ar.boostIfMoveTags;
      if (btags) {
        var tagOk = true;
        var anyHit = false;
        var ti;
        for (ti = 0; btags.all && ti < btags.all.length; ti++) {
          if (!tags[btags.all[ti]]) tagOk = false;
        }
        for (ti = 0; btags.any && ti < btags.any.length; ti++) {
          if (tags[btags.any[ti]]) anyHit = true;
        }
        if (btags.any && btags.any.length && !anyHit) tagOk = false;
        if (btags.physicalOnly && !isPhys) tagOk = false;
        if (btags.specialOnly && !isSpec) tagOk = false;
        if (tagOk && btags.afterFloor) aa *= num(btags.powerMul, 1);
        else if (tagOk) c = Math.floor(c * num(btags.powerMul, 1));
        if (tagOk) tipPush(tl, ar, '', num(btags.powerMul, 1));
      }
      // 일렉트릭빔은 부가효과 칸이 없지만 우격다짐 대상 (사이트·Showdown 같음, 2026-11-30)
      if (ar.ifSheerForceMove && (tags.sheerForceEligible || moveId === 'electroshot')) {
        c = rmul(c, num(ar.sheerForcePowerMul, 1.3));
        tipPush(tl, ar, '', num(ar.sheerForcePowerMul, 1.3));
      }
      // 조건부 위력 (buffed 만): 애널라이즈(나중 행동)·독폭주(독, 물리 — 챔피언스 ×2, 1.3.0 설명문 2026-12-01)·열폭주(화상, 특수).
      // 짝 맞는 구슬을 들면(statusMet) base 에도 (사용자 결정 2026-12-11).
      if ((buffed || ar.statusMet) && ar.condPowerMul != null && (!ar.condPowerClass || (ar.condPowerClass === 'physical' ? isPhys : isSpec))) {
        c = rmul(c, num(ar.condPowerMul, 1));
        var cpTag = ar.condPowerClass === 'physical' ? 'toxicAtk' : ar.condPowerClass === 'special' ? 'burnSpa' : 'analytic';
        tipPush(tl, ar, cpTag, num(ar.condPowerMul, 1), ar.statusMet ? ir.nameKo : '');
      }
      if (buffed && ar.sandForce && (moveTypeEn === 'ground' || moveTypeEn === 'rock' || moveTypeEn === 'steel')) {
        c = Math.floor(c * num(ar.sandForcePowerMul, 1.3));
        tipPush(tl, ar, 'sand', num(ar.sandForcePowerMul, 1.3));
      }
      if (ateMul !== 1) {
        aa *= ateMul;
        tipPush(tl, ar, '', ateMul);
      }
      if (abTypeHit && !ar.typedMulOnStat) {
        c = Math.floor(c * num(ar.typedPowerMul, 1));
        tipPush(tl, ar, '', num(ar.typedPowerMul, 1));
      }
      return c * aa;
    }

    // === Step 6: 최종 배율 d — floor 없이 곱. 부동소수 결과를 사이트와 맞추려고 곱하는 순서도 사이트대로 ===
    var stab = false;
    var i;
    for (i = 0; speciesTypesEn && i < speciesTypesEn.length; i++) {
      if (speciesTypesEn[i] === moveTypeEn) stab = true;
    }
    var itemTypes = ir.boostType == null ? [] : [].concat(ir.boostType);
    var selfWeatherKey = ar.selfWeather != null ? String(ar.selfWeather).toLowerCase().trim() : '';
    var weatherKey = ar.setsWeather != null ? String(ar.setsWeather).toLowerCase().trim() : '';
    // condTerrain = 넘치는씨(맞으면 깔림) — 결정력만, 계산기 자동입력(calcPayload setsTerrain)엔 안 넣음 (2026-12-11).
    var terrainSrc = ar.setsTerrain != null ? ar.setsTerrain : ar.condTerrain;
    var terrainKey = terrainSrc != null ? String(terrainSrc).toLowerCase().trim() : '';
    function finalMul(buffed) {
      var d = 1;
      var tl = buffed ? tc : tb;
      // 변환자재/리베로: 자연 타입이 안 맞아도 buffed 에서는 자속(자연 STAB 이면 이미 true 라 중복 안 됨).
      // 사이트는 base 에도 자속 (2026-11-30) — 등장 후 첫 기술만이라 buffed 만 유지 (사용자 결정 2026-11-30).
      // 줄 = 적응력(stabMul) 또는 변환자재/리베로로 생긴 자속만 — 평범한 자속 ×1.5 는 항목이 아님.
      if (stab || (buffed && ar.alwaysStab === true)) {
        d *= num(ar.stabMul, 1.5);
        if (!stab || ar.stabMul != null) tipPush(tl, ar, 'stab', num(ar.stabMul, 1.5));
      }
      if (ir.finalDamageMul != null) {
        d *= num(ir.finalDamageMul, 1);
        tipPush(tl, ir, '', num(ir.finalDamageMul, 1));
      }
      if (isPhys && ir.powerMulPhysical != null) {
        d *= num(ir.powerMulPhysical, 1);
        tipPush(tl, ir, '', num(ir.powerMulPhysical, 1));
      }
      if (isSpec && ir.powerMulSpecial != null) {
        d *= num(ir.powerMulSpecial, 1);
        tipPush(tl, ir, '', num(ir.powerMulSpecial, 1));
      }
      if (ir.powerMul != null) {
        d *= num(ir.powerMul, 1);
        tipPush(tl, ir, '', num(ir.powerMul, 1));
      }
      if (buffed && ar.pinchBoostType != null && moveTypeEn === String(ar.pinchBoostType).toLowerCase().trim()) {
        d *= num(ar.pinchPowerMul, 1.5);
        tipPush(tl, ar, 'pinch', num(ar.pinchPowerMul, 1.5));
      }
      // 주얼(boostConditional)은 한 번 쓰면 사라짐 → buffed 만 (사용자 결정 2026-10-24).
      if (itemTypes.indexOf(moveTypeEn) !== -1 && (buffed || !ir.boostConditional)) {
        d *= num(ir.typedPowerMul, 1);
        tipPush(tl, ir, ir.boostConditional ? 'gem' : '', num(ir.typedPowerMul, 1));
      }
      // 메가솔라(selfWeather)는 조건부 아님 — base 에도. 날씨 깔기(setsWeather)는 buffed 만.
      var wk = selfWeatherKey || (buffed ? weatherKey : '');
      var wm = WEATHER_TYPE_POWER_MUL[wk] && WEATHER_TYPE_POWER_MUL[wk][moveTypeEn];
      // 하이드로스팀: 쾌청에서 반감 대신 ×1.5 (게임·사이트 같음, 실측 2026-11-13).
      if (wk === 'sun' && moveId === 'hydrosteam') wm = 1.5;
      if (wm != null) {
        d *= wm;
        tipPush(tl, ar, wm < 1 ? wk + 'Half' : wk, wm);
      }
      var tm = buffed && TERRAIN_TYPE_POWER_MUL[terrainKey] && TERRAIN_TYPE_POWER_MUL[terrainKey][moveTypeEn];
      if (tm) {
        d *= tm;
        // 넘치는씨는 맞아야 깔림 → 규칙 tipTag ('피격 시 그래스필드')
        tipPush(tl, ar, typeof ar.tipTag === 'string' ? ar.tipTag : TERRAIN_TIP_TAG[terrainKey], tm);
      }
      // 스나이퍼(critMul) = 급소 ×2.25 (사이트 gebso 와 같은 자리). 특성이 없으면 확정 급소 기술 ×1.5 — 줄 이름 = 기술 이름 (2026-12-11).
      if (tags.alwaysCrit) {
        d *= num(ar.critMul, CRIT_POWER_MUL);
        if (ar.critMul != null) tipPush(tl, ar, 'crit', num(ar.critMul, CRIT_POWER_MUL));
        else tipPush(tl, { nameKo: SL.label(mv.name_kr) }, 'crit', CRIT_POWER_MUL);
      }
      // 재앙의검/구슬: 옛 사이트 support 자리. 2026-11-30 사이트는 결정력에서 빼고 수비 실수치 ×0.75 로 옮겼지만
      // 쓰는 쪽 화력이 오르는 게 맞아 유지 (사용자 결정 2026-11-30). 포톤게이저는 유효 물리/특수 기준.
      if (isPhys && ar.movePowerFoeDefenseRuinMul != null) {
        d *= num(ar.movePowerFoeDefenseRuinMul, 1);
        tipPush(tl, ar, 'ruinDef', num(ar.movePowerFoeDefenseRuinMul, 1));
      }
      if (isSpec && ar.movePowerFoeSpDefenseRuinMul != null) {
        d *= num(ar.movePowerFoeSpDefenseRuinMul, 1);
        tipPush(tl, ar, 'ruinSpd', num(ar.movePowerFoeSpDefenseRuinMul, 1));
      }
      // 전기로바꾸기·풍력발전 = 충전 상태 전기기 ×2. 맞아야 켜짐 → buffed 만 (사이트는 늘 켬, 2026-11-30).
      if (buffed && ar.condFinalType != null && moveTypeEn === String(ar.condFinalType).toLowerCase()) {
        d *= num(ar.condFinalMul, 1);
        tipPush(tl, ar, 'charge', num(ar.condFinalMul, 1));
      }
      // 달인의띠·브레인포스(효과가 굉장할 때)·색안경(효과가 별로일 때): 상성표가 없어 "약점/반감 상정"으로 buffed 만 (사용자 결정 2026-11-10·2026-11-30).
      // 사이트 potential 은 수비 상성을 보고 같은 자리(도우미 뒤)에 곱함 — 달인의띠 ×4915/4096, 브레인포스 ×1.25, 색안경 ×2. 노말은 약점을 찌를 수 없어 앞 둘에서 제외.
      if (buffed && moveTypeEn !== 'normal') {
        if (ir.superEffectiveMul != null) {
          d *= num(ir.superEffectiveMul, 1);
          tipPush(tl, ir, 'se', num(ir.superEffectiveMul, 1));
        }
        if (ar.superEffectiveMul != null) {
          d *= num(ar.superEffectiveMul, 1);
          tipPush(tl, ar, 'se', num(ar.superEffectiveMul, 1));
        }
      }
      if (buffed && ar.resistedMul != null) {
        d *= num(ar.resistedMul, 1);
        tipPush(tl, ar, 'resisted', num(ar.resistedMul, 1));
      }
      return d;
    }

    // === Step 7: floor(u*l*d) × 타수 — 트리플악셀·트리플킥 = 단계 합, 부자유친 = 사이트 pokeRound ===
    var tagRow = moveTagsBundle && moveTagsBundle.moves ? moveTagsBundle.moves[moveId] : null;
    var multihit = tagRow && tagRow.multihit;
    var hits = Array.isArray(multihit) ? multihit[1] : multihit > 0 ? multihit : 1;
    var steps = moveId === 'tripleaxel' ? [20, 40, 60] : moveId === 'triplekick' ? [10, 20, 30] : null;
    function total(l, buffed) {
      var d = finalMul(buffed);
      if (steps) {
        var sum = 0;
        var k;
        for (k = 0; k < steps.length && k < hits; k++) sum += Math.floor(powerG(steps[k], buffed) * l * d);
        return sum;
      }
      // 애크러뱃 + 도구 있음 = buffed 만 위력 ×2 ("도구를 잃은 뒤"를 버프로 상정). 사이트에는 없는 동작 (사용자 결정 2026-12-11).
      // 위력 자체를 바꾸므로 powerG 앞 (테크니션 상한 판정도 110 기준 — 도구 없을 때의 입구 처리와 같음).
      var pw = pnum;
      if (buffed && mv.nuoAcroLost) {
        pw = pnum * 2;
        tipPush(tc, ACRO_TIP_RULE, 'acroLost', 2);
      }
      var L = Math.floor(powerG(pw, buffed) * l * d);
      if (ar.parentalBond && !multihit) {
        tipPush(buffed ? tc : tb, ar, 'pb', 1.25);
        return L + pokeRound(L, 0.25);
      }
      return L * hits;
    }

    // 포톤가이저는 위에서 isPhys 가 바뀌므로 원래 분류 대신 실제 쓴 쪽을 돌려줌
    var baseN = total(lBase, false);
    var buffedN = total(lBuffed, true);
    return { base: baseN, buffed: buffedN, cls: isPhys ? 'physical' : 'special', tips: tipsOf(tb, tc) };
  }

  /**
   * @param {object[]} moves 슬롯 pokemon.moves (기술 4칸)
   * @param {object} c slotAnalysis 문맥 — 타입·도구 규칙(종 한정 판정 끝남)·특성 규칙·결정력용 실수치(power, 폼 보정 반영)
   * @param {object} names koNames.forDocs(...) 해석기 (기술 id)
   * @param {object|null} moveTagsJson moveTags.json 전체 또는 null
   * @returns {({ base: number, buffed: number, cls: string, tips: { base: object[], cond: object[] } }|null)[]}
   */
  function computeMovePowers(moves, c, names, moveTagsJson) {
    var out = [null, null, null, null];
    if (!Array.isArray(moves)) return out;

    var speciesTypesEn = c.types;
    var itemRule = c.itemRule;
    var abilityRule = c.ability ? c.ability.rule : null;
    // 고대활성·쿼크차지: 공격 또는 특공이 최고 능력치일 때만 그 실수치 ×5325/4096 (buffed — 쾌청·필드·부스트에너지 필요).
    // 사이트는 쓰는 공격 실수치에 늘 곱함 (boostedStat 강제, 2026-11-30) — 게임대로 최고 능력치 판정 (내구력과 같은 함수).
    if (abilityRule && abilityRule.condHighestStatMul != null) {
      var hi = FC.highestAtkFamilyLetter(c.real);
      abilityRule = Object.assign({}, abilityRule, {
        condAtkMulPhysical: hi === 'A' ? abilityRule.condHighestStatMul : null,
        condSpaMulSpecial: hi === 'C' ? abilityRule.condHighestStatMul : null,
        powerMulRound: true,
        // 말풍선 태그 (condStatTag): 고대활성 = 쾌청, 쿼크차지 = 일렉트릭필드. 숫자에는 안 쓰임.
        tipCondStat: c.ability && c.ability.slug === 'quark-drive' ? 'et' : 'sun',
        // 부스트에너지 = 날씨/필드 없이 켜짐 → base 에도 (사용자 결정 2026-12-11). statusMet 은 condPowerMul 까지 끌어와서 따로 둠.
        condStatInBase: !!c.boosterEnergy,
      });
    }
    // 구슬로 확정된 상태이상 (slotAnalysis.heldStatus, 사용자 결정 2026-12-11): heldStatus = 객기 ×2·화상 반감,
    // statusMet = 짝 맞는 특성(근성 = 둘 다, 독폭주 = 맹독, 열폭주 = 화상)의 조건부 배율을 base 에도.
    if (c.status) {
      var needs = abilityRule && abilityRule.needsStatus;
      abilityRule = Object.assign({}, abilityRule, {
        heldStatus: c.status,
        statusMet: needs === 'any' || needs === c.status,
      });
    }
    var atk = c.power.atk;
    var spa = c.power.spa;
    var def = c.power.def;
    // 서투름: 숫자는 도구 없이 (slotAnalysis 가 itemRule 을 비우고 klutzItem 에 둠). 말풍선엔 그 도구가 걸렸을 자리마다
    // 도구 줄 대신 "서투름 [도구] 미반영 ×1" — 도구를 넣고 한 번 더 계산해 그 도구 줄이 어디 생기는지로 정함 (사용자 결정 2026-12-11).
    var klutzDry = c.klutzItem
      ? computeMovePowers(moves, Object.assign({}, c, { itemRule: c.klutzItem, klutzItem: null }), names, moveTagsJson)
      : null;
    function klutzRows(dst, src) {
      var j;
      for (j = 0; j < src.length; j++) {
        if (src[j].n !== c.klutzItem.nameKo) continue;
        var kt = src[j].t === 'atk' ? 'klutzAtk' : src[j].t === 'spa' ? 'klutzSpa' : 'klutz';
        var dup = false;
        var q;
        for (q = 0; q < dst.length; q++) if (dst[q].n === '서투름' && dst[q].t === kt) dup = true;
        if (!dup) dst.push({ n: '서투름', t: kt, m: 1, p: src[j].n });
      }
    }

    var i;
    for (i = 0; i < 4 && i < moves.length; i++) {
      var mv = moves[i];
      // F49: 슬롯당 showdown id 1회만 해석.
      var moveId = showdownMoveIdFromMove(mv, names);
      // 속임수: 상대 공격 실수치로 계산 (게임·사이트) — 상대가 없으니 결정력 비움.
      if (moveId === 'foulplay') continue;
      // 애크러뱃: 도구가 없으면 위력 2배 (게임·사이트 같음, 실측 2026-11-13).
      var acroNoItem = moveId === 'acrobatics' && !c.hasItem && mv && parseInt(mv.power, 10) > 0;
      if (acroNoItem) {
        mv = Object.assign({}, mv, { power: parseInt(mv.power, 10) * 2 });
      } else if (moveId === 'acrobatics' && mv) {
        // 도구 있음 = buffed 만 ×2 (oneMovePowerInternalDual total, 사용자 결정 2026-12-11)
        mv = Object.assign({}, mv, { nuoAcroLost: true });
      }
      // F8: 단일 호출로 base + buffed 동시 산출.
      var pair = oneMovePowerInternalDual(
        mv,
        atk,
        spa,
        def,
        speciesTypesEn || [],
        itemRule,
        abilityRule,
        moveTagsJson,
        names,
        moveId
      );
      if (pair && acroNoItem) pair.tips.base.push({ n: '애크러뱃', t: 'acroNoItem', m: 2 });
      if (pair && klutzDry && klutzDry[i]) {
        klutzRows(pair.tips.base, klutzDry[i].tips.base);
        klutzRows(pair.tips.cond, klutzDry[i].tips.cond);
      }
      out[i] = pair;
    }
    return out;
  }

  global.simpleMovePower = {
    computeMovePowers: computeMovePowers,
    normalizeTypeToEn: normalizeTypeToEn,
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
