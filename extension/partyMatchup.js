/**
 * 파티 방어 상성 다이얼로그 (F4). 중앙 열 `상성` 버튼(prefsEntry) → nuoMatchupOpen.
 * 열 때 한 번 슬롯을 읽음 — 열린 동안 다이얼로그가 파티를 덮어 편집할 일이 없음 (사용자 결정 2026-11-18).
 * 계산 = typeMatchup.js, 셸 = sampleLibrary openShell (박스와 같은 창).
 */
(function (g) {
  'use strict';

  var CS = g.nuoCsCommon || {};
  var TBS = g.nuoTeamBuilderShared || {};
  var LIB = g.nuoSampleLibrary;
  var SL = g.nuoSlotRead;
  var TM = g.nuoTypeMatchup;
  if (!LIB || !LIB.shell || !SL || !TM || typeof TBS.getSlotsFromBridge !== 'function') return;

  var esc = LIB._pure.esc;
  var TYPE_KO = {
    normal: '노말', fire: '불꽃', water: '물', electric: '전기', grass: '풀', ice: '얼음', fighting: '격투',
    poison: '독', ground: '땅', flying: '비행', psychic: '에스퍼', bug: '벌레', rock: '바위', ghost: '고스트',
    dragon: '드래곤', dark: '악', steel: '강철', fairy: '페어리'
  };
  /** 사이트 도감 타입 칩 색 (2026-11-18 실측, /docs 상성표). sampleLibrary TYPE_BG 는 카드용 옅은 색이라 다름. */
  var CHIP = {
    normal: '#949495', fire: '#E56C3E', water: '#5185C5', electric: '#FBB917', grass: '#66A945', ice: '#6DC8EB',
    fighting: '#E09C40', poison: '#735198', ground: '#9C7743', flying: '#A2C3E7', psychic: '#DD6B7B', bug: '#9FA244',
    rock: '#BFB889', ghost: '#684870', dragon: '#535CA8', dark: '#4C4948', steel: '#69A9C7', fairy: '#DAB4D4'
  };
  var busy = false;

  function mapErr(code) {
    return typeof g.mapCalcFillError === 'function' ? g.mapCalcFillError(code) : String(code || '');
  }

  function lv(prefix, n) {
    return n ? prefix + Math.min(n, 3) : '';
  }

  function headCell(c) {
    var name = esc(c.name);
    var pic = c.art
      ? '<img class="sp" src="' + esc(c.art) + '" alt="' + name + '">'
      : '<span class="sp" role="img" aria-label="' + name + '"></span>';
    return '<th scope="col" title="' + name + '">' + pic + '</th>';
  }

  function bodyCell(x) {
    // 1배 = 빈칸, 단 특성이 만든 1배(풀+두꺼운지방 불꽃 등)는 1 을 적어 점과 함께 보임 (사용자 2026-11-18)
    var txt = x.mult === 1 && !x.ability ? '' : String(x.mult);
    var ab = x.ability
      ? '<span class="dot" aria-hidden="true"></span><span class="sr">(' + esc(x.ability) + ')</span>'
      : '';
    return '<td class="g-' + TM.grade(x.mult) + '"' + (x.ability ? ' data-ab="' + esc(x.ability) + '" tabindex="0"' : '') + '>' + txt + ab + '</td>';
  }

  /** @param {{name:string, art:string, rows:Array<{mult:number, ability:string}>}[]} cols */
  function tableHtml(cols) {
    var sum = TM.summarize(cols.map(function (c) { return c.rows; }));
    var h = '<table class="mt" aria-label="공격 타입별 방어 배율"><colgroup><col class="c-type">' +
      cols.map(function () { return '<col>'; }).join('') + '<col class="c-sum"><col class="c-sum"></colgroup>' +
      '<thead><tr><th scope="col">공격</th>' + cols.map(headCell).join('') +
      '<th scope="col" class="t1">약점</th><th scope="col" class="t2">반감</th></tr></thead><tbody>';
    TM.TYPES.forEach(function (t, i) {
      var s = sum[i];
      h += '<tr' + (s.hot ? ' class="hot"' : '') + '><th scope="row"><span class="chip" style="background:' + CHIP[t] + '">' + TYPE_KO[t] + '</span>' +
        (s.hot ? '<span class="sr">(약점 우세)</span>' : '') + '</th>' +
        cols.map(function (c) { return bodyCell(c.rows[i]); }).join('') +
        '<td class="t1 ' + lv('w', s.weak) + '">' + (s.weak || '') + '</td>' +
        '<td class="t2 ' + lv('r', s.resist) + '">' + (s.resist || '') + '</td></tr>';
    });
    return h + '</tbody></table>';
  }

  function show(cols) {
    var body = cols.length ? tableHtml(cols) : '<p class="empty">포켓몬을 먼저 선택해주세요</p>';
    var sh = LIB.shell.open('matchup-box',
      '<div class="hd">' + LIB.shell.title('파티 방어 상성') +
      '<button type="button" class="x" aria-label="닫기">' + LIB.shell.X_SVG + '</button></div>' + body,
      null, g.nuoPartyMatchupCss || '');
    sh.root.querySelector('.x').addEventListener('click', sh.close);
    // 스프라이트 404 → 깨진 이미지 대신 빈 자리 (박스 카드와 같은 처리)
    sh.root.querySelector('.box').addEventListener('error', function (e) {
      if (e.target && e.target.tagName === 'IMG') e.target.style.visibility = 'hidden';
    }, true);
  }

  function open() {
    if (busy) return;
    busy = true;
    TBS.getSlotsFromBridge().then(function (r) {
      busy = false;
      // 응답 기다리는 사이 계산기 등으로 옮겼으면 안 띄움 (셸의 라우트 정리는 이미 열린 창만 닫음)
      if (typeof CS.getRoute === 'function' && CS.getRoute() !== 'team') return;
      if (!r || !r.ok || !Array.isArray(r.slots)) throw new Error('bridge_state_missing');
      var art = Array.isArray(r.slotArt) ? r.slotArt : [];
      var cols = [];
      r.slots.forEach(function (slot, i) {
        var rows = TM.fromSlot(slot);
        if (!rows) return;
        cols.push({
          name: SL.speciesKo(slot),
          art: SL.imageUrl(art[i]) || SL.sprite(slot),
          rows: rows
        });
      });
      show(cols);
    }).catch(function () {
      busy = false;
      window.alert(mapErr('bridge_state_missing'));
    });
  }

  g.nuoMatchupOpen = open;
})(typeof globalThis !== 'undefined' ? globalThis : self);
