'use strict';
/** extension/showdownImport.js smoke — 파싱·EV→SP·실수치·이름·조립 (스펙 2026-11-20 showdown-import). */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const EXT = path.join(__dirname, '..', 'extension');
const ctx = { console, URL };
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
for (const f of ['slotRead.js', 'showdownImport.js']) vm.runInContext(fs.readFileSync(path.join(EXT, f), 'utf8'), ctx);
const SI = ctx.nuoShowdownImport;
const J = (f) => JSON.parse(fs.readFileSync(path.join(EXT, f), 'utf8'));
const docs = { moveTags: J('moveTags.json'), natureKo: J('natureKoMap.json'), natureMul: J('natureStatMul.json'), typeKo: J('typeKoMap.json'), megaStones: J('megaStones.json') };
function assert(c, m) { if (!c) throw new Error(m); }
const eq = (g, w, m) => assert(JSON.stringify(g) === JSON.stringify(w), m + ': got ' + JSON.stringify(g) + ' want ' + JSON.stringify(w));

// ── parse
const text = [
  'Zard (Charizard) (M) @ Charizardite X  ',
  'Ability: Blaze',
  'Level: 50',
  'Shiny: Yes',
  'EVs: 4 HP / 252 Atk / 252 Spe',
  'Adamant Nature',
  'IVs: 0 Atk',
  '- Flare Blitz',
  '- Dragon Claw / Outrage',
  '-Earthquake',
  '- Swords Dance',
  '- Roost',
  '', '', '',
  'Mr. Mime @ Focus Sash',
  'Tera Type: Water',
  '- Psychic',
].join('\r\n');
const sets = SI.parse(text);
eq(sets.length, 2, '세트 2개 (빈 줄 여러 개)');
eq([sets[0].nick, sets[0].species, sets[0].item, sets[0].ability, sets[0].level, sets[0].nature], ['Zard', 'Charizard', 'Charizardite X', 'Blaze', 50, 'Adamant'], '첫 줄·머리 줄');
eq(sets[0].moves, ['Flare Blitz', 'Dragon Claw', 'Earthquake', 'Swords Dance'], '기술 4개·대안 첫 것·- 붙음');
eq([sets[1].nick, sets[1].species, sets[1].tera, sets[1].level, sets[1].evs], ['', 'Mr. Mime', 'Water', 50, null], '닉 없음·레벨 기본 50');
eq(SI.parse('Pikachu (F)')[0].species, 'Pikachu', '성별만');
eq(SI.parse(''), [], '빈 글');
eq(SI.parse('=== [gen9] A ===\n\nPikachu\n\n=== [gen9] B ===\nEevee').map((x) => x.species), ['Pikachu', 'Eevee'], '여러 팀 머리 줄 무시');

// ── EV → SP (스펙 §4.3)
eq(SI.evsToSp([4, 252, 0, 0, 0, 252]), [2, 32, 0, 0, 0, 32], 'H4 A252 S252 → 66 채움');
eq(SI.evsToSp([0, 252, 0, 0, 0, 252]), [0, 32, 0, 0, 0, 32], 'A252 S252 = 일부러 비움');
eq(SI.evsToSp([4, 252, 4, 0, 4, 244]), [1, 32, 1, 0, 1, 31], '이미 66');
eq(SI.evsToSp([0, 252, 128, 0, 128, 0]), [0, 32, 17, 0, 17, 0], '잃은 2 포인트');
eq(SI.evsToSp([6, 252, 0, 0, 0, 252]), [2, 32, 0, 0, 0, 32], 'H6 = H4');
eq(SI.evsToSp([0, 32, 0, 0, 0, 32]), [0, 32, 0, 0, 0, 32], 'SP 그대로');
eq(SI.evsToSp([4, 0, 0, 0, 0, 0]), [4, 0, 0, 0, 0, 0], '모호한 고전 EV = SP 로 읽음 (Review Focus)');
eq(SI.evsToSp([0, 300, 0, 0, 0, 0]), [0, 32, 0, 0, 0, 0], '252 초과 = 32');
eq(SI.evsToSp(null), [0, 0, 0, 0, 0, 0], 'EVs 없음');

