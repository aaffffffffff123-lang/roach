// Each visit uses one language, including the rooms opened in same-origin frames.
const storageKey = 'roach.language';
const supported = ['ko', 'en', 'ja', 'zh-Hans', 'zh-Hant'];
const doc = globalThis.document;

function readPreference() {
  if (!doc) return 'auto';
  const override = new URL(location.href).searchParams.get('lang');
  if (override === 'auto' || supported.includes(override)) return override;
  try {
    const saved = localStorage.getItem(storageKey);
    if (supported.includes(saved)) return saved;
  } catch { /* The picker can still use a URL preference. */ }
  return 'auto';
}

function browserLanguage() {
  for (const tag of [...(globalThis.navigator?.languages || []), globalThis.navigator?.language]) {
    if (!tag) continue;
    try {
      const locale = new Intl.Locale(tag);
      if (locale.language === 'zh') return locale.maximize().script === 'Hant' ? 'zh-Hant' : 'zh-Hans';
      if (supported.includes(locale.language)) return locale.language;
    } catch { /* Try the next preferred language. */ }
  }
  return 'ko';
}

function parentLanguage() {
  if (doc && parent !== window) {
    try {
      const inherited = parent.document.documentElement.dataset.roachLanguage;
      if (supported.includes(inherited)) return inherited;
    } catch { /* A cross-origin host does not supply the game's language. */ }
  }
}

export const preference = readPreference();
export const language = parentLanguage() || (preference === 'auto' ? (doc ? browserLanguage() : 'ko') : preference);
if (doc) {
  doc.documentElement.lang = language;
  doc.documentElement.dataset.roachLanguage = language;
}
// One lost download must not leave the whole page dead. Try again, then fall back to the Korean the page already has.
// A failed module stays failed under the same address, so each retry changes the query.
async function loadMessages() {
  for (let i = 0; ; i++) {
    try { return (await import(`./locales/${language}.js${i ? `?again=${i}` : ''}`)).default; }
    catch (err) { if (i > 2) { console.warn(err); return {}; } }
    await new Promise(next => setTimeout(next, 700 * 2 ** i));
  }
}
const messages = language === 'ko' ? {} : await loadMessages();

// Author Korean copy at the point of use. Placeholders let each language order its arguments.
export function tr(source, ...values) {
  const pattern = Object.hasOwn(messages, source) ? messages[source] : source;
  return values.length ? pattern.replace(/\{(\d+)\}/g, (_, i) => values[i]) : pattern;
}

// Only run on authored markup before the game starts. User names and decorations are never scanned.
export function translatePage() {
  if (language === 'ko') return;
  for (const el of doc.querySelectorAll('[data-i18n-rich]')) el.innerHTML = tr(el.innerHTML);
  const walker = doc.createTreeWalker(doc.documentElement, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement?.closest('script,style,[data-i18n-rich]')) continue;
    const key = node.data.trim();
    if (Object.hasOwn(messages, key)) node.data = node.data.replace(key, () => tr(key));
  }
  for (const attr of ['title', 'aria-label', 'placeholder', 'alt', 'content']) {
    for (const el of doc.querySelectorAll('[' + attr + ']')) {
      const value = el.getAttribute(attr);
      if (Object.hasOwn(messages, value)) el.setAttribute(attr, tr(value));
    }
  }
}

export function chooseLanguage(value) {
  if (value !== 'auto' && !supported.includes(value)) return;
  const url = new URL(location.href);
  try {
    if (value === 'auto') localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, value);
    url.searchParams.delete('lang');
  } catch { url.searchParams.set('lang', value); }
  // The selector is on the intro, before there is a running round.
  history.replaceState({ ...history.state, revealIntro: true }, '', url);
  location.reload();
}
