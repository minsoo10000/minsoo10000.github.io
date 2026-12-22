import {say} from './i18n.js';
document.documentElement.lang = say('en', 'ko');
document.title = say('Moonlight Airmail', '달빛 우편선');
document.querySelector('meta[name="description"]').content = say('Launch a little mail plane, catch rings, letters and shooting stars, and pick a gift at every stop on the way to the moon.', '작은 우편 비행기를 날려 고리와 편지와 별똥별을 잡고, 도착하는 곳마다 선물을 골라 달까지 가요.');
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