// ── 실수치 (실측: 메가리자몽X 고집 A32 = 200, H0 = 153)
const zardX = { hp: 78, attack: 130, defense: 111, special_attack: 130, special_defense: 85, speed: 100 };
const st = SI.realStats(zardX, [0, 32, 0, 0, 0, 32], 50, docs.natureMul.bySlug.adamant);
eq([st.hp.real, st.attack.real, st.special_attack.real, st.speed.real, st.attack.value], [153, 200, 135, 152, 32], '실수치');

// ── 이름
const taken = { '리자몽': true };
eq(SI.uniqueName('리자몽', taken), '리자몽 2', '겹침 → 2');
eq(SI.uniqueName('리자몽', taken), '리자몽 3', '묶음 안 겹침 → 3');
eq(SI.uniqueName('가나다라마바사아자차카타파하가나', {}).length, 16, '16자');
eq(SI.uniqueName('가나다라마바사아자차카타파하가나', { '가나다라마바사아자차카타파하가나': true }), '다라마바사아자차카타파하가나 2', '접미사 붙이면 앞을 자름 (16자)');

// 우리 Showdown 복사 형식 (showdownPaste.js oneSet: 메가 종 이름 + SP 를 EVs 줄에) 을 그대로 읽음 — 왕복 (Review Focus)
const ours = SI.parse('Charizard-Mega-X @ Charizardite X\nAbility: Tough Claws\nLevel: 50\nAdamant Nature\nEVs: 2 HP / 32 Atk / 32 Spe\nTera Type: Water\n- Flare Blitz');
eq([ours[0].species, SI.evsToSp(ours[0].evs), ours[0].tera], ['Charizard-Mega-X', [2, 32, 0, 0, 0, 32], 'Water'], '우리 복사 형식');

// ── lookupRequest
const req = SI.lookupRequest(sets);
assert(req.species.indexOf('charizard') >= 0 && req.species.indexOf('charizardmegax') >= 0 && req.species.indexOf('mrmime') >= 0, '종·메가 후보');
assert(req.items.indexOf('charizarditex') >= 0 && req.moves.indexOf('flareblitz') >= 0 && req.abilities.indexOf('blaze') >= 0, '도구·기술·특성 id');

