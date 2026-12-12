/**
 * 슬롯 분석 — 결정력·내구력이 같이 쓰는 문맥을 한 번만 만들고 두 계산을 부름 (구조 개선 후보 4, 2026-11-10).
 * 문맥에 모으는 것 (이것만): 종명, 타입, 도구 규칙(종 한정 판정 통과분), 특성 slug·규칙, 실수치, 구슬 상태이상(heldStatus).
 * 각 계산 파일에 그대로 두는 것: 결정력 = 곱 순서·floor 자리·웨더볼류 재귀·포톤가이저/바디프레스 스탯 선택,
 *   내구력 = 특성 → 도구 → 날씨 순서·쿼크차지/초상투영/날씨 분기·탈 HP·조건부 특성 제외·도구 내구 배율 검사.
 * fetch·storage·chrome 없음 (smoke 가 SW 없이 부름). 문서 로딩은 background.analyzeSlot.
 * SW 전용 (importScripts: slotRead·fmtCommon·formatter·simpleMovePower·attackerFormOverride 다음).
 */
(function (g) {
  'use strict';

  var SL = g.nuoSlotRead;
  var FC = g.nuoFmtCommon;

  /** 결정력용 실수치 — 값이 없으면 null (0 아님: 포톤가이저 스탯 선택·"스탯 없음 = 결정력 비움"이 null 을 봄). */
  function realOrNull(poke, key) {
    var o = poke && poke.stats && poke.stats[key];
    if (!o || o.real == null) return null;
    var n = parseInt(o.real, 10);
    return isNaN(n) ? null : n;
  }

  /**
   * 지닌 구슬로 확정되는 상태이상 — 화염구슬 = 'burn', 맹독구슬 = 'toxic', 그 외·면역 = null (사용자 결정 2026-12-11).
   * 면역 = 타입(불꽃 = 화상, 독·강철 = 맹독) + 특성 statusImmune. 날씨에 달린 면역(리프가드)은 무시.
   * 결정력·내구력(문맥 status)과 계산기 자동입력(calcPayload 상태이상 칸)이 같이 씀.
   * @param {object|null} itemRule 도구 규칙 (종 한정 판정 끝난 것)
   * @param {string[]} types 영문 소문자 타입
   * @param {object|null} abilityRule 특성 규칙
   * @returns {'burn'|'toxic'|null}
   */
  function heldStatus(itemRule, types, abilityRule) {
    var st = itemRule && itemRule.statusOnHold;
    if (st !== 'burn' && st !== 'toxic') return null;
    var t = types || [];
    if (st === 'burn' && t.indexOf('fire') !== -1) return null;
    if (st === 'toxic' && (t.indexOf('poison') !== -1 || t.indexOf('steel') !== -1)) return null;
    // 서투름 = 구슬이 안 터짐. buildContext 는 도구를 미리 비우지만 계산기 자동입력(calcPayload)은 원래 도구를 넘김.
    if (abilityRule && abilityRule.ignoresItem) return null;
    var imm = abilityRule && abilityRule.statusImmune;
    if (Array.isArray(imm) && imm.indexOf(st) !== -1) return null;
    return st;
  }

  /**
   * @param {object} slot 사이트 파티 슬롯 (slotRead.js 모양, 빈 칸 아님)
   * @param {{ names: object, types: string[], natureKoDoc?: object, natureStatMulDoc?: object }} docs
   * @returns {{ speciesKo: string, types: string[], itemRule: object|null, ability: ({slug: string, rule: object}|null),
   *   real: { H: number, A: number, B: number, C: number, D: number, S: number },
   *   power: { atk: number|null, spa: number|null, def: number|null }, hasItem: boolean, status: ('burn'|'toxic'|null),
   *   boosterEnergy: boolean, klutzItem: object|null }}
   *   real = 내구력용 (SL.stat, 없으면 0 · 실드폼 원본), power = 결정력용 (없으면 null · 공격·특공은 폼 보정 반영).
   */
  function buildContext(slot, docs) {
    var names = docs.names;
    var speciesKo = SL.speciesKo(slot);
    var itemHit = names.itemRule(SL.item(slot));
    var real = {};
    var i;
    for (i = 0; i < 6; i++) real['HABCDS'.charAt(i)] = SL.stat(slot, i).real;
    var poke = SL.mon(slot);
    // 진화의휘석(requiresNfe): 사이트 도감 행 name.nfe 가 false 면 미적용 (사이트·게임 같음, 2026-11-13). 없으면 적용.
    var nfeOff = itemHit && itemHit.rule && itemHit.rule.requiresNfe && poke && poke.name && poke.name.nfe === false;
    var power ={ atk: realOrNull(poke, 'attack'), spa: realOrNull(poke, 'special_attack'), def: realOrNull(poke, 'defense') };
    var form = g.attackerFormOverride.attackerFormStats(slot, docs.natureKoDoc, docs.natureStatMulDoc);
    if (form) {
      power.atk = form.atk;
      power.spa = form.spa;
    }
    var itemRule = itemHit && !nfeOff && FC.ruleFitsSpecies(itemHit.rule, speciesKo) ? itemHit.rule : null;
    var ability = names.abilityRule(SL.ability(slot));
    var types = docs.types || [];
    // 서투름(ignoresItem): 도구 효과 없음 → 도구 규칙을 비우고 klutzItem 에 둠 (말풍선 "서투름 [도구] 미반영" 용, 사용자 결정 2026-12-11).
    // hasItem 은 그대로 (애크러뱃은 도구를 "지니고" 있는지로 판정 — 게임 규칙).
    var klutzItem = null;
    if (itemRule && ability && ability.rule && ability.rule.ignoresItem) {
      klutzItem = itemRule;
      itemRule = null;
    }
    return {
      klutzItem: klutzItem,
      speciesKo: speciesKo,
      types: types,
      itemRule: itemRule,
      hasItem: !!SL.item(slot),
      ability: ability,
      real: real,
      power: power,
      status: heldStatus(itemRule, types, ability && ability.rule),
      // 부스트에너지(activatesProtoQuark) = 고대활성/쿼크차지를 날씨/필드 없이 켬 → 결정력 base·인라인 내구력에도 (사용자 결정 2026-12-11).
      boosterEnergy: !!(itemRule && itemRule.activatesProtoQuark),
    };
  }

  /**
   * 인라인 어노테이션·요약 복사 공용. bulk = 복사용 (`기본 (버프)`), bulkInline = 인라인용 (풀체력 조건부 특성 제외 — F51).
   * @param {{ names: object, moveTags: object|null, types: string[], natureKoDoc?: object, natureStatMulDoc?: object }} docs
   * @returns {{ movePowers: Array, bulk: object|null, bulkInline: object|null }}
   */
  function analyzeSlotWithDocs(slot, docs) {
    var c = buildContext(slot, docs);
    return {
      movePowers: g.simpleMovePower.computeMovePowers(SL.mon(slot).moves, c, docs.names, docs.moveTags),
      bulk: g.computeBulkPhysSpecBuffed(c, { excludeConditionalAbilities: false }),
      bulkInline: g.computeBulkPhysSpecBuffed(c, { excludeConditionalAbilities: true }),
    };
  }

  g.nuoSlotAnalysis = { analyze: analyzeSlotWithDocs, heldStatus: heldStatus };
})(typeof globalThis !== 'undefined' ? globalThis : self);
