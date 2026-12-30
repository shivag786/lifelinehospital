/**
 * English / Hindi website.
 *
 * All content is stored in English (database, admin panel) and used as the key into hi.json. When Hindi is selected,
 * API responses pass through localize() and fixed interface text through t(). Text without a translation, for example
 * something just edited in the admin, stays in English until a matching line is added to hi.json.
 *
 * The choice is remembered on the device. A link with ?lang=hi or ?lang=en opens the site in that language.
 */
const KEY = 'll-lang';

function readLang() {
  const q = new URLSearchParams(window.location.search).get('lang');
  try {
    if (q === 'hi' || q === 'en') localStorage.setItem(KEY, q);
    return localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en';
  } catch { return q === 'hi' ? 'hi' : 'en'; }
}

export const lang = readLang();
export const dateLocale = lang === 'hi' ? 'hi-IN' : 'en-IN';
let dict = null;

export async function loadLanguage() {
  if (lang !== 'hi') return;
  try { dict = (await import('./hi.json')).default; } catch { return; } // offline or old build: keep English
  document.documentElement.lang = 'hi';
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap';
  document.head.appendChild(font);
}

/** Switches language by reloading, so the page, header, footer and chat all change together. */
export function setLang(next) {
  const url = new URL(window.location.href);
  url.searchParams.delete('lang');
  try { localStorage.setItem(KEY, next); } catch { url.searchParams.set('lang', next); }
  if (url.href === window.location.href || url.hash) { window.history.replaceState(null, '', url); window.location.reload(); }
  else window.location.assign(url);
}

export const dictionary = () => dict;

/** Translates one text; {placeholders} are filled from vars. */
export function t(text, vars) {
  if (typeof text !== 'string') return text;
  const out = dict?.[text] ?? dict?.[text.trim()] ?? text;
  return vars ? out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : out;
}

// The English value is kept next to these (name_en…): it is what the hospital's records and searches use.
const KEEP_ENGLISH = new Set(['name', 'specialization']);

/** Translates every known text in an API response. */
export function localize(value, key) {
  if (!dict) return value;
  if (typeof value === 'string') {
    if (key === 'language') return value; // compared in code, translated where it is shown
    return value.startsWith('whatsapp:') ? `whatsapp:${t(value.slice(9))}` : t(value);
  }
  if (Array.isArray(value)) {
    // Department names of the appointment form are submitted to the hospital, so they stay English here.
    if (key === 'departments' && typeof value[0] === 'string') return value;
    return value.map((v) => localize(v, key));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = localize(v, k);
      if (KEEP_ENGLISH.has(k) && out[k] !== v) out[`${k}_en`] = v;
    }
    return out;
  }
  return value;
}