// ── build (가짜 사이트 응답 — 사이트 행 모양 = 2026-11-20 실측)
const rowX = { id: 'charizard-mega-x', smogon_id: 'charizardmegax', smogon_name: 'Charizard-Mega-X', kr: '메가리자몽X', types: ['Fire', 'Dragon'], abilities: { 0: 'Tough Claws' }, base_stats: { hp: 78, atk: 130, def: 111, spa: 130, spd: 85, spe: 100 } };
const site = {
  species: {
    charizard: { row: { id: 'charizard', smogon_id: 'charizard', kr: '리자몽', types: ['Fire', 'Flying'], base_stats: { hp: 78, atk: 84, def: 78, spa: 109, spd: 85, spe: 100 } }, sprite: '/data/pokeapi-sprites/front/charizard.png', art: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/6.png' },
    charizardmegax: { row: rowX, sprite: '/data/pokeapi-sprites/front/charizard-mega-x.png', art: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/10034.png' },
  },
  abilities: { blaze: '맹화', toughclaws: '단단한발톱' },
  items: { charizarditex: { en: 'Charizardite X', kr: '리자몽나이트X' } },
  moves: { flareblitz: '플레어드라이브', dragonclaw: '드래곤크루', earthquake: '지진', swordsdance: '칼춤' },
};
const out = SI.build(sets, site, docs, ['Zard']);
eq(out.entries.length, 1, '종 못 찾은 Mr. Mime 건너뜀');
eq(out.skipped, ['Mr. Mime'], '건너뜀 목록');
const e0 = out.entries[0];
const p = e0.slot.pokemon;
eq(e0.name, 'Zard 2', '닉네임 + 겹침');
eq(e0.slot.sample_name, 'Zard 2', 'sample_name 같음');
eq([p.name.id, p.name_kr, p.first_type, p.sprite, e0.art], ['charizard-mega-x', '메가리자몽X', 'fire', '/data/pokeapi-sprites/front/charizard-mega-x.png', site.species.charizardmegax.art], '메가 종으로 바뀜 + 공식 일러');
eq([p.ability, p.equipment, p.level, p.terastal], ['단단한발톱', { en: 'Charizardite X', kr: '리자몽나이트X' }, 50, ''], '특성 = 한글 문자열·도구 = {en,kr} (사이트 드롭다운 실측), 스톤 메가 전환 = 메가 특성 (Blaze → Tough Claws)');
eq(p.personality, { name: '고집', up: '공격', down: '특공', display: '고집 | 공격 + 특수공격 -' }, '성격 = 사이트 모양 (실측)');
eq(p.base_stats, { hp: 78, attack: 130, defense: 111, special_attack: 130, special_defense: 85, speed: 100 }, 'base_stats 키');
eq([p.stats.attack.real, p.stats.hp.value, e0.slot.sp_used, e0.slot.sp_total], [200, 2, 0, 66], '실수치·SP');
eq(p.moves[0], { name: { id: 'flareblitz', name: 'Flare Blitz', kr: '플레어드라이브', type: 'Fire', base_power: 120, category: 'Physical' }, name_kr: '플레어드라이브', type: '불꽃', power: 120, damage_class: 'Physical' }, '기술 칸 = 사이트 모양 (실측)');
eq(p.moves.length, 4, '기술 4칸');
eq(out.fails, [], '실패 없음');

// 무보정 성격·못 찾은 칸·스톤 없는 기본 종·-ite 도구
const s2 = SI.parse('Charizard @ Eviolite\nAbility: Foo\nHardy Nature\nTera Type: Fire\n- Fly');
const out2 = SI.build(s2, { species: site.species, abilities: {}, items: {}, moves: {} }, docs, []);
const p2 = out2.entries[0].slot.pokemon;
eq([p2.name.id, p2.equipment, p2.ability, p2.terastal], ['charizard', '', '', '불꽃'], 'Eviolite 는 메가 아님·못 찾은 칸 비움·테라 한글');
eq(p2.personality, { name: '무보정', up: '', down: '', display: '무보정' }, '무보정 (실측)');
const ashRow = { id: 'greninja-ash', smogon_id: 'greninjaash', kr: '개굴닌자 (지우)', types: ['Water', 'Dark'], base_stats: { hp: 72, atk: 145, def: 67, spa: 153, spd: 71, spe: 132 } };
const outBond = SI.build(SI.parse('Greninja-Bond\nAbility: Battle Bond\n- Surf'), { species: { greninjaash: { row: ashRow, sprite: '' } }, abilities: {}, items: {}, moves: {} }, docs, []);
eq(outBond.entries.length && outBond.entries[0].slot.pokemon.name.id, 'greninja-ash', 'Greninja-Bond → 사이트 greninja-ash 행');
eq(out2.fails, ["리자몽 기술 'Fly'", "리자몽 특성 'Foo'", "리자몽 도구 'Eviolite'"], '변환 실패 문구 (순서 = 성격·기술·테라·특성·도구)');
eq(out2.entries[0].name, '리자몽', '닉 없으면 한글 종명');
eq(p2.moves[0], { name: '', name_kr: '', type: '', power: 0, damage_class: '' }, '빈 기술 칸 = 사이트 빈 모양');

// 메가 행이 사이트에 없으면 기본 종 (Review Focus)
const out3 = SI.build(SI.parse('Charizard @ Charizardite X'), { species: { charizard: site.species.charizard }, abilities: {}, items: site.items, moves: {} }, docs, []);
eq(out3.entries[0].slot.pokemon.name.id, 'charizard', '메가 행 없음 = 기본 종');

// ── SW 경유 (우리 복사 → 가져오기 왕복은 위 '우리 복사 형식' 파싱 + 크롬 실측이 맡음)
const { loadSW } = require('./lib/swHarness');

/** teamBuilderBridge.js 를 가짜 window 에 올림 — postMessage 는 posted 에 모으고, 메시지는 listeners 로 직접 보냄. */
function mountTeamBridge(state, data) {
  const posted = [];
  const listeners = [];
  const win = { console, Promise, setTimeout, clearTimeout, Date, JSON, Math, Object, Array, String, Number, Error };
  win.addEventListener = (t, fn) => { if (t === 'message') listeners.push(fn); };
  win.__NUXT__ = { state, data };
  vm.createContext(win);
  const self = vm.runInContext('this', win);
  win.window = self;
  win.postMessage = (d) => { posted.push(d); };
  vm.runInContext(fs.readFileSync(path.join(EXT, 'teamBuilderBridge.js'), 'utf8'), win);
  return (msg) => new Promise((res) => {
    listeners.forEach((fn) => fn({ source: self, data: msg }));
    setTimeout(() => res(posted.filter((p) => p.requestId === msg.requestId).pop()), 50);
  });
}
(async () => {
  const sw = loadSW(EXT);
  const r = await sw.send({ type: 'BUILD_SHOWDOWN_IMPORT', sets: SI.parse('Charizard @ Charizardite X\nAdamant Nature\n- Flare Blitz'), site, taken: [] });
  eq([r.ok, r.entries[0].slot.pokemon.name.id, r.entries[0].slot.pokemon.stats.attack.real], [true, 'charizard-mega-x', 165], 'SW 경유 (A 종족 130·SP0·고집 = floor(150×1.1) = 165)');
  const bad = await sw.send({ type: 'BUILD_SHOWDOWN_IMPORT', sets: 'x', site: null, taken: [] });
  eq([bad.ok, bad.error], [false, 'import_failed'], '모양 이상');

  // ── bridge NUO_TEAM_LOOKUP_V2 (가짜 __NUXT__ — 사이트 키 모양 = 2026-11-20 실측)
  const bState = {
    '$spokemon_list.gen9': [rowX, { id: 'charizard', smogon_id: 'charizard', kr: '리자몽', types: ['Fire', 'Flying'], base_stats: {} }],
    '$spokemon_dex.row_map': { charizardmegax: { sprite: '/data/pokeapi-sprites/front/charizard-mega-x.png', sprite_sample_pokeapiurl: site.species.charizardmegax.art } },
    '$smove_dex.row_map': { flareblitz: { en: 'flare-blitz', kr: '플레어드라이브', power: null } },
  };
  const bData = { 'ability.party': [{ en: 'Tough Claws', kr: '단단한발톱' }], 'equipment.party': [{ en: 'Charizardite X', kr: '리자몽나이트X' }] };
  const post = mountTeamBridge(bState, bData);
  const lr = await post({ source: 'nuo-team-ext', type: 'NUO_TEAM_LOOKUP_V2', requestId: 'L1', req: { species: ['charizardmegax', 'nope'], abilities: [], items: ['charizarditex'], moves: ['flareblitz', 'zzz'] } });
  eq([lr.ok, Object.keys(lr.site.species), lr.site.species.charizardmegax.art, lr.site.species.charizardmegax.sprite, lr.site.species.charizardmegax.row.kr], [true, ['charizardmegax'], site.species.charizardmegax.art, '/data/pokeapi-sprites/front/charizard-mega-x.png', '메가리자몽X'], 'bridge 종');
  eq([lr.site.abilities, lr.site.items, lr.site.moves], [{ toughclaws: '단단한발톱' }, { charizarditex: { en: 'Charizardite X', kr: '리자몽나이트X' } }, { flareblitz: '플레어드라이브' }], 'bridge 특성(요청 안 해도 돌려준 종의 특성)·도구·기술');
  console.log('smoke-showdown-import OK');
})().catch((e) => { console.error(e); process.exit(1); });
