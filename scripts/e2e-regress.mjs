// 확장 회귀 확인 — "원래 되던 게 아직 되나". 진짜 Chrome + 언팩 extension/ 을 chrome-devtools-mcp(stdio)로 LLM 없이 돌림.
//   node scripts/e2e-regress.mjs          판정 (실패 있으면 exit 1)
//   node scripts/e2e-regress.mjs --dump   관찰값만 출력 (기대값 갱신용)
// 수동 실행만 — 실행마다 사이트 페이지·API 요청이 나가서 커밋 전 훅에 넣지 않음 (BACKLOG §6, 2026-12-12 사용자).
// 파티 복사 장면은 넣지 않음 — URL 옵션이 켜지면 공유 등록 POST.
// 새 기능 실측은 DevTools MCP 로 직접 보고, 확인이 끝나면 그 장면을 여기 SCENES 에 추가.
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DUMP = process.argv.includes('--dump');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT = path.join(ROOT, 'extension');

// 기대값 — 계산을 일부러 바꾸면 여기도 고침 (--dump 로 새 값 확인).
const EXPECT = {
  // 헤라크로스 근성+화염구슬, 공격 실수값 32 노력치, 객기·인파이트 — 카드 인라인 숫자 (data-nuo-tb-ann 글자)
  partyAnn: ['(37100)', '(47700)', '35827/43369'],
  // 계산기 #1 칩 자동입력 뒤 공격 측 칸
  // item '' = 사이트 계산기 공격 쪽 도구 목록(cal_att)에 화염구슬이 없어 bridge 가 비움 (calcFillBridge lookupEquipmentObj, BACKLOG). cc 화상 = 구슬 규칙, hp 100 = 칩이 HP% 복원
  calcFill: { name: '헤라크로스', ability: '근성', item: '', cc: '화상', hp: 100 },
  // F1 기술 칩 = 1번 칸 공격 기술 (파티 장면에서 넣은 객기, 인파이트)
  moveChips: ['객기', '인파이트'],
  // 둘째 칩 클릭 뒤 — 기술만 바뀌고 손으로 바꾼 랭크업·상태이상은 그대로 (moveOnly, 사용자 2026-12-12 B안)
  afterChip: { move: '인파이트', rankup: 2, cc: '맹독' },
};

// 전역 chrome-devtools-mcp 의 bin (새 의존성 없음 — claude mcp get chrome-devtools 와 같은 설치본)
function mcpEntry() {
  const dir = path.join(execSync('npm root -g').toString().trim(), 'chrome-devtools-mcp');
  const bin = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).bin;
  return path.join(dir, typeof bin === 'string' ? bin : Object.values(bin)[0]);
}

