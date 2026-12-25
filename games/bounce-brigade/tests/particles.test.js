// Korean particles follow the word or number put in: 눈 거인을 / 구름 기사를, 스테이지 2예요 / 3이에요.
'use strict';
const A = require('node:assert/strict'), L = require('../src/i18n.js'), B = require('../src/engine.js');
const was = L.lang && (typeof L.lang === 'function' ? L.lang() : L.lang); L.set('ko');
const says = id => L.T('{boss}를 쓰러뜨렸어요.', { boss: B.WORLDS[id].boss });
A.equal(says('snow'), '눈 거인을 쓰러뜨렸어요.'); A.equal(says('castle'), '구름 기사를 쓰러뜨렸어요.'); A.equal(says('desert'), '모래 전갈을 쓰러뜨렸어요.');
for (const [n, end] of [[2, '2예요'], [3, '3이에요'], [10, '10이에요'], [44, '44예요']]) A.ok(L.T('스테이지는 1부터 차례로 가요. 지금은 스테이지 {n}예요', { n }).endsWith(end));
A.ok(L.T('신기록! 지난 최고 스테이지 {n}을 넘었어요', { n: 12 }).includes('12를 넘었어요'));
L.set('en'); A.ok(!/[가-힣]/.test(L.T('{boss}를 쓰러뜨렸어요.', { boss: 'Snow Giant' })));
if (was) L.set(was);
console.log('PASS Korean particles after names and numbers');
