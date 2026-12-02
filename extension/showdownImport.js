/**
 * Showdown/PokePaste 텍스트 → 사이트 파티 슬롯 (F2, 스펙 docs/superpowers/specs/2026-11-20-showdown-import-design.md).
 * 콘텐츠(parse·lookupRequest)와 SW(build) 공용 순수 모듈. 사이트 목록은 bridge 가 이름에 맞는 행만 넘김 (site),
 * 번들 문서는 SW 가 넘김 (docs). 슬롯 모양 = slotRead.js 머리 주석 + 2026-11-20 실측
 * (특성 = 한글 문자열, 도구 = {en, kr} (드롭다운이 객체로 저장), sp_used = 0, 성격 = {name, up(짧은 이름), down, display:'고집 | 공격 + 특수공격 -'}, 무보정 = name '무보정').
 */
(function (g) {
  'use strict';

  var SL = g.nuoSlotRead;
  var MAX_CHARS = 20000;
  var KEYS = ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
  var MUL_KEYS = [null, 'atk', 'def', 'spa', 'spd', 'spe'];
  var EV_ABBR = { hp: 0, atk: 1, def: 2, spa: 3, spd: 4, spe: 5 };
  // 사이트 성격 칸 (2026-11-20 실측): up/down = 짧은 이름, display = 긴 이름.
  var STAT_SHORT = { atk: '공격', def: '방어', spa: '특공', spd: '특방', spe: '스피드' };
  var STAT_LONG = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };
  var EMPTY_MOVE = { name: '', name_kr: '', type: '', power: 0, damage_class: '' };

  function compact(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  /** 첫 줄: `[닉 (]종[)] [(M|F)] [@ 도구]`. */
  function parseHead(line, set) {
    var at = line.indexOf(' @ ');
    var left = at >= 0 ? line.slice(0, at) : line;
    if (at >= 0) set.item = line.slice(at + 3).trim();
    left = left.replace(/\s*\((M|F)\)\s*$/, '').trim();
    var m = left.match(/^(.*\S)\s*\(([^()]+)\)$/);
    if (m) { set.nick = m[1].trim(); set.species = m[2].trim(); } else set.species = left;
  }

  function parseEvs(s) {
    var out = [0, 0, 0, 0, 0, 0];
    s.split('/').forEach(function (part) {
      var m = part.trim().match(/^(\d+)\s+(\w+)$/);
      if (m && EV_ABBR.hasOwnProperty(m[2].toLowerCase())) out[EV_ABBR[m[2].toLowerCase()]] = parseInt(m[1], 10);
    });
    return out;
  }

  function parse(text) {
    var blocks = String(text == null ? '' : text).slice(0, MAX_CHARS).replace(/\r\n?/g, '\n').split(/\n\s*\n/);
    var sets = [];
    blocks.forEach(function (b) {
      // `=== [gen9] 팀 이름 ===` = Showdown 여러 팀 내보내기 머리 줄 — 종으로 읽지 않음 (코드 리뷰 2026-11-20)
      var lines = b.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l && !/^===.*===$/.test(l); });
      if (!lines.length) return;
      var set = { nick: '', species: '', item: '', ability: '', level: 50, nature: '', tera: '', evs: null, moves: [] };
      parseHead(lines[0], set);
      lines.slice(1).forEach(function (l) {
        var m;
        if (l.charAt(0) === '-') {
          if (set.moves.length < 4) set.moves.push(l.slice(1).split('/')[0].trim());
        } else if ((m = l.match(/^Ability:\s*(.+)$/i))) set.ability = m[1].trim();
        else if ((m = l.match(/^Level:\s*(\d+)/i))) set.level = Math.min(100, Math.max(1, parseInt(m[1], 10)));
        else if ((m = l.match(/^EVs:\s*(.+)$/i))) set.evs = parseEvs(m[1]);
        else if ((m = l.match(/^Tera Type:\s*(.+)$/i))) set.tera = m[1].trim();
        else if ((m = l.match(/^(\w+)\s+Nature$/i))) set.nature = m[1];
      });
      if (set.species) sets.push(set);
    });
    return sets;
  }

  /**
   * 스펙 §4.3. 고전 EV e 의 Lv50·IV31 실수치 증가 = ceil(floor(e/4)/2) (2B+31 홀수) → 칸마다 그 값이 SP.
   * 원본 합 ≥ 508 (다 투자) 인데 66 미만이면 1~31 칸 중 가장 작은 칸부터 +1 — 고전 방식이 잃은 포인트.
   */
  function evsToSp(evs) {
    if (!evs) return [0, 0, 0, 0, 0, 0];
    var sum = 0, classic = false, i;
    for (i = 0; i < 6; i++) { sum += evs[i]; if (evs[i] > 32) classic = true; }
    if (sum > 66) classic = true;
    var sp = evs.map(function (e) { return Math.min(32, classic ? Math.ceil(Math.floor(e / 4) / 2) : e); });
    if (classic && sum >= 508) {
      for (;;) {
        var tot = 0, pick = -1;
        for (i = 0; i < 6; i++) {
          tot += sp[i];
          if (sp[i] >= 1 && sp[i] <= 31 && (pick < 0 || sp[i] < sp[pick])) pick = i;
        }
        if (tot >= 66 || pick < 0) break;
        sp[pick]++;
      }
    }
    return clampSix(sp);
  }

  /** showdownPaste.js clampNuoBoostsSix 와 같은 규칙 (그 함수는 모듈 밖으로 안 나감) — 칸 ≤32, 합 ≤66 (S→H 순으로 깎음). */
  function clampSix(b) {
    var sum = 0, j = 5, i;
    for (i = 0; i < 6; i++) sum += b[i];
    while (sum > 66 && j >= 0) { if (b[j] > 0) { b[j]--; sum--; } else j--; }
    return b;
  }

  /** SMARTNUO_RE_PLAN §2.3 (IV 31 고정). */
  function realStats(base, sp, level, mul) {
    var out = {};
    KEYS.forEach(function (k, i) {
      var core = Math.floor(((base[k] || 0) * 2 + 31) * level / 100);
      var real = i === 0 ? core + level + 10 + sp[i] : Math.floor((core + 5 + sp[i]) * ((mul && mul[MUL_KEYS[i]]) || 1));
      out[k] = { value: sp[i], real: real };
    });
    return out;
  }

  /** 박스 이름 16자 (sampleLibrary nameDialog maxlength). 겹치면 ' 2', ' 3'… — 넘치면 앞을 자름. taken 에 추가함. */
  function uniqueName(name, taken) {
    var base = SL.label(name);
    var n = 1, cand = base.slice(-16);
    while (taken[cand]) {
      n++;
      var suf = ' ' + n;
      cand = base.slice(-(16 - suf.length)) + suf;
    }
    taken[cand] = true;
    return cand;
  }

  function lookupRequest(sets) {
    var seen = { species: {}, abilities: {}, items: {}, moves: {} };
    var out = { species: [], abilities: [], items: [], moves: [] };
    function add(kind, v) { var c = compact(v); if (c && !seen[kind][c]) { seen[kind][c] = true; out[kind].push(c); } }
    sets.forEach(function (s) {
      add('species', s.species);
      if (s.item) ['mega', 'megax', 'megay', 'megaz'].forEach(function (suf) { add('species', s.species + suf); });
      add('abilities', s.ability);
      add('items', s.item);
      s.moves.forEach(function (m) { add('moves', m); });
    });
    return out;
  }

  function reverse(obj) {
    var r = {}, k;
    for (k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) r[compact(obj[k])] = k;
    return r;
  }

  function natureObj(en, docs) {
    var slug = compact(en);
    var mul = (docs.natureMul.bySlug || {})[slug];
    var ko = reverse((docs.natureKo && docs.natureKo.koToSlug) || {})[slug];
    if (!mul || !ko) return null;
    var up = '', down = '', k;
    for (k in STAT_SHORT) {
      if (mul[k] > 1) up = k;
      if (mul[k] < 1) down = k;
    }
    if (!up) return { obj: { name: '무보정', up: '', down: '', display: '무보정' }, mul: mul };
    return { obj: { name: ko, up: STAT_SHORT[up], down: STAT_SHORT[down], display: ko + ' | ' + STAT_LONG[up] + ' + ' + STAT_LONG[down] + ' -' }, mul: mul };
  }

  function megaTarget(set, site, docs) {
    var pairs = ((docs.megaStones && docs.megaStones.byItem) || {})[compact(set.item)] || [];
    var base = compact(set.species), i;
    for (i = 0; i < pairs.length; i++) if (pairs[i].base === base && site.species[pairs[i].mega]) return site.species[pairs[i].mega];
    return null;
  }

  function moveSlot(name, site, docs, typeKoByEn) {
    var id = compact(name);
    var kr = site.moves[id];
    var meta = ((docs.moveTags && docs.moveTags.meta) || {})[id];
    if (!kr || !meta) return null;
    return {
      name: { id: id, name: name, kr: kr, type: meta[0], base_power: meta[2], category: meta[1] },
      name_kr: kr, type: typeKoByEn[compact(meta[0])] || '', power: meta[2], damage_class: meta[1]
    };
  }

  function build(sets, site, docs, takenNames) {
    var taken = {};
    (takenNames || []).forEach(function (n) { taken[n] = true; });
    var typeKoByEn = reverse((docs.typeKo && docs.typeKo.byKo) || {});
    var entries = [], fails = [], skipped = [];
    sets.forEach(function (set) {
      var mega = megaTarget(set, site, docs);
      // Greninja-Bond = 사이트 greninja-ash 행 (showdownPaste 와 짝 — 2026-12-02)
      var hit = mega || site.species[compact(set.species)] || (compact(set.species) === 'greninjabond' ? site.species.greninjaash : null);
      if (!hit) { skipped.push(SL.label(set.species)); return; }
      var row = hit.row;
      // 스톤으로 메가 전환 = 특성도 메가 종 것 (사용자 2026-11-20). Showdown 은 기본 종 특성을 적음.
      // 메가 행 abilities = {"0": "Drought"} 하나 (사이트 $spokemon_list 실측) — 한글은 bridge 가 같이 넘김.
      var abilityEn = (mega && row.abilities && row.abilities['0']) || set.ability;
      var ko = SL.label(row.kr);
      function fail(what, raw) { if (raw) fails.push(ko + ' ' + what + ' \'' + SL.label(raw) + '\''); return ''; }
      var bs = row.base_stats || {};
      var base = { hp: bs.hp, attack: bs.atk, defense: bs.def, special_attack: bs.spa, special_defense: bs.spd, speed: bs.spe };
      var nat = set.nature ? natureObj(set.nature, docs) : null;
      if (set.nature && !nat) fail('성격', set.nature);
      var sp = evsToSp(set.evs);
      var moves = [];
      set.moves.forEach(function (m) {
        var ms = moveSlot(m, site, docs, typeKoByEn);
        if (ms) moves.push(ms); else fail('기술', m);
      });
      while (moves.length < 4) moves.push(JSON.parse(JSON.stringify(EMPTY_MOVE)));
      var name = uniqueName(set.nick || ko, taken);
      var slot = {
        slot_display: '#1', sample_name: name, sp_used: 0, sp_total: 66, // sp_used = 사이트도 SP 를 다 써도 0 으로 둠 (2026-11-20 실측)
        pokemon: {
          name: row, name_kr: ko, sprite: hit.sprite || '',
          first_type: String((row.types && row.types[0]) || '').toLowerCase(), base_stats: base, level: set.level,
          personality: nat ? nat.obj : '',
          terastal: set.tera ? (typeKoByEn[compact(set.tera)] || fail('테라', set.tera)) : '',
          ability: abilityEn ? (site.abilities[compact(abilityEn)] || fail('특성', abilityEn)) : '',
          equipment: set.item ? (site.items[compact(set.item)] || fail('도구', set.item)) : '', // {en,kr} (bridge V2)
          stats: realStats(base, sp, set.level, nat && nat.mul),
          moves: moves
        }
      };
      entries.push({ name: name, slot: slot, art: hit.art || '' });
    });
    return { entries: entries, fails: fails, skipped: skipped };
  }

  g.nuoShowdownImport = {
    MAX_CHARS: MAX_CHARS, compact: compact, parse: parse, evsToSp: evsToSp, realStats: realStats,
    uniqueName: uniqueName, lookupRequest: lookupRequest, build: build
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
