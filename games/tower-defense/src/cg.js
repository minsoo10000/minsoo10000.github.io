/* 등불 정원 — CrazyGames-only additions. Built into the CrazyGames page only (node tools/build.js --crazygames);
 * the github.io page never loads this file, and ui.js uses it only when window.CG (crazygames/cg-core.js) exists.
 *
 * At every result screen it decides between ONE optional rewarded offer and a midgame break (never both):
 *  - run over (adventure loss, >= 3 light shards): "watch an ad, double this run's light shards"
 *  - stage 9 of a chapter cleared (the chapter boss is next): "watch an ad, start the boss garden with +200×chapter gold"
 *  - otherwise a midgame break, except in the first 3 minutes of a visit and until the player has cleared 1-3
 *    (a brand-new player's first stages stay ad-free). CrazyGames paces the rest.
 * An offer shows only when GameAds.canOffer(name) agrees (SDK usable, no adblock, not shown in the last 2.5 minutes),
 * says an ad will play, has a "No thanks" button of the same size, and pays only when the ad finished.
 */
(function (root) {
  'use strict';
  var GRACE = 180000;        // no midgame break in the first 3 minutes of a visit
  var FRESH_BEST = 2;        // ...nor before the furthest cleared stage index reaches 2 (1-3)
  var MIN_SHARDS = 3;        // a doubling worth an ad
  var STAGE_N = 10;          // stages per chapter (engine STAGE_N); stage 10 is the chapter boss
  var GOLD_PER_CHAPTER = 200;
  var bootAt = Date.now();

  var TXT = {
    ko: {
      'cg.shardsAsk': '광고를 보면 이번 모험의 빛 조각을 두 배로 받아요. (+{n})',
      'cg.shardsBtn': '광고 보고 빛 조각 ×2',
      'cg.shardsGot': '빛 조각 {n}개를 더 받았어요.',
      'cg.goldAsk': '다음은 챕터 보스 정원이에요. 광고를 보면 금화 +{n}을 들고 시작해요.',
      'cg.goldBtn': '광고 보고 금화 +{n}',
      'cg.goldGot': '다음 정원에 금화 +{n}을 챙겼어요.',
      'cg.skip': '괜찮아요',
      'cg.noAd': '지금은 광고가 없어요. 나중에 다시 해 주세요.'
    },
    en: {
      'cg.shardsAsk': 'Watch an ad to double the light shards from this run. (+{n})',
      'cg.shardsBtn': 'Watch ad: shards ×2',
      'cg.shardsGot': 'You got {n} more light shards.',
      'cg.goldAsk': 'The chapter boss garden is next. Watch an ad to start it with +{n} gold.',
      'cg.goldBtn': 'Watch ad: +{n} gold',
      'cg.goldGot': '+{n} gold packed for the next garden.',
      'cg.skip': 'No thanks',
      'cg.noAd': 'No ad right now. Please try again later.'
    }
  };
  function lang() { var I = root.LGI; return I && I.lang === 'ko' ? 'ko' : 'en'; }
  function tx(k, v) {
    var s = TXT[lang()][k] != null ? TXT[lang()][k] : TXT.en[k];
    var num = root.LGI && root.LGI.num ? root.LGI.num : String;
    return String(s).replace(/\{(\w+)\}/g, function (m, key) { return v && v[key] != null ? num(v[key]) : m; });
  }

  var OFFERS = {
    'lg-shards2': { ask: 'cg.shardsAsk', btn: 'cg.shardsBtn', got: 'cg.shardsGot' },
    'lg-bossgold': { ask: 'cg.goldAsk', btn: 'cg.goldBtn', got: 'cg.goldGot' }
  };

  // Pure decision. o: { trial, win, shards, nextN, bestStage, chapterClear, can(name) }
  function plan(o, now) {
    now = now == null ? Date.now() : now;
    var offer = null, can = typeof o.can === 'function' ? o.can : function () { return false; };
    if (!o.trial) {
      if (!o.win && o.shards >= MIN_SHARDS && can('lg-shards2')) offer = 'lg-shards2';
      else if (o.win && o.nextN === STAGE_N && can('lg-bossgold')) offer = 'lg-bossgold';
    }
    var fresh = now - bootAt < GRACE || !(o.bestStage >= FRESH_BEST);
    return { offer: offer, brk: !offer && !fresh, happy: !!(o.win && !o.trial && o.chapterClear) };
  }
  function amount(name, c) { return name === 'lg-shards2' ? Math.max(0, c.shards | 0) : GOLD_PER_CHAPTER * Math.max(1, c.nextChapter | 0); }

  var current = null;
  function clear() {
    var doc = root.document, b = current || (doc && doc.getElementById && doc.getElementById('cgOffer'));
    if (b && b.parentNode) b.parentNode.removeChild(b);
    current = null;
  }

  function showOffer(name, c) {
    var doc = root.document, A = root.GameAds, def = OFFERS[name], n = amount(name, c);
    if (!doc || !c.anchor || !c.anchor.parentNode) return false;
    var box = doc.createElement('div'); box.id = 'cgOffer'; box.className = 'cgoffer';
    var msg = doc.createElement('p'); msg.className = 'small'; msg.textContent = tx(def.ask, { n: n });
    var row = doc.createElement('div'); row.className = 'cgrow';
    var watch = doc.createElement('button'); watch.className = 'ghost cgwatch'; watch.type = 'button';
    watch.innerHTML = ((root.CG && root.CG.AD_ICON) || '') + '<span></span>';
    var label = watch.querySelector ? watch.querySelector('span') : null;
    if (label) label.textContent = tx(def.btn, { n: n }); else watch.textContent = tx(def.btn, { n: n });
    var skip = doc.createElement('button'); skip.className = 'ghost cgskip'; skip.type = 'button'; skip.textContent = tx('cg.skip');
    var asked = false;
    watch.onclick = function () {
      if (asked) return; asked = true;
      watch.disabled = skip.disabled = true;
      A.rewarded(name, function (granted) {
        if (row.parentNode) row.parentNode.removeChild(row);
        if (granted) {
          if (name === 'lg-shards2') c.grantShards(n); else c.grantGold(n);
          msg.textContent = '✓ ' + tx(def.got, { n: n });
          if (c.sfx) c.sfx('upgrade');
        } else msg.textContent = tx('cg.noAd');
      });
    };
    skip.onclick = clear;
    row.appendChild(watch); row.appendChild(skip);
    box.appendChild(msg); box.appendChild(row);
    c.anchor.parentNode.insertBefore(box, c.anchor.nextSibling); current = box;
    if (A.offerShown) A.offerShown(name);
    return true;
  }

  // Called by ui.js once the result screen is up (instead of GameAds.breakAt).
  function atEnd(c) {
    var A = root.GameAds;
    clear();
    if (!A) return null;
    var p = plan({ trial: c.trial, win: c.win, shards: c.shards, nextN: c.nextN, bestStage: c.bestStage, chapterClear: c.chapterClear,
      can: A.canOffer ? function (n) { return A.canOffer(n); } : null });
    if (p.happy && A.happy) A.happy();
    if (p.offer && !showOffer(p.offer, c)) { p.offer = null; p.brk = false; }
    if (p.brk) A.breakAt(c.kind, 'lantern-garden');
    return p;
  }

  var api = { plan: plan, atEnd: atEnd, clear: clear, amount: amount, TXT: TXT, GRACE: GRACE, FRESH_BEST: FRESH_BEST, MIN_SHARDS: MIN_SHARDS,
    _setBoot: function (t) { bootAt = t; } };
  root.LGCG = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
