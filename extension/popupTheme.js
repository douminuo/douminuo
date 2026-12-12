/**
 * 환경설정 팝업 테마 — 선택기(라이트·다크·시스템) + 팝업 자체 다크 (스펙 §6.1, Q2).
 * <head> 에서 실행: 확장 origin localStorage 사본으로 첫 페인트 전 적용 → chrome.storage 로 교정.
 * 툴바 팝업과 사이트 안 환경설정 모달(iframe) 둘 다 이 파일 하나로.
 * 키·의미 = themeBoot.js 와 같음 (themePalette STORAGE_KEY, 고르면 ASKED_KEY = true — Q16).
 */
(function (g) {
  'use strict';

  var P = g.nuoThemePalette;
  if (!P) return;
  var KEY = P.STORAGE_KEY;
  var ASKED = P.ASKED_KEY;
  var mq = g.matchMedia ? g.matchMedia('(prefers-color-scheme: dark)') : null;
  var pref = 'light';

  function valid(v) { return v === 'light' || v === 'dark' || v === 'system'; }

  function apply() {
    var root = document.documentElement;
    P.setDarkAttr(root, P.resolveTheme(pref, !!(mq && mq.matches)) === 'dark');
    var radios = document.querySelectorAll('input[name="nuoTheme"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = radios[i].value === pref;
  }

  function setLocal(v) {
    pref = valid(v) ? v : 'light';
    try { localStorage.setItem(KEY, pref); } catch (e) {}
    apply();
  }

  try {
    var copy = localStorage.getItem(KEY);
    if (valid(copy)) pref = copy;
  } catch (eCopy) {}
  apply();

  chrome.storage.local.get([KEY], function (got) {
    if (chrome.runtime.lastError) return; // 실패 = 사본(또는 라이트) 그대로 — themeBoot 와 같음
    setLocal(got[KEY]);
  });
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && changes[KEY]) setLocal(changes[KEY].newValue);
  });
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else if (mq.addListener) mq.addListener(apply);
  }

  document.addEventListener('DOMContentLoaded', function () {
    apply();
    // 세그먼트 분홍 네모 = 저장값 자리에 바로 놓고, 그다음 프레임부터 고를 때만 미끄러짐 (popup.css .seg::before)
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { document.body.classList.add('seg-ready'); });
    });
    var radios = document.querySelectorAll('input[name="nuoTheme"]');
    for (var i = 0; i < radios.length; i++) {
      radios[i].addEventListener('change', function (e) {
        if (!e.target.checked) return;
        setLocal(e.target.value);
        var o = {};
        o[KEY] = pref;
        o[ASKED] = true;
        chrome.storage.local.set(o, function () { void chrome.runtime.lastError; }); // 실패 = 조용히 (다음 열 때 저장값 기준)
      });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : self);
