// Catches mistakes that only show at run time: names that were never declared, switch cases and keys that can never be reached.
// It is not a style guide. CI runs it (games-tests.yml, job "lint"); by hand, from the repository root:
//   npx --yes eslint@10.16.0 -c games/tools/eslint.config.mjs games
const names = (s, v = 'readonly') => Object.fromEntries(s.split(/\s+/).filter(Boolean).map(k => [k, v]));
const page = names(`window document self top parent localStorage sessionStorage navigator location history screen performance console crypto caches
  setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame queueMicrotask structuredClone fetch
  addEventListener removeEventListener dispatchEvent matchMedia getComputedStyle alert confirm innerWidth innerHeight devicePixelRatio visualViewport
  URL URLSearchParams Blob File FileReader Image Audio AudioContext Path2D OffscreenCanvas DOMParser DOMMatrix CSS TextEncoder TextDecoder btoa atob
  Event CustomEvent KeyboardEvent MouseEvent PointerEvent Element HTMLElement Node ResizeObserver MutationObserver IntersectionObserver
  AbortController AbortSignal Request Response clients registration skipWaiting WebGL2RenderingContext`);
// globals the games' own files share with each other once a build puts them on one page
const shared = names('GameMusic GameSeason GameAds G3D LGArt NSTEngine NSTSave NSTWords NSTDaily NSTDesk NSTAudio NSTEcon NSTAds NSTStage NSTServiceFlow NSTContent NSTRender');
const node = names('module require process global Buffer __dirname __filename exports setImmediate');
export default [
  { ignores: ['**/3d/g3d.js', '**/dist/**', '**/node_modules/**'] },
  { linterOptions: { reportUnusedDisableDirectives: false } },
  { files: ['**/*.js', '**/*.cjs'], ignores: ['**/skiffstamp/**', '**/3d/src/**'], languageOptions: { ecmaVersion: 2025, sourceType: 'script' } },
  { files: ['**/*.mjs', '**/skiffstamp/**/*.js', '**/3d/src/**'], languageOptions: { ecmaVersion: 2025, sourceType: 'module' } },
  { files: ['**/skiffstamp/**/*.cjs'], languageOptions: { ecmaVersion: 2025, sourceType: 'script' } },
  {
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'], ignores: ['**/tests/**', '**/hub/*.test.*', '**/hub/*.browser.cjs', '**/crazygames/*.test.js'],
    languageOptions: { globals: { ...page, ...shared, ...node } },
    rules: { 'no-undef': 'error', 'no-duplicate-case': 'error', 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-unreachable': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-unsafe-negation': 'error', 'no-unsafe-optional-chaining': 'error', 'valid-typeof': 'error', 'use-isnan': 'error', 'no-self-assign': 'error', 'no-constant-binary-expression': 'error' },
  },
];
