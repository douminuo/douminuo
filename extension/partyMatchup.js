/**
 * 파티 상성 다이얼로그 (F4) — `방어 | 공격` 탭. 중앙 열 `상성` 버튼(prefsEntry) → nuoMatchupOpen.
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
  /** 사이트 도감 타입 칩 색 (2026-11-18 실측, /docs 상성표). sampleLibrary TYPE_BG 는 카드용 옅은 색이라 다름. */
  var CHIP = {
    normal: '#949495', fire: '#E56C3E', water: '#5185C5', electric: '#FBB917', grass: '#66A945', ice: '#6DC8EB',
    fighting: '#E09C40', poison: '#735198', ground: '#9C7743', flying: '#A2C3E7', psychic: '#DD6B7B', bug: '#9FA244',
    rock: '#BFB889', ghost: '#684870', dragon: '#535CA8', dark: '#4C4948', steel: '#69A9C7', fairy: '#DAB4D4'
  };
  var busy = false;
  var dexCache = null; // 도감 토글 — 레귤 출전 가능 도감 행, 페이지 수명 1회 (레귤 목록·도감은 페이지 안에서 안 바뀜)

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

  function chip(t) {
    return '<span class="chip" style="background:' + CHIP[t] + '">' + TM.TYPE_KO[t] + '</span>';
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
      h += '<tr' + (s.hot ? ' class="hot"' : '') + '><th scope="row">' + chip(t) +
        (s.hot ? '<span class="sr">(약점 우세)</span>' : '') + '</th>' +
        cols.map(function (c) { return bodyCell(c.rows[i]); }).join('') +
        '<td class="t1 ' + lv('w', s.weak) + '">' + (s.weak || '') + '</td>' +
        '<td class="t2 ' + lv('r', s.resist) + '">' + (s.resist || '') + '</td></tr>';
    });
    return h + '</tbody></table>';
  }

  /** 박스 headHtml 과 같은 마크업·자리 (목록 머리 가운데 텍스트 탭, 사용자 2026-11-19). */
  function tabsHtml(cur) {
    return '<div class="count"><span class="lbl tabs">' + [['def', '방어'], ['atk', '공격']].map(function (t) {
      return '<button type="button" class="tab' + (t[0] === cur ? ' on' : '') + '" data-tab="' + t[0] + '" aria-pressed="' + (t[0] === cur) + '">' + t[1] + '</button>';
    }).join('<i></i>') + '</span></div>';
  }

  /** 마리 수 색 단계 — 0 = 구멍(파랑 강조), 1·2·3+ = 핑크 (사용자 2026-11-19, 값은 디자인 단계에서 확정). */
  function covLv(n) {
    return 'c' + Math.min(n, 3);
  }

  /**
   * 공격 탭 — 18×18 위 삼각형 (아래 절반 = 중복이라 칸 없음, 사용자 2026-11-19). 칸 순서 = TM.coverage 순서.
   * 칸 이름 = 조합 + 마리 수 + 포켓몬 이름 (말풍선은 그림이라 화면 낭독기용으로 따로).
   * dex 가 있으면 출전 가능 포켓몬이 없는 조합 = 빈 칸 (`td.gap` — 테두리만 남김, 18×18 격자를 지키려고 칸은 남김, 사용자 2026-11-19).
   * @param {object[]|null} dex TM.legalDex 결과 — null(로드 실패) = 전부 그림
   */
  function matrixHtml(cov, cols, dex) {
    var h = '<table class="cv" role="grid" aria-label="상대 타입 조합별 약점 찌르는 포켓몬 수"><thead><tr><td></td>' +
      TM.TYPES.map(function (t) { return '<th scope="col">' + chip(t) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var k = 0;
    var first = true;
    TM.TYPES.forEach(function (a, i) {
      h += '<tr><th scope="row">' + chip(a) + '</th>';
      TM.TYPES.forEach(function (b, j) {
        if (j < i) { h += '<td class="no"></td>'; return; }
        var c = cov[k];
        var legal = dex ? TM.dexForPair(dex, a, b) : null;
        // 숨긴 칸 = 테두리만 남김 (격자가 끊기지 않게 — 리뷰 #4, 사용자 2026-11-19)
        if (legal && !legal.length) { h += '<td class="gap' + (a === b ? ' d' : '') + '"></td>'; k++; return; }
        // 말풍선은 aria-hidden 이라 도감 말풍선(출전 가능 포켓몬)도 칸 이름에 넣음 (리뷰 #2, 사용자 2026-11-19)
        var label = TM.TYPE_KO[a] + (a === b ? '' : '/' + TM.TYPE_KO[b]) + ' ' + c.hits.length + '마리' +
          (c.hits.length ? ': ' + c.hits.map(function (x) { return cols[x.col].name; }).join(', ') : '') +
          (legal ? '. 출전 가능 ' + legal.length + '종: ' + legal.map(function (p) { return p.kr; }).join(', ') : '');
        h += '<td class="' + covLv(c.hits.length) + (a === b ? ' d' : '') + '" data-k="' + k + '" tabindex="' + (first ? 0 : -1) + '" aria-label="' + esc(label) + '">' + c.hits.length + '</td>';
        first = false;
        k++;
      });
      h += '</tr>';
    });
    h += '</tbody></table>';
    // 출전 가능 범위 (스피드표 제목과 같은 출처 — 레귤 이름을 하드코딩하지 않음, 사용자 2026-11-19)
    // + 클릭 전환 안내 (사용자 2026-11-20). 전환은 도감이 있을 때만 되므로 같은 줄에 묶음
    var title = String((g.NUO_REGULATION_SPEED && g.NUO_REGULATION_SPEED.meta && g.NUO_REGULATION_SPEED.meta.title) || '');
    var end = title.indexOf('」');
    if (dex) {
      h += '<p class="reg">' + (end > 0 ? '<span>' + esc(title.slice(0, end + 1)) + ' 출전 가능 포켓몬 기준 </span><span class="sep" aria-hidden="true"></span>' : '') + '<span>셀을 클릭하여 표시 전환</span></p>';
    }
    return h;
  }

  /** 도감 행 (레귤 출전 가능만) — 공격 탭 처음 열 때 bridge 1회, 페이지 수명 캐시. 실패 = null 로 콜백, 다음에 다시 시도. */
  function loadDex(cb) {
    if (dexCache) { cb(dexCache); return; }
    TBS.getDexFromBridge().then(function (r) {
      // 레귤 이름 = regulationSpeedData.js — manifest 에서 이 파일 뒤라 로드 시점이 아니라 여기서 읽음
      var names = [];
      var bs = (g.NUO_REGULATION_SPEED && g.NUO_REGULATION_SPEED.bySpeed) || {};
      Object.keys(bs).forEach(function (k) { names = names.concat(bs[k]); });
      var dex = r && r.ok ? TM.legalDex(r.rows, names) : [];
      if (dex.length) dexCache = dex;
      cb(dexCache);
    }, function () {
      cb(null); // bridge 주입 실패(reject) 도 "로드 실패 = 전부 그림" 으로 (리뷰 Important #1 — 안 받으면 탭이 방어표인 채 멈춤)
    });
  }

  function show(cols) {
    var empty = '<p class="empty">포켓몬을 먼저 선택해주세요</p>';
    var cov = null; // 공격 탭을 처음 열 때 계산
    // 말풍선 기본 = 내 파티 찌르는 포켓몬, 칸 클릭·Enter/Space = 그 조합의 출전 가능 포켓몬 (한때 뒤집었다가 되돌림 — 사용자 2026-11-19). 탭 전환 = 기본으로
    var dexOn = false;
    var sh = LIB.shell.open('matchup-box',
      '<div class="hd">' + LIB.shell.title('파티 상성') +
      '<button type="button" class="x" aria-label="닫기">' + LIB.shell.X_SVG + '</button></div>' +
      tabsHtml('def') + '<div class="pane">' + (cols.length ? tableHtml(cols) : empty) + '</div>',
      null, g.nuoPartyMatchupCss || '');
    var box = sh.root.querySelector('.box');
    var pane = sh.root.querySelector('.pane');
    var bd = sh.root.querySelector('.backdrop');
    sh.root.querySelector('.x').addEventListener('click', sh.close);

    // 칸 hover·포커스 = 찌르는 포켓몬 스프라이트 + 배율 (그림이라 title 불가 — 사용자 2026-11-19, 배율은 목업 보고 확정).
    // 말풍선 = .backdrop 자식 — .box 는 등장 모션 scale 때문에 안의 fixed 기준이 바뀌고 스크롤에 잘림.
    var tip = document.createElement('div');
    tip.className = 'ctip';
    tip.setAttribute('aria-hidden', 'true'); // 같은 내용이 칸 aria-label 에 있음
    bd.appendChild(tip);
    function hideTip() {
      tip.classList.remove('on');
      markHead(null);
    }
    /** 칸의 행·열 머리 칩에 링 (0 칸 포함 — 말풍선이 없어도 타입은 찾아야 함). */
    function markHead(td) {
      Array.prototype.forEach.call(pane.querySelectorAll('.chip.hl'), function (el) { el.classList.remove('hl'); });
      if (!td) return;
      var heads = [td.parentNode.cells[0], td.closest('table').tHead.rows[0].cells[td.cellIndex]];
      heads.forEach(function (th) {
        var ch = th && th.querySelector('.chip');
        if (ch) ch.classList.add('hl');
      });
    }
    function showTip(td) {
      if (dexOn && dexCache) { showDexTip(td); return; }
      var c = cov && cov[+td.getAttribute('data-k')];
      if (!c) return;
      if (!c.hits.length) { // 0 칸도 말풍선 (사용자 2026-11-19)
        tip.innerHTML = '<p class="dz">타점 없음</p>';
        markHead(td);
        placeTip(td);
        return;
      }
      tip.innerHTML = c.hits.map(function (x) {
        var col = cols[x.col];
        var pic = col.art ? '<img class="sp" src="' + esc(col.art) + '" alt="">' : '<span class="sp"></span>';
        return '<span class="tp">' + pic + '<b>×' + x.mult + '</b></span>';
      }).join('');
      markHead(td);
      placeTip(td);
    }
    /** 도감 말풍선 — 그 타입 조합의 레귤 출전 가능 포켓몬 (스펙 §3.5). 없는 조합은 칸이 숨어서 "없음" 은 안전망. */
    function showDexTip(td) {
      var c = cov[+td.getAttribute('data-k')];
      var list = TM.dexForPair(dexCache, c.a, c.b);
      tip.innerHTML = '<div class="dh">' + chip(c.a) + (c.a === c.b ? '' : chip(c.b)) + '</div>' +
        (list.length ? '<div class="dg">' + list.map(function (p) {
          var u = SL.imageUrl(p.sprite);
          return '<span class="dp">' + (u ? '<img class="sp" src="' + esc(u) + '" alt="">' : '<span class="sp"></span>') +
            '<span class="dn">' + esc(p.kr) + '</span></span>';
        }).join('') + '</div>' : '<p class="dz">해당 포켓몬 없음</p>');
      markHead(td);
      placeTip(td);
    }
    /** 칸 클릭·Enter/Space = 말풍선 전환 (내 파티 ↔ 도감). 도감 로드 실패면 내 파티만 있어 전환 없음. */
    function toggleTip(td) {
      if (!dexCache) return;
      dexOn = !dexOn;
      showTip(td);
    }
    function placeTip(td) {
      var r = td.getBoundingClientRect();
      var o = bd.getBoundingClientRect();
      tip.classList.add('on');
      var left = r.left - o.left + r.width / 2 - tip.offsetWidth / 2;
      tip.style.left = Math.max(4, Math.min(left, o.width - tip.offsetWidth - 4)) + 'px';
      var top = r.top - o.top - tip.offsetHeight - 4;
      if (top < 4) top = r.bottom - o.top + 4; // 위가 모자라면 아래로
      // 아래도 모자라면 창 안으로 끌어올림 (낮은 창 — 칸을 조금 가려도 잘리는 것보다 나음, 2026-12-11 사용자)
      tip.style.top = Math.max(4, Math.min(top, o.height - tip.offsetHeight - 4)) + 'px';
    }

    // 탭 전환 = 열 때 읽은 슬롯으로 다시 그리기만 (늘 방어로 엶, 기억 안 함 — 사용자 2026-11-19)
    sh.root.querySelector('.tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab');
      if (!b || b.classList.contains('on')) return;
      var atk = b.getAttribute('data-tab') === 'atk';
      Array.prototype.forEach.call(sh.root.querySelectorAll('.tab'), function (t) {
        var on = t === b;
        t.classList.toggle('on', on);
        t.setAttribute('aria-pressed', String(on));
      });
      box.classList.toggle('atk', atk);
      if (!cols.length) return;
      if (atk && !cov) cov = TM.coverage(cols.map(function (c) { return c.slot; }));
      dexOn = false;
      hideTip();
      if (!atk) { pane.innerHTML = tableHtml(cols); return; }
      // 숨길 칸을 알아야 해서 도감을 먼저 (bridge 왕복 = 첫 회만, 그 뒤 캐시)
      loadDex(function (dex) {
        if (box.classList.contains('atk')) pane.innerHTML = matrixHtml(cov, cols, dex);
      });
    });
    pane.addEventListener('mouseover', function (e) {
      var td = e.target.closest && e.target.closest('td[data-k]');
      if (td) showTip(td);
      else hideTip();
    });
    pane.addEventListener('mouseleave', hideTip);
    pane.addEventListener('click', function (e) {
      var td = e.target.closest && e.target.closest('td[data-k]');
      if (td) toggleTip(td);
    });
    pane.addEventListener('focusin', function (e) {
      if (e.target.matches && e.target.matches('td[data-k]')) showTip(e.target);
    });
    pane.addEventListener('focusout', hideTip);
    box.addEventListener('scroll', hideTip);
    // 칸 171개를 Tab 으로 돌지 않게 방향키 이동 (사용자 2026-11-19). 숨긴 칸(출전 가능 없음)은 건너뛰고
    // 같은 줄·열의 다음 칸으로, 아래 삼각형 너머·표 끝이면 멈춤.
    pane.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('td[data-k]')) {
        e.preventDefault();
        toggleTip(e.target);
        return;
      }
      var d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      var td = d && e.target.matches && e.target.matches('td[data-k]') ? e.target : null;
      if (!td) return;
      e.preventDefault();
      var rows = td.parentNode.parentNode.rows;
      var r = td.parentNode.sectionRowIndex;
      var ci = td.cellIndex;
      var next = null;
      for (;;) {
        r += d[0];
        ci += d[1];
        var cell = rows[r] && rows[r].cells[ci];
        if (!cell) return;
        if (cell.hasAttribute('data-k')) { next = cell; break; }
      }
      td.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    });
    // 스프라이트 404 → 깨진 이미지 대신 빈 자리 (박스 카드와 같은 처리). root 캡처 = 창 밖 말풍선 그림까지
    sh.root.addEventListener('error', function (e) {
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
          rows: rows,
          slot: slot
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
