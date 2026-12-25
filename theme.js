(function () {
  'use strict';
  var KEY = 'palladium-theme-v1';
  var root = document.documentElement;
  function read() {
    try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; }
    catch (e) { return 'system'; }
  }
  function resolved(mode) {
    return mode === 'system' ? ((window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light') : mode;
  }
  function apply(mode) {
    mode = mode === 'light' || mode === 'dark' ? mode : 'system';
    root.dataset.themeMode = mode;
    root.dataset.theme = resolved(mode);
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', root.dataset.theme === 'dark' ? '#101923' : '#f4f7fb');
    var btn = document.getElementById('themeToggle') || document.getElementById('themeBtn') || document.querySelector('[data-theme-control]');
    if (btn) {
      btn.textContent = root.dataset.theme === 'dark' ? '☀ تم روشن' : '☾ تم تیره';
      btn.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'فعال‌کردن تم روشن' : 'فعال‌کردن تم تیره');
      btn.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
      btn.title = 'تغییر تم روشن و تیره';
    }
  }
  function set(mode) {
    try { localStorage.setItem(KEY, mode); } catch (e) {}
    apply(mode);
  }
  window.PalladiumTheme = { set: set, get: read, apply: apply };
  apply(read());
  function install() {
    var btn = document.getElementById('themeToggle') || document.getElementById('themeBtn') || document.querySelector('[data-theme-control]');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'palladium-theme-toggle no-print';
      btn.setAttribute('data-theme-control', '');
      btn.setAttribute('aria-label', 'تغییر تم روشن و تیره');
      var host = document.querySelector('.header-tools') || document.querySelector('.header-inner') || document.querySelector('.site-header .container') || document.querySelector('header');
      if (host) host.appendChild(btn); else { btn.dataset.floating = '1'; document.body.appendChild(btn); }
    }
    if (!btn.dataset.themeBound) {
      btn.dataset.themeBound = '1';
      btn.addEventListener('click', function () { set(root.dataset.theme === 'dark' ? 'light' : 'dark'); });
    }
    apply(read());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true }); else install();
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', function () { if (read() === 'system') apply('system'); });
    else if (mq.addListener) mq.addListener(function () { if (read() === 'system') apply('system'); });
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(read()); });
})();
