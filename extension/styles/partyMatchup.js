/**
 * 파티 방어 상성 다이얼로그 표 (F4). 값 = 사이트 도감 상성표 실측(2026-11-18) + 사용자 결정.
 * sampleLibrary openShell 의 extraCss 로 들어감 (토큰·셸 CSS 뒤).
 */
(function (g) {
  'use strict';
  g.nuoPartyMatchupCss = [
    // 낮은 화면(확대 등) = 사이트 Dialog 처럼 max-height 90% + 안에서 스크롤 (디자인 리뷰 #5, 2026-11-18 실측)
    '.box.matchup-box { width: 450px; max-height: 90%; overflow-y: auto; overscroll-behavior: contain; padding-top: 20px; }',
    '.empty { margin: 24px 0 4px; font-size: 12px; color: var(--nuo-text-muted); text-align: center; }',
    // 바깥 모서리 = 표 overflow 대신 모서리 칸을 둥글게 — 마지막 행 핑크 테두리가 잘리지 않고 곡선을 따라감 (리뷰 #9)
    '.mt { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; font: 400 10px var(--nuo-font); color: var(--nuo-text); box-shadow: 0 0 0 1px var(--nuo-field-border); border-radius: 8px; }',
    '.mt thead tr > :first-child { border-top-left-radius: 8px; }',
    '.mt thead tr > :last-child { border-top-right-radius: 8px; }',
    '.mt tbody tr:last-child > :first-child { border-bottom-left-radius: 8px; }',
    '.mt tbody tr:last-child > :last-child { border-bottom-right-radius: 8px; }',
    // 특성 이름 = 키보드 포커스·hover 둘 다 보이는 말풍선 (title 은 키보드로 못 봄 — 리뷰 #9). 모양 = teamCopyIcons .tip, 글자 10px
    '.mt td[data-ab]:hover::after, .mt td[data-ab]:focus-visible::after { content: attr(data-ab); position: absolute; bottom: calc(100% + 2px); left: 50%; transform: translateX(-50%); z-index: 2; white-space: nowrap; pointer-events: none; padding: 2px 6px; border-radius: 4px; background: var(--nuo-tip-bg); color: var(--nuo-tip-text); font: 400 10px/1.5 var(--nuo-font); }',
    '.mt td[data-ab]:focus-visible { outline: 2px solid var(--nuo-primary-focus); outline-offset: -2px; }',
    '.mt col.c-type { width: 44px; }',
    '.mt col.c-sum { width: 34px; }',
    '.mt th, .mt td { padding: 0; text-align: center; border-right: 0.6px solid var(--nuo-field-border); border-bottom: 0.6px solid var(--nuo-field-border); }',
    '.mt thead th { height: 38px; background: var(--nuo-grid-head); font-weight: 500; }',
    '.mt tbody th, .mt td { height: 22px; position: relative; font-weight: 400; }',
    '.sp { display: block; width: 30px; height: 30px; margin: 0 auto; object-fit: contain; }',
    'span.sp { border-radius: 50%; background: var(--nuo-surface-2); }',
    // 칩 = 사이트 /docs 칩 그대로 (흰 글자 대비는 밝은 타입에서 4.5 미달 — 사이트와 같게 두기로, 사용자 2026-11-18 디자인 리뷰 #4)
    // 굵기·정렬도 사이트 값 (실측 2026-11-19: flex 가운데, 400, 줄높이 15px) — 안 박으면 공격 탭 th 기본 굵게(700)·말풍선 500 을 물려받음
    '.chip { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 16px; font-weight: 400; line-height: 15px; color: var(--nuo-on-fill); vertical-align: middle; }',
    // 셀 — 진한 바탕(흰 글자)은 시선을 다 뺏어서 안 씀 (사용자 2026-11-18). 글자 = 사이트 핑크 #E4007F·파랑 #4184F3 를
    // 바탕 위 대비 4.5 가 되는 만큼만 진하게 (디자인 리뷰 #1, 사용자 2026-11-18) — 총계 1·2단계도 같은 짝
    '.g-quad { background: var(--nuo-mu-p2-bg); color: var(--nuo-mu-p2); font-weight: 500; }',
    '.g-double { background: var(--nuo-mu-p1-bg); color: var(--nuo-mu-p1); }',
    '.g-immune { background: var(--nuo-fill-muted); color: var(--nuo-text-strong); }',
    '.g-quarter { background: var(--nuo-mu-b2-bg); color: var(--nuo-mu-b2); font-weight: 500; }',
    '.g-half { background: var(--nuo-mu-b1-bg); color: var(--nuo-mu-b1); }',
    '.dot { position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: currentColor; }',
    '.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }',
    // 총계 두 열 = 회색 머리 + 닫힌 회색 상자 (D안, 사용자 2026-11-18)
    '.mt thead th.t1, .mt thead th.t2 { background: var(--nuo-mu-total); color: var(--nuo-on-fill); }',
    '.mt .t1 { border-left: 1.5px solid var(--nuo-mu-total); }',
    '.mt .t2 { border-right: 1.5px solid var(--nuo-mu-total); }',
    '.mt tbody tr:last-child:not(.hot) .t1, .mt tbody tr:last-child:not(.hot) .t2 { border-bottom: 1.5px solid var(--nuo-mu-total); }',
    '.w1 { background: var(--nuo-mu-p1-bg); color: var(--nuo-mu-p1); }',
    '.w2 { background: var(--nuo-mu-p2-bg); color: var(--nuo-mu-p2); }',
    // 3단계 = 옅은 바탕 계열 유지 + 같은 색 진한 글자 (진한 바탕은 1·2단계와 차이가 너무 큼 — 리뷰 #2 M1, 사용자 2026-11-18)
    '.w3 { background: var(--nuo-mu-p3-bg); color: var(--nuo-mu-p3); font-weight: 500; }',
    '.r1 { background: var(--nuo-mu-b1-bg); color: var(--nuo-mu-b1); }',
    '.r2 { background: var(--nuo-mu-b2-bg); color: var(--nuo-mu-b2); }',
    '.r3 { background: var(--nuo-mu-b3-bg); color: var(--nuo-mu-b3); font-weight: 500; }',
    // 약점 우세 행 = 행 전체(칩~총계) 핑크 테두리, 회색 상자 위
    '.mt tbody tr.hot > * { border-top: 1.5px solid var(--nuo-primary); border-bottom: 1.5px solid var(--nuo-primary); }',
    '.mt tbody tr.hot > :first-child { border-left: 1.5px solid var(--nuo-primary); }',
    '.mt tbody tr.hot > :last-child { border-right: 1.5px solid var(--nuo-primary); }',
    // 공격 탭 (F4 b) — 폭은 행렬에 맞춰 넓힘 (탭 전환 시 폭 변화는 디자인 단계에서 판단, 사용자 2026-11-19). 색 = 임시
    '.box.matchup-box.atk { width: 680px; }',
    '.count { margin: 10px 0 8px; }',
    '.cv { border-collapse: separate; border-spacing: 0; table-layout: fixed; margin: 0 auto; font: 400 10px var(--nuo-font); color: var(--nuo-text); }',
    '.cv th, .cv td { width: 34px; height: 22px; padding: 0; text-align: center; }',
    '.cv td[data-k], .cv td.gap { border-right: 0.6px solid var(--nuo-field-border); border-bottom: 0.6px solid var(--nuo-field-border); cursor: default; }',
    // 칸 테두리 = 오른쪽·아래만이라 대각선(.d) 왼쪽·첫 줄 위가 뚫려 보임 → 안쪽 그림자로 채움 (크기 안 바뀜 — 창 높이 맞춤 유지, 사용자 2026-11-20)
    '.cv td.d { box-shadow: inset 0.6px 0 0 var(--nuo-field-border); }',
    '.cv tbody tr:first-child td { box-shadow: inset 0 0.6px 0 var(--nuo-field-border); }',
    '.cv tbody tr:first-child td.d { box-shadow: inset 0.6px 0 0 var(--nuo-field-border), inset 0 0.6px 0 var(--nuo-field-border); }',
    '.cv td[data-k]:focus-visible { outline: 2px solid var(--nuo-primary-focus); outline-offset: -2px; }',
    // 색 = 찌르는 마리가 적은 곳에만 (실제 파티는 대부분 3+ 라 진한 단계가 구멍을 묻었음 — 사용자 2026-11-19).
    // 0 = 방어표 반감 3단계, 1 = 0.25배 칸 파랑, 2 = 색 없음, 3+ = 2배 칸 옅은 핑크. 대비 = (a) 값 그대로 4.5 이상
    '.cv .c0 { background: var(--nuo-mu-b3-bg); color: var(--nuo-mu-b3); font-weight: 500; }',
    '.cv .c1 { background: var(--nuo-mu-b2-bg); color: var(--nuo-mu-b2); font-weight: 500; }',
    '.cv .c2 { background: var(--nuo-surface); color: var(--nuo-text); }',
    '.cv .c3 { background: var(--nuo-mu-p1-bg); color: var(--nuo-mu-p1); }',
    // 출전 가능 범위 한 줄 (사용자 2026-11-19) — 빈 상태 문구와 같은 흐린 글자
    '.reg { margin: 6px 0 0; font: 400 10px/12px var(--nuo-font); color: var(--nuo-text-muted); text-align: center; }',
    // 두 안내를 가르는 세로선 — 가운데점 대신 (가운데점 금지, 사용자 2026-12-11). 앞 span 끝 공백(약 3px) = 화면낭독기가 두 문장을 붙여 읽지 않게
    '.reg .sep { display: inline-block; width: 1px; height: 12px; margin: 0 8px 0 5px; background: var(--nuo-divider); vertical-align: -2px; }',
    // 창 높이 = 방어 탭과 같게 — 탭을 바꿀 때 폭만 바뀌고 창 위아래가 안 움직임 (사용자 2026-11-19, 실측 538.67px 일치).
    // 머리줄 20 + .reg 18(6+12) = 방어표 머리줄 38. 칩은 칸 쪽에 붙임.
    // shortcut: 도감 로드 실패면 .reg 가 없어 18px 짧아짐 — 실패가 드물어 둠, 거슬리면 .reg 를 빈 줄로라도 그림
    '.cv thead th, .cv thead td { height: 20px; vertical-align: bottom; padding-bottom: 3px; }',
    // 칸 hover·포커스 = 그 행·열 칩에 링 (먼 칸의 타입 찾기 — 사용자 2026-11-19). 색 = 말풍선과 같은 #333
    // 링이 칩 밖으로 나가 옆 칩(뒤에 그려짐)에 가려짐 → 위로 올림 (사용자 2026-11-20)
    '.cv .chip.hl { position: relative; z-index: 1; box-shadow: 0 0 0 1px var(--nuo-surface), 0 0 0 2.5px var(--nuo-hl-ring); }',
    '.ctip { position: absolute; z-index: 3; display: none; gap: 4px; padding: 4px 6px; border-radius: 4px; background: var(--nuo-tip-bg); color: var(--nuo-tip-text); pointer-events: none; font: 500 10px/1 var(--nuo-font); }',
    '.ctip.on { display: flex; }',
    // 배율 = 스프라이트 오른쪽 아래에 겹침 (아래 줄로 두면 말풍선이 커짐 — 사용자 2026-11-19)
    '.ctip .tp { position: relative; }',
    '.ctip .tp b { position: absolute; right: -2px; bottom: -2px; padding: 1px 2px; border-radius: 3px; background: var(--nuo-tip-bg); font-weight: 500; }',
    // 도감 토글 말풍선 (F4 b, 사용자 2026-11-19) — 칩 머리 + 스프라이트·이름 가운데 정렬, 한 줄 최대 6 (44×6 + 2×5 = 274).
    // 고정 6열 격자는 2마리여도 6칸 폭이라 줄바꿈 flex 로 (실측 2026-11-19)
    '.ctip:has(.dh) { flex-direction: column; align-items: center; gap: 6px; padding: 6px 8px; }',
    '.ctip .dh { display: flex; gap: 4px; }',
    '.ctip .dg { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 2px; max-width: 274px; }',
    '.ctip .dp { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 44px; }',
    // 이름 = 줄바꿈해서 전부 (말줄임이면 126종이 잘리고 볼 길이 없음 — 리뷰 #1, 사용자 2026-11-19)
    '.ctip .dn { max-width: 44px; overflow-wrap: anywhere; text-align: center; line-height: 1.2; font-weight: 400; }',
    '.ctip .dz { margin: 0; font-weight: 400; }'
  ].join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
