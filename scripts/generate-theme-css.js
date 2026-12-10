'use strict';

/**
 * extension/themePalette.js → extension/styles/themeDark.css (정적 다크 CSS).
 *   node scripts/generate-theme-css.js
 * 팔레트를 바꾸면 다시 실행 — scripts/smoke-theme.js 가 파일이 최신인지 검사.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const EXT = path.join(__dirname, '..', 'extension');
const ctx = {};
ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'themePalette.js'), 'utf8'), ctx);
const out = path.join(EXT, 'styles', 'themeDark.css');
fs.writeFileSync(out, ctx.nuoThemePalette.buildStaticCss());
console.log('wrote', path.relative(process.cwd(), out));
