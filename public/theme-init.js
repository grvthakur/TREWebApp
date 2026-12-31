// Synchronous anti-flash theme loader (externalized so CSP script-src needs no 'unsafe-inline')
(function () {
  try {
    var pref = localStorage.getItem('tre_theme') || 'light';
    var effective = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : pref;
    var root = document.documentElement;
    root.classList.remove('dark', 'sepia', 'light');
    root.classList.add(effective);
    root.setAttribute('data-theme', effective);
  } catch (e) {}
})();
