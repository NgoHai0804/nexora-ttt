// Applies the theme and the interface size before first paint. A classic script, so it runs while the head is parsed;
// src/ui/theme.ts keeps the same keys up to date when the user changes either setting.
(function () {
  var pref = 'system';
  try {
    pref = localStorage.getItem('nexora.theme') || 'system';
  } catch (e) {
    // Storage unavailable: follow the system.
  }
  var dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);

  var min = 8;
  var max = 20;
  var def = 13;
  try {
    var raw = localStorage.getItem('nexora.font');
    var n = raw === null || raw === '' ? def : Number(raw);
    if (isFinite(n)) document.documentElement.style.fontSize = Math.min(max, Math.max(min, Math.round(n))) + 'px';
  } catch (e) {
    // Storage unavailable: keep the root size.
  }
})();
