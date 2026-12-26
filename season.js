/* Runs before first paint. Holiday season: December 1 to January 15, visitor's local date.
   content.settings.holiday ("auto" | "on" | "off") or ?holiday=on|off overrides it. */
(() => {
  'use strict';
  const root = document.documentElement;
  const now = new Date();
  const month = now.getMonth();
  const inSeason = month === 11 || (month === 0 && now.getDate() <= 15);
  const asked = new URLSearchParams(location.search).get('holiday');
  const mode = asked || root.dataset.holidayMode || 'auto';
  const on = mode === 'on' || (mode !== 'off' && inSeason);
  root.classList.add('js', on ? 'holiday' : 'no-holiday');
  // "Winter 2026" covers December 2026 to January 2027
  root.dataset.seasonYear = String(month === 0 ? now.getFullYear() - 1 : now.getFullYear());
})();
