/**
 * 스마트누오 디자인 토큰 (REDESIGN_PLAN §3). 사이트 :root 변수를 상속(Shadow DOM 경계 통과) +
 * 실측 폴백. popup.css :root 블록과 값 동기화 — 한쪽 바꾸면 다른 쪽도.
 * manifest content_scripts UI 항목 맨 앞 로드.
 *
 * 다크 (스펙 2026-12-09 dark-theme §6.5): `:host-context(html[data-nuo-theme="dark"])` 블록이 덮어씀 — 값은 전부
 * themePalette.js DARK (document_start 항목이라 여기 로드 때 같은 isolated world 에 이미 있음). 라이트 값 = Task 5 전
 * 각 파일에 박혀 있던 고정값 그대로 (scripts/smoke-theme.js 기준표가 검사). 분홍·금색·초록 계열은 다크 값 없음 = 그대로.
 * Shadow 밖(문서 <style>)은 `nuoTokensDecl`·`nuoTokensDarkDecl` 을 `html[data-nuo-theme="dark"] <셀렉터>` 에 직접 붙여 씀.
 */
(function (g) {
  'use strict';
  var P = g.nuoThemePalette;
  var DECL = [
    '--nuo-primary: var(--primary, #e4007f);',
    '--nuo-primary-hover: var(--p-primary-hover-color, #c70070);',
    '--nuo-primary-focus: var(--primary-focus, #e4007fb3);',
    '--nuo-gold: #e9c46a;',
    '--nuo-green: #66a945;',
    '--nuo-neutral-btn: var(--center-button-bg, #a1a4ba);',
    '--nuo-border: var(--panel-border, #ddd);',
    '--nuo-field-border: #d8d8d8;',
    '--nuo-shadow: 0 0 6px var(--panel-shadow, #e1e1e1);',
    '--nuo-pill-bg: #f2f3f7;',
    '--nuo-pill-border: #e5e8ee;',
    '--nuo-pill-text: #657084;',
    '--nuo-ink: #10213a;',
    '--nuo-chip-track: #f4f4f4;',
    '--nuo-chip-off: #d9d9d9;',
    '--nuo-text: #000;',
    '--nuo-text-strong: #272727;',
    '--nuo-text-muted: var(--menu-inactive, #626262);',
    // 오류 글자 — 사이트 CSS 유틸 `text-[#d93025]` (PrimeVue 오류 변수 없음, 2026-11-20 실측). 팝업은 안 씀.
    '--nuo-error: #d93025;',
    '--nuo-font: SCDream, "Noto Sans KR", sans-serif;',
    // ↓ 다크 테마 때 각 파일 고정 색을 옮긴 것 (2026-12-09). 출처 = smoke-theme TOKEN_BASELINE 주석.
    '--nuo-surface: #fff;',
    '--nuo-surface-2: #f4f4f4;',
    '--nuo-tile-empty: #f5f5f5;',
    '--nuo-text-2: #434343;',
    '--nuo-text-slate: #334155;',
    '--nuo-text-faint: #94a3b8;',
    '--nuo-placeholder: #9e9e9e;',
    '--nuo-icon: #808080;',
    '--nuo-divider: #d0d0d0;',
    '--nuo-grid: #d9d9d9;',
    '--nuo-grid-head: #d9d9d9;',
    '--nuo-btn-ghost: #EBEBED;',
    '--nuo-slot-tint: #ececec;',
    '--nuo-tip-bg: #333;',
    '--nuo-tip-text: #fff;',
    '--nuo-hl-ring: #333;',
    '--nuo-on-fill: #fff;',
    '--nuo-def: #8FC31F;',
    '--nuo-dialog-border: var(--p-surface-200, #e2e8f0);',
    // 상성표 칸 (styles/partyMatchup.js) — 분홍·파랑 1~3단계 바탕/글자 짝
    '--nuo-mu-immune-bg: #ececec;',
    '--nuo-mu-total: #707070;',
    '--nuo-mu-p1-bg: #FDEEF6;',
    '--nuo-mu-p1: #D60077;',
    '--nuo-mu-p2-bg: #F9CDE4;',
    '--nuo-mu-p2: #B90067;',
    '--nuo-mu-p3-bg: #F29AC9;',
    '--nuo-mu-p3: #8D004F;',
    '--nuo-mu-b1-bg: #EEF4FE;',
    '--nuo-mu-b1: #356CC7;',
    '--nuo-mu-b2-bg: #D3E2FC;',
    '--nuo-mu-b2: #3062B4;',
    '--nuo-mu-b3-bg: #A9C7F9;',
    '--nuo-mu-b3: #285194;'
  ].join(' ');

  /** 토큰 이름 → 라이트 값 (상성표 다크 값 계산용). */
  function lightValue(name) {
    var m = new RegExp(name + ': ([^;]+);').exec(DECL);
    return m ? m[1] : '';
  }

  var DARK_DECL = '';
  if (P) {
    var D = P.DARK;
    var dark = [
      ['color-scheme', 'dark'], // UA 입력칸·스크롤바 — :host 의 all:initial 이 사이트 color-scheme 상속을 끊음
      ['--nuo-neutral-btn', D.button],
      ['--nuo-border', D.border],
      ['--nuo-field-border', D.border],
      ['--nuo-shadow', 'none'], // Q18 — 다크는 그림자 대신 테두리
      ['--nuo-pill-bg', D.surface2],
      ['--nuo-pill-border', D.border],
      ['--nuo-pill-text', D.textMuted],
      ['--nuo-ink', D.text],
      ['--nuo-chip-track', D.surface2],
      ['--nuo-chip-off', D.textDisabled], // 콘텐츠에선 흐린 글자색으로 씀 (speedPanel .muted)
      ['--nuo-text', D.text],
      ['--nuo-text-strong', D.text],
      ['--nuo-text-muted', D.textMuted],
      ['--nuo-surface', D.surface1],
      ['--nuo-surface-2', D.surface2],
      ['--nuo-tile-empty', D.surface2],
      ['--nuo-text-2', D.text2],
      ['--nuo-text-slate', D.text2],
      ['--nuo-text-faint', D.textMuted],
      ['--nuo-placeholder', D.textDisabled],
      ['--nuo-icon', D.textMuted],
      ['--nuo-divider', D.borderStrong],
      ['--nuo-grid', D.border],
      ['--nuo-grid-head', D.surface3],
      ['--nuo-btn-ghost', D.surface3],
      // 물들인 파티 카드(밝기 ~#50) 위 칩 — 카드와 밝기가 비슷한 쪽 (라이트 #ececec 가 파스텔 카드 위인 것처럼)
      ['--nuo-slot-tint', D.borderStrong],
      ['--nuo-tip-bg', D.borderStrong],
      ['--nuo-tip-text', D.text],
      ['--nuo-hl-ring', D.text],
      ['--nuo-dialog-border', D.surface3], // 사이트 --p-surface-200 다크 값과 같음 (SITE_VARS)
      ['--nuo-mu-immune-bg', D.surface3],
      ['--nuo-mu-total', D.textDisabled]
    ];
    // 상성표 분홍·파랑 칸 — 파스텔 칸은 어두운 창에서 튐(파티 카드 물들임과 같은 이유). 다크 = 바탕은 진한 글자색을
    // 카드 물들임 규칙(cardTint)으로, 글자는 라이트 바탕색 → 대비 7.8~12.8. 단계 구분은 글자 채도로 (디자인 리뷰 대상).
    ['p1', 'p2', 'p3', 'b1', 'b2', 'b3'].forEach(function (k) {
      dark.push(['--nuo-mu-' + k + '-bg', P.cardTint(lightValue('--nuo-mu-' + k))]);
      dark.push(['--nuo-mu-' + k, lightValue('--nuo-mu-' + k + '-bg')]);
    });
    DARK_DECL = dark.map(function (d) { return d[0] + ': ' + d[1] + ';'; }).join(' ');
  }

  g.nuoTokensDecl = DECL;
  g.nuoTokensDarkDecl = DARK_DECL;
  g.nuoTokensCss = ':host { ' + DECL + ' }' +
    (DARK_DECL ? ' :host-context(html[data-nuo-theme="dark"]) { ' + DARK_DECL + ' }' : '');
})(typeof globalThis !== 'undefined' ? globalThis : self);
