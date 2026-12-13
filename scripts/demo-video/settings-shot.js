// README 09-settings.png 용: popup.html?embed=1 을 사이트 모달(.box) 모양으로 꾸밈 — 값 = styles/prefsModalCss.js
async () => {
  await document.fonts.ready; await new Promise(r => setTimeout(r, 500));
  const tp = globalThis.nuoThemePalette;
  const dark = document.documentElement.getAttribute('data-nuo-theme') === 'dark';
  const border = dark ? tp.DARK.surface3 : '#e2e8f0';
  const bg = getComputedStyle(document.body).backgroundColor;
  const X = '<svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><line x1="1.5" y1="1.5" x2="10.5" y2="10.5"/><line x1="10.5" y1="1.5" x2="1.5" y2="10.5"/></svg>';
  const s = document.createElement('style');
  s.textContent = 'html{background:' + bg + '!important;scrollbar-width:none}' +
    'body{margin:0!important;width:380px!important;height:589px!important;min-height:0!important;border:1px solid ' + border + ';border-radius:10px;position:relative;box-sizing:content-box}' +
    '#shotx{position:absolute;top:14px;right:12px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;color:var(--nuo-text-muted);z-index:9}';
  document.head.appendChild(s);
  const x = document.createElement('div'); x.id = 'shotx'; x.innerHTML = X; document.body.appendChild(x);
  document.activeElement && document.activeElement.blur();
  const r = document.body.getBoundingClientRect();
  return { dark, w: r.width, h: r.height };
}
