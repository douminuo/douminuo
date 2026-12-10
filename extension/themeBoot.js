/**
 * 테마 부트 — document_start (스펙 §6.2). <html data-nuo-theme="dark"> 속성 하나로 다크를 켬.
 * 다크 CSS(정적 themeDark.css·재매핑·우리 토큰)는 전부 이 속성 아래라 라이트에선 아무것도 안 바뀜.
 *
 * 순서: ① 사이트 localStorage 사본을 동기로 읽어 첫 페인트 전 적용 (chrome.storage 는 비동기라 흰 번쩍임)
 *       ② chrome.storage.local 진짜 값으로 교정·사본 갱신 ③ storage.onChanged·OS 다크 전환 구독.
 * 사본은 다크·시스템일 때만 둠 — 라이트(기본) 사용자는 사이트 저장소에 우리 키가 안 생김 (PRIVACY 한 줄).
 * 일부러 안 하는 것 (2026-12-09 사용자): 사이트 이미지 저장(html2canvas) 을 라이트로 강제하지 않음 — 보이는 그대로 다크로 저장, 문의 오면 봄.
 * 관리자 화면(/admin_jiu/*)도 CSS 는 걸리지만 검증 대상 아님.
 */
(function (g) {
  'use strict';

  var P = g.nuoThemePalette;
  if (!P) return;

  var KEY = P.STORAGE_KEY;
  var ASKED = P.ASKED_KEY;
  var root = document.documentElement;
  var mq = g.matchMedia ? g.matchMedia('(prefers-color-scheme: dark)') : null;
  var pref = 'light';
  var previewPref = null; // 첫 방문 모달 미리보기 (저장 안 함)
  var listeners = [];

  function valid(v) { return v === 'light' || v === 'dark' || v === 'system'; }

  function alive() {
    try { return !!(chrome && chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
  }

  function isDark() {
    return P.resolveTheme(previewPref || pref, !!(mq && mq.matches)) === 'dark';
  }

  function apply() {
    var dark = isDark();
    P.setDarkAttr(root, dark);
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](dark); } catch (e) {}
    }
  }

  function writeCopy(v) {
    try {
      if (v === 'light') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, v);
    } catch (e) {}
  }

  function setLocal(v) {
    pref = valid(v) ? v : 'light';
    writeCopy(pref);
    apply();
  }

  // ① 동기 사본
  try {
    var copy = localStorage.getItem(KEY);
    if (valid(copy)) pref = copy;
  } catch (eCopy) {}
  apply();

  // ② 진짜 값
  if (alive()) {
    chrome.storage.local.get([KEY], function (got) {
      if (chrome.runtime.lastError) return; // 실패 = 사본(또는 라이트) 그대로
      var v = valid(got[KEY]) ? got[KEY] : 'light';
      if (v !== pref) setLocal(v);
      else writeCopy(v);
    });
    // ③ 다른 탭·팝업 변경
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local' || !changes[KEY] || !alive()) return;
      setLocal(changes[KEY].newValue);
    });
  }
  if (mq) {
    var onOs = function () { if ((previewPref || pref) === 'system') apply(); };
    if (mq.addEventListener) mq.addEventListener('change', onOs);
    else if (mq.addListener) mq.addListener(onOs);
  }

  g.nuoTheme = {
    getPref: function () { return pref; },
    isDark: isDark,
    /** 저장 + 적용. 고른 것이니 첫 방문 질문도 끝 (Q16). */
    setPref: function (v) {
      previewPref = null;
      setLocal(v);
      if (!alive()) return;
      var o = {};
      o[KEY] = pref;
      o[ASKED] = true;
      chrome.storage.local.set(o, function () { void chrome.runtime.lastError; });
    },
    /** 저장 없이 적용만 (null = 미리보기 끝, 저장값으로). */
    preview: function (v) {
      previewPref = valid(v) ? v : null;
      apply();
    },
    onApplied: function (cb) { if (typeof cb === 'function') listeners.push(cb); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
