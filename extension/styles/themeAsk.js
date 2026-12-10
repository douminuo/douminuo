/**
 * 첫 방문 테마 질문 창 (스펙 §6.6). sampleLibrary openShell 의 extraCss 로 들어감 (토큰·셸 CSS 뒤) —
 * 틀·제목·X·금색 넓은 버튼(.wide.ok)은 셸 CSS 그대로, 여기는 선택지 줄과 안내 줄만.
 * 선택지 = 환경설정 팝업 테마 칩(popup.css settings-options-row)과 같은 모양을 창 크기에 맞춰 키움.
 */
(function (g) {
  'use strict';
  g.nuoThemeAskCss = [
    '.box.theme-box { width: 320px; padding-top: 20px; }',
    '.tm { display: flex; gap: 6px; margin: 0 0 12px; padding: 4px; border-radius: 10px; background: var(--nuo-chip-track); }',
    '.tm label { position: relative; flex: 1; cursor: pointer; user-select: none; }',
    '.tm input { position: absolute; opacity: 0; width: 0; height: 0; margin: 0; }',
    '.tm span { display: flex; align-items: center; justify-content: center; height: 28px; border-radius: 8px; font: 400 13px var(--nuo-font); color: var(--nuo-text-strong); transition: background-color 0.15s, color 0.15s; }',
    '.tm input:checked + span { background: var(--nuo-primary); color: var(--nuo-on-fill); }',
    '.tm input:focus-visible + span { outline: 2px solid var(--nuo-primary-focus); outline-offset: 1px; }',
    '.tm-note { margin: 8px 0 0; font-size: 11px; line-height: 16px; color: var(--nuo-text-muted); text-align: center; }'
  ].join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
