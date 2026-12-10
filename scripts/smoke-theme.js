'use strict';

/**
 * 다크 테마 smoke — extension/themePalette.js (스펙 2026-12-09 dark-theme).
 *   node scripts/smoke-theme.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const EXT = path.join(__dirname, '..', 'extension');
const ctx = { console };
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'themePalette.js'), 'utf8'), ctx);
const P = ctx.nuoThemePalette;

function assert(cond, msg) { if (!cond) throw new Error(msg); }
const eq = (got, want, msg) => assert(JSON.stringify(got) === JSON.stringify(want), msg + ': got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want));

// ── 테마 결정
eq(P.resolveTheme('light', true), 'light', 'light 고정');
eq(P.resolveTheme('dark', false), 'dark', 'dark 고정');
eq(P.resolveTheme('system', true), 'dark', 'system 다크');
eq(P.resolveTheme('system', false), 'light', 'system 라이트');
eq(P.resolveTheme(undefined, true), 'light', '미설정 = 라이트');
eq(P.resolveTheme('weird', true), 'light', '모르는 값 = 라이트');

// ── 저장 키 — 옛 팝업 자체 테마(~2026-09-23)가 nuo_fmt_theme 를 같은 값으로 써서 남아 있음 → 새 이름이어야 함
eq(P.STORAGE_KEY, 'nuo_fmt_siteTheme', '테마 키');
eq(P.ASKED_KEY, 'nuo_fmt_themeAsked', '질문 키');
['themeBoot.js', 'popupTheme.js'].forEach((f) => {
  const src = fs.readFileSync(path.join(EXT, f), 'utf8');
  assert(!/'nuo_fmt_theme'/.test(src), f + ' 가 옛 키 nuo_fmt_theme 를 씀');
});
assert(/'nuo_fmt_theme'/.test(fs.readFileSync(path.join(EXT, 'background.js'), 'utf8')), 'background onInstalled 가 옛 키를 지움');

// ── 사이트 색 매핑
eq(P.mapSiteColor('#fff', 'bg'), P.DARK.surface1, 'bg-white');
eq(P.mapSiteColor('rgb(255, 255, 255)', 'bg'), P.DARK.surface1, 'rgb 표기');
eq(P.mapSiteColor('#e6f1f5', 'bg'), P.DARK.bg, 'front-bg (옅은 하늘색도 무채색 취급)');
eq(P.mapSiteColor('#fff', 'fg'), null, '흰 글자(분홍·초록 채움 위) 유지');
eq(P.mapSiteColor('#272727', 'fg'), P.DARK.text, '본문 글자');
eq(P.mapSiteColor('#d9d9d9', 'fg'), P.DARK.textDisabled, '#d9d9d9 글자 = 비활성');
eq(P.mapSiteColor('#d9d9d9', 'border'), P.DARK.border, '#d9d9d9 테두리');
eq(P.mapSiteColor('#000', 'bg'), null, '검정 배경(오버레이 등) 유지');
eq(P.mapSiteColor('#E4007F', 'fg'), null, '분홍 유지 (대소문자 무관)');
eq(P.mapSiteColor('#e9c46a', 'bg'), null, '금색 유지');
eq(P.mapSiteColor('#3062b4', 'fg'), null, '모르는 유채색 = 유지');
assert(P.parseColor(P.mapSiteColor('#f0f0f0', 'bg')).r < 40, '모르는 밝은 회색 배경 → 어둡게');
assert(P.parseColor(P.mapSiteColor('#333333', 'fg')).r > 180, '모르는 어두운 회색 글자 → 밝게');
eq(P.parseColor(P.mapSiteColor('rgba(217,217,217,0.35)', 'bg')).a, 0.35, '알파 보존');
eq(P.mapSiteColor('oklch(0.5 0.1 200)', 'bg'), null, '못 읽는 형식 = 유지');
eq(P.parseColor('color(srgb 1 1 1)'), { r: 255, g: 255, b: 255, a: 1 }, 'color(srgb) 표기');
eq(P.parseColor('transparent').a, 0, 'transparent');

// ── 파티 카드 물들임
eq(Object.keys(P.TYPE_CARD_BG).length, 18, '타입 카드 18색');
eq(P.cardTint('#BFD9FB'), P.cardTint('#bfd9fb'), '대소문자 무관');
assert(P.parseColor(P.cardTint('#BFD9FB')).b > P.parseColor(P.cardTint('#BFD9FB')).r, '물 카드 = 푸른 기 유지');
assert(P.parseColor(P.cardTint('#BFD9FB')).b < 110, '물 카드 = 어두움');

// ── 정적 CSS (생성물이 최신인지)
const css = fs.readFileSync(path.join(EXT, 'styles/themeDark.css'), 'utf8');
eq(css, P.buildStaticCss(), 'themeDark.css 가 최신 (node scripts/generate-theme-css.js)');
assert(css.includes('[style*="background: rgb(191, 217, 251)"]'), '카드 인라인 배경 셀렉터 (사이트 직렬화 형식 = rgb(r, g, b))');
assert(css.includes('[style*="solid rgb(224, 224, 224)"]'), '카드 인라인 테두리');
assert(css.includes('[style*="background: white"]{background:' + P.DARK.surface1 + ' !important}'), '타입 없는 카드 = "white" (사이트 규칙 TYPE[first_type] || "white")');
assert(/\[style\*="data:image\/png"\]\[style\*="cover"\]\{background:[^}]*linear-gradient[^}]*!important\}/.test(css), '빈 슬롯 그림(흰 모눈 PNG, 새로고침 직후 데이터 오기 전에도 깔림) = 다크 모눈');
assert(css.includes('--p-surface-700:'), 'PrimeVue slate 변수 덮어씀 (입력칸 글자)');
const blocks = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((b) => b.trim()).filter(Boolean);
assert(blocks.every((b) => b.startsWith('html[data-nuo-theme="dark"]')), '모든 규칙이 다크 속성 아래');

// ── 사이트 스타일시트 재매핑 (생성기)
const S = (sel, prop, value, important) => ({ type: 'style', selectorText: sel, style: [{ prop, value, important: !!important }] });
const out = P.buildOverrideCss([
  S('.bg-white', 'background-color', '#fff'),
  S('.text-\\[\\#E4007F\\]', 'color', '#E4007F'),
  S('.x', 'color', 'var(--menu-inactive)'),
  S('.imp', 'color', '#272727', true),
  { type: 'group', prelude: '@media (min-width: 820px)', rules: [S('.a, .b:hover', 'border-top-color', '#ddd')] },
  { type: 'group', prelude: '', rules: [S('.layered', 'background-color', '#fff')] },
  S('.sh', 'box-shadow', '0 0 6px 0 #e1e1e1'),
  S('.shc', 'box-shadow', '0 2px 4px rgba(228, 0, 127, 0.3)'),
  S(':is(.p, .q) .r', 'background-color', '#fff'),
  S('.txt-white', 'color', '#fff'),
]);
const D = P.SCOPE;
assert(out.css.includes(D + ' .bg-white{background-color:' + P.DARK.surface1 + '}'), 'bg-white 덮어씀');
assert(!out.css.includes('E4007F'), '분홍 규칙 안 만듦');
assert(!out.css.includes('.x{'), 'var() 규칙 안 건드림');
assert(out.css.includes('.imp{color:' + P.DARK.text + ' !important}'), '!important 유지');
assert(out.css.includes('@media (min-width: 820px){' + D + ' .a,' + D + ' .b:hover{border-top-color:' + P.DARK.border + '}}'), '@media 유지 + 셀렉터 목록 각각 접두');
assert(out.css.includes(D + ' .layered{'), '@layer 펼침 (생성 규칙은 레이어 밖)');
assert(out.css.includes('.sh{box-shadow:none}'), '밝은 회색 그림자 제거 (Q18)');
assert(!out.css.includes('.shc{'), '유채색 그림자 유지');
assert(out.css.includes(D + ' :is(.p, .q) .r{'), ':is() 안 쉼표는 안 나눔');
assert(!out.css.includes('.txt-white'), '흰 글자 유지');
eq(out.unmapped, [], '표에 있는 색만 쓰면 자동 처리 목록 비어 있음');

// Tailwind v4 = 이름 색을 var 로 컴파일 (2026-12-09 실측 .bg-white{background-color:var(--color-white)}) — 같은 변수를 text-white 도 써서 변수 자체는 못 바꿈
const tw = P.buildOverrideCss([
  S('.bg-white', 'background-color', 'var(--color-white)'),
  S('.text-white', 'color', 'var(--color-white)'),
  S('.text-black', 'color', 'var(--color-black)'),
  S('.bd', 'border-color', 'var(--panel-border)'),
  S('.t', 'border', '1px solid #ddd'),
], { '--color-white': '#fff', '--color-black': '#000', '--panel-border': '#ddd' });
assert(tw.css.includes(D + ' .bg-white{background-color:' + P.DARK.surface1 + '}'), 'var(--color-white) 배경 = 풀어서 매핑');
assert(!tw.css.includes('.text-white'), 'var(--color-white) 글자 = 유지');
assert(tw.css.includes(D + ' .text-black{color:' + P.DARK.text + '}'), 'var(--color-black) 글자');
assert(!tw.css.includes('.bd{'), 'SITE_VARS 변수는 정적 CSS 가 바꾸므로 안 건드림');
assert(tw.css.includes(D + ' .t{border:1px solid ' + P.DARK.border + '}'), '단축 속성 안 색만 바꿈');

// CSS 중첩 (Tailwind v4 hover: = .x{&:hover{@media (hover:hover){…}}}) + :root·html 셀렉터
const nest = P.buildOverrideCss([
  { type: 'style', selectorText: '.hover\\:bg-white', style: [], rules: [
    { type: 'style', selectorText: '&:hover', style: [], rules: [
      { type: 'group', prelude: '@media (hover: hover)', rules: [
        { type: 'style', selectorText: '&', style: [{ prop: 'background-color', value: '#fff' }] }] }] }] },
  { type: 'style', selectorText: '.card', style: [], rules: [S('.title', 'color', '#272727')] },
  S('html, :root', 'color', '#000'),
]);
assert(nest.css.includes('@media (hover: hover){' + D + ' .hover\\:bg-white:hover{background-color:' + P.DARK.surface1 + '}}'), '중첩 & + @media 풀기');
assert(nest.css.includes(D + ' .card .title{color:' + P.DARK.text + '}'), '& 없는 중첩 = 자손');
assert(nest.css.includes(D + ',' + D + '{color:' + P.DARK.text + '}'), 'html·:root 셀렉터 = 다크 속성 자체');
eq(P.buildOverrideCss([S('.n', 'background-color', '#f0f0f0'), S('.m', 'color', '#222')]).unmapped, ['bg #f0f0f0', 'fg #222222'], '자동 뒤집기로 처리한 색 기록');

// ── 팝업 다크 변수 = 팔레트 (popup.css 는 사이트 밖이라 값을 복제 — 어긋나면 실패)
const popupCss = fs.readFileSync(path.join(EXT, 'popup.css'), 'utf8');
const darkBlock = (/html\[data-nuo-theme="dark"\]\s*\{([^}]*)\}/.exec(popupCss) || [])[1];
assert(darkBlock, 'popup.css 다크 블록');
const POPUP_ROLE = {
  '--nuo-surface': 'surface1', '--nuo-border': 'border', '--nuo-chip-track': 'surface2', '--nuo-chip': 'surface1',
  '--nuo-chip-off': 'borderStrong', '--nuo-text': 'text', '--nuo-text-strong': 'text', '--nuo-text-muted': 'textMuted',
};
Object.keys(POPUP_ROLE).forEach((k) => {
  const m = new RegExp(k + ':\\s*([^;]+);').exec(darkBlock);
  eq(m && m[1].trim(), P.DARK[POPUP_ROLE[k]], 'popup.css 다크 ' + k);
});
const popupHtml = fs.readFileSync(path.join(EXT, 'popup.html'), 'utf8');
assert(popupHtml.indexOf('themePalette.js') >= 0 && popupHtml.indexOf('themePalette.js') < popupHtml.indexOf('popupTheme.js'), 'popup: themePalette → popupTheme 순서');
['light', 'dark', 'system'].forEach((v) => assert(new RegExp('name="nuoTheme" value="' + v + '"').test(popupHtml), 'popup 테마 라디오 ' + v));

console.log('smoke-theme OK');
