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

// ── 첫 방문 질문 조건 (§6.6)
const K = {};
eq(P.shouldAskTheme({}, true), true, '처음 + PC = 물음');
eq(P.shouldAskTheme({}, false), false, '모바일 = 안 물음 (Q15)');
K[P.ASKED_KEY] = true;
eq(P.shouldAskTheme(K, true), false, '이미 물음 (Q13)');
eq(P.shouldAskTheme({ [P.STORAGE_KEY]: 'light' }, true), false, '팝업에서 먼저 고름 (Q16)');
eq(P.shouldAskTheme(undefined, true), false, '읽기 실패 = 안 물음');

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
eq(P.mapSiteColor('#E9C46A', 'bg'), P.tint('#e9c46a', 0.85), '금색 채움 = 15% 줄임');
eq(P.mapSiteColor('#8fc31f', 'border'), P.tint('#8fc31f', 0.85), '연두 테두리 = 15% 줄임');
eq(P.mapSiteColor('#8fc31f', 'fg'), null, '연두 글자 = 그대로');
eq(P.mapSiteColor('#66A945', 'bg'), P.tint('#66a945', 0.85), 'SP 배지·파티 복사 초록 = 15% 줄임');
eq(P.mapSiteColor('#e4007f', 'bg'), null, '분홍 채움 = 그대로');
eq(P.mapSiteColor('#e9c46a', 'fg'), null, '금색 글자 = 그대로');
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
eq(P.darkenL('#808080', 0), '#808080', 'darkenL 0 = 그대로 (OKLab 왕복)');
{
  const lumC = (h) => { const c = P.parseColor(h); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const minTxt = Math.min(...Object.values(P.TYPE_CARD_BG).map((h) => (lumC(P.DARK.text) + 0.05) / (lumC(P.cardTint(h)) + 0.05)));
  assert(minTxt >= 10, '카드 위 흰 글자 대비 10 이상 (B, 2026-12-10)');
}
eq(P.mapSiteColor('#f2f5f8', 'bg'), '#1b2128', '랭크 아이콘 원 = 표의 직접 hex');

// ── 정적 CSS (생성물이 최신인지)
const css = fs.readFileSync(path.join(EXT, 'styles/themeDark.css'), 'utf8').replace(/\r\n/g, '\n'); // 줄끝 무관 — Windows autocrlf 체크아웃은 CRLF
eq(css, P.buildStaticCss(), 'themeDark.css 가 최신 (node scripts/generate-theme-css.js)');
assert(css.includes('[style*="background: rgb(191, 217, 251)"]'), '카드 인라인 배경 셀렉터 (사이트 직렬화 형식 = rgb(r, g, b))');
assert(css.includes('[style*="solid rgb(224, 224, 224)"]'), '카드 인라인 테두리');
assert(css.includes('[style*="color: rgb(39, 39, 39)"]{color:' + P.DARK.text), '카드 능력치 숫자 인라인 글자색');
assert(css.includes('[style*="background: white"]{background:' + P.DARK.surface1 + ' !important}'), '타입 없는 카드 = "white" (사이트 규칙 TYPE[first_type] || "white")');
assert(/\[style\*="data:image\/png"\]\[style\*="cover"\]\{background:[^}]*linear-gradient[^}]*!important\}/.test(css), '빈 슬롯 그림(흰 모눈 PNG, 새로고침 직후 데이터 오기 전에도 깔림) = 다크 모눈');
assert(css.includes('--p-surface-700:'), 'PrimeVue slate 변수 덮어씀 (입력칸 글자)');
['#8fc31f', '#f9b014', '#ce394c'].forEach((h) => assert(css.includes('[style*="--hp-fill"][style*="' + h + '" i]{--hp-fill:' + P.tint(h, 0.85) + ' !important;--hp-bg:' + P.tint(h, 0.2) + ' !important}'), '체력 슬라이더 인라인 변수 ' + h));
const blocks = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((b) => b.trim()).filter(Boolean);
const SW = 'html[' + P.SWITCH_ATTR + ']';
assert(blocks.every((b) => b.startsWith('html[data-nuo-theme="dark"]') || b.startsWith(SW + ' *')), '모든 규칙이 다크 속성 아래 (전환 순간 규칙만 예외)');
assert(blocks.some((b) => b.startsWith(SW + ' *') && b.indexOf('transition:none !important') > 0), '전환 순간 transition 끔 규칙');
// setDarkAttr — 바뀔 때만 전환 속성, 두 프레임 뒤 풂
{
  const attrs = {};
  const el = { hasAttribute: (k) => k in attrs, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } };
  const frames = [];
  const saved = ctx.requestAnimationFrame;
  ctx.requestAnimationFrame = (f) => frames.push(f);
  P.setDarkAttr(el, true);
  eq(attrs['data-nuo-theme'], 'dark', 'setDarkAttr 다크 켬');
  assert(P.SWITCH_ATTR in attrs, '바뀔 때 전환 속성');
  frames.shift()(); assert(P.SWITCH_ATTR in attrs, '한 프레임 뒤엔 아직');
  frames.shift()(); assert(!(P.SWITCH_ATTR in attrs), '두 프레임 뒤 풂');
  P.setDarkAttr(el, true);
  assert(!(P.SWITCH_ATTR in attrs) && frames.length === 0, '같은 값이면 아무것도 안 함');
  ctx.requestAnimationFrame = saved;
}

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
// 순서 유지 (2026-12-10 사용자 실측): 바깥 틀 bg-white pc:bg-[var(--front-bg)] — 다크에서도 pc: 규칙이 뒤에서 이겨야 함
{
  const fr = P.buildOverrideCss([
    S('.bg-white', 'background-color', 'var(--color-white)'),
    { type: 'group', prelude: '', rules: [S('*, ::backdrop', 'border-color', 'currentcolor')] },
    { type: 'group', prelude: '@media (width >= 820px)', rules: [S('.pc\\:bg-\\[var\\(--front-bg\\)\\]', 'background-color', 'var(--front-bg)')] },
  ], { '--color-white': '#fff' }).css;
  const a = fr.indexOf(D + ' .bg-white{'), b = fr.indexOf(D + ' .pc\\:bg-\\[var\\(--front-bg\\)\\]{background-color:var(--front-bg)}');
  assert(a >= 0 && b > a, 'pc:bg-[var(--front-bg)] 가 같은 스코프로 bg-white 뒤에 (순서 유지)');
  assert(fr.indexOf('currentcolor') < 0, 'preflight 테두리(currentcolor)는 안 냄 — 레이어 밖으로 나오면 입력칸 테두리를 이김');
}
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
  '--nuo-chip-off': 'borderStrong', '--nuo-primary-focus': 'focus', '--nuo-text': 'text', '--nuo-text-strong': 'text', '--nuo-text-muted': 'textMuted',
};
Object.keys(POPUP_ROLE).forEach((k) => {
  const m = new RegExp(k + ':\\s*([^;]+);').exec(darkBlock);
  eq(m && m[1].trim(), P.DARK[POPUP_ROLE[k]], 'popup.css 다크 ' + k);
});
const popupHtml = fs.readFileSync(path.join(EXT, 'popup.html'), 'utf8');
assert(popupHtml.indexOf('themePalette.js') >= 0 && popupHtml.indexOf('themePalette.js') < popupHtml.indexOf('popupTheme.js'), 'popup: themePalette → popupTheme 순서');
['light', 'dark', 'system'].forEach((v) => assert(new RegExp('name="nuoTheme" value="' + v + '"').test(popupHtml), 'popup 테마 라디오 ' + v));

