'use strict';

/**
 * 첫 방문 안내·설정창 smoke (플랜 docs/archive/2026-12-10-popup-onboarding-redesign.md).
 *   node scripts/smoke-onboarding.js
 * 사용법 링크(README 앵커)·새 설치 표시 키가 세 곳(themePalette·background·README)에서 어긋나지 않게.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const EXT = path.join(ROOT, 'extension');
const ctx = { console };
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'themePalette.js'), 'utf8'), ctx);
const P = ctx.nuoThemePalette;

function assert(cond, msg) { if (!cond) throw new Error(msg); }

// ── 새 설치 표시 키 — SW 는 themePalette 를 안 불러 리터럴로 씀
assert(P.FIRST_RUN_KEY === 'nuo_fmt_firstRun', 'FIRST_RUN_KEY');
const bg = fs.readFileSync(path.join(EXT, 'background.js'), 'utf8');
assert(/reason === 'install'/.test(bg), 'background onInstalled install 분기');
assert(bg.indexOf("'nuo_fmt_firstRun'") >= 0 || /nuo_fmt_firstRun\s*:/.test(bg), 'background 가 nuo_fmt_firstRun 저장');

// ── 사용법 링크 = README 제목 앵커 (제목이 바뀌면 링크가 조용히 맨 위로 감 → 여기서 실패)
function ghAnchor(title) {
  return title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
}
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const anchors = readme.split(/\r?\n/).filter((l) => /^#{1,6} /.test(l)).map((l) => ghAnchor(l.replace(/^#+ /, '')));
const m = /^https:\/\/github\.com\/douminuo\/douminuo#(.+)$/.exec(P.GUIDE_URL || '');
assert(m, 'GUIDE_URL 형식: ' + P.GUIDE_URL);
assert(anchors.indexOf(m[1]) >= 0, 'GUIDE_URL 앵커가 README 제목에 없음: ' + m[1]);

// ── 팝업 — popup.js·popupTheme.js 가 붙는 id·name, 확정 문구 (스펙 "설정창")
const popup = fs.readFileSync(path.join(EXT, 'popup.html'), 'utf8');
['optUrls', 'optReal', 'optPow', 'optBulk', 'optSd', 'tbInlineEnabled', 'simpleSpeedCalcEnabled', 'updateNoticeEnabled', 'popupVersion', 'popupGuide']
  .forEach((id) => assert(popup.indexOf('id="' + id + '"') >= 0, 'popup id ' + id));
['light', 'dark', 'system'].forEach((v) => assert(new RegExp('name="nuoTheme" value="' + v + '"').test(popup), 'popup 테마 라디오 ' + v));
['스마트누오의 테마를 변경합니다', '파티 리스트에 결정력과 내구력을 표시합니다', '스피드 실수치 옆에 추월표를 표시합니다',
  '샘플 텍스트에 포함할 항목입니다', '업데이트되면 스마트누오에 알림을 표시합니다']
  .forEach((t) => assert(popup.indexOf(t + '<') >= 0, 'popup 문구(마침표 없이) ' + t));
assert(!/font-size:\s*10px/.test(fs.readFileSync(path.join(EXT, 'popup.css'), 'utf8')), 'popup.css 10px 글자 없음');

// ── 첫 방문 창 제목 (사용자 2026-12-10: "새로 생겼어요", 사용법 창은 새 설치·기존 사용자 둘 다)
const ask = fs.readFileSync(path.join(EXT, 'themeAsk.js'), 'utf8');
assert(ask.indexOf("'다크 모드가 새로 생겼어요'") >= 0 && ask.indexOf('새로 생겼습니다') < 0, 'themeAsk 기존 사용자 제목');
assert(!/if \(firstRun\)[\s\S]{0,40}openGuide/.test(ask), '사용법 창이 새 설치에만 묶이지 않음');

console.log('smoke-onboarding OK');
