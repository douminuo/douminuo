/**
 * 사이트 스타일시트 다크 재매핑 — document_start 에 로드, 시트가 붙을 때마다 훑음 (스펙 §6.3 B).
 * 사이트 CSSOM → nuoThemePalette.buildOverrideCss → <style id="nuo-theme-remap"> 하나.
 * 생성 규칙은 전부 html[data-nuo-theme="dark"] 아래라 라이트에서도 미리 만들어 둠 (전환이 즉시).
 * 클래스 이름 대신 색 값 기준이라 사이트 번들이 바뀌어도 같은 색이면 따라감.
 * <head> 와 <html> 속성만 만짐 — hydration 대상 트리 밖 (content 규칙).
 * 개발용: 표에 없어 자동 뒤집기로 처리한 색 = 이 <style> 의 data-unmapped (MAINTENANCE 월 1회 확인).
 */
(function (g) {
  'use strict';

  var P = g.nuoThemePalette;
  if (!P || typeof P.buildOverrideCss !== 'function') return;

  var STYLE_ID = 'nuo-theme-remap';
  var styleEl = null;
  // shortcut: 먼저 훑은 시트는 그 뒤에 생긴 :root 변수로 다시 만들지 않음 — 2026-12-12 실측 :root 변수 138개가 전부 맨 앞 인라인 시트 하나라 문제없음.
  // 라우트 청크 CSS 가 :root 변수를 정의하기 시작하면 vars 가 늘 때 parts 노드의 __nuoThemeSheet 를 비워 다시 훑음.
  var vars = {};
  var unmapped = [];
  var timer = null;

  function ensureStyle() {
    if (styleEl && styleEl.isConnected) return styleEl;
    styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(styleEl);
    }
    return styleEl;
  }

  function prelude(r) {
    if (typeof CSSLayerBlockRule !== 'undefined' && r instanceof CSSLayerBlockRule) return '';
    if (typeof CSSMediaRule !== 'undefined' && r instanceof CSSMediaRule) return '@media ' + r.conditionText;
    if (typeof CSSSupportsRule !== 'undefined' && r instanceof CSSSupportsRule) return '@supports ' + r.conditionText;
    if (typeof CSSContainerRule !== 'undefined' && r instanceof CSSContainerRule) return '@container ' + (r.containerName ? r.containerName + ' ' : '') + r.containerQuery;
    return null; // @keyframes·@font-face 등 = 안 다룸
  }

  /** CSSOM → buildOverrideCss 입력 (일반 객체). :root 커스텀 속성은 vars 에 모음. */
  function toPlain(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.selectorText != null && r.style) {
        var style = [];
        for (var j = 0; j < r.style.length; j++) {
          var prop = r.style[j];
          var value = r.style.getPropertyValue(prop);
          if (prop.charAt(0) === '-' && prop.charAt(1) === '-') {
            if (r.selectorText.indexOf(':root') >= 0 && vars[prop] == null) vars[prop] = value.trim();
            continue;
          }
          style.push({ prop: prop, value: value, important: r.style.getPropertyPriority(prop) === 'important' });
        }
        out.push({ type: 'style', selectorText: r.selectorText, style: style, rules: r.cssRules && r.cssRules.length ? toPlain(r.cssRules) : null });
      } else if (r.cssRules) {
        var pre = prelude(r);
        if (pre != null) out.push({ type: 'group', prelude: pre, rules: toPlain(r.cssRules) });
      }
    }
    return out;
  }

  function sheetRules(sheet) {
    try { return sheet.cssRules; } catch (e) { return null; } // 교차 출처 = 건너뜀
  }

  /** 시트마다 만든 다크 CSS ({ node, css }) — 같은 <style> 의 내용이 바뀌면 그 칸만 다시 만듦. */
  var parts = [];


  /** 새 시트·내용이 바뀐 시트를 훑어 다크 CSS 를 다시 씀. 떨어져 나간 노드의 칸은 버림. */
  function scan() {
    timer = null;
    var sheets = document.styleSheets;
    var fresh = [];
    var i;
    for (i = 0; i < sheets.length; i++) {
      var s = sheets[i];
      var node = s.ownerNode;
      if (!node || node.id === STYLE_ID) continue;
      if (s.href && s.href.indexOf('chrome-extension:') === 0) continue;
      var rules = sheetRules(s);
      if (!rules) continue;
      // 서명 = 시트 객체 + 규칙 수. <style> 내용을 갈아 끼우면 브라우저가 시트 객체를 새로 만듦 (PrimeVue useStyle 등),
      // insertRule 은 규칙 수로. 글자 수 서명은 같은 길이 교체를 놓쳐서 안 씀 (2026-12-12 실측).
      if (node.__nuoThemeSheet === s && node.__nuoThemeLen === rules.length) continue;
      node.__nuoThemeSheet = s;
      node.__nuoThemeLen = rules.length;
      fresh.push({ node: node, plain: toPlain(rules) }); // vars 를 먼저 다 모으려고 변환만
    }
    var before = parts.length;
    parts = parts.filter(function (p) { return p.node.isConnected; });
    if (!fresh.length && parts.length === before) return;
    for (i = 0; i < fresh.length; i++) {
      var res = P.buildOverrideCss(fresh[i].plain, vars);
      // 바뀐 시트는 제자리에서 교체 — 우리 규칙끼리의 순서 = 사이트 시트 순서 (뒤 시트가 이김) 유지
      var at = -1;
      for (var q = 0; q < parts.length; q++) if (parts[q].node === fresh[i].node) at = q;
      if (at >= 0) parts[at].css = res.css;
      else parts.push({ node: fresh[i].node, css: res.css });
      for (var k = 0; k < res.unmapped.length; k++) {
        if (unmapped.indexOf(res.unmapped[k]) < 0) unmapped.push(res.unmapped[k]);
      }
    }
    if (!parts.length && !styleEl) return;
    var el = ensureStyle();
    el.textContent = parts.map(function (p) { return p.css; }).join('');
    if (unmapped.length) el.setAttribute('data-unmapped', unmapped.join(', '));
  }

  function later() {
    if (!timer) timer = setTimeout(scan, 0);
  }

  // 시트가 붙는 시점: 파싱 중 <link>·<style>, Nuxt 라우트 청크 <link> (SPA 이동), 앱이 넣는 <style>, 내용을 갈아 끼우는 <style>.
  // 파싱 중엔 문서 전체(head 가 아직 없음), DOMContentLoaded 뒤엔 <head> 안(내용 변경 포함)과 body 직계만 — Vue 가 body 안쪽을 계속 바꿔도 콜백이 안 돎.
  // shortcut: insertRule 로만 바뀐 시트는 MutationObserver 에 안 잡힘 — 다음 시트가 붙을 때 서명(규칙 수)으로 같이 훑음.
  var mo = new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var t = records[i].target;
      var own = t.nodeType === 1 ? t : t.parentNode; // characterData = 글자 노드
      if (own && own.nodeName === 'STYLE' && own.id !== STYLE_ID) later();
      var added = records[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        var n = added[j];
        if (n.nodeName === 'LINK') n.addEventListener('load', later);
        else if (n.nodeName === 'STYLE' && n.id !== STYLE_ID) later();
      }
      var gone = records[i].removedNodes;
      for (j = 0; j < gone.length; j++) {
        if ((gone[j].nodeName === 'STYLE' || gone[j].nodeName === 'LINK') && gone[j].id !== STYLE_ID) later(); // 떨어진 시트 칸 버림
      }
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener('DOMContentLoaded', function () {
    mo.disconnect();
    if (document.head) mo.observe(document.head, { childList: true, subtree: true, characterData: true });
    if (document.body) mo.observe(document.body, { childList: true });
    scan();
  });
  g.addEventListener('load', scan);
  scan();
})(typeof globalThis !== 'undefined' ? globalThis : self);
