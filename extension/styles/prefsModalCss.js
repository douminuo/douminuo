/**
 * 환경설정 모달 + 중앙 `도우미` 버튼 CSS (REDESIGN §4.1 C). prefsEntry.js 전용.
 * nuoTokens.js 뒤, prefsEntry.js 앞 로드.
 * 모달 = 사이트 계산 팝업(PrimeVue Dialog) 실측 복제 (2026-09-23): mask rgba(0,0,0,.5) 150ms fade,
 * dialog radius 10 · 테두리 surface-200 · 아래로 떨어지는 그림자, 열림/닫힘 scale .75 + opacity 150ms.
 * REDESIGN §5 scale 금지의 예외 — 사이트 자체 모션 그대로.
 */
(function (g) {
  'use strict';
  g.nuoPrefsModalCss = [
    '.backdrop {',
    '  position: fixed; inset: 0; z-index: 2147483646;',
    '  background: rgba(0, 0, 0, 0); transition: background-color 0.15s ease;',
    '  display: flex; align-items: center; justify-content: center;',
    '}',
    '.backdrop.on { background: rgba(0, 0, 0, 0.5); }',
    '.box {',
    '  position: relative; background: var(--nuo-surface); overflow: hidden;',
    '  border: 1px solid var(--nuo-dialog-border); border-radius: 10px;',
    '  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);',
    '  opacity: 0; scale: 0.75;',
    '  transition: opacity 0.15s cubic-bezier(0.4, 0, 0.2, 1), scale 0.15s cubic-bezier(0.4, 0, 0.2, 1);',
    '}',
    '.backdrop.on .box.ready { opacity: 1; scale: 1; transition-timing-function: cubic-bezier(0, 0, 0.2, 1); }',
    '.frame { display: block; width: min(380px, 92vw); height: min(560px, 88vh); border: 0; }',
    '.close {',
    '  position: absolute; top: 14px; right: 12px; z-index: 1;',
    '  width: 20px; height: 20px; padding: 0; border: 0; background: none;',
    '  color: var(--nuo-text-muted); cursor: pointer; line-height: 0;',
    '  transition: color 0.15s;',
    '}',
    '.close:hover { color: var(--nuo-primary); }',
    '.close:focus-visible, .entry:focus-visible { outline: 2px solid var(--nuo-primary-focus); outline-offset: 2px; }',
    '.entry {',
    '  display: block; width: 64px; height: 26px; padding: 0; border: 0; border-radius: 8px;',
    '  background: var(--nuo-neutral-btn); color: var(--nuo-on-fill); cursor: pointer;',
    '  font: 300 14px var(--nuo-font);',
    '}',
    '.entry + .entry { margin-top: 8px; }', // 사이트 중앙 열 gap 8px (2026-11-18 실측) — 우리 host 는 한 칸이라 안에서 띄움
    '.entry[hidden] { display: none; }', // .entry 의 display:block 이 hidden 속성을 이김
    // 사이트 "계산기/스피드 설정" 창 안 칸 — 크기·반경 = 사이트 외곽선 버튼 실측(높이 38, 반경 6), grid gap 8 + 위 여백 8 = 구분선 위 16
    '.site-sep { height: 1px; margin: 8px 0 12px; background: var(--nuo-border); }',
    '.site-entry {',
    '  display: block; width: 100%; height: 38px; padding: 0; border: 0; border-radius: 6px;',
    '  background: var(--nuo-neutral-btn); color: var(--nuo-on-fill); cursor: pointer;',
    '  font: 300 14px var(--nuo-font);',
    '}',
    '.site-entry:focus-visible { outline: 2px solid var(--nuo-primary-focus); outline-offset: 2px; }',
    '@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }'
  ].join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
