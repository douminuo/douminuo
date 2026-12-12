/**
 * 중앙 버튼 열 `박스` 버튼 (옛 `도우미`, PARTY_PRESET_PLAN §5.6) + `상성` 버튼 (파티 페이지만, partyMatchup.js) + 환경설정 모달(popup.html?embed=1 iframe).
 * 박스 클릭 = 라우트별 nuoBoxHandlers.team (sampleParty.js) / .calc (calcFill.js).
 * 환경설정 진입 = 세 페이지 모두 중앙 열 맨 윗칸 "설정" (사용자 2026-12-10 — 박스 헤더 톱니는 처음 온 사람이 못 찾아 뺌):
 * 파티 = 사이트 설정 버튼이 없어 우리 "설정"을 열 맨 앞에, 계산기·스피드 = 사이트 "설정"이 여는 창 아래에 "도우미누오 설정" 칸.
 */
(function () {
  'use strict';

  var CS = globalThis.nuoCsCommon || {};
  if (typeof CS.keepInjected !== 'function') return;

  var MODAL_HOST_ID = 'nuo-fmt-prefs-modal-host';
  var X_SVG = '<svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line x1="1.5" y1="1.5" x2="10.5" y2="10.5"/><line x1="10.5" y1="1.5" x2="1.5" y2="10.5"/></svg>';
  var css = (globalThis.nuoTokensCss || '') + '\n' + (globalThis.nuoPrefsModalCss || '');
  var escHandler = null;
  var heightHandler = null;
  var LEAVE_MS = 150; // 사이트 p-dialog-leave-active 와 동일

  function onSupportedRoute() {
    var r = CS.getRoute ? CS.getRoute() : 'other';
    return r === 'calc' || r === 'calc-speed' || r === 'team';
  }

  /** 중앙 버튼 열 = 보이는 `초기화` 버튼의 부모 (파티·계산기·스피드 공통). 맨 끝에 추가. */
  function findCenterColumn() {
    var list = document.querySelectorAll('button');
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].textContent.trim() === '초기화' && list[i].offsetParent !== null) {
        return { parent: list[i].parentElement, before: null };
      }
    }
    return null;
  }

  /** 닫힘 = 사이트 Dialog leave 모션(역재생) 후 제거. 재진입 가드는 host id 가 제거 시점까지 유지. */
  function close() {
    var h = document.getElementById(MODAL_HOST_ID);
    if (h && !h.getAttribute('data-leaving')) {
      h.setAttribute('data-leaving', '1');
      var bd = h.shadowRoot && h.shadowRoot.querySelector('.backdrop');
      if (bd) {
        if (CS.dimLeave) CS.dimLeave(bd, LEAVE_MS);
        bd.classList.remove('on');
      }
      setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, LEAVE_MS);
    }
    if (escHandler) { document.removeEventListener('keydown', escHandler, true); escHandler = null; }
    if (heightHandler) { window.removeEventListener('message', heightHandler); heightHandler = null; }
  }

  function open() {
    if (document.getElementById(MODAL_HOST_ID)) return;
    if (!chrome.runtime || !chrome.runtime.id) return;
    var host = document.createElement('div');
    host.id = MODAL_HOST_ID;
    document.body.appendChild(host);
    var root = host.attachShadow({ mode: 'open' });
    root.innerHTML =
      '<style>' + css + '</style>' +
      '<div class="backdrop" role="dialog" aria-modal="true" aria-label="환경설정">' +
      '  <div class="box">' +
      '    <button type="button" class="close" aria-label="닫기">' + X_SVG + '</button>' +
      '    <iframe class="frame" title="환경설정"></iframe>' +
      '  </div>' +
      '</div>';
    var frame = root.querySelector('.frame');
    var box = root.querySelector('.box');
    var backdrop = root.querySelector('.backdrop');
    if (CS.dimEnter) CS.dimEnter(backdrop); // 다른 창(사이트 설정 창 등)에서 바로 넘어올 때 dim 이어받기
    // dim 은 바로, 박스는 iframe 이 제 높이를 알려 준 뒤 등장 — 빈 박스·높이 점프 안 보이게.
    // 메시지가 안 오면(로드 실패 등) 600ms 뒤 그냥 보임.
    function reveal() { box.classList.add('ready'); }
    var revealTimer = setTimeout(reveal, 600);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { backdrop.classList.add('on'); });
    });
    frame.src = chrome.runtime.getURL('popup.html') + '?embed=1';
    frame.addEventListener('load', function () {
      try { frame.contentWindow.focus(); } catch (eF) {}
    });
    root.querySelector('.close').addEventListener('click', close);
    root.querySelector('.backdrop').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) close();
    });
    escHandler = function (e) {
      if (e.key === 'Escape' || e.keyCode === 27) close();
    };
    document.addEventListener('keydown', escHandler, true);
    heightHandler = function (ev) {
      if (ev.source !== frame.contentWindow) return; // 우리 설정창 iframe 만 (보안 감사 2026-12-12)
      if (!ev.data || ev.data.source !== 'nuo-popup-embed' || ev.data.type !== 'NUO_POPUP_EMBED_HEIGHT') return;
      var h = Number(ev.data.height);
      // 88vh = CSS 기본값과 같은 상한 — 인라인 px 만 쓰면 낮은 창에서 박스가 화면 밖으로 나가 X 가 가려짐 (2026-12-10 리뷰)
      if (h > 0) frame.style.height = 'min(' + (h + 2) + 'px, 590px, 88vh)';
      clearTimeout(revealTimer);
      requestAnimationFrame(reveal);
    };
    window.addEventListener('message', heightHandler);
  }

  CS.keepInjected({
    key: 'prefs-entry',
    enabled: onSupportedRoute,
    find: findCenterColumn,
    build: function (root) {
      root.innerHTML = '<style>:host{all:initial;display:block}\n' + css + '</style>' +
        '<button type="button" class="entry" data-a="box" aria-label="박스, 저장한 샘플과 파티">박스</button>' +
        '<button type="button" class="entry" data-a="matchup" aria-label="상성 — 파티 방어 상성표">상성</button>';
      root.querySelector('[data-a="box"]').addEventListener('click', function () {
        var h = globalThis.nuoBoxHandlers || {};
        var fn = CS.getRoute && CS.getRoute() === 'team' ? h.team : h.calc;
        if (typeof fn === 'function') fn();
      });
      // 상성 = 파티 페이지만 (계산기·스피드엔 파티 편집 맥락 없음 — 사용자 결정 2026-11-18)
      var mBtn = root.querySelector('[data-a="matchup"]');
      function syncRoute() { mBtn.hidden = !(CS.getRoute && CS.getRoute() === 'team'); }
      syncRoute();
      var offRoute = CS.onRouteChange ? CS.onRouteChange(syncRoute) : null;
      mBtn.addEventListener('click', function () {
        if (typeof globalThis.nuoMatchupOpen === 'function') globalThis.nuoMatchupOpen();
      });
      return function () { if (typeof offRoute === 'function') offRoute(); };
    }
  });

  // 파티 열 맨 윗칸 "설정" — 박스·상성(열 끝 host)과 따로: 같은 앵커 "첫 자식 앞"에 넣는 우리 host 는 이것 하나뿐이라 순서 흔들림 없음.
  CS.keepInjected({
    key: 'prefs-settings',
    enabled: function () { return !!(CS.getRoute && CS.getRoute() === 'team'); },
    find: function () {
      var c = findCenterColumn();
      return c ? { parent: c.parent, before: c.parent.firstElementChild } : null;
    },
    build: function (root) {
      root.innerHTML = '<style>:host{all:initial;display:block}\n' + css + '</style>' +
        '<button type="button" class="entry" aria-label="설정 — 도우미누오 환경설정">설정</button>';
      root.querySelector('.entry').addEventListener('click', open);
    }
  });

  /**
   * 계산기·스피드 = 사이트 "설정" 버튼이 여는 PrimeVue 창("계산기 설정"/"스피드 설정") 아래에 "도우미누오 설정" 칸 (사용자 2026-12-10 A안·생김새 2안).
   * 사이트 구조 (2026-12-10 실측): [role=dialog] > content > div > [X button(aria-label "설정 닫기"), h2 제목, div(grid gap 8) > 챔피언스·9세대].
   * 칸 = 그 grid 의 마지막 칸. 회색 채움 = 위 외곽선 버튼("고르는" 버튼)과 구분되는 "누르면 열림" — 가운데 열 버튼과 같은 색.
   */
  var SITE_SETTINGS_TITLES = { '계산기 설정': 1, '스피드 설정': 1 };
  function findSiteSettingsGrid() {
    var hs = document.querySelectorAll('[role="dialog"] h2');
    for (var i = 0; i < hs.length; i++) {
      if (!SITE_SETTINGS_TITLES[hs[i].textContent.trim()]) continue;
      var grid = hs[i].nextElementSibling;
      if (grid && grid.querySelector('button')) return grid;
    }
    return null;
  }
  var siteInj = CS.keepInjected({
    key: 'prefs-site-settings',
    enabled: function () { return !!(CS.isCalcOrSpeedRoute && CS.isCalcOrSpeedRoute()); },
    find: function () {
      var grid = findSiteSettingsGrid();
      return grid ? { parent: grid, before: null } : null;
    },
    build: function (root, host) {
      root.innerHTML = '<style>:host{all:initial;display:block}\n' + css + '</style>' +
        '<div class="site-sep" aria-hidden="true"></div>' +
        '<button type="button" class="site-entry">도우미누오 설정</button>';
      root.querySelector('.site-entry').addEventListener('click', function () {
        // 확장 새로고침 직후(host 철거 전 ~400ms)엔 환경설정을 못 여니 사이트 창도 그대로 둠 (2026-12-10 리뷰)
        if (!chrome.runtime || !chrome.runtime.id) return;
        // 사이트 창 닫기 = 이 칸이 든 창의 X 클릭 (Esc 보다 확실 — 2026-12-10 실측, 합성 클릭에도 닫힘).
        // 문서에서 다시 찾지 않음 — 닫히는 중(150ms)인 옛 창이 먼저 잡혀 새 창이 환경설정 뒤에 남을 수 있음 (2026-12-10 리뷰)
        var dlg = host.closest('[role="dialog"]');
        var x = dlg && dlg.querySelector('button[aria-label="설정 닫기"]');
        if (x) x.click();
        open();
      });
    }
  });
  // 창은 클릭 때 body 로 teleport — 400ms 폴링을 기다리지 않고 바로 붙임
  if (document.body && typeof MutationObserver === 'function') {
    var siteRaf = 0;
    new MutationObserver(function () {
      if (siteRaf) return;
      siteRaf = requestAnimationFrame(function () { siteRaf = 0; siteInj.refresh(); });
    }).observe(document.body, { childList: true });
  }

  if (CS.onRouteChange) CS.onRouteChange(close);

  globalThis.nuoPrefsModal = { open: open, close: close };
})();
