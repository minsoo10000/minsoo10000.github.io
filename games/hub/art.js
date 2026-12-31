/* 작은 게임 상자 — the picture on each game card (hub only, original art), on a 160 x 110 grid.
 * A game in SCENES shows a real picture of its own 3D world; any other game gets its games.js icon on a soft
 * tint of its colour. Classes tw / bob get a gentle looping animation from index.html (off with reduced motion).
 */
'use strict';
(function (root) {
  // the games' own 3D scenes, photographed without their buttons (hub/scenes/, 480 x 330)
  var SCENES = { lantern: 1, dice: 1, company: 1, ember: 1, bounce: 1, skiffstamp: 1, nightstall: 1 };
  root.HUB_ART = {
    walldawn:
      '<rect width="160" height="110" fill="#25483b"/><circle cx="130" cy="26" r="23" fill="#e7c481" opacity=".8"/><path d="M0 51L30 25 55 46 81 20 113 49 148 30 160 45V110H0z" fill="#355a43"/><path d="M0 80L28 61 56 80 105 51 160 78V110H0z" fill="#43654a"/><g fill="#153b30"><path d="M15 58L4 90h22zM32 62L20 99h24zM149 52l-14 43h27zM132 72l-10 32h20z"/></g>' +
      '<path d="M42 59L81 45 119 60 80 77z" fill="#889475"/><path d="M42 59v24l38 18V77z" fill="#627057"/><path d="M80 77v24l39-18V60z" fill="#a4ad8e"/><path d="M47 54V42h6v8l7-3v-8h6v6l8-3V31h7v8l8 3v-7h6v9l8 4v-6h7v12l9 6-39 18z" fill="#c5c6a4"/><path d="M73 76v21l14-6V75z" fill="#655d44"/><path d="M70 53V30l12-9 12 9v23L82 59z" fill="#d4bd89"/><path d="M67 32l15-14 15 14-15 8z" fill="#ae7955"/><path d="M82 19V9h15v9H82z" fill="#f4d896"/><path d="M43 83l37 19 39-19" fill="none" stroke="#344c39" stroke-width="3"/>' +
      '<g fill="#f4c882"><circle cx="23" cy="94" r="2"/><circle cx="34" cy="88" r="2"/><circle cx="127" cy="92" r="2"/></g>',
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
