// Kept out of index.html as an inline <script> so the CSP can stay on
// script-src 'self' without needing 'unsafe-inline' or per-build hashes.
(function () {
  // Apply theme before paint to avoid flash
  // Must match STORAGE_KEYS.theme and the mode rules in src/hooks/useTheme.ts.
  // 'system' and an absent key both follow the OS preference.
  var stored = null
  try {
    stored = localStorage.getItem('stellar-oracle-theme')
  } catch (e) {
    // localStorage unavailable: fall back to the OS preference
  }
  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  var followsSystem = !stored || stored === 'system'
  if (stored === 'dark' || (followsSystem && prefersDark)) {
    document.documentElement.classList.add('dark')
  }

})()
