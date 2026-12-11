(function () {
  'use strict';

  // iframe embed 모드 (?embed=1): body.embed 클래스 부여 + 콘텐츠 높이를 부모 프레임에 전달
  if (location.search.indexOf('embed=1') >= 0) {
    document.body.classList.add('embed');
    function sendEmbedHeight() {
      // 머리/발 고정으로 body 높이 = iframe 높이라 body.scrollHeight 를 보내면 순환 (커지기만 하고 안 줄어듦).
      // 내용의 자연 높이 = 머리 + 본문 scrollHeight + 발 (offsetHeight 는 테두리 포함).
      var head = document.querySelector('.popup-head');
      var main = document.getElementById('panelSettings');
      var foot = document.querySelector('.popup-foot');
      // main 은 flex:1 이라 내용이 iframe 보다 짧으면 늘어나 scrollHeight == clientHeight (= 현재 iframe 높이) 가 됨 → 모달이 안 줄고 재보고마다 +2px 래칫.
      // 그래서 재는 순간에만 늘어남을 막고(flex:none) 자연 높이를 읽은 뒤 복원.
      var prevFlex = main ? main.style.flex : '';
      if (main) main.style.flex = 'none';
      var h = (head ? head.offsetHeight : 0) + (main ? main.scrollHeight : 0) + (foot ? foot.offsetHeight : 0);
      if (main) main.style.flex = prevFlex;
      if (h > 0) {
        window.parent.postMessage({
          source: 'nuo-popup-embed',
          type: 'NUO_POPUP_EMBED_HEIGHT',
          height: h
        }, '*');
      }
    }
    // 웹폰트 적용 뒤 높이 — 부모 모달이 이 메시지를 받고 나서 등장하므로 글꼴 교체 번쩍임이 안 보임.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(sendEmbedHeight);
    } else if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', sendEmbedHeight);
    } else {
      sendEmbedHeight();
    }
  }

  var LK = {
    tbInlineEnabled: 'nuo_fmt_tbInlineEnabled',
    tbInlineTipEnabled: 'nuo_fmt_tbInlineTipEnabled', // 카드 말풍선 (teamBuilderInlineAnnot 도 같은 키, 기본 켜짐)
    simpleSpeedCalcEnabled: 'nuo_fmt_simpleSpeedCalcEnabled',
    updateNoticeEnabled: 'nuo_fmt_updateNoticeEnabled',
  };

  /** 샘플 복사 옵션 — teamBuilderFill.readFormatOptions 와 같은 키·기본값 (전부 기본 off). */
  var FMT = [
    { id: 'optUrls', key: 'nuo_fmt_includeUrls', def: false }, // 기본 꺼짐 — 박스가 생겨 공유 URL 이 꼭 필요하지 않음 (사용자 2026-12-11)
    { id: 'optReal', key: 'nuo_fmt_includeRealStats', def: false },
    { id: 'optPow', key: 'nuo_fmt_includeMovePowers', def: false },
    { id: 'optBulk', key: 'nuo_fmt_includeBulkStats', def: false },
    { id: 'optSd', key: 'nuo_fmt_showdownPaste', def: false }
  ];
  var FMT_KEYS = FMT.map(function (f) { return f.key; });

  var tbInlineEnabledEl = document.getElementById('tbInlineEnabled');
  var tbInlineTipEnabledEl = document.getElementById('tbInlineTipEnabled');
  var simpleSpeedCalcEnabledEl = document.getElementById('simpleSpeedCalcEnabled');
  var updateNoticeEnabledEl = document.getElementById('updateNoticeEnabled');

  // 헤더 우상단의 버전 표시. manifest 의 version 을 단일 진실로 삼고
  // 동적으로 주입한다 — 매니페스트 한 곳만 갱신하면 팝업도 따라옴.
  var popupVersionEl = document.getElementById('popupVersion');
  if (popupVersionEl) {
    try {
      var mf = chrome.runtime.getManifest();
      var ver = mf && mf.version ? String(mf.version) : '';
      if (ver) {
        popupVersionEl.textContent = 'v' + ver;
        // 접근 이름 = 보이는 글자로 시작 (음성 조작 "v2.1.0 클릭" — WCAG 2.5.3, 2026-12-10 디자인 리뷰)
        popupVersionEl.setAttribute('aria-label', 'v' + ver + ' 변경 내역 (새 탭)');
      } else {
        popupVersionEl.style.display = 'none';
      }
    } catch (e) {
      popupVersionEl.style.display = 'none';
    }
  }

  // 발 "사용법" = 첫 방문 사용법 창과 같은 README 절 (주소는 themePalette 한 곳)
  var guideEl = document.getElementById('popupGuide');
  if (guideEl && globalThis.nuoThemePalette && globalThis.nuoThemePalette.GUIDE_URL) {
    guideEl.href = globalThis.nuoThemePalette.GUIDE_URL;
  }

  /** 위 스위치(파티 결정력 및 내구력)가 꺼지면 말풍선 하위 칸 잠금 (applyShowdownLock 과 같은 방식). */
  function applyTipLock() {
    if (!tbInlineTipEnabledEl || !tbInlineEnabledEl) return;
    var off = !tbInlineEnabledEl.checked;
    tbInlineTipEnabledEl.disabled = off;
    tbInlineTipEnabledEl.parentElement.classList.toggle('is-muted', off);
  }

  function applyExtensionPrefsFromLocal(got) {
    if (chrome.runtime.lastError) {
      if (tbInlineEnabledEl) tbInlineEnabledEl.checked = true;
      if (tbInlineTipEnabledEl) tbInlineTipEnabledEl.checked = true;
      applyTipLock();
      if (simpleSpeedCalcEnabledEl) simpleSpeedCalcEnabledEl.checked = true;
      if (updateNoticeEnabledEl) updateNoticeEnabledEl.checked = true;
      return;
    }
    if (tbInlineEnabledEl) {
      tbInlineEnabledEl.checked = got[LK.tbInlineEnabled] !== false;
    }
    if (tbInlineTipEnabledEl) {
      tbInlineTipEnabledEl.checked = got[LK.tbInlineTipEnabled] !== false;
    }
    applyTipLock();
    if (simpleSpeedCalcEnabledEl) {
      simpleSpeedCalcEnabledEl.checked = got[LK.simpleSpeedCalcEnabled] !== false;
    }
    if (updateNoticeEnabledEl) {
      updateNoticeEnabledEl.checked = got[LK.updateNoticeEnabled] !== false;
    }
  }

  /** Showdown 켜지면 나머지 4개 잠금 (옛 FAB applyShowdownLockUi 와 동일 규칙). */
  function applyShowdownLock() {
    var sd = document.getElementById('optSd');
    var on = !!(sd && sd.checked);
    FMT.forEach(function (f) {
      if (f.id === 'optSd') return;
      var el = document.getElementById(f.id);
      if (!el) return;
      el.disabled = on;
      el.parentElement.classList.toggle('is-muted', on);
    });
  }

  function applyFormatOptions(got) {
    var err = !!chrome.runtime.lastError;
    FMT.forEach(function (f) {
      var el = document.getElementById(f.id);
      if (!el) return;
      var v = err ? undefined : got[f.key];
      el.checked = f.def ? v !== false : !!v;
    });
    applyShowdownLock();
  }

  var EXTENSION_PREF_KEYS = [
    LK.tbInlineEnabled,
    LK.tbInlineTipEnabled,
    LK.simpleSpeedCalcEnabled,
    LK.updateNoticeEnabled,
  ];

  chrome.storage.local.get(EXTENSION_PREF_KEYS, applyExtensionPrefsFromLocal);
  chrome.storage.local.get(FMT_KEYS, applyFormatOptions);

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local') return;
    if (FMT_KEYS.some(function (k) { return Object.prototype.hasOwnProperty.call(changes, k); })) {
      chrome.storage.local.get(FMT_KEYS, applyFormatOptions);
    }
    var hit =
      Object.prototype.hasOwnProperty.call(changes, LK.tbInlineEnabled) ||
      Object.prototype.hasOwnProperty.call(changes, LK.tbInlineTipEnabled) ||
      Object.prototype.hasOwnProperty.call(changes, LK.simpleSpeedCalcEnabled) ||
      Object.prototype.hasOwnProperty.call(changes, LK.updateNoticeEnabled);
    if (!hit) return;
    chrome.storage.local.get(EXTENSION_PREF_KEYS, applyExtensionPrefsFromLocal);
  });

  FMT.forEach(function (f) {
    var el = document.getElementById(f.id);
    if (!el) return;
    el.addEventListener('change', function () {
      var o = {};
      o[f.key] = !!el.checked;
      chrome.storage.local.set(o);
      applyShowdownLock();
    });
  });

  if (tbInlineEnabledEl) {
    tbInlineEnabledEl.addEventListener('change', function () {
      chrome.storage.local.set({ [LK.tbInlineEnabled]: !!tbInlineEnabledEl.checked });
      applyTipLock();
    });
  }

  if (tbInlineTipEnabledEl) {
    tbInlineTipEnabledEl.addEventListener('change', function () {
      chrome.storage.local.set({ [LK.tbInlineTipEnabled]: !!tbInlineTipEnabledEl.checked });
    });
  }

  if (simpleSpeedCalcEnabledEl) {
    simpleSpeedCalcEnabledEl.addEventListener('change', function () {
      chrome.storage.local.set({
        [LK.simpleSpeedCalcEnabled]: !!simpleSpeedCalcEnabledEl.checked,
      });
    });
  }

  if (updateNoticeEnabledEl) {
    updateNoticeEnabledEl.addEventListener('change', function () {
      chrome.storage.local.set({ [LK.updateNoticeEnabled]: !!updateNoticeEnabledEl.checked });
    });
  }
})();
