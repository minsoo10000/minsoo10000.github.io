// "gamebox:lang" is shared by the whole game box; without a pick, the browser's language decides.
export const KO = (() => { let l = null; try { l = (globalThis.GAMEBOX_STORE || localStorage).getItem('gamebox:lang'); } catch { /* storage closed */ } return String(l || globalThis.navigator?.language || 'en').toLowerCase().startsWith('ko'); })();
export const say = (en, ko) => KO ? ko : en;
