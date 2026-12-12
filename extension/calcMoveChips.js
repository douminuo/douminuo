/**
 * F1 계산기 기술 칩 (2026-12-12 확정 B1) — 공격측 기술명 줄(기술명, 타입, 위력) 바로 아래 띠.
 *
 *  - 공격측을 내 파티 또는 박스 샘플로 자동입력했을 때만 보임: calcFill 이 기억한 슬롯(nuoCalcFillApi.filled)과
 *    지금 이름 칸 값이 같을 때. 직접 다른 포켓몬을 고르거나 초기화하면 닫힘, 교체면 calcFill 이 기억을 맞바꿈.
 *  - 칩 = 그 슬롯의 공격 기술 (slotRead.attackMoves — 변화기, 글자만 친 기술 빠짐), 이름만, 슬롯 순서.
 *    켜짐 = 기술명 칸 값과 같은 칩 (드롭다운으로 같은 기술을 골라도 켜짐).
 *  - 칩 클릭 = 그 칸 기술로 공격측 전체 재적용 (calcFill.orchestrateCalcFillFromSlot 의 moveIndex — 이유는 거기 주석).
 *  - 사이트 칸(이름 + 기술 + 체력)은 고정 높이(h-[174px])라 문서 <style> + 속성 마커로 풂 (content 규칙 "사이트 요소 크기 변경").
 * 사람 보이는 글 = 기술 이름뿐 (aria-label 없음).
 */
(function () {
  'use strict';

  var CS = globalThis.nuoCsCommon || {};
  var SL = globalThis.nuoSlotRead;
  var SEC_ATTR = 'data-nuo-chip-sec';
  var SEC_STYLE_ID = 'nuo-chip-sec-style';

  function mapErr(code) {
    return typeof globalThis.mapCalcFillError === 'function' ? globalThis.mapCalcFillError(code) : String(code || '');
  }

  /** 공격측 "기술명" 글자 leaf (수비측엔 없음). */
  function moveLeaf() {
    return CS.findTextLeaves(/^기술명$/)[0] || null;
  }

  /**
   * 기술명 줄 = 기술명 leaf 의 조상 중 공격측 "포켓몬 이름" leaf 를 품지 않는 가장 높은 것 (그 부모 = 고정 높이 칸).
   * Tailwind 클래스 대신 글자 앵커 (MAINTENANCE §4-6).
   */
  function findMoveRow() {
    var leaf = moveLeaf();
    var nameLeaf = CS.findTextLeaves(/^포켓몬 이름$/)[0];
    if (!leaf || !nameLeaf) return null;
    var el = leaf;
    while (el.parentElement && el.parentElement !== document.body && !el.parentElement.contains(nameLeaf)) el = el.parentElement;
    return el.parentElement && el.parentElement !== document.body ? el : null;
  }

  function ensureSecStyle() {
    if (document.getElementById(SEC_STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = SEC_STYLE_ID;
    st.textContent = '[' + SEC_ATTR + ']{height:auto !important;min-height:var(--nuo-chip-sec-min)}';
    (document.head || document.documentElement).appendChild(st);
  }

  function build(root, host) {
    var api = globalThis.nuoCalcFillApi;
    root.innerHTML = '<style>' + (globalThis.nuoTokensCss || '') + ':host{all:initial;display:block}' +
      (globalThis.nuoCalcMoveChipsCss || '') + '</style><div class="wrap"><div class="inner" inert><div class="bar" role="group" aria-label="공격 기술"></div></div></div>';
    var wrap = root.querySelector('.wrap');
    var inner = root.querySelector('.inner');
    var bar = root.querySelector('.bar');

    // 닫힌 상태 칸 높이 = 원래 값 그대로 (min-height), 열리면 띠만큼 늘어남.
    var sec = host.parentElement;
    sec.style.setProperty('--nuo-chip-sec-min', sec.offsetHeight + 'px');
    ensureSecStyle();
    sec.setAttribute(SEC_ATTR, '');

    var lastKey = null;
    var curSlot = null;
    var busy = false;

    function render() {
      if (!api || !SL) return;
      var m = api.filled('attacker');
      var wasOpen = wrap.classList.contains('open');
      // 기억도 없고 닫혀 있으면 할 일 없음 — 250ms 마다 문서를 훑지 않게.
      if (!m && !wasOpen) return;
      var name = api.nameValue('attacker');
      var moves = m && name && name === m.shownName ? SL.attackMoves(m.slot) : [];
      var open = moves.length > 0;
      var key = moves.map(function (x) { return x.i + ':' + x.ko; }).join('|');
      // 닫힐 땐 버튼을 그대로 둬 접히는 동안 내용이 보이게. 목록이 바뀔 때만 다시 만듦 (포커스·전환 유지).
      if (open && key !== lastKey) {
        bar.textContent = '';
        moves.forEach(function (x) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip';
          b.textContent = x.ko;
          b.setAttribute('data-i', String(x.i));
          bar.appendChild(b);
        });
        lastKey = key;
      }
      if (open) curSlot = m.slot;
      if (open !== wasOpen) {
        wrap.classList.toggle('open', open);
        inner.inert = !open;
      }
      if (!open) return;
      var cur = api.inputValueNear(moveLeaf());
      [].forEach.call(bar.children, function (b) {
        var p = String(b.textContent === cur);
        if (b.getAttribute('aria-pressed') !== p) b.setAttribute('aria-pressed', p);
      });
    }

    bar.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.chip') : null;
      if (!b || busy || !curSlot || !api) return;
      busy = true;
      api.fillFromSlot(curSlot, 'attacker', parseInt(b.getAttribute('data-i'), 10)).then(function () {
        busy = false;
        render();
      }, function (err) {
        busy = false; // 오류 표시 규칙: busy 해제 후 alert
        window.alert(mapErr(err && err.message));
      });
    });

    var timer = setInterval(render, 250);
    if (api) api.onChange(render);
    render();
    return function teardown() {
      clearInterval(timer);
      // onChange 해제 API 는 없음 — render 가 끊긴 root 만 만지므로 무해. shortcut: 재삽입마다 콜백이 쌓임, 많아지면 offChange 추가.
      api = null;
      sec.removeAttribute(SEC_ATTR);
      sec.style.removeProperty('--nuo-chip-sec-min');
      if (!document.querySelector('[' + SEC_ATTR + ']')) {
        var st = document.getElementById(SEC_STYLE_ID);
        if (st) st.parentNode.removeChild(st);
      }
    };
  }

  function init() {
    if (typeof CS.keepInjected !== 'function') return;
    CS.keepInjected({
      key: 'calc-move-chips',
      enabled: CS.isCalculatorRoute,
      find: function () {
        var row = findMoveRow();
        return row ? { parent: row.parentElement, before: row.nextElementSibling } : null;
      },
      build: build
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
