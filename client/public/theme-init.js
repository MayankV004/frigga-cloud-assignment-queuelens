(function () {
  var mode = 'system';
  try {
    var saved = localStorage.getItem('ql-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      mode = saved;
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }

  var prefersDark = false;
  try {
    prefersDark = Boolean(
      window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  } catch {
    // Fallback to light if matchMedia is unavailable.
  }

  var resolved =
    mode === 'light' || mode === 'dark'
      ? mode
      : prefersDark
        ? 'dark'
        : 'light';

  var root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themeMode = mode;
  root.style.colorScheme = resolved;

  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', mode === 'system' ? 'light dark' : mode);
  }
})();
