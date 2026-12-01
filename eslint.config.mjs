// Statik kontrol: tanımsız değişken (no-undef) gibi çalışma anında çöktüren hatalar derlemeden önce yakalanır.
// Çalıştırma: npm run lint (CI'da "Birim testleri" adımından önce çalışır; tests/lint.test.js de aynısını npm test içinde yapar).
const browser = Object.fromEntries('window innerWidth innerHeight document navigator location localStorage sessionStorage fetch console setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame URL URLSearchParams Blob File FileReader FormData Headers Request Response AbortController AbortSignal Event CustomEvent KeyboardEvent MouseEvent TouchEvent PointerEvent MutationObserver ResizeObserver IntersectionObserver Image Audio HTMLElement HTMLVideoElement HTMLImageElement HTMLInputElement Element Node NodeList DOMParser XMLHttpRequest WebSocket TextEncoder TextDecoder crypto performance screen history alert confirm prompt getComputedStyle matchMedia atob btoa structuredClone queueMicrotask indexedDB caches self globalThis Promise Symbol Map Set WeakMap WeakSet Proxy Reflect Intl BigInt Uint8Array Uint16Array Uint32Array Int32Array Float32Array Float64Array ArrayBuffer DataView MediaSource SourceBuffer MediaMetadata Notification speechSynthesis SpeechSynthesisUtterance webkitSpeechRecognition SpeechRecognition CSS Worker SharedWorker BroadcastChannel navigator requestIdleCallback cancelIdleCallback DOMException TextDecoderStream CompressionStream DecompressionStream ReadableStream WritableStream TransformStream customElements Capacitor Hls webOS webOSTV PalmSystem PalmServiceBridge enyo process Buffer require module exports __dirname'.split(' ').map((n) => [n, 'readonly']));
export default [
  { ignores: ['**/node_modules/**', 'www/vendor/**', 'webos/dist/**', 'android/**', 'tests/e2e/shots/**'] },
  {
  files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
  languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: browser },
  linterOptions: { reportUnusedDisableDirectives: false },
  rules: {
    'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true, varsIgnorePattern: '^_' }],
    'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-dupe-class-members': 'error', 'no-duplicate-case': 'error', 'no-unreachable': 'error',
    'no-redeclare': 'error', 'no-self-assign': 'error', 'no-self-compare': 'warn', 'use-isnan': 'error', 'valid-typeof': 'error', 'no-cond-assign': ['error', 'except-parens'],
    'no-const-assign': 'error', 'no-func-assign': 'error', 'no-import-assign': 'error', 'no-unsafe-finally': 'error', 'no-unsafe-negation': 'error', 'no-useless-backreference': 'error',
    'no-loss-of-precision': 'error', 'no-sparse-arrays': 'error', 'no-unused-private-class-members': 'warn', 'no-constant-condition': ['warn', { checkLoops: false }], 'no-fallthrough': 'warn',
    'no-async-promise-executor': 'error', 'no-misleading-character-class': 'warn', 'no-empty-character-class': 'error', 'no-invalid-regexp': 'error', 'no-control-regex': 'off', 'require-atomic-updates': 'off',
    'getter-return': 'error', 'no-setter-return': 'error', 'no-unused-labels': 'warn', 'no-shadow-restricted-names': 'error', 'no-global-assign': 'error', 'no-obj-calls': 'error', 'no-this-before-super': 'error',
  },
},
];
