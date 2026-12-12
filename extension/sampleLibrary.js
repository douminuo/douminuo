/**
 * 샘플 저장·불러오기 공용 (SAMPLE_LIBRARY_PLAN §4). 저장소 CRUD + 사이트 카드 복제 렌더 + 목록 mount + 다이얼로그 셸.
 * 소비자: sampleParty.js (파티 탭), calcFill.js (계산기·스피드 "내 파티" 줄).
 * manifest: styles/sampleCard.js · sampleCardAssets.js · calcFillShared.js 뒤, 소비자 앞.
 */
(function (g) {
  'use strict';

  var CS = g.nuoCsCommon || {};
  var SL = g.nuoSlotRead;
  var PAL = g.nuoThemePalette; // 타입 카드 색·다크 물들임 (document_start 항목 — 사이트에선 항상 있음, Node smoke 엔 없음)
  var A = g.NUO_SAMPLE_CARD_ASSETS || { stat: [], move: {}, tera: {}, pokeball: '' };
  var KEY = 'nuo_fmt_sampleLibrary';
  var PARTY_KEY = 'nuo_fmt_partyLibrary';
  var SCHEMA = 1;
  // 2026-09-24 실측: 카드 1장 HTML ≈ 18KB(아이콘 data URI 반복) → 100장 그리기 44~72ms. 넘기려면 아이콘을 CSS 로 한 번만 두고 올릴 것.
  var LIMIT = 100;
  var PARTY_LIMIT = 20; // 사용자 결정 (PARTY_PRESET_PLAN §2)

  function mapErr(code) {
    return typeof g.mapCalcFillError === 'function' ? g.mapCalcFillError(code) : String(code || '');
  }

  /* ===== 순수 로직 ===== */

  function normName(s) {
    return String(s == null ? '' : s).trim();
  }

  function findByName(items, name) {
    var n = normName(name);
    var i;
    for (i = 0; i < items.length; i++) {
      if (normName(items[i].name) === n) return items[i];
    }
    return null;
  }

  /** 같은 이름 항목을 빼고 entry 를 맨 앞에 (덮어쓰기 = 교체 + 최신 위치). */
  function withSaved(items, entry) {
    var n = normName(entry.name);
    return [entry].concat(items.filter(function (it) { return normName(it.name) !== n; }));
  }

  /** 새 이름은 limit 미만일 때만, 같은 이름 덮어쓰기는 항상 가능. limit 기본 = 샘플 LIMIT. */
  function canAdd(items, name, limit) {
    return items.length < (limit || LIMIT) || !!findByName(items, name);
  }

  function withoutId(items, id) {
    return items.filter(function (it) { return it.id !== id; });
  }

  function isLoadable(item) {
    return !!item && !SL.isEmpty(item.slot);
  }

  /** 파티 = 6칸, 칸마다 null 또는 포켓몬 이름 있는 슬롯, 최소 1마리. */
  function isPartyLoadable(item) {
    var s = item && item.slots;
    if (!Array.isArray(s) || s.length !== 6) return false;
    var i, n = 0;
    for (i = 0; i < 6; i++) {
      if (s[i] === null) continue;
      if (SL.isEmpty(s[i])) return false;
      n++;
    }
    return n > 0;
  }

  /* 사이트 번들 list 컴포넌트 규칙 (§3.3) — 수치·조건 그대로. 타입 색 표 = themePalette.TYPE_CARD_BG (사이트 카드 다크 매핑과 공용, 2026-12-09). */
  var TYPE_BG = (PAL && PAL.TYPE_CARD_BG) || {};
  var STAT_KEYS = ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
  var NATURE_KEY = { 공격: 'attack', 방어: 'defense', 특공: 'special_attack', 특방: 'special_defense', 스피드: 'speed' };

  function typeBg(t) {
    return TYPE_BG[t] || 'white';
  }

  /** 카드 인라인 배경 — 라이트 = typeBg, 다크 = --nuo-card-dk (styles/sampleCard.js 다크 규칙이 씀). 타입 없음 = 표면. */
  function cardBgStyle(t) {
    var bg = typeBg(t);
    var dk = TYPE_BG[t] && PAL ? PAL.cardTint(bg) : 'var(--nuo-surface)';
    return 'background:' + bg + ';--nuo-card-dk:' + dk;
  }

  /** 스탯 포인트 색 — 사이트 Se(): 0 파랑, 32 이상 핑크, 그 외 검정. */
  function spColor(v) {
    var n = Number(v) || 0;
    return n === 0 ? 'var(--nuo-blue)' : n >= 32 ? 'var(--nuo-primary)' : 'var(--nuo-text-strong)'; // 그 외 = 라이트 #272727 (토큰 — 다크 따라감)
  }

  /** 성격 점 — 사이트 ve(): 상승 스탯 핑크, 하락 스탯 파랑. object 가 아니면 점 없음. */
  function natureDot(personality, key) {
    if (!personality || typeof personality !== 'object' || !personality.up || !personality.down) return 'transparent';
    if (NATURE_KEY[personality.up] === key) return 'var(--nuo-primary)';
    if (NATURE_KEY[personality.down] === key) return 'var(--nuo-blue)';
    return 'transparent';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 이미지 URL = 슬롯 sprite 와 같은 허용 호스트만 (저장 데이터가 조작되거나 2.0.1 이하 저장분이어도 — 보안 감사 2026-11-14). */
  function safeUrl(u) {
    return SL.imageUrl(u);
  }

  // 파티 탭 슬롯 아이콘 줄 요약 복사 아이콘과 같은 모양 (teamBuilderFill.js SUM_SVG).
  var COPY_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h7"/></svg>';
  var BOX_SVG = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M200-80q-33 0-56.5-23.5T120-160v-451q-18-11-29-28.5T80-680v-120q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v120q0 23-11 40.5T840-611v451q0 33-23.5 56.5T760-80H200Zm0-520v440h560v-440H200Zm-40-80h640v-120H160v120Zm200 280h240v-80H360v80Zm120 20Z"/></svg>';
  // 사이트 슬롯 줄 삭제 아이콘(30px PNG) 픽셀 그대로 옮긴 외곽선 휴지통 (2026-09-26 실측) — 30칸 격자 rect.
  var TRASH_SVG = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M11 4h8v1h-8zM5 5h20v2H5zM6 7h3v17H6zM21 7h3v17h-3zM6 24h18v1H6zM7 25h16v1H7zM11 10h3v11h-3zM16 10h3v11h-3z"/></svg>';

  /**
   * 저장 항목 → 카드 마크업 (헤더 줄 + 사이트 카드). 어노테이션 없음 (§2).
   * @param {{ id: string, name: string, art: string, slot: object }} item
   * @returns {string}
   */
  function renderCard(item) {
    var slot = item && item.slot;
    var p = SL.mon(slot) || {};
    var species = SL.speciesKo(slot);
    var nat = SL.nature(slot);
    var ability = SL.ability(slot);
    var equip = SL.item(slot);
    var tera = A.tera[SL.tera(slot)] || '';
    var moves = Array.isArray(p.moves) ? p.moves : [];
    var moveNames = SL.moves(slot);
    var stats = p.stats || {};
    var id = esc(item.id);
    var h = '<div class="head"><span class="nm">' + esc(item.name) + '</span><span class="acts">' +
      '<button type="button" class="cp" data-id="' + id + '" aria-label="샘플 복사">' + COPY_SVG + '</button>' +
      '<button type="button" class="del" data-id="' + id + '" aria-label="삭제">' + TRASH_SVG + '</button></span></div>' +
      '<div class="card" role="button" tabindex="0" data-id="' + id + '" style="' + cardBgStyle(p.first_type) + '">' +
      '<div class="info"><div class="line"><b>' + esc(species) + '</b>' +
      (nat ? '<span>' + esc(nat) + '</span>' : '') +
      (ability ? '<span>| ' + esc(ability) + '</span>' : '') +
      (equip ? '<span>| ' + esc(equip) + '</span>' : '') +
      (tera ? '<img class="tera" src="' + tera + '" alt="">' : '') +
      '</div><div class="moves">';
    var k;
    for (k = 0; k < 4; k++) {
      var m = moves[k];
      var mName = moveNames[k];
      var mIcon = mName && A.move[m.type] ? '<img src="' + A.move[m.type] + '" alt="">' : '';
      h += '<div class="mv">' + (mName ? mIcon + '<span>' + esc(mName) + '</span>' : '') + '</div>';
    }
    var art = safeUrl(item.art);
    h += '</div></div><div class="art">' +
      (art ? '<img class="a" src="' + esc(art) + '" alt="">' : '') +
      (equip ? '<img class="it" src="/data/party/equipment/' + encodeURIComponent(equip) + '.png" alt="">' : '') +
      '</div><div class="stats">';
    for (k = 0; k < STAT_KEYS.length; k++) {
      var sv = stats[STAT_KEYS[k]] || {};
      h += '<div class="st"><i style="background:' + natureDot(p.personality, STAT_KEYS[k]) + '"></i>' +
        (A.stat[k] ? '<img src="' + A.stat[k] + '" alt="">' : '') +
        '<span class="r">' + esc(sv.real == null ? '' : sv.real) + '</span>' +
        '<span class="v" style="color:' + spColor(sv.value) + '">' + esc(Number(sv.value) || 0) + '</span></div>';
    }
    return h + '</div></div>';
  }

  /**
   * 노력치 6개(HABCDS) → 표시 열. 0 은 뺌. 한 열 최대 4줄, 5개 = 3+2, 6개 = 3+3
   * (사용자 2026-12-11 — 글자를 키우려고 5줄 한 열(8px)에서 바꿈).
   * @param {number[]} sp
   * @returns {Array<Array<{ i: number, v: number }>>}
   */
  function spColumns(sp) {
    var on = [];
    for (var i = 0; i < 6; i++) { if (sp[i]) on.push({ i: i, v: sp[i] }); }
    if (!on.length) return [];
    return on.length > 4 ? [on.slice(0, 3), on.slice(3)] : [on];
  }

  /**
   * 파티 항목 → 카드 마크업 (PARTY_PRESET_PLAN §4.4, 목업 3안 → 3×2 + 이름, 사용자 요청 2026-09-26.
   * 옛 1열 6칸은 git 태그 party-card-1row). 머리 줄은 샘플 카드와 같은 부품.
   * 칸 = 타입색 + 오른쪽 큰 일러 + 이름 옆 물건 아이콘 + 왼쪽 아래 세로 노력치 (사용자 결정 2026-12-11, 크롬 시안 4회).
   * 저장된 일러가 없으면 작은 스프라이트를 자르지 않게 `spr` (48×48 오른쪽 아래). 말풍선 없음 (사용자 결정).
   * 빈 칸 = 연회색 + 슬롯 번호. 여섯 칸 사이 여백 없음 — 한 장 카드, 칸 구분은 배경색 (사용자 선택 2026-09-26).
   * @param {{ id: string, name: string, slots: Array, arts: Array }} item
   * @returns {string}
   */
  function renderPartyCard(item) {
    var id = esc(item.id);
    var slots = Array.isArray(item.slots) ? item.slots : [];
    var arts = Array.isArray(item.arts) ? item.arts : [];
    var h = '<div class="head"><span class="nm">' + esc(item.name) + '</span><span class="acts">' +
      '<button type="button" class="cp" data-id="' + id + '" aria-label="파티 복사">' + COPY_SVG + '</button>' +
      '<button type="button" class="del" data-id="' + id + '" aria-label="삭제">' + TRASH_SVG + '</button></span></div>' +
      '<div class="card pt" role="button" tabindex="0" data-id="' + id + '">';
    var k;
    for (k = 0; k < 6; k++) {
      var p = SL.mon(slots[k]);
      if (!p) { h += '<div class="tl e"><span class="no">' + (k + 1) + '</span></div>'; continue; }
      var equip = SL.item(slots[k]);
      var big = safeUrl(arts[k]);
      var art = big || SL.sprite(slots[k]);
      var cols = spColumns(SL.spSix(slots[k]));
      h += '<div class="tl' + (big ? '' : ' spr') + '" style="' + cardBgStyle(p.first_type) + '">' +
        (art ? '<span class="ab"><img class="a" src="' + esc(art) + '" alt=""></span>' : '') +
        '<div class="nm"><span class="pn">' + esc(SL.speciesKo(slots[k])) + '</span>' +
        (equip ? '<img class="it" src="/data/party/equipment/' + encodeURIComponent(equip) + '.png" alt="">' : '') +
        '</div><div class="ev" aria-hidden="true">'; // 스탯 이름 없는 숫자만 읽혀서 카드 버튼 이름에서 뺌 (디자인 리뷰 2026-12-11)
      for (var c = 0; c < cols.length; c++) {
        h += '<div class="col">';
        for (var j = 0; j < cols[c].length; j++) {
          var e = cols[c][j];
          h += '<span class="sv">' + (A.stat[e.i] ? '<img src="' + A.stat[e.i] + '" alt="">' : '') +
            '<b style="color:' + spColor(e.v) + '">' + esc(e.v) + '</b></span>';
        }
        h += '</div>';
      }
      h += '</div></div>';
    }
    return h + '</div>';
  }

  /* ===== 저장소 — 샘플·파티 같은 모양 문서 { version, items } (PARTY_PRESET_PLAN §4.1) ===== */

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /**
   * @param {string} key chrome.storage.local 키
   * @param {string} failCode 읽기·쓰기 실패 reject 코드
   */
  // shortcut: readAll → writeAll 사이 잠금 없음 — 몇 ms 안에 두 번 저장하면 하나 유실 가능. 사용자 결정으로 둠 (2026-09-26).
  function makeStore(key, failCode) {
    function readAll() {
      return new Promise(function (resolve, reject) {
        try {
          chrome.storage.local.get([key], function (got) {
            if (chrome.runtime.lastError) { reject(new Error(failCode)); return; }
            var doc = got && got[key];
            resolve(doc && doc.version === SCHEMA && Array.isArray(doc.items) ? doc.items : []);
          });
        } catch (e) {
          reject(new Error(failCode));
        }
      });
    }
    function writeAll(items) {
      return new Promise(function (resolve, reject) {
        try {
          var obj = {};
          obj[key] = { version: SCHEMA, items: items };
          chrome.storage.local.set(obj, function () {
            if (chrome.runtime.lastError) { reject(new Error(failCode)); return; }
            resolve();
          });
        } catch (e) {
          reject(new Error(failCode));
        }
      });
    }
    return {
      readAll: readAll,
      save: function (entry) { return readAll().then(function (items) { return writeAll(withSaved(items, entry)); }); },
      remove: function (id) { return readAll().then(function (items) { return writeAll(withoutId(items, id)); }); },
      /** 다른 탭 저장·삭제 즉시 반영. @returns {function} teardown */
      onChange: function (cb) {
        if (typeof CS.onLocalPrefChange !== 'function') return function () {};
        return CS.onLocalPrefChange([key], function () { readAll().then(cb, function () {}); });
      }
    };
  }

  var samples = makeStore(KEY, 'storage_failed');
  var parties = makeStore(PARTY_KEY, 'party_save_failed');

  /**
   * @param {object} slot bridge 가 읽은 보강 슬롯 (sample_name 포함)
   * @param {string} art 일러스트 URL
   */
  function saveEntry(slot, art) {
    return samples.save({ id: newId(), name: normName(slot.sample_name), savedAt: Date.now(), slot: slot, art: art || '' });
  }

  /**
   * @param {string} name 파티 이름
   * @param {Array} slots 6칸 (빈 칸 null)
   * @param {Array} arts 6칸 일러 URL
   */
  function savePartyEntry(name, slots, arts) {
    return parties.save({ id: newId(), name: normName(name), savedAt: Date.now(), slots: slots, arts: arts });
  }

  /* ===== 목록 — 샘플·파티 공용 (PARTY_PRESET_PLAN §4.3) ===== */

  var KINDS = {
    sample: { store: samples, limit: LIMIT, render: renderCard, noun: '샘플', obj: '샘플을', empty: '저장한 샘플이 없습니다',
      readErr: 'storage_read_failed', delErr: 'storage_delete_failed', loadable: isLoadable, invalid: 'sample_invalid', copied: '샘플 복사 완료' },
    party: { store: parties, limit: PARTY_LIMIT, render: renderPartyCard, noun: '파티', obj: '파티를', empty: '저장한 파티가 없습니다',
      readErr: 'party_read_failed', delErr: 'party_delete_failed', loadable: isPartyLoadable, invalid: 'party_invalid', copied: '파티 복사 완료' }
  };

  /** 목록 머리 가운데 — 종류 1개면 라벨, 2개면 사이트 상단 메뉴식 텍스트 탭 (세로 구분선). */
  function headHtml(kinds, cur) {
    if (kinds.length === 1) return '<span class="lbl">' + KINDS[cur].noun + '</span>';
    return '<span class="lbl tabs">' + kinds.map(function (k) {
      return '<button type="button" class="tab' + (k === cur ? ' on' : '') + '" data-kind="' + k + '" aria-pressed="' + (k === cur) + '">' +
        KINDS[k].noun + '</button>';
    }).join('<i></i>') + '</span>';
  }

  /**
   * 그리다 던지는 항목 = 이름 + 삭제 버튼만. 저장된 슬롯에 페이지가 넣은 이상한 값(toString 이 함수 아닌 객체 등)이
   * String()/Number() 에서 던지면 목록 전체와 모든 삭제 버튼이 사라졌음 (2026-10 보안 감사). id·name 은 우리가 쓴 문자열.
   */
  function renderOne(render, item) {
    try {
      return render(item);
    } catch (e) {
      return '<div class="head"><span class="nm">' + esc(item.name) + '</span><span class="acts">' +
        '<button type="button" class="del" data-id="' + esc(item.id) + '" aria-label="삭제">' + TRASH_SVG + '</button></span></div>';
    }
  }

  /** 머리 줄은 빈 상태에도 그림 (탭 전환). 개수 뱃지 = 파티 탭 "SP 66/66" 뱃지 실측 + 회색. */
  function renderList(items, k, head) {
    var top = '<div class="count">' + head + '<span class="badge">' + BOX_SVG + items.length + '/' + k.limit + '</span></div>' +
      '<p class="msg" role="status"></p>';
    if (!items.length) return top + '<p class="empty">' + k.empty + '</p>';
    return top + '<div class="shell"><div class="list">' + items.map(function (it) { return renderOne(k.render, it); }).join('') + '</div>' +
      '<div class="sb"><div class="thumb"></div></div><div class="tip" role="status" hidden></div></div>';
  }

  /**
   * box(Shadow 안 요소)에 목록을 그리고 저장소 변경을 따라감. 탭 = 종류 전환, 카드 클릭 = onPick(item, kind),
   * 휴지통 = 확인 후 삭제, 복사 = 파티 탭 복사 아이콘과 같은 변환 (teamBuilderFill.js nuoTeamCopy).
   * box 가 속한 Shadow root 에 nuoSampleCardCss 가 있어야 함.
   * @param {Element} box
   * @param {{ kinds: string[], kind?: string, selfClick: function(Element), onPick: function(object, string) }} opts selfClick = openShell 의 것 (카드 Enter)
   * @returns {function} teardown
   */
  function mountList(box, opts) {
    var kinds = opts.kinds && opts.kinds.length ? opts.kinds : ['sample'];
    var cur = kinds.indexOf(opts.kind) >= 0 ? opts.kind : kinds[0]; // 처음 탭 (가져오기 후 다시 열 때 = 저장한 종류)
    var items = [];
    var tipTimer = null;
    function draw() { box.innerHTML = renderList(items, KINDS[cur], headHtml(kinds, cur)); }
    /** 결과 말풍선 — .list 가 overflow 로 자르므로 .shell 기준으로 버튼 위에 띄움. */
    function showTip(btn, text, ms) {
      var tip = box.querySelector('.shell > .tip');
      var shell = box.querySelector('.shell');
      if (!tip || !shell) return;
      var b = btn.getBoundingClientRect();
      var s = shell.getBoundingClientRect();
      tip.textContent = text;
      tip.style.left = (b.left + b.width / 2 - s.left) + 'px';
      tip.style.top = (b.top - s.top) + 'px';
      tip.hidden = false;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(function () { tip.hidden = true; }, ms);
    }
    function setMsg(t) {
      var m = box.querySelector('.msg');
      if (m) m.textContent = t || '';
    }
    function itemOf(el) {
      var id = el.getAttribute('data-id');
      var i;
      for (i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
      return null;
    }
    function load() {
      var k = cur;
      KINDS[k].store.readAll().then(function (it) {
        if (k !== cur) return; // 읽는 사이 탭이 바뀜
        items = it;
        draw();
      }, function () {
        if (k !== cur) return;
        items = [];
        draw();
        setMsg(mapErr(KINDS[k].readErr));
      });
    }
    load();
    var offs = kinds.map(function (k) {
      return KINDS[k].store.onChange(function (it) {
        if (k !== cur) return;
        items = it;
        draw();
      });
    });

    box.addEventListener('click', function (e) {
      var tab = e.target.closest('.tab');
      if (tab) {
        var nk = tab.getAttribute('data-kind');
        // items 비움 — 읽는 몇 ms 사이 남아 있는 옛 종류 카드 클릭은 itemOf 가 null → 무시 (빈 문구 깜빡임 없이)
        if (nk !== cur && KINDS[nk]) { cur = nk; items = []; load(); }
        return;
      }
      var cp = e.target.closest('.cp');
      if (cp) {
        var c = itemOf(cp);
        var TC = g.nuoTeamCopy;
        if (!c || cp.classList.contains('busy') || !TC) return;
        var kc = KINDS[cur];
        var job = cur === 'party' ? TC.copyPartySlots && TC.copyPartySlots(c.slots) : TC.copySampleSlot(c.slot);
        if (!job) return;
        cp.classList.add('busy');
        job.then(function () {
          cp.classList.remove('busy');
          showTip(cp, kc.copied, 1500);
        }, function (err) {
          cp.classList.remove('busy');
          window.alert((err && err.message) || '변환 실패');
        });
        return;
      }
      var del = e.target.closest('.del');
      if (del) {
        var d = itemOf(del);
        var kd = KINDS[cur];
        if (!d) return;
        confirmDialog('\'' + d.name + '\' ' + kd.obj + ' 삭제할까요?', '삭제하기', '삭제하면 복구할 수 없습니다.').then(function (yes) {
          if (yes) kd.store.remove(d.id).catch(function () { window.alert(mapErr(kd.delErr)); });
        });
        return;
      }
      var card = e.target.closest('.card');
      if (!card) return;
      var it = itemOf(card);
      if (!it) return;
      if (!KINDS[cur].loadable(it)) { window.alert(mapErr(KINDS[cur].invalid)); return; }
      opts.onPick(it, cur);
    });
    wireScrollbar(box, function () {
      var tip = box.querySelector('.shell > .tip');
      if (tip) tip.hidden = true; // 버튼과 함께 안 움직이므로 스크롤 시 숨김
    });
    box.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('card')) {
        e.preventDefault();
        // 위에 확인 창이 떠 있으면 무시 — 없으면 Enter 연타만큼 확인 창이 쌓임 (2026-11-30 실측)
        if (shells.length && shells[shells.length - 1].root !== box.getRootNode()) return;
        opts.selfClick(e.target);
      }
    });
    // 도구 아이콘 등 404 → 깨진 이미지 대신 빈 자리 (사이트 카드도 이미지 없으면 비어 보임)
    box.addEventListener('error', function (e) {
      if (e.target && e.target.tagName === 'IMG') e.target.style.visibility = 'hidden';
    }, true);
    return function () {
      clearTimeout(tipTimer);
      offs.forEach(function (f) { f(); });
    };
  }

  /**
   * 커스텀 오버레이 스크롤바 — 스피드표 펼치기(speedOutspeedCalc.js updateInlineScrollbar 등)와 같은 모양·동작.
   * 네이티브 바는 숨김(카드 폭 보존), 스크롤하는 동안만 thumb 가 보였다가 1.4s 뒤 fade.
   * box 안의 .list / .sb > .thumb 를 그때그때 찾음 (목록을 다시 그려도 됨). 박스 목록·가져오기 확인 화면 공용.
   */
  function wireScrollbar(box, onScroll) {
    var sbHideTimer = null;
    var sbDragging = false;
    function syncScrollbar(show) {
      var list = box.querySelector('.list');
      var sb = box.querySelector('.sb');
      var thumb = sb && sb.firstChild;
      if (!list || !thumb) return;
      var sh = list.scrollHeight;
      var ch = list.clientHeight;
      if (sh <= ch + 1) { thumb.style.height = '0px'; return; }
      var th = Math.max(24, Math.round((ch / sh) * sb.clientHeight));
      var maxTop = sb.clientHeight - th;
      thumb.style.height = th + 'px';
      thumb.style.top = (maxTop > 0 ? Math.round((list.scrollTop / (sh - ch)) * maxTop) : 0) + 'px';
      if (!show) return;
      sb.classList.add('show');
      clearTimeout(sbHideTimer);
      sbHideTimer = setTimeout(function () { if (!sbDragging) sb.classList.remove('show'); }, 1400);
    }
    box.addEventListener('scroll', function () {
      syncScrollbar(true);
      if (onScroll) onScroll();
    }, true); // scroll 은 버블 안 함 → capture
    box.addEventListener('mousedown', function (e) {
      if (!e.target.classList || !e.target.classList.contains('thumb')) return;
      e.preventDefault();
      var list = box.querySelector('.list');
      var sb = box.querySelector('.sb');
      sbDragging = true;
      var startY = e.clientY;
      var startScroll = list.scrollTop;
      var range = list.scrollHeight - list.clientHeight;
      var maxTop = sb.clientHeight - e.target.offsetHeight;
      function mm(ev) { list.scrollTop = startScroll + (maxTop > 0 ? ((ev.clientY - startY) / maxTop) * range : 0); }
      function mu() {
        sbDragging = false;
        document.removeEventListener('mousemove', mm, true);
        document.removeEventListener('mouseup', mu, true);
        syncScrollbar(true);
      }
      document.addEventListener('mousemove', mm, true);
      document.addEventListener('mouseup', mu, true);
    });
  }

  /* ===== 다이얼로그 셸 — 사이트 PrimeVue Dialog 복제 (§5.4·§5.5) ===== */

  var DIALOG_CSS = (g.nuoTokensCss || '') + '\n' + (g.nuoSampleDialogCss || '') + '\n' + (g.nuoSampleCardCss || '');
  var LEAVE_MS = 150; // 사이트 p-dialog-leave-active 와 동일 (prefsEntry 와 같은 값)
  var MASK_DISMISS = false; // 2026-09-24 실측: 사이트 Dialog 는 마스크 클릭으로 안 닫힘
  var X_SVG = '<svg width="18" height="18" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="2" x2="10" y2="10"/><line x1="10" y1="2" x2="2" y2="10"/></svg>';
  var shells = [];
  var FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /** Shadow 경계를 따라 내려간 실제 포커스 요소 (우리 버튼은 Shadow 안에 있음). */
  function deepActive() {
    var a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    return a;
  }

  /** 겹쳐 뜰 수 있음 (목록 위 확인창). Esc·마스크 = 맨 위 것만 닫힘. extraCss = 다른 기능 창의 추가 CSS (상성표). */
  function openShell(boxClass, html, onDismiss, extraCss) {
    var opener = deepActive(); // 닫을 때 포커스를 돌려줄 곳 (디자인 리뷰 #8, 2026-11-18)
    var host = document.createElement('div');
    host.setAttribute('data-nuo-inject', 'sample-dialog');
    document.body.appendChild(host);
    var root = host.attachShadow({ mode: 'open' });
    var selfClick = CS.trustedOnly(root); // 페이지 JS 의 합성 클릭으로 삭제·덮어쓰기 확인을 못 넘기게
    root.innerHTML = '<style>' + DIALOG_CSS + (extraCss || '') + '</style>' +
      '<div class="backdrop" role="dialog" aria-modal="true"><div class="box ' + boxClass + '" tabindex="-1">' + html + '</div></div>';
    var bd = root.querySelector('.backdrop');
    if (CS.dimEnter) CS.dimEnter(bd); // 박스 ↔ 가져오기 전환 때 dim 이어받기 (깜빡임 방지)
    // 창 이름 = 제목 글자 — 없으면 화면 낭독기가 "대화상자" 라고만 읽음 (리뷰 #6). 제목 없는 확인창은 그대로.
    var ttl = root.querySelector('.ttl');
    if (ttl && ttl.textContent.trim()) bd.setAttribute('aria-label', ttl.textContent.trim());
    // 포커스를 창 안으로 — 페이지 버튼(`박스`·아이콘)에 남으면 Enter/Space 가 같은 창을 또 엶. 입력칸 있는 창은 호출자가 다시 focus.
    root.querySelector('.box').focus({ preventScroll: true });
    var sh = { root: root, selfClick: selfClick, closed: false, onDismiss: onDismiss || null, teardown: null };
    sh.close = function () {
      if (sh.closed) return;
      sh.closed = true;
      var ix = shells.indexOf(sh);
      if (ix >= 0) shells.splice(ix, 1);
      if (sh.teardown) { try { sh.teardown(); } catch (eT) {} }
      // 포커스가 이 창 안(또는 갈 곳 없음)일 때만 연 버튼으로 복원 — 사용자가 이미 다른 곳을 눌렀으면 뺏지 않음
      var a = deepActive();
      if (opener && opener.isConnected && (!a || a === document.body || a === host || root.contains(a))) {
        try { opener.focus({ preventScroll: true }); } catch (eF) {}
      }
      if (CS.dimLeave) CS.dimLeave(bd, LEAVE_MS);
      bd.classList.remove('on');
      setTimeout(function () { if (host.parentNode) host.parentNode.removeChild(host); }, LEAVE_MS);
    };
    bd.addEventListener('click', function (e) {
      if (MASK_DISMISS && e.target === bd) dismiss(sh);
    });
    shells.push(sh);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { bd.classList.add('on'); });
    });
    return sh;
  }

  /** Tab 이 맨 위 창 밖(뒤 페이지)으로 나가지 않게 처음↔끝 순환 (리뷰 #7). 중간 이동은 브라우저에 맡김. */
  function trapTab(sh, e) {
    var list = Array.prototype.filter.call(sh.root.querySelectorAll(FOCUSABLE), function (el) {
      return el.getClientRects().length > 0;
    });
    var cur = sh.root.activeElement;
    var ix = list.indexOf(cur);
    var next = null;
    if (!list.length) next = sh.root.querySelector('.box');
    else if (e.shiftKey && ix <= 0) next = list[list.length - 1];
    else if (!e.shiftKey && (ix < 0 || ix === list.length - 1)) next = list[0];
    if (!next) return;
    e.preventDefault();
    next.focus();
  }

  function dismiss(sh) {
    var cb = sh.onDismiss;
    sh.close();
    if (cb) cb();
  }

  try {
    // 사이트 Dialog 는 Esc 무반응이지만 키보드 접근성 위해 우리 창은 Esc = 닫기(취소) 유지
    document.addEventListener('keydown', function (e) {
      if (!shells.length) return;
      if (e.key === 'Tab') { trapTab(shells[shells.length - 1], e); return; }
      if (e.key !== 'Escape' && e.keyCode !== 27) return;
      e.stopPropagation(); // 뒤의 사이트 다이얼로그까지 같이 닫히지 않게
      dismiss(shells[shells.length - 1]);
    }, true);
    // 라우트 전환 시 떠 있는 우리 다이얼로그 정리 (prefsEntry 와 같은 처리)
    if (typeof CS.onRouteChange === 'function') {
      CS.onRouteChange(function () { while (shells.length) dismiss(shells[shells.length - 1]); });
    }
  } catch (eWire) {}

  /**
   * 사이트 슬롯 삭제 확인창 복제 — 제목 + 설명 2줄, [취소][확인] 순.
   * @param {string} question 예: "'물리접수' 샘플이 이미 있어요. 덮어쓸까요?"
   * @param {string} okLabel 예: '덮어쓰기' / '삭제하기'
   * @param {string=} sub 설명 줄 예: '삭제하면 복구할 수 없습니다.'
   * @returns {Promise<boolean>}
   */
  function confirmDialog(question, okLabel, sub) {
    return new Promise(function (resolve) {
      var sh = openShell('confirm',
        '<p class="q">' + esc(question) + '</p>' +
        (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
        '<div class="acts"><button type="button" class="btn ghost" data-a="no">취소</button>' +
        '<button type="button" class="btn ok" data-a="yes">' + esc(okLabel) + '</button></div>',
        function () { resolve(false); });
      sh.root.querySelector('.acts').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        sh.close();
        resolve(b.getAttribute('data-a') === 'yes');
      });
      sh.root.querySelector('.btn.ok').focus();
    });
  }

  // Material "download" / "arrow_back" — 사이트 아이콘 세트 계열, viewBox 0 -960 960 960. 가져오기 = X 왼쪽 (스펙 §3.1, 톱니는 2026-12-10 뺌).
  var IMPORT_SVG = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg>';
  var BACK_SVG = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="m313-440 224 224-57 56-320-320 320-320 57 56-224 224h487v80H313Z"/></svg>';

  function titleHtml(text) {
    return '<span class="ttl">' + (A.pokeball ? '<img src="' + esc(A.pokeball) + '" alt="">' : '') + esc(text) + '</span>';
  }

  /**
   * 박스 — 중앙 열 `박스` 버튼(prefsEntry)의 모달 (PARTY_PRESET_PLAN §4.3). 환경설정 진입은 중앙 열 "설정"으로 옮김 (사용자 2026-12-10, 옛 헤더 톱니 제거).
   * 카드 클릭은 닫지 않음 — 호출자가 확인 후 box.close().
   * @param {{ kinds: string[], kind?: string, onPick: function(object, string, object), onImport?: function(string, object) }} opts
   * @returns {{ close: function() }}
   */
  function openBox(opts) {
    var sh = openShell('list-box',
      '<div class="hd">' + titleHtml('박스') + '<span class="hacts">' +
      (opts.onImport ? '<button type="button" class="imp-btn" aria-label="가져오기" title="가져오기">' + IMPORT_SVG + '</button>' : '') +
      '<button type="button" class="x" aria-label="닫기">' + X_SVG + '</button></span></div><div class="lib"></div>');
    sh.root.querySelector('.x').addEventListener('click', function () { dismiss(sh); });
    var imp = sh.root.querySelector('.imp-btn');
    if (imp) {
      imp.addEventListener('click', function () {
        var on = sh.root.querySelector('.tab.on');
        opts.onImport((on && on.getAttribute('data-kind')) || opts.kinds[0], sh);
      });
    }
    sh.teardown = mountList(sh.root.querySelector('.lib'), {
      kinds: opts.kinds,
      kind: opts.kind,
      selfClick: sh.selfClick,
      onPick: function (item, kind) { opts.onPick(item, kind, sh); }
    });
    return sh;
  }

  /**
   * 이름 입력 창 — 사이트 '샘플 불러오기' 창 복제 (제목 + 라벨 필드 + [취소][저장]). Enter = 저장.
   * @param {string} title '파티 저장' / '샘플 저장'
   * @param {string} label '파티 이름' / '샘플 이름'
   * @returns {Promise<string|null>} trim 한 이름, 취소면 null
   */
  function nameDialog(title, label) {
    return new Promise(function (resolve) {
      var sh = openShell('name-box',
        '<div class="hd">' + titleHtml(title) + '<button type="button" class="x" aria-label="닫기">' + X_SVG + '</button></div>' +
        '<label class="nf"><span class="nl">' + esc(label) + '</span>' +
        '<input type="text" maxlength="16" placeholder="이름을 입력해주세요" spellcheck="false" autocomplete="off"></label>' +
        '<div class="row"><button type="button" class="btn plain" data-a="no">취소</button>' +
        '<button type="button" class="btn ok" data-a="yes">저장</button></div>',
        function () { resolve(null); });
      var inp = sh.root.querySelector('input');
      function submit() {
        var v = normName(inp.value);
        if (!v) { inp.focus(); return; } // 빈 이름 = 창 유지 (§4.5)
        sh.close();
        resolve(v);
      }
      sh.root.querySelector('.x').addEventListener('click', function () { dismiss(sh); });
      sh.root.querySelector('.row').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.getAttribute('data-a') === 'yes') submit();
        else dismiss(sh);
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return; // 한글 조합 중 Enter 무시 (Review Focus 2)
        e.preventDefault();
        submit();
      });
      inp.focus();
    });
  }

  /**
   * 계산기·스피드 — 샘플을 공격/수비 어느 쪽에 넣을지 (확인창 틀, 설명 줄 자리에 버튼 2개).
   * 색 = 사이트 '계산' 결과창 공격측 #E9C46A / 수비측 #8FC31F.
   * @param {string} question
   * @param {{ attacker: string, defender: string }} icons 사이트 칼/방패 img src ('' 이면 글자만)
   * @returns {Promise<'attacker'|'defender'|null>}
   */
  function sideDialog(question, icons) {
    function ic(src) {
      var u = safeUrl(src);
      return u ? '<img src="' + esc(u) + '" alt="">' : '';
    }
    return new Promise(function (resolve) {
      var sh = openShell('confirm',
        '<p class="q">' + esc(question) + '</p>' +
        '<div class="sides"><button type="button" class="side atk" data-a="attacker">' + ic(icons && icons.attacker) + '공격측</button>' +
        '<button type="button" class="side def" data-a="defender">' + ic(icons && icons.defender) + '수비측</button></div>' +
        '<div class="acts"><button type="button" class="btn ghost" data-a="no">취소</button></div>',
        function () { resolve(null); });
      sh.root.querySelector('.box').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        var a = b.getAttribute('data-a');
        sh.close();
        resolve(a === 'attacker' || a === 'defender' ? a : null);
      });
      sh.root.querySelector('.side.atk').focus();
    });
  }

  /**
   * Showdown 가져오기 창 (F2, 스펙 docs/superpowers/specs/2026-11-20-showdown-import-design.md §3.2·§3.3) —
   * 입력 화면 ↔ 확인 화면을 같은 창 안에서 교체. 박스를 닫고 뜸 — 닫힌 뒤 박스 다시 열기는 호출자 (sampleParty).
   * @param {{ kind: string, prepare: function(string, string): Promise<{error?: string, entries?: Array, fails?: Array, skipped?: Array}> }} opts
   *   prepare(kind, text) — error = 입력 화면 오류 줄 문구 그대로, reject(Error(code)) = alert(mapErr(code))
   * @returns {Promise<string|null>} 저장한 종류 ('sample'|'party'), 닫으면 null
   */
  function openImport(opts) {
    return new Promise(function (resolve) {
      var kind = opts.kind === 'party' ? 'party' : 'sample';
      var text = '';
      var sh = openShell('import-box',
        '<div class="hd">' + titleHtml('가져오기') + '<button type="button" class="x" aria-label="닫기">' + X_SVG + '</button></div>' +
        '<div class="imp"></div>', function () { resolve(null); });
      var body = sh.root.querySelector('.imp');
      sh.root.querySelector('.x').addEventListener('click', function () { dismiss(sh); });
      wireScrollbar(body, null); // 확인 화면 미리보기 목록 (.list 를 그때그때 찾음)

      function input(errMsg) {
        body.innerHTML = '<div class="count">' + headHtml(['sample', 'party'], kind) + '</div>' +
          '<textarea maxlength="' + g.nuoShowdownImport.MAX_CHARS + '" spellcheck="false" placeholder="Showdown 형식 텍스트를 붙여넣어 주세요" aria-label="Showdown 형식 텍스트"></textarea>' +
          '<p class="err" role="alert">' + esc(errMsg || '') + '</p>' +
          '<button type="button" class="wide ok go"></button>';
        var ta = body.querySelector('textarea');
        var go = body.querySelector('.go');
        var err = body.querySelector('.err');
        var busy = false;
        ta.value = text;
        function sync() {
          go.textContent = KINDS[kind].noun + ' 가져오기';
          go.disabled = busy || !ta.value.trim();
        }
        ta.addEventListener('input', function () { text = ta.value; err.textContent = ''; sync(); });
        body.querySelector('.count').addEventListener('click', function (e) {
          var t = e.target.closest('.tab');
          // 준비 중 탭 전환 금지 — prepare 는 누른 때 종류로 검사하는데 확인 화면은 바뀐 종류로 저장함 (코드 리뷰 2026-11-20)
          if (!t || busy) return;
          kind = t.getAttribute('data-kind');
          body.querySelectorAll('.tab').forEach(function (b) {
            var on = b === t;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', String(on));
          });
          err.textContent = '';
          sync();
        });
        go.addEventListener('click', function () {
          busy = true;
          sync();
          opts.prepare(kind, text).then(function (r) {
            busy = false;
            if (sh.closed) return;
            if (r.error) { err.textContent = r.error; sync(); return; }
            confirmView(r);
          }, function (e2) {
            busy = false;
            if (sh.closed) return;
            sync();
            window.alert(mapErr(e2 && e2.message));
          });
        });
        sync();
        ta.focus();
      }

      function confirmView(r) {
        var party = kind === 'party';
        // 못 찾은 종도 같은 '변환 실패' 한 줄 — 칸 이름 자리에 '포켓몬' (사용자 2026-11-20). 길면 줄바꿈해 다 보임.
        var fails = r.skipped.map(function (s) { return '포켓몬 \'' + s + '\''; }).concat(r.fails);
        var note = fails.length ? '변환 실패: ' + fails.join(', ') : '';
        var item = null;
        if (party) {
          var slots = padSix(r.entries);
          item = { id: 'preview', name: '', slots: slots, arts: slots.map(function (s, i) { return s ? r.entries[i].art : ''; }) };
        }
        body.innerHTML = '<div class="count"><p class="q2" id="imp-q">' + (party ? '이 파티를 박스에 저장할까요?' : '이 샘플 ' + r.entries.length + '개를 박스에 저장할까요?') + '</p></div>' +
          (note ? '<p class="warn" id="imp-warn">' + esc(note) + '</p>' : '') +
          (party ? '<label class="nf"><span class="nl">파티 이름</span><input type="text" maxlength="16" placeholder="이름을 입력해주세요" spellcheck="false" autocomplete="off"></label>' : '') +
          '<div class="shell"><div class="list">' +
          (party ? renderOne(renderPartyCard, item) : r.entries.map(function (e, i) { return renderOne(renderCard, { id: 'p' + i, name: e.name, slot: e.slot, art: e.art }); }).join('')) +
          '</div><div class="sb"><div class="thumb"></div></div></div>' +
          '<div class="pair"><button type="button" class="wide back">' + BACK_SVG + '수정</button><button type="button" class="wide ok save">저장하기</button></div>';
        // 미리보기 카드 = 그림만 (클릭·포커스 없음)
        body.querySelectorAll('.card').forEach(function (c) { c.removeAttribute('tabindex'); c.removeAttribute('role'); });
        var save = body.querySelector('.save');
        var nameIn = body.querySelector('.nf input');
        var headNm = body.querySelector('.head .nm');
        var busy = false;
        function sync() { save.disabled = busy || (!!nameIn && !normName(nameIn.value)); }
        if (nameIn) {
          nameIn.addEventListener('input', function () {
            if (headNm) headNm.textContent = nameIn.value; // 카드 머리 = 저장될 이름
            sync();
          });
          nameIn.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return; // 한글 조합 중 Enter 무시
            e.preventDefault();
            if (!save.disabled) sh.selfClick(save); // save.click() = 합성 클릭이라 trustedOnly 가 막음 (코드 리뷰 2026-11-20)
          });
        }
        body.querySelector('.back').addEventListener('click', function () { input(''); });
        save.addEventListener('click', function () {
          busy = true;
          sync();
          var job = party ? saveParty(normName(nameIn.value), item) : saveSamples(r.entries);
          job.then(function (ok) {
            busy = false;
            if (!ok) { sync(); return; }
            sh.close();
            resolve(kind);
          }, function (e3) {
            busy = false;
            sync();
            window.alert(mapErr(e3 && e3.message));
          });
        });
        sync();
        // 포커스가 바로 버튼·이름칸으로 가므로 화면 낭독기가 질문·실패 줄을 읽게 연결 (디자인 리뷰 2026-11-20)
        (nameIn || save).setAttribute('aria-describedby', note ? 'imp-q imp-warn' : 'imp-q');
        (nameIn || save).focus();
      }

      input('');
    });
  }

  function padSix(entries) {
    var out = entries.slice(0, 6).map(function (e) { return e.slot; });
    while (out.length < 6) out.push(null);
    return out;
  }

  /** 저장 직전 다시 읽어 자리 확인 — 창이 열린 사이 다른 탭에서 저장했을 수 있음. @returns {Promise<boolean>} */
  function saveSamples(entries) {
    return samples.readAll().then(function (items) {
      // 이미 있는 이름 = 덮어쓰기라 자리 안 늘어남 — 중간 실패 뒤 다시 저장할 때 앞서 저장된 것을 두 번 세지 않게 (코드 리뷰 2026-11-20)
      var added = entries.filter(function (e) { return !findByName(items, e.name); }).length;
      if (items.length + added > LIMIT) { window.alert(mapErr('sample_limit')); return false; }
      // 붙여넣은 순서 = 목록 위→아래. withSaved 는 맨 앞에 넣으므로 거꾸로 저장.
      // 차례로 — makeStore 에 잠금이 없어 병렬 저장이면 서로 덮어써 유실.
      var chain = Promise.resolve();
      entries.slice().reverse().forEach(function (e) {
        chain = chain.then(function () { return saveEntry(e.slot, e.art); });
      });
      return chain.then(function () { return true; });
    });
  }

  function saveParty(name, item) {
    return parties.readAll().then(function (items) {
      if (!canAdd(items, name, PARTY_LIMIT)) { window.alert(mapErr('party_limit')); return false; }
      var go = findByName(items, name)
        ? confirmDialog('\'' + name + '\' 파티가 이미 있어요. 덮어쓸까요?', '덮어쓰기', '기존 파티 내용은 복구할 수 없습니다.')
        : Promise.resolve(true);
      return go.then(function (yes) {
        if (!yes) return false;
        return savePartyEntry(name, item.slots, item.arts).then(function () { return true; });
      });
    });
  }

  g.nuoSampleLibrary = {
    LIMIT: LIMIT,
    PARTY_LIMIT: PARTY_LIMIT,
    normName: normName,
    findByName: findByName,
    canAdd: canAdd,
    isLoadable: isLoadable,
    isPartyLoadable: isPartyLoadable,
    readAll: samples.readAll,
    saveEntry: saveEntry,
    readParties: parties.readAll,
    savePartyEntry: savePartyEntry,
    renderCard: renderCard,
    renderPartyCard: renderPartyCard,
    mountList: mountList,
    confirmDialog: function (q, ok, sub) { return confirmDialog(q, ok, sub); },
    openBox: function (o) { return openBox(o); },
    nameDialog: function (t, l) { return nameDialog(t, l); },
    sideDialog: function (q, i) { return sideDialog(q, i); },
    openImport: function (o) { return openImport(o); },
    shell: { open: openShell, title: titleHtml, X_SVG: X_SVG },
    _pure: {
      normName: normName, findByName: findByName, withSaved: withSaved, withoutId: withoutId,
      isLoadable: isLoadable, isPartyLoadable: isPartyLoadable, spColor: spColor, natureDot: natureDot, typeBg: typeBg,
      esc: esc, renderCard: renderCard, renderPartyCard: renderPartyCard, spColumns: spColumns,
      renderList: renderList, canAdd: canAdd, LIMIT: LIMIT, headHtml: headHtml, KINDS: KINDS, padSix: padSix
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
