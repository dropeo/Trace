// Runs before the first paint, so a dark theme does not flash white while the app loads. Same rule as app.ts.
(() => {
  let theme = null;
  try {
    theme = localStorage.getItem('trace-theme');
  } catch {
    /* storage blocked: follow the system */
  }
  if (theme !== 'dark' && theme !== 'light') theme = null; // anything else has no colours
  document.documentElement.dataset.theme = theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();
