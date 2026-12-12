/**
 * smartnuo.com 계산기·스피드 자동 입력 — 좌/우 패널 "내 파티" 줄 (REDESIGN §4.1 A).
 *
 *  - 프로필 헤더 아래 섹션으로 삽입 (calcFillShared.keepInjected). 누른 패널 = 적용 측
 *    (좌 = 공격, 우 = 수비) — 옛 FAB 의 공격/수비 모드 토글은 폐지.
 *  - 칩 1~6 클릭 → SW GET_CALC_PAYLOADS_FROM_SLOT 로 한쪽 페이로드 변환 → applyPayload (칸 선택은 bridge).
 *  - 슬롯 데이터: 콘텐츠 스크립트 isolated world 의 hot snapshot → chrome.storage.local
 *    영속 캐시 순서로 read. **bridge 호출 안 함**(T-1) — 계산기 라우트로 이동하면 팀빌더
 *    Vue store 가 unmount 되었을 가능성이 높아 빈 결과로 hot/캐시 를 덮어쓸 위험 회피.
 *    둘 다 비어 있으면 칩 대신 안내 문구.
 *
 * 브리지(MAIN bridge calcFillBridge.js) 주입은 background.js 의 INJECT_CALC_BRIDGE 로 그대로.
 */
(function () {
  'use strict';

  var CS = globalThis.nuoCsCommon || {};
  var TBS = globalThis.nuoTeamBuilderShared || {};

  // SPEED_FILL Phase 2: 표시 게이트는 'calc' OR 'calc-speed' 합집합 — nuoCsCommon.isCalcOrSpeedRoute().
  // SW/bridge 에 넘기는 page 는 송신 직전 currentPage() 로만 평가(SPA 전환 후 stale 방지).
  var isCalcOrSpeedRoute = CS.isCalcOrSpeedRoute || function () { return false; };
  var isCalcSpeedRoute = CS.isCalcSpeedRoute || function () { return false; };

  /** @returns {'calc'|'speed'} */
  function currentPage() {
    if (isCalcSpeedRoute()) return 'speed';
    return 'calc';
  }

  function mapErr(code) {
    return typeof globalThis.mapCalcFillError === 'function'
      ? globalThis.mapCalcFillError(code)
      : String(code || '');
  }

  function injectBridgeFromBackground() {
    return CS.requestBridgeInject('INJECT_CALC_BRIDGE', 'bridge_inject_failed');
  }

  /** 브리지 주입 직후 Vue가 아직 안 붙은 프레임이면 실패할 수 있어 한 틱 양보. */
  function waitForPageFrame() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          setTimeout(resolve, 90);
        });
      });
    });
  }

  /**
   * 계산기 페이지의 MAIN-world bridge 에 한쪽 페이로드 전송 (어느 칸에 넣을지는 bridge 가 정함).
   */
  function applyPayload(side, payload, moveOnly, force) {
    var requestId = String(Date.now()) + '-' + Math.random().toString(16).slice(2);

    return injectBridgeFromBackground()
      .then(waitForPageFrame)
      .then(function () {
        return new Promise(function (resolve, reject) {
          var settled = false;
          var to = setTimeout(function () {
            if (settled) return;
            settled = true;
            window.removeEventListener('message', onMsg);
            reject(new Error('calc_apply_timeout'));
          }, 45000);

          function onMsg(ev) {
            if (ev.source !== window) return; // 다른 출처 iframe 차단 (보안 감사 2026-12-12)
            var d = ev.data;
            if (!d || d.source !== 'nuo-calc-page' || d.type !== 'NUO_CALC_RESULT') return;
            if (String(d.requestId) !== requestId) return;
            if (settled) return;
            settled = true;
            clearTimeout(to);
            window.removeEventListener('message', onMsg);
            if (d.ok) {
              resolve({ ok: true });
            } else {
              reject(new Error(d.error || 'apply_failed'));
            }
          }
          window.addEventListener('message', onMsg);
          window.postMessage(
            {
              source: 'nuo-calc-ext',
              type: 'NUO_APPLY_CALC_V33',
              requestId: requestId,
              side: side,
              payload: payload,
              page: currentPage(),
              moveOnly: !!moveOnly,
              force: !!force,
            },
            '*'
          );
        });
      });
  }

  /** 슬롯 객체 한 개 → 한쪽 페이로드 (SW 메시지). bridge 와 무관. moveIndex = F1 기술 칩 칸 (선택). */
  function getCalcPayloadsFromSlot(slot, side, moveIndex) {
    return new Promise(function (resolve, reject) {
      chrome.runtime.sendMessage(
        {
          type: 'GET_CALC_PAYLOADS_FROM_SLOT',
          slot: slot,
          side: side === 'defender' ? 'defender' : 'attacker',
          page: currentPage(),
          moveIndex: moveIndex,
        },
        function (bg) {
          if (chrome.runtime.lastError) {
            reject(new Error(mapErr('')));
            return;
          }
          if (!bg || !bg.ok) {
            reject(new Error(mapErr(bg && bg.error) || '페이로드를 만들지 못했습니다.'));
            return;
          }
          resolve(bg.payload);
        }
      );
    });
  }

  /**
   * 슬롯 직접 입력 — 한 슬롯을 한쪽(공/수) 패널에 적용.
   * @param {object} slot
   * @param {'attacker'|'defender'} side
   * @param {number=} moveIndex 공격측 기술 칸 0~3 (F1 칩) — 주면 bridge moveOnly: 기술 + 그 분류의 능력치·개체값·성격 칸만 슬롯 값,
   *   나머지는 사용자가 계산기에서 바꾼 값 유지 (사용자 2026-12-12 B안, 이유 = calcFillBridge.applySideFromPayload 주석).
   */
  function orchestrateCalcFillFromSlot(slot, side, moveIndex) {
    if (!slot || typeof slot !== 'object') {
      return Promise.reject(new Error(mapErr('empty_slot')));
    }
    var role = side === 'defender' ? 'defender' : 'attacker';
    var chip = typeof moveIndex === 'number';
    var gen = memoGen;
    return getCalcPayloadsFromSlot(slot, role, moveIndex).then(function (pl) {
      if (!pl) throw new Error(mapErr('no_valid_payload'));
      return applyPayload(role, pl, chip).then(function (r) {
        // F3 결과 한 줄의 성격 이름 — 사이트 칸엔 배율만 있어 넣은 슬롯의 성격을 기억 (탭 메모리만).
        // shortcut: 킬가르도 공격측은 bridge 가 블레이드폼으로 바꿔 넣어 종이 안 맞음 → 추정 표기로 떨어짐. 문제 되면 bridge 가 넣은 종 이름을 돌려받기.
        natureMemo[role] = { speciesKo: pl.speciesKo, natureKo: globalThis.nuoSlotRead.nature(slot), mul: pl.nature };
        // 칩 클릭 = 같은 슬롯, 이름 안 바뀜 → 기억 그대로 (도중에 사용자가 종을 바꿨으면 그 종에 칩이 붙지 않게).
        if (currentPage() !== 'calc' || chip) return r;
        // F1 칩 기억: 이름은 페이로드 대신 화면 값 — bridge 가 종을 바꿔 넣을 수 있음 (킬가르도 블레이드폼 remap). watcher 가 그릴 때까지 한 틱.
        return waitForPageFrame().then(function () {
          // 채우는 도중 교체·초기화를 눌렀으면 이 이름이 어느 쪽 것인지 모름 → 기억하지 않음 (다시 채우면 뜸).
          if (gen !== memoGen) return r;
          filledMemo[role] = { slot: slot, shownName: calcNameValue(role) };
          fireFilledChange();
          return r;
        });
      });
    });
  }

  /* ===== F1 기술 칩 — 양쪽에 마지막으로 자동입력한 슬롯 기억 (calcMoveChips.js 가 씀, 탭 메모리만) ===== */

  var filledMemo = { attacker: null, defender: null };
  var memoGen = 0; // 교체·초기화마다 +1 — 진행 중인 자동입력이 낡은 쪽에 기억을 쓰지 않게
  var filledListeners = [];

  function fireFilledChange() {
    filledListeners.forEach(function (cb) {
      try { cb(); } catch (e) {}
    });
  }

  /* ===== 수비측 내구 칸 따라가기 (사용자 2026-12-12) =====
   * 사이트 수비 노력치·성격은 칸 하나라, 공격 기술이 물리↔특수로 바뀌어도 처음 넣은 방어(또는 특방) 값이 반대 내구에 그대로 쓰임
   * (실측 2026-12-12). 우리가 채운 수비측이면 수비 칸 분류(B/D — bridge 읽기, 사이코쇼크류 포함)가 바뀔 때 bridge moveOnly 로
   * 그 분류의 SP·개체값·성격만 다시 넣음 (같은 분류 안에서 손댄 SP 유지).
   * 기술명 글자로 감지하지 않는 이유: 타이핑 중에 글자가 이미 최종 이름이 되고, 목록에서 고를 때는 글자가 그대로라 놓침 (실측 2026-12-12). */
  var lastDefCat = null;
  var defBusy = false;
  var watchBusy = false;

  /** @param {boolean} force 칸이 같아도 씀 (교체 뒤 — 새 수비 칸엔 옛 공격측 SP 가 들어 있음) */
  function refillDefender(force) {
    var m = filledMemo.defender;
    if (!m || calcNameValue('defender') !== m.shownName) return true; // 손으로 다른 종을 골랐으면 안 건드림
    if (defBusy) return false;
    defBusy = true;
    var done = function () { defBusy = false; };
    // 조용한 실패 — 사용자가 누른 동작이 아니라 alert 안 띄움.
    getCalcPayloadsFromSlot(m.slot, 'defender').then(function (pl) {
      return applyPayload('defender', pl, true, force);
    }).then(done, done);
    return true;
  }

  // 기억이 있을 때만 읽음 — 그땐 bridge 가 이미 들어 있어 SW 주입 없이 페이지 안 메시지만 (300ms).
  function watchDefenderCat() {
    if (!filledMemo.defender || currentPage() !== 'calc') { lastDefCat = null; return; }
    if (watchBusy) return;
    watchBusy = true;
    readCalcSides(true).then(function (r) {
      watchBusy = false;
      var cat = r.defender && r.defender.cat;
      // 다시 채우기가 진행 중이라 못 보냈으면 이전 값을 두어 다음 틱에 다시 시도.
      if (lastDefCat !== null && cat !== lastDefCat && !refillDefender(false)) return;
      lastDefCat = cat;
    }, function () { watchBusy = false; });
  }

  /** 계산기 공격(0)·수비(1) 패널 "포켓몬 이름" 칸 값. 못 찾으면 ''. */
  function calcNameValue(side) {
    return inputValueNear(CS.findTextLeaves(/^포켓몬 이름$/)[side === 'defender' ? 1 : 0]);
  }

  /** 사이트 라벨 글자 leaf 에서 위로 올라가며 처음 만나는 input 의 값 (calcMoveChips 도 씀). 못 찾으면 ''. */
  function inputValueNear(el) {
    while (el && el !== document.body) {
      var inp = el.querySelector('input');
      if (inp) return String(inp.value || '').trim();
      el = el.parentElement;
    }
    return '';
  }

  /**
   * 사이트 교체(공/수 맞바꾸기)·초기화 버튼 = 기억도 맞바꿈·비움. 앵커 = 버튼 글자 (MAINTENANCE §4-6).
   * shortcut: 줄 보임 = 이름 칸 비교라, 직접 다른 종으로 바꿨다가 같은 종을 다시 직접 고르면 칩이 다시 뜸 (같은 종이라 무해) —
   *   문제 되면 사이트 name 객체를 비교 (bridge 필요).
   */
  function onSiteSwapOrReset(e) {
    if (!e.isTrusted || !CS.isCalculatorRoute || !CS.isCalculatorRoute()) return;
    var btn = e.target && e.target.closest ? e.target.closest('button') : null;
    var t = btn ? String(btn.textContent || '').trim() : '';
    if (t === '교체') {
      // 한쪽이 비면 사이트가 alert 로 교체를 막음 (실측 2026-12-12 "양쪽의 포켓몬이 선택되어 있지 않습니다") — 그때는 기억도 그대로.
      if (!calcNameValue('attacker') || !calcNameValue('defender')) return;
      var a = filledMemo.attacker;
      filledMemo.attacker = filledMemo.defender;
      filledMemo.defender = a;
    } else if (t === '초기화') {
      filledMemo.attacker = null;
      filledMemo.defender = null;
    } else {
      return;
    }
    memoGen++;
    fireFilledChange();
    // 교체 = 사이트가 양쪽 객체를 맞바꿔 새 수비 칸엔 옛 공격측 SP·성격이 남음 → 사이트가 바꾼 뒤 수비 내구 칸을 슬롯 값으로.
    // shortcut: 새 공격측 칸엔 옛 수비 SP 가 남음 (칩을 누르면 고쳐짐), 문제 되면 공격측도 현재 기술로 moveOnly.
    if (t === '교체') setTimeout(function () { refillDefender(true); }, 0);
  }

  /* ===== F3 계산 결과 한 줄 복사 — 수비 패널 맨 아래 인라인 결과 첫 줄 끝 아이콘 ===== */

  var natureMemo = { attacker: null, defender: null };

  /** 사이트 계산기 칸 값 (bridge NUO_READ_CALC_V1). @param {boolean=} noInject bridge 가 이미 있을 때 (폴링) — SW 를 깨우지 않음 */
  function readCalcSides(noInject) {
    var requestId = String(Date.now()) + '-' + Math.random().toString(16).slice(2);
    return (noInject ? Promise.resolve() : injectBridgeFromBackground()).then(function () {
      return new Promise(function (resolve, reject) {
        var to = setTimeout(function () {
          window.removeEventListener('message', onMsg);
          reject(new Error('bridge_timeout'));
        }, 5000);
        function onMsg(ev) {
          var d = ev.data;
          if (ev.source !== window || !d || d.source !== 'nuo-calc-page' || d.type !== 'NUO_CALC_READ_RESULT') return;
          if (String(d.requestId) !== requestId) return;
          clearTimeout(to);
          window.removeEventListener('message', onMsg);
          if (d.ok) resolve(d);
          else reject(new Error(d.error || 'vue_calc_not_found'));
        }
        window.addEventListener('message', onMsg);
        window.postMessage({ source: 'nuo-calc-ext', type: 'NUO_READ_CALC_V1', requestId: requestId }, '*');
      });
    });
  }

  var RESULT_RE = /^\d+ ~ \d+ \(/;
  // 사이트 파티 페이지 "파티 리스트" 초록 그룹 첫 아이콘(텍스트 복사)과 같은 그림 — 페이지에 data URI 로 박혀 있음 (2026-11-18 실측, 30×30 #808080).
  var COPY_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAABDUlEQVR4AeyVMQ7CMAxFCaeAjZUbwImYmWBLssHGyI3gCGyMcIvwEwmE5KR8uwMgtYpbqc3zS1yrHY++dPy+OISwiDF6RWzATFoFpXaMBFckOKWUgiJ2YG5Y6ApXMSgxqBnCNLDQYw1kxYXFzh0bzrlQoMZJJW7kMN0WYryT0kCmbApIiPFOSgMpcpimCrEpiwEaxIai2ZCh1La6Gaih1Iai2ZD/KDV+iYmN/M3vqgW740tXkg/P1rXnlBi7nANe5p+7IrZgpmAPuIpBiTOFBGfvfVTEHsw9s7WgxTW4z72mGKulG+l9LruYmrhPI7HekRBj9ZZGCs+mY81CnEHItY30arrMM1EVM2DfOQ8AAAD//4r06ewAAAAGSURBVAMACOz9PSpUuaQAAAAASUVORK5CYII=';

  /** 인라인 결과 첫 줄 `<p>` (결과창 다이얼로그 안 같은 글자는 제외). */
  function findInlineResultLine() {
    var leaves = CS.findTextLeaves(RESULT_RE);
    for (var i = 0; i < leaves.length; i++) {
      if (leaves[i].tagName === 'P' && !leaves[i].closest('[role=dialog]')) return leaves[i];
    }
    return null;
  }

  function buildResultCopy(root, host) {
    root.innerHTML = '<style>' + (globalThis.nuoTokensCss || '') + (globalThis.nuoTeamCopyIconsCss || '') +
      '.ic.res { width: 14px; height: 14px; } .ic.res img { width: 100%; height: 100%; display: block; }</style>' +
      '<button type="button" class="ic res" aria-label="계산 결과 한 줄 복사"><img alt="" src="' + COPY_ICON + '"></button>' +
      '<span class="tip" hidden></span>';
    var btn = root.querySelector('.ic');
    var tip = root.querySelector('.tip');
    var timer = null;
    var line = host.parentNode;

    // 사이트가 결과를 다시 그리면 <p> 글자를 통째로 바꿔 host 가 빠짐 — 같은 틱에 다시 끼워 깜빡임 없음 (400ms 폴링 대신).
    var mo = new MutationObserver(function () { if (!host.isConnected) resultCopyInj.refresh(); });
    mo.observe(line, { childList: true });

    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.classList.contains('busy')) return;
      btn.classList.add('busy');
      clearTimeout(timer);
      tip.hidden = true;
      var p = findInlineResultLine();
      var dmg = [];
      for (var el = p; el && dmg.length < 3; el = el.nextElementSibling) dmg.push(el.textContent.trim());
      readCalcSides().then(function (sides) {
        var text = globalThis.nuoCalcResultLine.format(sides.attacker, sides.defender, natureMemo, dmg);
        return navigator.clipboard.writeText(text).catch(function () { throw new Error('clipboard_failed'); });
      }).then(function () {
        btn.classList.remove('busy');
        tip.textContent = '결과 복사 완료';
        tip.hidden = false;
        if (CS.placeTipAbove) CS.placeTipAbove(tip, root, btn);
        timer = setTimeout(function () { tip.hidden = true; }, 1500);
      }).catch(function (err) {
        btn.classList.remove('busy');
        window.alert(mapErr(err && err.message));
      });
    });
    return function teardown() {
      mo.disconnect();
      clearTimeout(timer);
    };
  }

  var resultCopyInj = null;

  /**
   * 슬롯 데이터 출처 (우선순위, T-1):
   *   1. hot snapshot (같은 탭 isolated world 메모리)
   *   2. chrome.storage 영속 캐시
   *   3. null (호출자가 회색 + 토스트로 처리)
   */
  function getSlotsFromHotOrCache() {
    if (typeof TBS.getHotSnapshot === 'function') {
      var hot = TBS.getHotSnapshot();
      if (hot && Array.isArray(hot.slots) && hot.slots.length > 0) {
        return Promise.resolve(hot);
      }
    }
    if (typeof TBS.getCacheSnapshot === 'function') {
      return TBS.getCacheSnapshot();
    }
    return Promise.resolve(null);
  }

  /* ===== "내 파티" 줄 (REDESIGN §4.1 A) ===== */

  var ROW_CSS = (globalThis.nuoTokensCss || '') + '\n' + (globalThis.nuoCalcPartyRowCss || '');
  var snap = { slots: null, art: [], filled: [], msg: '' };
  var renderers = [];                // 붙어 있는 줄들의 render

  function renderAll() {
    renderers.forEach(function (fn) { try { fn(); } catch (e) {} });
  }

  var snapInflight = false;
  function refreshSnapshot() {
    if (snapInflight) return;
    snapInflight = true;
    getSlotsFromHotOrCache().then(function (s) {
      snapInflight = false;
      if (s && Array.isArray(s.slots) && s.slots.length > 0) {
        // 캐시의 그림 주소도 허용 호스트만 — 2.0.1 이하 캐시에 남은 다른 호스트 (보안 감사 2026-11-14)
        snap = { slots: s.slots, art: (s.slotArt || []).map(globalThis.nuoSlotRead.imageUrl), filled: globalThis.nuoSlotRead.filledFlags(s.slots), msg: '' };
      } else {
        snap = { slots: null, art: [], filled: [], msg: '파티 페이지를 한 번 열어 주세요' };
      }
      renderAll();
    }).catch(function () {
      snapInflight = false;
      snap = { slots: null, art: [], filled: [], msg: '팀 정보를 불러오지 못했습니다.' };
      renderAll();
    });
  }

  /**
   * 좌(idx 0) / 우(idx 1) 패널 프로필 헤더(`시즌…` 줄을 품은 border-bottom 박스) 다음 형제 자리.
   * `시즌 00 싱글 00위 더블 00위` = 사이트 하드코딩 자리표시 (2026-10). 숨김 랭크 기능이 공개되면 실데이터로 바뀔 수 있어 재점검.
   */
  function findProfileHeaderSlot(idx) {
    var leaves = CS.findTextLeaves(/^시즌/);
    var el = leaves[idx];
    while (el && el !== document.body) {
      var cs = getComputedStyle(el);
      if (cs.borderBottomStyle !== 'none' && parseFloat(cs.borderBottomWidth) > 0 && el.offsetHeight >= 40) {
        return { parent: el.parentElement, before: el.nextElementSibling };
      }
      el = el.parentElement;
    }
    return null;
  }

  function buildPartyRow(root, side) {
    var chipsHtml = '';
    var i;
    for (i = 1; i <= 6; i++) {
      chipsHtml += '<button type="button" class="chip" aria-label="#' + i + ' 슬롯">' +
        '<img alt="" decoding="async" /><span class="num">' + i + '</span></button>';
    }
    root.innerHTML = '<style>' + ROW_CSS + '</style>' +
      '<div class="sec"><div class="fld"><p class="ttl">내 파티</p>' +
      '<div class="chips">' + chipsHtml + '<span class="empty" hidden></span></div></div></div>';

    var chips = [].slice.call(root.querySelectorAll('.chip'));
    var emptyEl = root.querySelector('.empty');

    // 오류 = 사이트 계산기 입력 누락 경고와 같은 네이티브 alert (2026-09-24 실측)
    function alertErr(err) {
      window.alert(mapErr(err && err.message));
    }

    function render() {
      var has = !!snap.slots;
      emptyEl.hidden = has;
      emptyEl.textContent = has ? '' : snap.msg;
      chips.forEach(function (c, k) {
        c.hidden = !has;
        var on = has && snap.filled[k] === true;
        c.disabled = !on;
        var img = c.querySelector('img');
        var art = on && snap.art[k] ? String(snap.art[k]) : '';
        if (art) {
          if (img.getAttribute('src') !== art) img.setAttribute('src', art);
        } else {
          img.removeAttribute('src');
        }
        c.classList.toggle('has-art', !!art);
      });
    }

    chips.forEach(function (c, k) {
      c.querySelector('img').addEventListener('error', function () {
        this.removeAttribute('src');
        c.classList.remove('has-art');
      });
      c.addEventListener('click', function () {
        if (c.disabled || c.classList.contains('busy')) return;
        var slot = snap.slots && snap.slots[k];
        if (!slot) { window.alert('슬롯을 읽지 못했습니다.'); return; }
        c.classList.remove('done');
        c.classList.add('busy');
        orchestrateCalcFillFromSlot(slot, side).then(function () {
          c.classList.remove('busy');
          c.classList.add('done');
          setTimeout(function () { c.classList.remove('done'); }, 1200);
        }).catch(function (err) {
          c.classList.remove('busy');
          alertErr(err);
        });
      });
    });

    renderers.push(render);
    render();
    return function teardown() {
      var ix = renderers.indexOf(render);
      if (ix >= 0) renderers.splice(ix, 1);
    };
  }

  /* ===== 박스 (PARTY_PRESET_PLAN §5.4) — 중앙 열 `박스` 버튼(prefsEntry)이 계산기·스피드에서 호출 ===== */

  /** 사이트 칼/방패 아이콘 — 해시 파일명(/_nuxt/attacker.<해시>.png)이라 패널 헤더에 떠 있는 src 를 그대로 씀. */
  function siteSideIcon(side) {
    var img = document.querySelector('img[src*="/_nuxt/' + side + '."]');
    return img ? img.src : '';
  }

  function openCalcBox() {
    var LIB = globalThis.nuoSampleLibrary;
    if (!LIB || typeof LIB.openBox !== 'function') return;
    LIB.openBox({
      kinds: ['sample'],
      onPick: function (item, kind, box) {
        LIB.sideDialog('\'' + item.name + '\' 샘플을 어디에 입력할까요?', {
          attacker: siteSideIcon('attacker'),
          defender: siteSideIcon('defender')
        }).then(function (side) {
          if (!side) return; // 취소 = 박스로 돌아감
          box.close();
          orchestrateCalcFillFromSlot(item.slot, side).catch(function (err) {
            window.alert(mapErr(err && err.message));
          });
        });
      }
    });
  }
  globalThis.nuoBoxHandlers = globalThis.nuoBoxHandlers || {};
  globalThis.nuoBoxHandlers.calc = openCalcBox;

  // F1 기술 칩 (calcMoveChips.js) 용 — 박스 경로도 같은 orchestrate 를 타서 기억이 같이 됨.
  globalThis.nuoCalcFillApi = {
    fillFromSlot: orchestrateCalcFillFromSlot,
    filled: function (side) { return filledMemo[side === 'defender' ? 'defender' : 'attacker']; },
    nameValue: calcNameValue,
    inputValueNear: inputValueNear,
    onChange: function (cb) { filledListeners.push(cb); },
  };

  function rowSpec(side, idx) {
    return {
      key: 'calc-party-' + side,
      enabled: isCalcOrSpeedRoute,
      find: function () { return findProfileHeaderSlot(idx); },
      build: function (root) {
        refreshSnapshot();
        return buildPartyRow(root, side);
      }
    };
  }

  function init() {
    if (typeof CS.keepInjected !== 'function') return;
    document.addEventListener('click', onSiteSwapOrReset, true);
    setInterval(watchDefenderCat, 300);
    CS.keepInjected(rowSpec('attacker', 0));
    CS.keepInjected(rowSpec('defender', 1));
    resultCopyInj = CS.keepInjected({
      key: 'calc-result-copy',
      enabled: CS.isCalculatorRoute,
      hostStyle: 'margin-left:6px;top:-1px',
      find: function () {
        var p = findInlineResultLine();
        return p ? { parent: p, before: null } : null;
      },
      build: buildResultCopy
    });
    if (CS.onLocalPrefChange) {
      CS.onLocalPrefChange(['nuo_fmt_teamSlotsCache'], function () {
        if (renderers.length) refreshSnapshot();
      });
    }
    if (CS.onRouteChange) {
      CS.onRouteChange(function () { if (isCalcOrSpeedRoute()) refreshSnapshot(); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
