/* 작은 게임 상자 — little drawn scenes for the game cards (hub only, original art).
 * One entry per game id, drawn on a 160 x 110 grid. Classes glow / wob / flick / bnc / bob get a gentle
 * looping animation from index.html (switched off when the device asks for reduced motion).
 * A game without a scene here gets its games.js icon on a soft tint of its colour.
 */
'use strict';
(function (root) {
  var stars = function (fill) {
    var s = '', pts = [[14, 12], [36, 24], [62, 9], [96, 18], [122, 8], [148, 22], [84, 30]];
    for (var i = 0; i < pts.length; i++) s += '<circle class="tw" cx="' + pts[i][0] + '" cy="' + pts[i][1] + '" r="' + (i % 3 ? 1.2 : 1.8) + '" fill="' + fill + '"/>';
    return s;
  };
  var lantern = function (x, y, k) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')">' +
      '<circle class="glow" cx="0" cy="0" r="26" fill="#ffd77a" opacity=".35"/>' +
      '<rect x="-2.5" y="10" width="5" height="34" fill="#4a3826"/>' +
      '<rect x="-12" y="-16" width="24" height="5" rx="2.5" fill="#4a3826"/><rect x="-9" y="-12" width="18" height="24" rx="6" fill="#ffd77a"/>' +
      '<rect x="-12" y="10" width="24" height="5" rx="2.5" fill="#4a3826"/><ellipse class="flick" cx="0" cy="1" rx="3.5" ry="6" fill="#fff6d8"/></g>';
  };
  var face = function (x, y, c) {
    return '<circle cx="' + (x - 3.5) + '" cy="' + y + '" r="2" fill="' + c + '"/><circle cx="' + (x + 3.5) + '" cy="' + y + '" r="2" fill="' + c + '"/>';
  };
  root.HUB_ART = {
    lantern:
      '<defs><linearGradient id="hbL" x2="0" y2="1"><stop offset="0" stop-color="#3b7f74"/><stop offset="1" stop-color="#1c4a43"/></linearGradient></defs>' +
      '<rect width="160" height="110" fill="url(#hbL)"/>' + stars('#fff4cf') +
      '<path d="M0 84Q40 68 80 80T160 74V110H0z" fill="#245a50"/><path d="M0 98Q70 84 160 96" stroke="#f3e3b4" stroke-width="6" fill="none" opacity=".35" stroke-linecap="round" stroke-dasharray="1 9"/>' +
      lantern(48, 50, 1) + lantern(104, 58, .78) +
      '<g class="bob"><path d="M132 70c8-10 22-6 22 8v14c-3-2-5-2-7 0-2-2-5-2-7 0-2-2-5-2-8 0z" fill="#5b4a86"/>' + face(143, 77, '#ffe08a') + '</g>',
    dice:
      '<defs><linearGradient id="hbD" x2="0" y2="1"><stop offset="0" stop-color="#5a4688"/><stop offset="1" stop-color="#2c2147"/></linearGradient></defs>' +
      '<rect width="160" height="110" fill="url(#hbD)"/>' +
      '<g fill="#3c2f5e"><rect x="0" y="86" width="160" height="24"/><rect x="104" y="74" width="56" height="12"/><rect x="124" y="62" width="36" height="12"/><rect x="142" y="50" width="18" height="12"/></g>' +
      '<g><rect x="16" y="30" width="5" height="22" rx="2" fill="#6b5232"/><ellipse class="flick" cx="18.5" cy="26" rx="5" ry="8" fill="#ffb347"/></g>' +
      '<g class="wob"><rect x="34" y="46" width="38" height="38" rx="9" fill="#f6f0e6"/><g fill="#2c2147"><circle cx="44" cy="56" r="3.6"/><circle cx="53" cy="65" r="3.6"/><circle cx="62" cy="74" r="3.6"/></g></g>' +
      '<g class="wob2"><rect x="78" y="56" width="30" height="30" rx="7" fill="#b3a6ff"/><g fill="#fff"><circle cx="86" cy="64" r="3"/><circle cx="100" cy="78" r="3"/><circle cx="86" cy="78" r="3"/><circle cx="100" cy="64" r="3"/></g></g>' +
      '<circle cx="128" cy="24" r="10" fill="#ffe08a" opacity=".85"/>',
    company:
      '<defs><linearGradient id="hbC" x2="0" y2="1"><stop offset="0" stop-color="#6a4c8c"/><stop offset="1" stop-color="#2e2340"/></linearGradient></defs>' +
      '<rect width="160" height="110" fill="url(#hbC)"/>' + stars('#ffe9c0') + '<circle cx="132" cy="22" r="9" fill="#fff1c9"/><circle cx="136" cy="19" r="8" fill="#6a4c8c"/>' +
      '<path d="M0 90Q80 78 160 90V110H0z" fill="#3a2b4f"/>' +
      '<circle class="glow" cx="80" cy="78" r="30" fill="#ffa53c" opacity=".25"/>' +
      '<g fill="#8a5a2a"><rect x="64" y="86" width="32" height="6" rx="3" transform="rotate(-10 80 89)"/><rect x="64" y="86" width="32" height="6" rx="3" transform="rotate(10 80 89)"/></g>' +
      '<path class="flick" d="M80 56c7 9 12 14 12 21a12 12 0 0 1-24 0c0-6 4-9 6-13 1 4 3 6 5 6-1-5-1-10 1-14z" fill="#ffa53c"/><path class="flick" d="M80 72c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z" fill="#ffe08a"/>' +
      '<g fill="#e7dcf7"><circle cx="34" cy="68" r="7"/><rect x="26" y="76" width="16" height="16" rx="5"/><circle cx="126" cy="68" r="7"/><rect x="118" y="76" width="16" height="16" rx="5"/></g>' +
      face(34, 68, '#2e2340') + face(126, 68, '#2e2340') + '<rect x="131" y="58" width="3" height="24" rx="1.5" fill="#cfd8e6"/>',
    // 내가 모닥불: the player IS the fire (a face in the flames), lanterns circle it, foes creep in over thorn traps
    ember:
      '<defs><linearGradient id="hbE" x2="0" y2="1"><stop offset="0" stop-color="#3a2236"/><stop offset="1" stop-color="#1c1418"/></linearGradient>' +
      '<radialGradient id="hbEg"><stop offset="0" stop-color="#ffb05a" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="160" height="110" fill="url(#hbE)"/>' + stars('#ffe3c0') +
      '<ellipse cx="80" cy="96" rx="76" ry="12" fill="#3a2418"/><circle class="glow" cx="80" cy="74" r="44" fill="url(#hbEg)"/>' +
      '<g fill="#a06a40"><rect x="60" y="84" width="40" height="8" rx="4" transform="rotate(-12 80 88)"/><rect x="60" y="84" width="40" height="8" rx="4" transform="rotate(12 80 88)"/></g>' +
      '<g class="flick"><path d="M80 40c10 13 17 22 14 36a14 14 0 0 1-28 0c-1-9 6-16 9-23 1 6 3 8 5 9 1-7-1-13 0-22z" fill="#ff7a2a"/>' +
      '<path d="M80 58c6 7 9 12 7 19a7 7 0 0 1-14 0c0-6 4-10 7-19z" fill="#ffc04a"/></g>' +
      '<circle cx="75.5" cy="74" r="2" fill="#3a1a0a"/><circle cx="84.5" cy="74" r="2" fill="#3a1a0a"/><path d="M77 79q3 2.6 6 0" stroke="#3a1a0a" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      '<g class="spin"><g fill="#ffe08a"><circle cx="80" cy="44" r="5"/><circle cx="80" cy="104" r="5"/></g><g fill="#fff6d8"><circle cx="80" cy="44" r="2.2"/><circle cx="80" cy="104" r="2.2"/></g></g>' +
      '<g fill="#bfe6ff" opacity=".9"><path d="M26 98l4-9 4 9zM34 98l4-11 4 11zM42 98l3-7 3 7z"/></g>' +
      '<g class="bob"><ellipse cx="18" cy="96" rx="11" ry="3" fill="#2a1a12"/><ellipse cx="18" cy="88" rx="10" ry="8" fill="#5fa85a"/>' + face(18, 87, '#1a2a14') + '</g>' +
      '<g class="wob"><path d="M136 34l-14-6 6 10zM136 34l14-6-6 10z" fill="#4a3d66"/><circle cx="136" cy="35" r="6" fill="#5e4f80"/><circle cx="134" cy="34" r="1.1" fill="#ffe9a8"/><circle cx="138" cy="34" r="1.1" fill="#ffe9a8"/></g>' +
      '<g class="tw" fill="#ffd27a"><circle cx="70" cy="34" r="1.6"/><circle cx="92" cy="30" r="1.3"/></g>',
    bounce:
      '<defs><linearGradient id="hbB" x2="0" y2="1"><stop offset="0" stop-color="#7fd3ff"/><stop offset="1" stop-color="#2f7fc2"/></linearGradient></defs>' +
      '<rect width="160" height="110" fill="url(#hbB)"/>' +
      '<g fill="#fff" opacity=".7"><ellipse cx="30" cy="22" rx="16" ry="6"/><ellipse cx="118" cy="16" rx="20" ry="7"/></g>' +
      '<path d="M26 96L60 40L92 74" stroke="#fff" stroke-width="2.5" fill="none" stroke-dasharray="3 5" opacity=".8"/>' +
      '<g><rect x="104" y="30" width="22" height="22" rx="6" fill="#9be15d"/>' + face(115, 40, '#16263a') + '</g>' +
      '<g><rect x="130" y="50" width="20" height="20" rx="6" fill="#ff8fb1"/>' + face(140, 59, '#16263a') + '</g>' +
      '<g><rect x="108" y="64" width="18" height="18" rx="5" fill="#ffd77a"/>' + face(117, 72, '#16263a') + '</g>' +
      '<rect x="14" y="98" width="34" height="6" rx="3" fill="#16263a" opacity=".55"/>' +
      '<g class="bnc"><circle cx="70" cy="56" r="9" fill="#fff6d8"/><circle cx="67" cy="53" r="2.6" fill="#5ec8ff"/></g>',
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
    }
    return '<svg class="th" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner + '</svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