const t0 = Date.now();
const ms = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
// --isolated 필수: 전용 프로필은 대화형 DevTools MCP 크롬과 충돌 ("already running", 2026-12-12)
const p = spawn(process.execPath, [mcpEntry(), '--categoryExtensions', '--usageStatistics=false', '--performanceCrux=false', '--isolated', '--viewport', '1400x900', '--filesystemRoot', EXT], { stdio: ['pipe', 'pipe', 'ignore'] });
let buf = ''; const waiters = new Map(); let id = 0;
p.stdout.on('data', (d) => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.id != null && waiters.has(m.id)) { waiters.get(m.id)(m); waiters.delete(m.id); }
  }
});
p.on('exit', (c) => { if (waiters.size) { console.error('MCP 서버가 끝남 (code ' + c + ')'); process.exit(2); } });
const rpc = (method, params) => new Promise((res) => { const i = ++id; waiters.set(i, res); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: i, method, params }) + '\n'); });
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args || {} });
  const txt = (r.result && r.result.content || []).map((c) => c.text || '').join('\n');
  if (r.error || (r.result && r.result.isError)) throw new Error(name + ': ' + (r.error ? r.error.message : txt).slice(0, 400));
  return txt;
}
// evaluate_script 결과 = 본문 안 ```json 블록
async function ev(pageId, fn) {
  let txt;
  // 새 프로필 첫 /party 로드 직후 페이지가 한 번 더 이동해 문맥이 사라짐 (2026-12-12, HEAD 에서도 재현) — 그때만 다시 시도.
  for (let k = 0; ; k++) {
    try { txt = await call('evaluate_script', { pageId, function: fn }); break; } catch (e) {
      if (k >= 3 || !/Execution context was destroyed/.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  const m = /```json\n([\s\S]*?)\n```/.exec(txt);
  return m ? JSON.parse(m[1]) : undefined;
}
// 페이지 안에서 cond 가 참이 될 때까지 폴링 (고정 sleep 대신). 시간 초과 = null.
const until = (pageId, cond, timeout = 10000) => ev(pageId, `async () => {
  const end = Date.now() + ${timeout};
  while (Date.now() < end) { let v; try { v = (${cond})(); } catch (e) {} if (v) return v; await new Promise((r) => setTimeout(r, 200)); }
  return null;
}`);
// 스냅샷에서 줄 정규식으로 찾아 클릭 (trusted 클릭이라 우리 Shadow 버튼도 됨). 못 찾으면 false.
async function clickLine(pageId, re) {
  const line = (await call('take_snapshot', { pageId })).split('\n').find((l) => re.test(l));
  if (!line) return false;
  await call('click', { pageId, uid: /uid=(\S+)/.exec(line)[1] });
  return true;
}
const hosts = (pageId) => ev(pageId, "() => [...document.querySelectorAll('[data-nuo-inject]')].map((h) => h.getAttribute('data-nuo-inject')).sort()");

const results = [];
function check(name, ok, got) {
  results.push({ name, ok: !!ok });
  console.log((ok ? '  ok   ' : '  FAIL ') + name + ((ok && !DUMP) || got === undefined ? '' : '  → ' + JSON.stringify(got)));
}
// --dump 면 기대값 비교 대신 관찰값 출력 (expected = null 이어도 같음)
function checkEq(name, got, expected) {
  if (DUMP || expected == null) { console.log('  dump ' + name + '  → ' + JSON.stringify(got)); return; }
  check(name, JSON.stringify(got) === JSON.stringify(expected), { got, expected });
}

// 새 프로필 = 첫 방문 테마 창 → 사용법 창. 닫아야 뒤 화면이 스냅샷에 나옴.
// 창 = body 직계 Shadow host(sample-dialog)라 document 쿼리로는 버튼이 안 보임 → 스냅샷으로 클릭. 한 번 닫으면 저장돼 다음 페이지엔 안 뜸.
let onboarded = false;
async function dismissOnboarding(pageId) {
  if (onboarded) return;
  for (let k = 0; k < 2; k++) {
    if (!(await until(pageId, "() => (window.__e2eDlg = document.querySelector('[data-nuo-inject=\"sample-dialog\"]'))", 6000))) break;
    if (!(await clickLine(pageId, /button "(확인|괜찮습니다)"/))) break;
    // 테마 창이 닫히자마자 사용법 창이 같은 표식으로 열림 → "표식 없음" 대신 "그 창이 아님"을 기다림
    await until(pageId, "() => document.querySelector('[data-nuo-inject=\"sample-dialog\"]') !== window.__e2eDlg", 3000);
  }
  onboarded = true;
}

// 사이트 "설정" 창 → "도우미누오 설정" 칸 → 환경설정 모달 (MAINTENANCE §4-6)
async function siteSettings(pageId, label) {
  check(label + ' 사이트 "설정" 버튼', await clickLine(pageId, /button "설정"/));
  const entry = await until(pageId, "() => document.querySelector('[data-nuo-inject=\"prefs-site-settings\"]')", 5000);
  check(label + ' "도우미누오 설정" 칸', entry);
  if (!entry) return;
  check(label + ' 칸 클릭', await clickLine(pageId, /button "도우미누오 설정"/));
  check(label + ' 환경설정 모달 열림', await until(pageId, "() => !!document.getElementById('nuo-fmt-prefs-modal-host')", 5000));
}

const SCENES = [
  ['파티: 우리 버튼, 카드 인라인 숫자, 스피드 패널, 박스', async (pid) => {
    await call('navigate_page', { pageId: pid, type: 'url', url: 'https://smartnuo.com/party' });
    await dismissOnboarding(pid);
    const h = await until(pid, "() => { const k = [...document.querySelectorAll('[data-nuo-inject]')].map((h) => h.getAttribute('data-nuo-inject')); return ['prefs-entry', 'prefs-settings', 'tb-party-copy'].every((x) => k.includes(x)) && k; }");
    check('파티 우리 host (박스 줄, 설정, 파티 복사)', h, await hosts(pid));
    // 도감은 우리 host 보다 늦게 올 수 있음 (/api/pokemon, 2026-12-12 실측) — 빈 배열 [] 이면 find 가 undefined
    check('파티 도감 로드', await until(pid, "() => { const s = window.__NUXT__.state; return ['gen9', 'champions'].some((k) => (s['$spokemon_list.' + k] || []).length > 0); }"));
    // 1번 칸 = 헤라크로스 근성+화염구슬 (사이트 store 직접 — 파티는 만져도 됨, CLAUDE §4)
    await ev(pid, `async () => {
      const s = window.__NUXT__.state; const inp = s['$sparty.input'];
      const list = [s['$spokemon_list.gen9'], s['$spokemon_list.champions']].find((l) => l && l.length);
      if (!inp.pokemon.name || inp.pokemon.name_kr !== '헤라크로스') {
        inp.pokemon.name = list.find((x) => x.kr === '헤라크로스');
        await new Promise((r) => setTimeout(r, 600));
      }
      const pk = inp.pokemon;
      pk.ability = '근성';
      pk.equipment = { en: 'Flame Orb', kr: '화염구슬' };
      pk.stats.attack.value = 32;
      const mv = (id, en, kr, t, tk, bp) => ({ name: { id, name: en, kr, type: t, base_power: bp, category: 'Physical' }, name_kr: kr, type: tk, power: bp, damage_class: 'Physical' });
      pk.moves[0] = mv('facade', 'Facade', '객기', 'Normal', '노말', 70);
      pk.moves[1] = mv('closecombat', 'Close Combat', '인파이트', 'Fighting', '격투', 120);
      return true;
    }`);
    const ann = await until(pid, "() => { const a = [...document.querySelectorAll('[data-nuo-tb-ann]')].map((e) => e.textContent.trim()).filter(Boolean); return a.length && a.slice(0, 6); }");
    check('카드 인라인 숫자 뜸', ann, ann);
    checkEq('카드 인라인 숫자 값', ann, EXPECT.partyAnn);
    // 스피드 패널 = 파티 페이지 스피드 실수값 칸 옆 (speedOutspeedCalc — /speed 라우트가 아님)
    check('스피드 패널', await until(pid, "() => !!document.getElementById('nuo-fmt-speed-outspeed-host')"));
    check('박스 버튼 클릭', await clickLine(pid, /button "박스, 저장한 샘플과 파티"/));
    check('박스 창 열림', await until(pid, "() => !!document.querySelector('[data-nuo-inject=\"sample-dialog\"]')", 5000));
  }],
  ['계산기: 내 파티 줄, 자동입력, 설정 칸', async (pid) => {
    await call('navigate_page', { pageId: pid, type: 'url', url: 'https://smartnuo.com/' });
    await dismissOnboarding(pid);
    const h = await until(pid, "() => { const k = [...document.querySelectorAll('[data-nuo-inject]')].map((h) => h.getAttribute('data-nuo-inject')); return k.filter((x) => x.startsWith('calc-party-')).length === 2 && k; }");
    check('계산기 양쪽 "내 파티" 줄', h, await hosts(pid));
    // 칩 클릭이 덮어쓰는지 보려고 공격 측을 다른 값으로 미리 채움 (계산기 state = 새로고침으로 원복)
    await ev(pid, "() => { const a = window.__NUXT__.state['$scalculator.champions.attacker']; a.cc = { en: 'Toxic', kr: '맹독' }; a.hp_percent = 33; a.ability = { en: 'torrent', kr: '급류' }; return true; }");
    check('#1 칩 클릭', await clickLine(pid, /button "#1 슬롯"/));
    const a = await until(pid, "() => { const a = window.__NUXT__.state['$scalculator.champions.attacker']; return a.name && a.name.kr === '헤라크로스' && { name: a.name.kr, ability: a.ability && a.ability.kr, item: a.equipment && a.equipment.kr, cc: a.cc && a.cc.kr, hp: a.hp_percent }; }", 8000);
    check('자동입력 = 헤라크로스', a, a);
    checkEq('자동입력 칸 값', a, EXPECT.calcFill);
    await siteSettings(pid, '계산기');
  }],
  ['계산기: 기술 칩 (F1)', async (pid) => {
    await call('navigate_page', { pageId: pid, type: 'url', url: 'https://smartnuo.com/' });
    await dismissOnboarding(pid);
    await until(pid, "() => document.querySelectorAll('[data-nuo-inject^=\"calc-party-\"]').length === 2");
    check('#1 칩 클릭', await clickLine(pid, /button "#1 슬롯"/));
    const chipTexts = "() => { const h = document.querySelector('[data-nuo-inject=\"calc-move-chips\"]'); const r = h && h.shadowRoot; return r && r.querySelector('.wrap.open') && [...r.querySelectorAll('.chip')].map((b) => b.textContent); }";
    const chips = await until(pid, chipTexts, 8000);
    check('기술 칩 줄 열림', chips, chips);
    checkEq('기술 칩 = 슬롯 공격 기술', chips, EXPECT.moveChips);
    await ev(pid, "() => { const a = window.__NUXT__.state['$scalculator.champions.attacker']; a.rankup = 2; a.cc = { en: 'Toxic', kr: '맹독' }; return true; }");
    check('둘째 칩 클릭', await clickLine(pid, new RegExp('button "' + (chips && chips[1]) + '"')));
    const after = await until(pid, "() => { const a = window.__NUXT__.state['$scalculator.champions.attacker']; return a.move && a.move.name && a.move.name.kr === " + JSON.stringify(chips && chips[1]) + " && { move: a.move.name.kr, rankup: a.rankup, cc: a.cc && a.cc.kr }; }", 8000);
    check('칩 = 기술만 바뀜', after, after);
    checkEq('칩 클릭 뒤 칸 값', after, EXPECT.afterChip);
    // 교체 두 번 = 처음 칩 (양쪽 기억 맞바꿈). 수비측이 비면 사이트가 교체를 alert 로 막음 → 사이트에서 직접 고른 것처럼 종만 넣음.
    await ev(pid, "() => { const s = window.__NUXT__.state; s['$scalculator.champions.defender'].name = s['$spokemon_list.champions'].find((x) => x.kr === '갸라도스'); return true; }");
    check('교체 1', await clickLine(pid, /button "교체"/));
    await until(pid, "() => window.__NUXT__.state['$scalculator.champions.attacker'].name.kr !== '헤라크로스' || null", 3000);
    check('교체 2', await clickLine(pid, /button "교체"/));
    await until(pid, "() => window.__NUXT__.state['$scalculator.champions.attacker'].name.kr === '헤라크로스'", 3000);
    checkEq('교체 두 번 뒤 칩', await until(pid, chipTexts, 3000), EXPECT.moveChips);
  }],
  ['스피드: 내 파티 줄, 설정 칸', async (pid) => {
    await call('navigate_page', { pageId: pid, type: 'url', url: 'https://smartnuo.com/speed' });
    await dismissOnboarding(pid);
    check('스피드 "내 파티" 줄', await until(pid, "() => [...document.querySelectorAll('[data-nuo-inject]')].some((h) => h.getAttribute('data-nuo-inject').startsWith('calc-party-'))"), await hosts(pid));
    await siteSettings(pid, '스피드');
  }],
];

try {
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'nuo-e2e-regress', version: '0' } });
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  await call('install_extension', { path: EXT });
  // 크롬이 처음 연 탭을 그대로 씀 (new_page 를 하면 빈 about:blank 탭이 앞에 남아 진행이 안 보임)
  const pid = Number(/(\d+):/.exec(await call('list_pages'))[1]);
  for (const [name, run] of SCENES) {
    console.log('■ ' + name + ' (' + ms() + ')');
    try { await run(pid); } catch (e) { check(name + ' — 예외', false, String(e.message || e)); }
  }
} finally {
  p.kill();
}
const fail = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - fail}/${results.length} 통과, ${ms()}`);
process.exit(fail ? 1 : 0);
