/**
 * 다크 테마 색 표 + 순수 함수 (스펙 docs/superpowers/specs/2026-12-09-dark-theme-design.md).
 * 다크 색은 전부 여기 한 곳 — 값 하나 바꾸면 사이트 재매핑·정적 CSS·우리 토큰이 같이 바뀜 (Q20).
 * 바꾼 뒤 = node scripts/generate-theme-css.js (styles/themeDark.css 재생성, smoke-theme 가 최신 여부 검사).
 * 콘텐츠(document_start)·팝업·Node 공용. chrome API 안 씀, DOM 은 setDarkAttr 가 받은 요소만.
 */
(function (g) {
  'use strict';

  /**
   * 시안 b (살짝 푸른 어두운 회색) — 2026-12-09 실제 사이트 목업으로 시안 a 와 비교 후 사용자 확정.
   * 버린 시안 a (중성 검정, Linear 식): bg #0f1011 · surface #17181a → #1e2023 → #26282b · border #2a2c30.
   * 원칙 (Linear·GitHub 다크): 높이 = 표면 단계 + 가는 테두리 (그림자 안 씀), 글자는 순백 대신 4단계.
   */
  var DARK = {
    bg: '#0f1419',            // 사이트 --front-bg 자리
    surface1: '#161c22',      // 패널·카드 (bg-white)
    surface2: '#1d242b',      // 입력·떠 있는 것
    surface3: '#252d35',      // hover·칩 트랙
    border: '#2a323b',
    borderStrong: '#3a444f',
    button: '#3a434e',        // 가운데 버튼 (--center-button-bg #a1a4ba)
    text: '#e8ecf0',          // #000 · #272727
    text2: '#c2c9d1',         // #434343
    textMuted: '#8b949e',     // #626262
    textDisabled: '#5a636d',  // #d9d9d9 글자
    error: '#f2665c',         // --nuo-error #d93025 — 그대로면 surface1 위 3.60 (라이트 4.77) → 같은 빨강을 밝혀 5.58 (2026-12-10 디자인 리뷰)
    focus: '#e4007f',         // 포커스 링 — 라이트 #e4007fb3(70%)는 칩 트랙 surface2 위 2.17 → 불투명 3.44 (WCAG 1.4.11 3:1, 2026-12-10 디자인 리뷰)
    // 버린 대안 (2026-12-10 목업 후 사용자 철회): 분홍 글자만 밝힘(#ec4da5, 3.76→5.04)·카드 위 분홍/파랑 숫자 밝힘 —
    // 채움 분홍(칩·버튼)과 글자 분홍이 눈에 띄게 달라짐. 사이트 라이트도 카드 숫자 2.70 이라 그대로 둠.
    // 말풍선 바탕 (우리 --nuo-tip-bg + 사이트 자체 말풍선 bg-[#333], SITE_MAP.bg 에서 연결 — 한 화면에서 두 말풍선이 같은 색이어야 함).
    // 2026-12-12 사용자 육안 비교로 확정. 카드(타입 물들임 ~#27313c) 위 1.15~1.23 / 패널 #161c22 위 1.09 / 바탕 위 1.18, 링 없음 (사이트에 없는 모양).
    // 버린 안: #333 (라이트와 같지만 카드 위 1.01~1.08 이라 안 보임), borderStrong #3a444f (라이트보다 눈에 띄게 밝음),
    // #2a323b (카드와 같은 색 1.02), #181e24 (패널과 구분이 육안으로 매우 어려움 1.02), #12171c (바탕·패널과 1.03~1.05).
    tipBg: '#1d242b',
    dim: 'rgba(0, 0, 0, 0.6)' // 다이얼로그 뒤 어둡게
  };

  /**
   * 파티 카드 물들임 비율 — 표면 1 에 타입 색을 이만큼 섞음 (2026-12-09 목업, 사용자 "카드는 물들임").
   * 0.28 → 0.18 (2026-12-10 사용자): 카드 위 분홍 32·파랑 0 대비 1.6/2.0 → 2.2/2.8. 0.12 는 더 잘 보이지만 타입 색 차이가 사라져 탈락.
   */
  var CARD_TINT = 0.18;
  /**
   * 물들인 뒤 OKLab 밝기(L)만 이만큼 낮춤 — 색상·채도는 그대로 (2026-12-10 목업 후 사용자 선택 B).
   * 흰 글자 최소 대비 8.58 → 10.46. 버린 대안 A = 물들임 0.12 (같은 어둡기지만 타입끼리 가장 가까운 쌍 차이 0.004 → 0.002 로 옅어짐).
   */
  var CARD_DARKEN = 0.05;

  /**
   * 상성표 분홍(약점)·파랑(반감) 1~3단계 다크 값 (2026-12-10 사용자 목업 선택). 라이트는 단계가 오를수록 진함 →
   * 다크는 단계가 오를수록 바탕을 밝고 진하게(표면 1 에 기준색을 bg 비율만큼), 글자를 흰색 쪽으로 text 비율만큼.
   * bg 비율 = 이웃 단계 대비가 라이트(분홍 1.12·1.26·1.45 / 파랑 1.10·1.18·1.31) 이상인 최소값, 파랑 2단계(0.25배)만
   * 0.5배와 확실히 갈리게 조금 더 (사용자). 글자는 흰색에 가깝게 (사용자 — "숫자는 밝은 게 낫다").
   * 탈락안 = 바탕을 라이트 진한 글자색의 물들임으로 (단계가 오를수록 어두워져 4배 < 2배로 역전).
   * smoke-theme 가 순서·이웃 대비를 검사.
   */
  var MATCHUP_SCALE = {
    p: { base: '#e4007f', bg: [0.19, 0.385, 0.62] },
    b: { base: '#4184f3', bg: [0.09, 0.25, 0.45] },
    text: [0.82, 0.92, 0.97]
  };

  /**
   * 파티 카드 타입 파스텔 — 사이트 번들 list 컴포넌트 규칙 그대로 (sampleLibrary 박스 카드도 이 표를 씀).
   * 사이트는 카드에 인라인 `background: rgb(r, g, b)` 로 넣음 (2026-12-09 실측).
   */
  var TYPE_CARD_BG = {
    normal: '#E3E3E3', fire: '#F8BFBF', water: '#BFD9FB', grass: '#C6E3BF', electric: '#FEEDB3', ice: '#C6F4FF',
    fighting: '#FFD9B3', poison: '#DEC6F0', ground: '#DECBBD', flying: '#DAEAFB', psychic: '#FBC6D7', bug: '#DEE3BA',
    rock: '#E7E6DA', ghost: '#D5C6D5', dragon: '#CBD0F6', dark: '#CBC6C6', steel: '#D0E3EA', fairy: '#FBD5FB'
  };

  /**
   * 사이트 색 매핑 (2026-12-09 /party·/ 실측). 키 = 소문자 #rrggbb, 값 = DARK 역할 (드물게 직접 hex).
   * 같은 색도 속성에 따라 역할이 다름 (#d9d9d9 글자 = 비활성, 테두리 = 테두리). 없는 무채색은 mapSiteColor 가 자동 처리.
   */
  var SITE_MAP = {
    bg: {
      '#ffffff': 'surface1', '#e6f1f5': 'bg', '#f8fafc': 'surface2', '#f1f5f9': 'surface2', '#f2f3f7': 'surface2',
      '#f4f4f4': 'surface2', '#f5f5f5': 'surface2',
      // 랭크 카드 아이콘 원 (흰 카드 위 1.09). 자동 = 카드와 1.03 이라 안 보임, surface2 = 1.09 → 사이 1.06 (2026-12-10 사용자)
      '#f2f5f8': '#1b2128',
      '#e2e8f0': 'surface3', '#d9d9d9': 'surface3', '#a1a4ba': 'button',
      // 사이트 말풍선 (파티 "복사 완료" 등, `bg-[#333]`) — 우리 말풍선과 같은 tipBg (2026-12-12). / 와 /party 에서 로드된 번들 48개 중 이 색 바탕은 말풍선 1곳뿐 (2026-12-12, /speed·/docs·/rank 의 늦게 로드되는 청크는 미확인 — 월 1회 점검 때 같이)
      '#333333': 'tipBg'
    },
    fg: {
      '#000000': 'text', '#272727': 'text', '#10213a': 'text', '#1e293b': 'text', '#0f172a': 'text',
      '#434343': 'text2', '#334155': 'text2', '#475569': 'text2',
      '#626262': 'textMuted', '#657084': 'textMuted', '#64748b': 'textMuted', '#94a3b8': 'textMuted',
      '#d9d9d9': 'textDisabled'
    },
    border: {
      '#dddddd': 'border', '#d8d8d8': 'border', '#d9d9d9': 'border', '#e0e0e0': 'border', '#e1e1e1': 'border',
      '#e5e8ee': 'border', '#e2e8f0': 'border', '#ececec': 'border', '#cbd5e1': 'borderStrong'
    }
  };

  /** 무채색이어도 바꾸지 않는 색 (유채색은 원래 안 바꿈 — 명시용). */
  /**
   * 다크에서 채움(바탕·테두리)만 표면 쪽으로 줄이는 색 — 금색 ▲▼ 버튼 #e9c46a, 수비측 연두 #8fc31f,
   * 파티 SP 배지·파티 복사 줄 초록 #66a945 (`bg-[#66A945]`). 사이트 풀 타입 칩은 #3fa129 인라인이라 무관 (2026-12-10 /rank 실측).
   * 그대로면 다크 표면 위 금색 대비 10.27 로 화면에서 가장 튐 → 85% 만 남김 (2026-12-10 목업 후 사용자 선택 — 15%; 25% 는 황토색이 됨).
   * 분홍 #e4007f 는 안 줄임 (글자 분홍과 달라짐 — 3번 철회와 같은 이유).
   * 글자색(fg)은 그대로.
   */
  var FILL_DIM = 0.85;
  var FILL = { gold: '#e9c46a', def: '#8fc31f', green: '#66a945' };
  var DIM_FILLS = [FILL.gold, FILL.def, FILL.green];

  /**
   * 계산기 체력 슬라이더 — 사이트가 인라인 `--hp-fill`·`--hp-bg` 로 칠함 (번들 2026-12-10: >50 #8FC31F/#DFFF9B, >20 #f9b014/#f8d929,
   * 그 밑 #ce394c/#ffdcdb). 다크 = 채움은 FILL_DIM, 빈 칸은 채움색을 표면에 HP_TRACK 만큼 (밝은 파스텔 빈 칸이 다크에서 튐).
   * 채움/빈칸 대비: 초록 1.89→4.23, 노랑 1.33→4.57, 빨강 3.83→2.41 (빨강만 라이트보다 낮음 — 알면서 둠, 채움은 표면 위 3.0 으로 잘 보임).
   */
  var HP_FILLS = ['#8fc31f', '#f9b014', '#ce394c'];
  var HP_TRACK = 0.2;

  var KEEP = ['#e4007f', '#c70070', '#a8005c', '#e9c46a', '#66a945', '#4184f3'];

  /** 사이트 :root 변수 → DARK 역할 이름 또는 값. 사이트 :root 보다 셀렉터가 구체적이라 이김. */
  var SITE_VARS = {
    '--front-bg': 'bg',
    '--panel-border': 'border',
    '--panel-shadow': 'transparent', // 다크 = 그림자 대신 테두리 (Q18)
    '--center-button-bg': 'button',
    '--menu-inactive': 'textMuted',
    '--menu-separator': 'border',
    '--p-surface-0': 'surface1',
    '--p-surface-50': 'surface2',
    '--p-surface-100': 'surface2',
    '--p-surface-200': 'surface3',
    '--p-surface-300': 'border',
    '--p-surface-400': 'textMuted',
    '--p-surface-500': 'textMuted',
    '--p-surface-600': 'text2',
    '--p-surface-700': 'text2',   // PrimeVue 입력칸 글자 #334155 (목업 실측)
    '--p-surface-800': 'text',
    '--p-surface-900': 'text',
    '--p-surface-950': 'text'
  };

  var NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };

  /** CSS 색 문자열 → {r,g,b,a} (0~255, a 0~1). 못 읽으면 null (oklch 등 — 그 색은 유지됨). */
  function parseColor(str) {
    if (typeof str !== 'string') return null;
    var s = str.trim().toLowerCase();
    var m, v;
    if (NAMED[s]) { v = NAMED[s]; return { r: v[0], g: v[1], b: v[2], a: v[3] }; }
    if ((m = /^#([0-9a-f]{3,8})$/.exec(s))) {
      var h = m[1];
      if (h.length === 3 || h.length === 4) h = h.replace(/./g, function (c) { return c + c; });
      if (h.length !== 6 && h.length !== 8) return null;
      return {
        r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? Math.round(parseInt(h.slice(6, 8), 16) / 255 * 1000) / 1000 : 1
      };
    }
    if ((m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s))) {
      return { r: +m[1], g: +m[2], b: +m[3], a: alpha(m[4]) };
    }
    if ((m = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(s))) {
      return { r: Math.round(m[1] * 255), g: Math.round(m[2] * 255), b: Math.round(m[3] * 255), a: alpha(m[4]) };
    }
    return null;
  }

  function alpha(t) {
    if (t == null) return 1;
    return t.charAt(t.length - 1) === '%' ? parseFloat(t) / 100 : +t;
  }

  function hex2(n) { var t = Math.max(0, Math.min(255, Math.round(n))).toString(16); return t.length < 2 ? '0' + t : t; }
  function toHex(c) { return '#' + hex2(c.r) + hex2(c.g) + hex2(c.b); }

  /** 알파 1 이면 #rrggbb, 아니면 rgba() — 원래 알파를 보존. */
  function withAlpha(hex, a) {
    if (a >= 1) return hex;
    var c = parseColor(hex);
    return 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + a + ')';
  }

  function luminance(c) { return (Math.max(c.r, c.g, c.b) + Math.min(c.r, c.g, c.b)) / 510; } // HSL L
  /** 무채색 판정 = 채도(chroma) 0.08 이하. HSL 채도는 아주 밝은 색(#e6f1f5)에서 부풀어서 안 씀. */
  function isNeutral(c) { return (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255 <= 0.08; }

  function mix(a, b, t) {
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: 1 };
  }

  /**
   * 사이트 라이트 색 → 다크 색. kind = 'bg' | 'fg' | 'border'. 바꾸지 않을 색이면 null.
   * 순서: 못 읽음·투명 → null, KEEP → null, 표(SITE_MAP) → 역할 색, 유채색 → null, 무채색 → 자동.
   * 자동 (Q17): 배경 = 밝은 회색만 표면 1~3 사이로 (어두운 배경·오버레이는 유지),
   *            글자 = 어두운 회색만 밝게 (밝은 글자 = 채움 위 흰 글자라 유지), 테두리 = 밝은 회색만 테두리 색.
   */
  function mapSiteColor(str, kind) {
    var r = mapSiteColorInfo(str, kind);
    return r ? r.value : null;
  }

  /** mapSiteColor + 자동 처리 여부 ({ value, auto, hex }) — 생성기가 "매핑 안 된 색" 목록을 만들 때. */
  function mapSiteColorInfo(str, kind) {
    var c = parseColor(str);
    if (!c || c.a === 0) return null;
    var hex = toHex(c);
    if (kind !== 'fg' && DIM_FILLS.indexOf(hex) >= 0) return { value: withAlpha(tint(hex, FILL_DIM), c.a), auto: false, hex: hex };
    if (KEEP.indexOf(hex) >= 0) return null;
    var table = SITE_MAP[kind] || SITE_MAP.bg;
    if (table[hex]) return { value: withAlpha(DARK[table[hex]] || table[hex], c.a), auto: false, hex: hex }; // 역할 이름 또는 직접 hex
    if (!isNeutral(c)) return null;
    var l = luminance(c);
    var v;
    if (kind === 'fg') {
      if (l >= 0.5) return null;
      v = DARK[l < 0.2 ? 'text' : l < 0.33 ? 'text2' : 'textMuted'];
    } else {
      if (l < 0.5) return null;
      if (kind === 'border') v = DARK.border;
      // 흰색(1.0) → 표면 1, 그보다 어두울수록 표면 3 쪽 (0.75 이하는 표면 3).
      else v = toHex(mix(parseColor(DARK.surface1), parseColor(DARK.surface3), Math.min(1, (1 - l) / 0.25)));
    }
    return { value: withAlpha(v, c.a), auto: true, hex: hex };
  }

  /* ===== 사이트 스타일시트 재매핑 (스펙 §6.3 B) ===== */

  var COLOR_TOKEN = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|color\(srgb[^)]*\)|\b(?:white|black)\b/g;

  /** 속성 → 매핑 종류. null = 안 다룸 (커스텀 속성 정의 등). */
  function kindOf(prop) {
    if (prop.charAt(0) === '-' && prop.charAt(1) === '-') return null;
    if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' ||
        prop === 'text-decoration-color' || prop === 'fill' || prop === 'stroke') return 'fg';
    // text-shadow = 배경 취급: 랭크 순위 숫자의 흰 1px 테두리(text-shadow 4방향, 2026-12-11 실측)가 카드 바탕색을 따라가게.
    if (prop === 'background' || prop === 'background-color' || prop === 'text-shadow') return 'bg';
    if (prop === 'box-shadow') return 'shadow';
    if (prop === 'outline' || prop === 'outline-color' || prop === 'column-rule-color') return 'border';
    if (/^border(-|$)/.test(prop) && !/radius|width|style|image|spacing|collapse/.test(prop)) return 'border';
    return null;
  }

  /** 값 전체가 var(--x[, 폴백]) 이면 풀어 줌. SITE_VARS 변수 = 정적 CSS 가 바꾸므로 null (안 건드림). */
  function resolveVar(value, vars) {
    var m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)$/.exec(value.trim());
    if (!m) return value;
    if (SITE_VARS[m[1]]) return null;
    if (vars && vars[m[1]] != null) return String(vars[m[1]]).trim();
    return m[2] ? m[2].trim() : null;
  }

  function mapValue(value, kind, notes) {
    var toks = value.match(COLOR_TOKEN);
    if (!toks) return null;
    if (kind === 'shadow') {
      // 밝은 회색 그림자 = 다크에선 뿌옇게 번짐 → 없앰 (Q18). 유채색·어두운 그림자는 그대로.
      for (var i = 0; i < toks.length; i++) {
        var c = parseColor(toks[i]);
        if (!c || !isNeutral(c) || luminance(c) < 0.5) return null;
      }
      return 'none';
    }
    var changed = false;
    var out = value.replace(COLOR_TOKEN, function (tok) {
      var r = mapSiteColorInfo(tok, kind);
      if (!r) return tok;
      changed = true;
      if (r.auto) {
        var note = kind + ' ' + r.hex;
        if (notes.indexOf(note) < 0) notes.push(note);
      }
      return r.value;
    });
    return changed ? out : null;
  }

  /** 최상위 쉼표로만 나눔 (:is(a, b) 안 쉼표는 그대로). */
  function splitSelectors(sel) {
    var parts = [], depth = 0, start = 0, i, ch;
    for (i = 0; i < sel.length; i++) {
      ch = sel.charAt(i);
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ',' && depth === 0) { parts.push(sel.slice(start, i).trim()); start = i + 1; }
    }
    parts.push(sel.slice(start).trim());
    return parts.filter(function (p) { return p; });
  }

  /** 중첩 셀렉터 풀기: & = 부모, & 없으면 부모의 자손. */
  function nestSelector(sel, parent) {
    if (!parent) return sel;
    var ps = splitSelectors(parent);
    var p = ps.length > 1 ? ':is(' + parent + ')' : parent;
    return splitSelectors(sel).map(function (s) {
      return s.indexOf('&') >= 0 ? s.replace(/&/g, p) : p + ' ' + s;
    }).join(', ');
  }

  function scopeSelector(sel) {
    return splitSelectors(sel).map(function (s) {
      if (s === ':root' || s === 'html') return SCOPE;
      if (/^html(?=[\s.:[>+~#])/.test(s)) return SCOPE + s.slice(4);
      if (s.indexOf(':root') === 0) return SCOPE + s.slice(5);
      return SCOPE + ' ' + s;
    }).join(',');
  }

  /**
   * 사이트 규칙(CSSOM 모양 일반 객체) → 다크 덮어쓰기 CSS.
   *   rules = [{ type:'style', selectorText, style:[{prop,value,important}], rules?:[…중첩] } | { type:'group', prelude:'@media …' | '' (@layer 펼침), rules }]
   *   vars  = :root 커스텀 속성 값 (Tailwind v4 이름 색 = var(--color-white) 를 풀기 위함)
   * → { css, unmapped: ['bg #f0f0f0', …] } — unmapped = 표(SITE_MAP)에 없어 자동 뒤집기로 처리한 색 (MAINTENANCE 점검용).
   * 생성 규칙은 @layer 밖 → Tailwind @layer utilities 를 순서와 무관하게 이김.
   */
  function buildOverrideCss(rules, vars) {
    var notes = [];
    function walk(list, parentSel) {
      var out = '';
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r.type === 'group') {
          var inner = walk(r.rules || [], parentSel);
          if (inner) out += r.prelude ? r.prelude + '{' + inner + '}' : inner;
          continue;
        }
        if (r.type !== 'style' || !r.selectorText) continue;
        if (/:host/.test(r.selectorText)) continue;
        var sel = nestSelector(r.selectorText, parentSel);
        var decls = [];
        var style = r.style || [];
        for (var j = 0; j < style.length; j++) {
          var d = style[j];
          var kind = kindOf(d.prop);
          if (!kind) continue;
          var raw = resolveVar(d.value, vars);
          var v = raw == null ? null : mapValue(raw, kind, notes);
          // Tailwind 변형 클래스(셀렉터에 `\:` — pc:·hover:·focus: …)는 안 바꾸는 색도 원래 값 그대로 같은 스코프로 냄.
          // 바꾼 규칙만 다크 속성으로 구체성이 올라가면 변형이 기본 클래스에 짐. 실례 (2026-12-10 사용자): 바깥 틀
          // `bg-white pc:bg-[var(--front-bg)]` 에서 다크 .bg-white 만 이겨 틀이 패널과 같은 색 (라이트 = 하늘 틀 위 흰 패널·헤더).
          // 버린 대안: 모든 색 선언을 냄 — @layer base 의 preflight `*{border-color:currentcolor}` 가 레이어 밖으로 나와
          // PrimeVue 입력칸 테두리를 이김 (전부 글자색), CSS 569KB (실측).
          if (v == null && !/\\:/.test(sel)) continue;
          decls.push(d.prop + ':' + (v == null ? d.value.trim() : v) + (d.important ? ' !important' : ''));
        }
        if (decls.length) out += scopeSelector(sel) + '{' + decls.join(';') + '}';
        if (r.rules && r.rules.length) out += walk(r.rules, sel);
      }
      return out;
    }
    return { css: walk(rules || [], ''), unmapped: notes };
  }

  /** 저장 가능한 테마 값인지 — themeBoot(사이트)·popupTheme(팝업) 공용. */
  function isPref(v) { return v === 'light' || v === 'dark' || v === 'system'; }

  /** 'light' | 'dark' | 'system' (+ OS 다크 여부) → 실제 적용 'dark' | 'light'. 모르는 값·미설정 = 라이트. */
  function resolveTheme(pref, systemDark) {
    if (pref === 'dark') return 'dark';
    if (pref === 'system' && systemDark) return 'dark';
    return 'light';
  }

  /**
   * 첫 방문 테마 질문을 띄울지 (스펙 §6.6). got = chrome.storage.local.get([STORAGE_KEY, ASKED_KEY]) 결과.
   * 이미 물었거나(Q13) 팝업에서 먼저 골랐으면(Q16) 안 물음. 모바일 폭 = 안 묻고 플래그도 안 세움 (Q15 — PC 로 오면 물음).
   */
  function shouldAskTheme(got, isPc) {
    return !!isPc && !!got && !got[ASKED_KEY] && got[STORAGE_KEY] == null;
  }

  /** 표면 1 에 hex 를 t 만큼 섞은 #rrggbb (다크 물들임). */
  function tint(hex, t) {
    return toHex(mix(parseColor(DARK.surface1), parseColor(hex), t));
  }

  /** hex 를 흰색 쪽으로 t 만큼 섞은 #rrggbb. */
  function lighten(hex, t) {
    return toHex(mix(parseColor(hex), parseColor('#ffffff'), t));
  }

  function srgbToLin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function linToSrgb(v) { return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }

  /** #rrggbb 의 OKLab 밝기만 dL 낮춤 (색상·채도 유지). 변환 행렬 = Björn Ottosson OKLab. */
  function darkenL(hex, dL) {
    var c = parseColor(hex);
    var r = srgbToLin(c.r), g = srgbToLin(c.g), b = srgbToLin(c.b);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    var L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s - dL;
    var A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    var B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
    m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
    s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
    return toHex({
      r: linToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      g: linToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193872 * s),
      b: linToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
    });
  }

  /** 파티 카드 파스텔 → 다크 물들인 색 #rrggbb (물들임 + 밝기만 낮춤). */
  function cardTint(hex) {
    return darkenL(tint(hex, CARD_TINT), CARD_DARKEN);
  }

  var SCOPE = 'html[data-nuo-theme="dark"]';

  /**
   * 테마가 바뀌는 순간 이 속성을 한 프레임 붙여 transition 을 끔 — 안 끄면 사이트·우리 칩의 색 transition 이 한꺼번에 돌아
   * 전환이 번져 보임 (2026-12-10 디자인 리뷰). 끄는 규칙 = buildStaticCss(사이트) · nuoTokensCss(우리 Shadow) · popup.css.
   */
  var SWITCH_ATTR = 'data-nuo-theme-switching';

  /** root(<html>)에 다크 속성을 켜고 끔. 실제로 바뀔 때만 transition 을 두 프레임 뒤까지 끔 (바뀐 색이 그려진 다음 풂). */
  function setDarkAttr(root, dark) {
    if (dark === root.hasAttribute('data-nuo-theme')) return;
    root.setAttribute(SWITCH_ATTR, '');
    if (dark) root.setAttribute('data-nuo-theme', 'dark');
    else root.removeAttribute('data-nuo-theme');
    var raf = g.requestAnimationFrame || function (f) { setTimeout(f, 16); };
    raf(function () { raf(function () { root.removeAttribute(SWITCH_ATTR); }); });
  }

  /**
   * 저장 키 (chrome.storage.local + 사이트 localStorage 사본). nuo_fmt_theme 는 못 씀 — ~2026-09-23 팝업 자체 테마가
   * 같은 이름·같은 값(light/dark/system)으로 쓰고 지우지 않아, 그때 다크를 고른 사용자가 업데이트하자마자 다크가 됨
   * (2026-12-09 개발 프로필 실측). 옛 키는 background onInstalled(update) 가 지움.
   */
  var STORAGE_KEY = 'nuo_fmt_siteTheme';
  var ASKED_KEY = 'nuo_fmt_themeAsked';
  /**
   * 새 설치 표시 — background onInstalled(install) 가 true 로 두고(SW 는 이 파일을 안 불러 리터럴), themeAsk.js 가 읽어
   * 첫 창 제목(인사 vs "다크 모드가 새로 생겼어요")을 정함, 사용법 창이 닫히면 지움 (사용자 2026-12-10).
   */
  var FIRST_RUN_KEY = 'nuo_fmt_firstRun';
  /** README 사용법 절 — 팝업 발 "사용법" 링크와 첫 방문 사용법 창이 같이 씀. 제목이 바뀌면 smoke-onboarding 이 실패. */
  var GUIDE_URL = 'https://github.com/douminuo/douminuo#기능-소개-및-사용법';

  function f3(n) { return String(Math.round(n * 1000) / 1000); }
  /** SVG 필터 한 개를 data URI 로 — CSS 만으로 걸림 (DOM 에 <svg> 안 넣음, Chrome 2026-12-11 실측). sRGB 로 계산해 hex 값이 그대로 나옴. */
  function svgFilter(body) {
    var svg = "<svg xmlns='http://www.w3.org/2000/svg'><filter id='f' color-interpolation-filters='sRGB'>" + body.replace(/"/g, "'") + '</filter></svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '#f")';
  }

  /** 정적 다크 CSS (manifest content_scripts.css — DOM 생성 전 주입해 흰 번쩍임 방지). 전환 순간 규칙 하나 빼고 전부 SCOPE 아래. */
  function buildStaticCss() {
    var vars = Object.keys(SITE_VARS).map(function (k) {
      var v = SITE_VARS[k];
      return k + ':' + (DARK[v] || v);
    }).join(';');
    var out = [
      '/* 생성물 — node scripts/generate-theme-css.js (원본 = extension/themePalette.js). 손으로 고치지 말 것. */',
      SCOPE + '{color-scheme:dark;background:' + DARK.bg + ';' + vars + '}',
      SCOPE + ' body{background:' + DARK.bg + ';color:' + DARK.text + '}'
    ];
    Object.keys(TYPE_CARD_BG).forEach(function (t) {
      var c = parseColor(TYPE_CARD_BG[t]);
      out.push(SCOPE + ' [style*="background: rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')"]{background:' + cardTint(TYPE_CARD_BG[t]) + ' !important}');
    });
    out.push(SCOPE + ' [style*="solid rgb(224, 224, 224)"]{border-color:' + DARK.border + ' !important}');
    // 카드 능력치 숫자 = 인라인 `color: rgb(39, 39, 39)` (32 = 분홍, 0 = 파랑, 그 밖 = 이 색 — 2026-12-10 실측). 인라인이라 생성기가 못 봄.
    out.push(SCOPE + ' [style*="color: rgb(39, 39, 39)"]{color:' + DARK.text + ' !important}');
    // 사이트 카드 배경 = TYPE[first_type] || "white" — 새로고침 직후 도감이 오기 전 ~1초 흰 카드 (2026-12-09 사용자 실측).
    out.push(SCOPE + ' [style*="background: white"]{background:' + DARK.surface1 + ' !important}');
    // 빈 슬롯 그림 = 흰 바탕 + #f2f2f2 1px 모눈(13px 간격) PNG 680×240, `url(…) center / cover` — 빈 칸, 그리고 새로고침 직후
    // 슬롯 데이터가 오기 전 모든 카드에 깔림 (2026-12-09 실측). 다크 = 표면 + 옅은 모눈. 5.8px = 13px × 카드 축소비(~0.44).
    var grid = 'rgba(255, 255, 255, 0.04)';
    out.push(SCOPE + ' [style*="data:image/png"][style*="cover"]{background:' +
      'linear-gradient(' + grid + ' 1px, transparent 1px) 0 0 / 5.8px 5.8px,' +
      'linear-gradient(90deg, ' + grid + ' 1px, transparent 1px) 0 0 / 5.8px 5.8px,' +
      DARK.surface1 + ' !important}');
    HP_FILLS.forEach(function (h) {
      out.push(SCOPE + ' [style*="--hp-fill"][style*="' + h + '" i]{--hp-fill:' + tint(h, FILL_DIM) + ' !important;--hp-bg:' + tint(h, HP_TRACK) + ' !important}');
    });
    // 사이트 그림은 사본을 만들지 않고 CSS 필터로 그릴 때만 바꿈 — 사이트 자산을 확장에 넣지 않기 위함 (2026-12-11 사용자).
    // 파티 카드 노력치 아이콘 6개 = 검정 한 색 PNG (방패 둘은 안이 흰색). 검정 → 능력치 숫자색, 흰 안쪽 → 투명(카드 바탕).
    var tx = parseColor(DARK.text);
    out.push(SCOPE + ' img.h-\\[11px\\][src^="data:image/png"]{filter:' + svgFilter(
      '<feColorMatrix type="matrix" values="0 0 0 0 ' + f3(tx.r / 255) + ' 0 0 0 0 ' + f3(tx.g / 255) + ' 0 0 0 0 ' + f3(tx.b / 255) +
      ' -0.333 -0.333 -0.333 1 0"/>') + '}');
    // 버린 대안: 상단 로고 text.svg 의 검정 누오 얼굴을 필터로 밝힘 — 하늘색 머리 위 선이 옅어져 원본 유지 (2026-12-11 사용자).
    var sw = 'html[' + SWITCH_ATTR + ']';
    out.push(sw + ' *,' + sw + ' *::before,' + sw + ' *::after{transition:none !important}');
    return out.join('\n') + '\n';
  }

  g.nuoThemePalette = {
    DARK: DARK,
    FILL_DIM: FILL_DIM,
    FILL: FILL,
    MATCHUP_SCALE: MATCHUP_SCALE,
    TYPE_CARD_BG: TYPE_CARD_BG,
    KEEP: KEEP,
    SITE_VARS: SITE_VARS,
    SCOPE: SCOPE,
    STORAGE_KEY: STORAGE_KEY,
    SWITCH_ATTR: SWITCH_ATTR,
    setDarkAttr: setDarkAttr,
    ASKED_KEY: ASKED_KEY,
    FIRST_RUN_KEY: FIRST_RUN_KEY,
    GUIDE_URL: GUIDE_URL,
    parseColor: parseColor,
    mapSiteColor: mapSiteColor,
    buildOverrideCss: buildOverrideCss,
    isPref: isPref,
    resolveTheme: resolveTheme,
    shouldAskTheme: shouldAskTheme,
    tint: tint,
    lighten: lighten,
    cardTint: cardTint,
    darkenL: darkenL,
    buildStaticCss: buildStaticCss
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
