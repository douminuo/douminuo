/**
 * 첫 방문 테마 질문 모달 (스펙 §6.6, Q11~Q16).
 * 조건 = themePalette.shouldAskTheme (안 물었음 + 저장된 테마 없음 + PC 폭) — 새 설치·업데이트 후 첫 방문을 한 조건으로 잡음.
 * 틀 = sampleLibrary openShell (body 직계 Shadow·trustedOnly·dimEnter/dimLeave·Esc·Tab 가두기·닫을 때 포커스 복원).
 * 업데이트 토스트(updateToast.js)는 whenSettled 로 이 창이 끝난 뒤에 뜸 (Q14).
 * 확인 뒤 사용법 창은 누구에게나 같은 문구로 뜸. 다른 것은 첫 창 제목뿐 — 새 설치(themePalette FIRST_RUN_KEY, background onInstalled 가 둠)
 * = "도우미누오 시작하기", 기존 사용자 = "다크 모드가 새로 생겼어요" (사용자 2026-12-10, 스펙 docs/archive/2026-12-10-popup-onboarding-redesign-design.md).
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

  /** cb(ask, firstRun) — 읽기 실패 = 안 물음·새 설치 아님 (조용한 실패) */
  function readAsk(cb) {
    if (!alive()) { cb(false, false); return; }
    chrome.storage.local.get([P.STORAGE_KEY, P.ASKED_KEY, P.FIRST_RUN_KEY], function (got) {
      if (chrome.runtime.lastError) { cb(false, false); return; }
      cb(P.shouldAskTheme(got, CS.isPcLayout ? CS.isPcLayout() : true), !!(got && got[P.FIRST_RUN_KEY]));
    });
  }

  /**
   * 사용법 창 — 첫 창을 확인으로 닫았을 때 (X 로 닫으면 다음 방문에 첫 창부터 다시). 첫 창이 한 번만 확인되므로 이 창도 한 번.
   * 어떻게 닫든 새 설치 표시를 지움 (제목 분기용 — 다음 질문이 있어도 인사 제목은 다시 안 씀). whenSettled 는 이 창이 닫힌 뒤.
   */
  function openGuide(LIB) {
    function finish() {
      try { chrome.storage.local.remove(P.FIRST_RUN_KEY, function () { void chrome.runtime.lastError; }); } catch (eR) {}
      settle();
    }
    var html = '<div class="hd">' + LIB.shell.title('준비 완료') +
      '<button type="button" class="x" aria-label="닫기">' + LIB.shell.X_SVG + '</button></div>' +
      '<p class="tm-lead">이제 도우미누오를 쓸 준비가 끝났습니다!<br>사용법을 먼저 읽어 보시겠어요?</p>' +
      '<div class="pair"><button type="button" class="wide back">괜찮습니다</button>' +
      '<button type="button" class="wide ok">사용법 보기</button></div>';
    var sh = LIB.shell.open('guide-box', html, finish, g.nuoThemeAskCss || '');
    var root = sh.root;
    function done() {
      if (sh.closed) return;
      sh.close();
      finish();
    }
    root.querySelector('.x').addEventListener('click', done);
    root.querySelector('.wide.back').addEventListener('click', done);
    root.querySelector('.wide.ok').addEventListener('click', function () {
      if (sh.closed) return;
      window.open(P.GUIDE_URL, '_blank', 'noopener');
      done();
    });
    root.querySelector('.wide.ok').focus({ preventScroll: true });
  }

  function open(firstRun) {
    var LIB = g.nuoSampleLibrary; // manifest 에서 이 파일 뒤라 여는 시점에 조회
    var T = g.nuoTheme;
    if (!LIB || !LIB.shell || !T) { settle(); return; }
    // 카드 = 미리보기 그림(.pv-<값>, styles/themeAsk.js) + 이름
    var opts = [['light', '라이트(기본)'], ['dark', '다크'], ['system', '시스템']];
    var html = '<div class="hd">' + LIB.shell.title(firstRun ? '도우미누오 시작하기' : '다크 모드가 새로 생겼어요') +
      '<button type="button" class="x" aria-label="닫기">' + LIB.shell.X_SVG + '</button></div>' +
      '<p class="tm-lead">스마트누오에서 쓸 테마를 먼저 선택해주세요</p>' +
      '<div class="tm" role="radiogroup" aria-label="테마">';
    for (var i = 0; i < opts.length; i++) {
      html += '<label class="tm-card"><input type="radio" name="nuoThemeAsk" value="' + opts[i][0] + '"' + (i === 0 ? ' checked' : '') +
        '><span class="pv pv-' + opts[i][0] + '" aria-hidden="true"><i></i><i></i><i></i></span><span class="nm">' + opts[i][1] + '</span></label>';
    }
    html += '</div><p class="tm-note">환경설정에서 언제든 변경할 수 있습니다</p>' +
      '<button type="button" class="wide ok">확인</button>';

    // X·Esc·페이지 이동 = 미리보기만 되돌리고 아무것도 저장 안 함 → 다음 스마트누오 로드 때 다시 물음.
    // "다시 안 물음"은 확인(setPref)을 눌렀을 때만 (2026-12-10 사용자 — 스펙 Q13 의 "닫기 = 다시 안 물음"을 바꿈).
    // preview(null) = 저장값(조건상 미설정 = 라이트)으로 — preview('light') 로 두면 미리보기가 남아 이후 팝업에서 바꾼 테마가 이 탭에 안 먹음.
    function onDismiss() {
      T.preview(null);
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
    // 바깥 클릭 = 안 닫힘, 페이지 이동 = 셸이 닫음(onDismiss) — 박스·상성표 창과 같게 (2026-12-10 사용자, 스펙 §6.6 의 "바깥 클릭 = 닫기"를 바꿈).
    root.querySelector('.wide.ok').addEventListener('click', function () {
      if (sh.closed) return;
      var c = root.querySelector('input[name="nuoThemeAsk"]:checked');
      T.setPref(c ? c.value : 'light'); // 테마 + themeAsked 저장
      sh.close();
      try { openGuide(LIB); } catch (eG) { settle(); } // 사용법 창이 못 떠도 토스트는 막지 않음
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
      readAsk(function (still, firstRun) {
        if (!still) { settle(); return; }
        try { open(firstRun); } catch (eOpen) { settle(); } // 창이 못 떠도 토스트는 막지 않음
      });
    }, 400);
  });
})(typeof globalThis !== 'undefined' ? globalThis : self);
