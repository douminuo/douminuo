/**
 * 계산기 공격측 기술 칩 줄 CSS (F1, 2026-12-12 확정 B1). calcMoveChips.js 앞 로드.
 * 모양 = 사이트 토글 줄(급소, 충전 …)과 같은 띠 + 알약 — 띠 높이 26·반경 10·좌우 8·간격 8, 알약 높이 15·반경 10·10px 400·좌우 12,
 * 켜짐 = 분홍 채움 흰 글자, 색 전환 150ms (사이트 duration-150). 실측 = docs/archive/2026-12-12-calc-move-chips-measure.md.
 * 한 줄을 넘으면 두 줄 허용 (사용자) — 사이트 띠는 h-[26px] 고정이라 높이 대신 위아래 5.5 로 26 을 맞춤 (두 줄 = 49).
 */
(function (g) {
  'use strict';
  g.nuoCalcMoveChipsCss = [
    // 열고 닫기 = grid-template-rows 0fr↔1fr (높이 측정 없이). 곡선·시간 = better-motion (열기 180, 닫기 140).
    '.wrap { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 140ms cubic-bezier(0.2, 0, 0, 1); }',
    '.wrap.open { grid-template-rows: 1fr; transition-duration: 180ms; }',
    '.inner { overflow: hidden; min-height: 0; }',
    '@media (prefers-reduced-motion: reduce) { .wrap, .chip { transition: none; } }',
    // 띠 아래 여백 4 = 우리 1 + 사이트 체력 줄 mt-[3px] (실측 2026-12-12, 칸 174 → 196).
    // 줄 간격 9 = 두 줄일 때 높이 15 알약의 24px 누름 영역이 겹치지 않게 (WCAG 2.5.8, 디자인 리뷰 2026-12-12 — 두 줄 띠 50).
    '.bar { display: flex; flex-wrap: wrap; gap: 9px 8px; padding: 5.5px 8px; margin-bottom: 1px; border-radius: 10px; background: var(--nuo-chip-track); }',
    '.chip { height: 15px; padding: 0 12px; border: 0; margin: 0; border-radius: 10px; font: 400 10px/15px var(--nuo-font);',
    '  background: var(--nuo-surface); color: var(--nuo-text-strong); cursor: pointer; white-space: nowrap;',
    '  transition: background-color 150ms, color 150ms; }',
    '.chip[aria-pressed="true"] { background: var(--nuo-primary); color: var(--nuo-on-fill); }',
    '.chip:focus-visible { outline: 2px solid var(--nuo-primary-focus); outline-offset: 1px; }',
  ].join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
