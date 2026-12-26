// "gamebox:lang" is shared by the whole game box; without a pick, the browser's language decides.
export const KO = (() => { let l = null; try { l = (globalThis.GAMEBOX_STORE || localStorage).getItem('gamebox:lang'); } catch { /* storage closed */ } return String(l || globalThis.navigator?.language || 'en').toLowerCase().startsWith('ko'); })();
// English counts of one: "1 waves" reads "1 wave"
const ONE = /(^|[^\w.,\/-])1 (more |extra |new |heart )?(attack|ball|board|brick|burst|chest|coin|copie|day|elite|ember|enemie|fight|floor|foe|friend|fuse|guest|hour|item|kill|lantern|letter|level|light|memorie|merge|minute|monster|neighbour|pair|piece|record|relic|reroll|reward|ring|rune|run|second|shard|shot|slot|soul|stage|star|stone|target|tile|time|tree|trie|trip|turn|upgrade|wave|win)s\b/g;
function one(s) { return s.replace(ONE, function (m, a, b, c) { return a + '1 ' + (b || '') + (/(cop|memor|enem|tr)ie$/.test(c) ? c.slice(0, -2) + 'y' : c); }); }
export const say = (en, ko) => KO ? ko : one(en);
