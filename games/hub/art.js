/* 작은 게임 상자 — the picture on each game card (hub only, original art), on a 160 x 110 grid.
 * A game in SCENES shows a real picture of its own 3D world; any other game gets its games.js icon on a soft
 * tint of its colour. Classes tw / bob get a gentle looping animation from index.html (off with reduced motion).
 */
'use strict';
(function (root) {
  // the games' own 3D scenes, photographed without their buttons (hub/scenes/, 480 x 330)
  var SCENES = { lantern: 1, dice: 1, company: 1, ember: 1, bounce: 1, skiffstamp: 1, nightstall: 1, walldawn: 1 };
  root.HUB_ART = {
    soon:
      '<rect width="160" height="110" fill="#fff4e4"/>' +
      '<g class="bob"><rect x="56" y="46" width="48" height="38" rx="6" fill="#ffd1a6"/><rect x="52" y="38" width="56" height="12" rx="4" fill="#ffb37a"/>' +
      '<rect x="76" y="38" width="8" height="46" fill="#ff8a5c"/><path d="M80 38c-10-14-22-6-14 0M80 38c10-14 22-6 14 0" stroke="#ff8a5c" stroke-width="4" fill="none" stroke-linecap="round"/></g>' +
      '<g fill="#ffcf5a"><path class="tw" d="M30 30l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path class="tw" d="M130 70l1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5z"/></g>'
  };
  // the picture for one game: its scene, or its square icon on a soft tint of its colour
  root.hubArt = function (g) {
    var inner = root.HUB_ART[g.soon ? 'soon' : g.id];
    if (!inner) {
      var c = /^#[0-9a-f]{3,8}$/i.test(g.color || '') ? g.color : '#ffb347';
      inner = '<rect width="160" height="110" fill="' + c + '" opacity=".28"/><circle cx="80" cy="55" r="44" fill="' + c + '" opacity=".25"/>' +
        '<svg x="48" y="23" width="64" height="64" viewBox="0 0 64 64">' + (g.icon || '<rect width="64" height="64" rx="14" fill="' + c + '"/>') + '</svg>';
      // the icon shows until the picture is there, and stays if it never comes
      if (SCENES[g.id]) inner += '<image class="scene" href="hub/scenes/' + g.id + '.webp" width="160" height="110" preserveAspectRatio="xMidYMid slice"/>';
    }
    return '<svg class="th" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner + '</svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
