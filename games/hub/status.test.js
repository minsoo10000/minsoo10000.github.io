'use strict';
const A = require('node:assert/strict'), { inspect } = require('./status.js');
const game = { href: 'auto-battle/index.html', keys: ['ember-keeper:v1'] }, base = 'https://minsoo10000.github.io/games/';
let read = [];
const get = k => { read.push(k); return '{"cleared":12}'; };
A.equal(inspect(game,base,get),'localFound'); A.deepEqual(read,game.keys);
for (const raw of [null,'null']) A.equal(inspect(game,base,()=>raw),'localNone');
for (const raw of ['[]','{}','1','true','"private"','{broken']) A.equal(inspect(game,base,()=>raw),'localUnavailable');
A.equal(inspect(game,base,()=>{throw Error('blocked')}),'localUnavailable');
A.equal(inspect(game,base,()=>'{"run":null}'),'localFound'); // explicitly not resumability
read=[]; A.equal(inspect({href:'https://other.example/game',keys:game.keys},base,get),'localElsewhere'); A.deepEqual(read,[]);
A.equal(inspect({href:'/dice-dungeon/',keys:['diceDungeon.map']},base,get),'localFound');
console.log('PASS local-data presence, same-origin isolation and malformed/blocked data preservation');
