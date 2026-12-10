/**
 * 첫 방문 테마 질문 모달 (스펙 §6.6, Q11~Q16).
 * 조건 = themePalette.shouldAskTheme (안 물었음 + 저장된 테마 없음 + PC 폭) — 새 설치·업데이트 후 첫 방문을 한 조건으로 잡음.
 * 틀 = sampleLibrary openShell (body 직계 Shadow·trustedOnly·dimEnter/dimLeave·Esc·Tab 가두기·닫을 때 포커스 복원).
 * 업데이트 토스트(updateToast.js)는 whenSettled 로 이 창이 끝난 뒤에 뜸 (Q14).
 */
(function (g) {
  'use strict';

  var P = g.nuoThemePalette;
  var CS = g.nuoCsCommon || {};
  var settled = false;
  var waiters = [];

  function settle() {
    if (settled) return;
    settled = true;
    var list = waiters;
    waiters = [];
    for (var i = 0; i < list.length; i++) {
      try { list[i](); } catch (e) {}
    }
  }

  g.nuoThemeAsk = {
    /** 모달이 안 뜨기로 정해졌거나 닫힌 뒤 cb 한 번. */
    whenSettled: function (cb) {
      if (typeof cb !== 'function') return;
      if (settled) cb();
      else waiters.push(cb);
    }
  };

  function alive() {
    try { return !!(chrome && chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
  }

  function readAsk(cb) {
    if (!alive()) { cb(false); return; }
    chrome.storage.local.get([P.STORAGE_KEY, P.ASKED_KEY], function (got) {
      if (chrome.runtime.lastError) { cb(false); return; } // 실패 = 안 물음 (조용한 실패)
      cb(P.shouldAskTheme(got, CS.isPcLayout ? CS.isPcLayout() : true));
    });
  }

  function open() {
    var LIB = g.nuoSampleLibrary; // manifest 에서 이 파일 뒤라 여는 시점에 조회
    var T = g.nuoTheme;
    if (!LIB || !LIB.shell || !T) { settle(); return; }
    var opts = [['light', '라이트(기본)'], ['dark', '다크'], ['system', '시스템']];
    var html = '<div class="hd">' + LIB.shell.title('테마를 선택하세요') +
      '<button type="button" class="x" aria-label="닫기">' + LIB.shell.X_SVG + '</button></div>' +
      '<div class="tm" role="radiogroup" aria-label="테마">';
    for (var i = 0; i < opts.length; i++) {
      html += '<label><input type="radio" name="nuoThemeAsk" value="' + opts[i][0] + '"' + (i === 0 ? ' checked' : '') +
        '><span>' + opts[i][1] + '</span></label>';
    }
    html += '</div><button type="button" class="wide ok">확인</button>' +
      '<p class="tm-note">환경설정에서 언제든 바꿀 수 있습니다</p>';

    // X·Esc·바깥 클릭 = 라이트로 되돌리고 다시 묻지 않음 (Q13). preview(null) = 저장값(조건상 미설정 = 라이트)으로 —
    // preview('light') 로 두면 미리보기가 남아 이후 팝업에서 바꾼 테마가 이 탭에 안 먹음.
    function onDismiss() {
      T.preview(null);
      if (alive()) {
        var o = {};
        o[P.ASKED_KEY] = true;
        chrome.storage.local.set(o, function () { void chrome.runtime.lastError; });
      }
      settle();
    }

    var sh = LIB.shell.open('theme-box', html, onDismiss, g.nuoThemeAskCss || '');
    var root = sh.root;
    function dismiss() {
      if (sh.closed) return;
      sh.close();
      onDismiss();
    }
    root.querySelector('.tm').addEventListener('change', function (e) {
      if (e.target && e.target.name === 'nuoThemeAsk') T.preview(e.target.value); // 확인 전 즉시 미리보기 (Q12)
    });
    root.querySelector('.x').addEventListener('click', dismiss);
    var bd = root.querySelector('.backdrop');
    bd.addEventListener('click', function (e) {
      if (e.target === bd) dismiss(); // 박스 창과 달리 바깥 클릭 = 닫기 (스펙 §6.6)
    });
    root.querySelector('.wide.ok').addEventListener('click', function () {
      if (sh.closed) return;
      var c = root.querySelector('input[name="nuoThemeAsk"]:checked');
      T.setPref(c ? c.value : 'light'); // 테마 + themeAsked 저장
      sh.close();
      settle();
    });
    // 열 때 포커스 = 선택된 선택지 (셸은 .box 에 둠). 닫을 때 원래 자리 복원은 셸이 함.
    root.querySelector('input[name="nuoThemeAsk"]:checked').focus({ preventScroll: true });
  }

  if (!P || typeof P.shouldAskTheme !== 'function') { settle(); return; }

  readAsk(function (ask) {
    if (!ask) { settle(); return; }
    // 사이트 첫 렌더가 끝난 뒤 (body 직계라 hydration 제약은 없지만 스펙 §6.6). isSiteHydrated 는 12초 폴백으로 반드시 true 가 됨.
    var t = setInterval(function () {
      if (CS.isSiteHydrated && !CS.isSiteHydrated()) return;
      clearInterval(t);
      // 기다리는 동안 팝업에서 골랐거나 창을 좁혔으면 안 물음 (Q15·Q16) — 다시 읽음
      readAsk(function (still) {
        if (!still) { settle(); return; }
        try { open(); } catch (eOpen) { settle(); } // 창이 못 떠도 토스트는 막지 않음
      });
    }, 400);
  });
})(typeof globalThis !== 'undefined' ? globalThis : self);