// ── 우리 UI 토큰 (Task 5) — 라이트 = Task 5 전(1e345a9) 각 파일에 박혀 있던 값 그대로 (라이트 픽셀 동일)
vm.runInContext(fs.readFileSync(path.join(EXT, 'styles/nuoTokens.js'), 'utf8'), ctx);
const parseDecl = (s) => {
  const m = {};
  String(s || '').split(';').map((d) => d.trim()).filter(Boolean).forEach((d) => {
    const i = d.indexOf(':');
    m[d.slice(0, i).trim()] = d.slice(i + 1).trim();
  });
  return m;
};
const TOKEN_BASELINE = {
  // 기존 토큰 (값 그대로)
  '--nuo-primary': 'var(--primary, #e4007f)', '--nuo-primary-hover': 'var(--p-primary-hover-color, #c70070)',
  '--nuo-primary-focus': 'var(--primary-focus, #e4007fb3)', '--nuo-gold': '#e9c46a', '--nuo-green': '#66a945',
  '--nuo-neutral-btn': 'var(--center-button-bg, #a1a4ba)', '--nuo-border': 'var(--panel-border, #ddd)',
  '--nuo-field-border': '#d8d8d8', '--nuo-shadow': '0 0 6px var(--panel-shadow, #e1e1e1)',
  '--nuo-pill-bg': '#f2f3f7', '--nuo-pill-border': '#e5e8ee', '--nuo-pill-text': '#657084', '--nuo-ink': '#10213a',
  '--nuo-chip-track': '#f4f4f4', '--nuo-chip-off': '#d9d9d9', '--nuo-text': '#000', '--nuo-text-strong': '#272727',
  '--nuo-text-muted': 'var(--menu-inactive, #626262)', '--nuo-error': '#d93025',
  '--nuo-font': 'SCDream, "Noto Sans KR", sans-serif',
  // 새 토큰 — 출처 = 옛 고정값
  '--nuo-surface': '#fff',                 // calcPartyRow .fld/.ttl · speedPanel 패널·화살표·말풍선 · sampleCard 창·입력 · prefsModal .box · updateToast · matchup .c2
  '--nuo-surface-2': '#f4f4f4',            // matchup span.sp
  '--nuo-tile-empty': '#f5f5f5',           // sampleCard .tl.e
  '--nuo-text-2': '#434343',               // sampleCard .line span · teamBuilderInlineAnnot 결정력·내구력
  '--nuo-text-slate': '#334155',           // sampleCard 확인창 .q/.sub
  '--nuo-text-faint': '#94a3b8',           // speedOutspeedCalc .table-note
  '--nuo-text-off': '#d9d9d9',             // speedPanel 추월 불가 이름 (옛 --nuo-chip-off 공용)
  '--nuo-placeholder': '#9e9e9e',          // sampleCard ::placeholder
  '--nuo-icon': '#808080',                 // teamCopyIcons .ic.slot · sampleCard .cp/.del
  '--nuo-divider': '#d0d0d0',              // sampleCard .tabs i
  '--nuo-grid': '#d9d9d9',                 // matchup 표 선
  '--nuo-grid-head': '#d9d9d9',            // matchup thead 바탕
  '--nuo-btn-ghost': '#EBEBED',            // sampleCard .btn.ghost/.wide.back
  '--nuo-slot-tint': '#ececec',            // teamBuilderFill SLOT_TINT
  '--nuo-party-tint': 'rgba(255, 255, 255, 0.28)', // teamBuilderFill PARTY_TINT
  '--nuo-tip-bg': '#333',                  // 말풍선 (teamCopyIcons·sampleCard·matchup)
  '--nuo-tip-text': '#fff',
  '--nuo-tip-muted': '#bdbdbd',            // teamBuilderInlineAnnot 카드 말풍선 회색 (시안 확정)
  '--nuo-tip-line': 'rgba(255, 255, 255, 0.18)', // teamBuilderInlineAnnot 카드 말풍선 묶음 구분선
  '--nuo-hl-ring': '#333',                 // matchup .chip.hl
  '--nuo-on-fill': '#fff',                 // 분홍·금색·초록·회색 채움 위 흰 글자
  '--nuo-def': '#8FC31F',                  // sampleCard .side.def (사이트 계산 결과창 수비측)
  '--nuo-dialog-border': 'var(--p-surface-200, #e2e8f0)', // prefsModal·sampleCard .box
  '--nuo-mu-immune-bg': '#ececec',         // matchup .g-immune
  '--nuo-mu-total': '#707070',             // matchup 총계 열
  '--nuo-mu-p1-bg': '#FDEEF6', '--nuo-mu-p1': '#D60077',
  '--nuo-mu-p2-bg': '#F9CDE4', '--nuo-mu-p2': '#B90067',
  '--nuo-mu-p3-bg': '#F29AC9', '--nuo-mu-p3': '#8D004F',
  '--nuo-mu-b1-bg': '#EEF4FE', '--nuo-mu-b1': '#356CC7',
  '--nuo-mu-b2-bg': '#D3E2FC', '--nuo-mu-b2': '#3062B4',
  '--nuo-mu-b3-bg': '#A9C7F9', '--nuo-mu-b3': '#285194',
};
eq(parseDecl(ctx.nuoTokensDecl), TOKEN_BASELINE, '라이트 토큰 = 옛 고정값');
const DARK_PREFIX = ':host-context(html[data-nuo-theme="dark"])';
assert(typeof ctx.nuoTokensCss === 'string' && ctx.nuoTokensCss.indexOf(':host { ' + ctx.nuoTokensDecl + ' }') === 0, 'nuoTokensCss 라이트 블록 먼저');
const darkCss = (new RegExp(DARK_PREFIX.replace(/[()[\]"=]/g, '\\$&') + ' \\{([^}]*)\\}').exec(ctx.nuoTokensCss) || [])[1];
assert(darkCss, 'nuoTokensCss 다크 블록 (:host-context)');
eq(darkCss.trim(), ctx.nuoTokensDarkDecl, 'nuoTokensDarkDecl = 다크 블록');
const D5 = P.DARK;
const TOKEN_DARK = {
  'color-scheme': 'dark',
  '--nuo-neutral-btn': D5.button, '--nuo-gold': P.tint('#e9c46a', 0.85), '--nuo-def': P.tint('#8fc31f', 0.85), '--nuo-green': P.tint('#66a945', 0.85), '--nuo-error': D5.error, '--nuo-primary-focus': D5.focus, '--nuo-border': D5.border, '--nuo-field-border': D5.border, '--nuo-shadow': 'none',
  '--nuo-pill-bg': D5.surface2, '--nuo-pill-border': D5.border, '--nuo-pill-text': D5.textMuted, '--nuo-ink': D5.text,
  '--nuo-chip-track': D5.surface2, '--nuo-text-off': D5.textDisabled, '--nuo-text': D5.text, '--nuo-text-strong': D5.text,
  '--nuo-text-muted': D5.textMuted,
  '--nuo-surface': D5.surface1, '--nuo-surface-2': D5.surface2, '--nuo-tile-empty': D5.surface2,
  '--nuo-text-2': D5.text2, '--nuo-text-slate': D5.text2, '--nuo-text-faint': D5.textMuted,
  '--nuo-placeholder': D5.textDisabled, '--nuo-icon': D5.textMuted, '--nuo-divider': D5.borderStrong,
  '--nuo-grid': D5.border, '--nuo-grid-head': D5.surface3, '--nuo-btn-ghost': D5.surface3,
  '--nuo-slot-tint': D5.borderStrong, '--nuo-party-tint': 'rgba(255, 255, 255, 0.2)', '--nuo-tip-bg': D5.borderStrong, '--nuo-tip-text': D5.text, '--nuo-tip-muted': D5.text2, '--nuo-hl-ring': D5.text,
  '--nuo-dialog-border': D5.surface3, '--nuo-mu-immune-bg': D5.surface3, '--nuo-mu-total': D5.textDisabled,
};
const MS = P.MATCHUP_SCALE;
['p', 'b'].forEach((k) => [0, 1, 2].forEach((i) => {
  TOKEN_DARK['--nuo-mu-' + k + (i + 1) + '-bg'] = P.tint(MS[k].base, MS[k].bg[i]);
  TOKEN_DARK['--nuo-mu-' + k + (i + 1)] = P.lighten(MS[k].base, MS.text[i]);
}));
eq(parseDecl(darkCss), TOKEN_DARK, '다크 토큰 = 팔레트 역할');

// 척도 (2026-12-10 사용자 원칙): 상성 1~3단계는 다크에서도 순서가 같고(밝고 진할수록 강함) 이웃 단계 차이가 라이트 이상.
const lum = (h) => { const c = P.parseColor(h); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
['p', 'b'].forEach((k) => {
  const lightBg = ['#fff'].concat([1, 2, 3].map((i) => TOKEN_BASELINE['--nuo-mu-' + k + i + '-bg']));
  const darkBg = [D5.surface1].concat([1, 2, 3].map((i) => TOKEN_DARK['--nuo-mu-' + k + i + '-bg']));
  const darkFg = [1, 2, 3].map((i) => TOKEN_DARK['--nuo-mu-' + k + i]);
  for (let i = 1; i < 4; i++) {
    assert(lum(darkBg[i]) > lum(darkBg[i - 1]), k + i + ' 다크 바탕이 아래 단계보다 밝음');
    assert(contrast(darkBg[i], darkBg[i - 1]) >= contrast(lightBg[i], lightBg[i - 1]) - 0.005, k + i + ' 다크 이웃 차이 >= 라이트');
    assert(contrast(darkFg[i - 1], darkBg[i]) >= 4.5, k + i + ' 다크 글자 대비 4.5');
    if (i > 1) assert(lum(darkFg[i - 1]) > lum(darkFg[i - 2]), k + i + ' 다크 글자가 아래 단계보다 밝음');
  }
});
// 말풍선 회색 = tip 바탕 위 4.5 이상 (라이트·다크)
assert(contrast(TOKEN_BASELINE['--nuo-tip-muted'], TOKEN_BASELINE['--nuo-tip-bg']) >= 4.5, '라이트 tip-muted 대비 4.5');
assert(contrast(TOKEN_DARK['--nuo-tip-muted'], TOKEN_DARK['--nuo-tip-bg']) >= 4.5, '다크 tip-muted 대비 4.5');

// 남은 고정 hex = 허용 목록(KEEP + 타입 색 표 + nuoTokens 의 --nuo-* 정의부)만. 주석은 뺌.
const UI_FILES = ['styles/nuoTokens.js', 'styles/calcPartyRow.js', 'styles/teamCopyIcons.js', 'styles/speedPanel.js',
  'styles/sampleCard.js', 'styles/partyMatchup.js', 'styles/prefsModalCss.js', 'calcFill.js', 'partyMatchup.js',
  'sampleLibrary.js', 'speedOutspeedCalc.js', 'teamBuilderFill.js', 'teamBuilderInlineAnnot.js', 'updateToast.js', 'styles/themeAsk.js', 'themeAsk.js'];
const allowHex = new Set(P.KEEP.concat(Object.values(P.TYPE_CARD_BG).map((h) => h.toLowerCase())));
const pmSrc = fs.readFileSync(path.join(EXT, 'partyMatchup.js'), 'utf8');
const chipTable = (/var CHIP = \{[\s\S]*?\};/.exec(pmSrc) || [''])[0];
assert(chipTable, 'partyMatchup 타입 배지 표 CHIP');
(chipTable.match(/#[0-9a-fA-F]{6}/g) || []).forEach((h) => allowHex.add(h.toLowerCase()));
const strayHex = [];
UI_FILES.forEach((f) => {
  let src = fs.readFileSync(path.join(EXT, f), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[\s,;])\/\/.*$/gm, '$1');
  if (f === 'styles/nuoTokens.js') src = src.replace(/^\s*'--nuo-[\w-]+:.*$/gm, '');
  (src.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).forEach((h) => {
    if (!allowHex.has(h.toLowerCase())) strayHex.push(f + ' ' + h);
  });
});
eq(strayHex, [], '우리 UI 파일에 남은 고정 색');
// 다크에서 줄이는 밝은 채움(금색·연두·초록)을 rgb() 로 박으면 위 hex 검사를 피해 다크에서 라이트 그대로 남음 (2026-12-10 스피드 패널 토글 실례) → 토큰만
const dimRgb = Object.values(P.FILL).map((h) => { const c = P.parseColor(h); return new RegExp('rgba?\\(\\s*' + c.r + ',\\s*' + c.g + ',\\s*' + c.b + '\\b'); });
const strayFill = [];
UI_FILES.forEach((f) => {
  const src = fs.readFileSync(path.join(EXT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  dimRgb.forEach((re) => { if (re.test(src)) strayFill.push(f + ' ' + re.source); });
});
eq(strayFill, [], '밝은 채움색을 rgb() 로 박은 곳 (var(--nuo-gold|def|green) 로)');
const slSrc = fs.readFileSync(path.join(EXT, 'sampleLibrary.js'), 'utf8');
assert(!/TYPE_BG\s*=\s*\{/.test(slSrc) && /nuoThemePalette/.test(slSrc), 'sampleLibrary 박스 카드 = themePalette.TYPE_CARD_BG (사본 없음)');
vm.runInContext(fs.readFileSync(path.join(EXT, 'styles/sampleCard.js'), 'utf8'), ctx);
assert(ctx.nuoSampleCardCss.includes(DARK_PREFIX + ' [style*="--nuo-card-dk"]'), '박스 카드 다크 = 인라인 물들임 변수');
assert(/html\[data-nuo-theme="dark"\] \.nuo-fmt-tb-ann/.test(fs.readFileSync(path.join(EXT, 'teamBuilderInlineAnnot.js'), 'utf8')), '파티 인라인 숫자 다크 (문서 <style>)');

console.log('smoke-theme OK');
