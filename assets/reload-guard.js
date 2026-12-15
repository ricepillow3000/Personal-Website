(function () {
  var K = 'reloadedForMissingFile';
  function again() {
    var main = document.querySelector('script[type="module"][src]');
    var build = main ? main.src : location.pathname;
    try {
      if (sessionStorage.getItem(K) === build) return;
      sessionStorage.setItem(K, build);
    } catch (e) {
      return;
    }
    location.reload();
  }
  addEventListener('error', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'SCRIPT' || t.tagName === 'LINK') && /\/assets\//.test(t.src || t.href || '')) again();
  }, true);
  addEventListener('vite:preloadError', function (e) {
    e.preventDefault();
    again();
  });
})();
