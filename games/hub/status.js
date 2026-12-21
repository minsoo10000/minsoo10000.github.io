/* Presence only: each game's own reader decides whether a run is valid/resumable. */
'use strict';
(function (root) {
  function inspect(game, page, get) {
    let dest, origin;
    try { origin = new URL(page); dest = new URL(game.href, origin); } catch (_) { return 'localElsewhere'; }
    if (dest.origin !== origin.origin) return 'localElsewhere';
    if (game.id === 'nightstall') return root.NightStatus ? root.NightStatus.inspect(get) : 'localUnavailable';
    let unreadable = false;
    for (const key of game.keys || []) {
      try {
        const raw = get(key);
        if (!raw) continue;
        if (raw.length > 4 * 1024 * 1024) { unreadable = true; continue; }
        const value = JSON.parse(raw);
        if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length) return 'localFound';
        if (value !== null) unreadable = true;
      } catch (_) { unreadable = true; }
    }
    return unreadable ? 'localUnavailable' : 'localNone';
  }
  root.HubStatus = { inspect };
  if (typeof module !== 'undefined') module.exports = root.HubStatus;
})(typeof window === 'undefined' ? globalThis : window);
