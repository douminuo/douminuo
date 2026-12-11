/**
 * 첫 방문 테마 창·사용법 창 (스펙 docs/archive/2026-12-10-popup-onboarding-redesign-design.md). sampleLibrary openShell 의 extraCss 로 들어감
 * (토큰·셸 CSS 뒤) — 틀·제목·X·금색/회색 넓은 버튼(.wide.ok·.wide.back·.pair)은 셸 CSS 그대로, 여기는 본문만.
 * 카드 미리보기 그림은 "라이트 화면 / 다크 화면" 그림이라 지금 테마와 무관하게 고정 색 (토큰 쓰면 다크에서 라이트 그림이 어두워짐).
 * 다크 그림 = themePalette DARK 그대로(사본 없음), 라이트 그림 = 흰 바탕 + 옅은 회색 줄.
 */
(function (g) {
  'use strict';
  var D = (g.nuoThemePalette && g.nuoThemePalette.DARK) || {};
  var LIGHT_BG = 'white';
  var LIGHT_BAR = 'rgb(229, 229, 229)';
  var DARK_BG = D.surface1 || 'rgb(22, 28, 34)';
  var DARK_BAR = D.borderStrong || 'rgb(58, 68, 79)';
  var PINK = 'var(--nuo-primary)';
  g.nuoThemeAskCss = [
    '.box.theme-box, .box.guide-box { width: 340px; padding-top: 20px; }',
    '.tm-lead { margin: 10px 0 16px; font-size: 13px; line-height: 1.6; color: var(--nuo-text-strong); text-align: center; }',
    '.box.guide-box .tm-lead { margin-bottom: 8px; }',
    '.tm { display: flex; gap: 10px; }',
    '.tm-card { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; cursor: pointer; user-select: none; }',
    '.tm-card input { position: absolute; opacity: 0; width: 0; height: 0; margin: 0; }',
    '.pv { display: flex; flex-direction: column; gap: 5px; width: 100%; height: 60px; padding: 8px; border: 1px solid var(--nuo-border); border-radius: 8px; overflow: hidden;',
    '  box-shadow: 0 0 0 2px transparent; transition: box-shadow 0.15s, border-color 0.15s; }',
    '.pv i { display: block; height: 5px; border-radius: 3px; background: ' + LIGHT_BAR + '; }',
    '.pv i:first-child { width: 40%; height: 6px; background: ' + PINK + '; }',
    '.pv i:last-child { width: 70%; }',
    '.pv-light { background: ' + LIGHT_BG + '; }',
    '.pv-dark { background: ' + DARK_BG + '; }',
    '.pv-dark i:not(:first-child) { background: ' + DARK_BAR + '; }',
    // 시스템 = 왼쪽 라이트 · 오른쪽 다크 반반
    '.pv-system { background: linear-gradient(90deg, ' + LIGHT_BG + ' 50%, ' + DARK_BG + ' 50%); }',
    '.pv-system i:not(:first-child) { background: linear-gradient(90deg, ' + LIGHT_BAR + ' 50%, ' + DARK_BAR + ' 50%); }',
    '.tm-card input:checked + .pv { border-color: var(--nuo-primary); box-shadow: 0 0 0 2px var(--nuo-primary); }',
    '.tm-card input:focus-visible + .pv { outline: 2px solid var(--nuo-primary-focus); outline-offset: 4px; }',
    '.tm-card .nm { font-size: 13px; color: var(--nuo-text-muted); }',
    '.tm-card input:checked ~ .nm { color: var(--nuo-text-strong); font-weight: 500; }',
    '.tm-note { margin: 14px 0 16px; font-size: 12px; line-height: 16px; color: var(--nuo-text-muted); text-align: center; }'
  ].join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
