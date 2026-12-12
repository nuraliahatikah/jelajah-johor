/** Theme (day/night) and language (BM/EN) state management. */
import { STRINGS } from '../i18n.js';
const THEME_KEY = 'jb-theme';
const LANG_KEY = 'jb-lang';
const listeners = new Set();
let lang = 'en';
export function subscribe(fn) { listeners.add(fn); }
function emit() { listeners.forEach(fn => fn()); }
export function currentTheme() {
    return document.body.classList.contains('night') ? 'night' : 'day';
}
export function applyTheme(theme) {
    document.body.classList.toggle('night', theme === 'night');
    document.body.classList.toggle('light', theme !== 'night');
    const btn = document.getElementById('themeBtn');
    if (btn)
        btn.textContent = theme === 'night' ? '☀️' : '🌙';
    try {
        localStorage.setItem(THEME_KEY, theme);
    }
    catch { /* private mode */ }
}
export function initTheme() {
    let theme = 'day';
    try {
        theme = localStorage.getItem(THEME_KEY) === 'night' ? 'night' : 'day';
    }
    catch { /* fresh */ }
    applyTheme(theme);
    return theme;
}
export function toggleTheme() {
    const next = currentTheme() === 'night' ? 'day' : 'night';
    applyTheme(next);
    emit();
    return next;
}
/* ---------- language ---------- */
export function currentLang() { return lang; }
/** Swap every [data-i18n] element to the target language (both directions). */
export function applyLang(next) {
    lang = next;
    const btn = document.getElementById('langBtn');
    if (btn)
        btn.textContent = lang === 'bm' ? '🇲🇾 BM' : '🌐 EN';
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (!key)
            return;
        if (lang === 'bm') {
            const bm = STRINGS.bm[key];
            if (!bm)
                return;
            if (!el.dataset.en)
                el.dataset.en = el.innerHTML; // remember English original
            el.innerHTML = bm;
        }
        else if (el.dataset.en) {
            // restore the saved English original
            el.innerHTML = el.dataset.en;
            delete el.dataset.en;
        }
    });
    // placeholders
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
        const key = el.getAttribute('data-i18n-ph');
        if (!key || !(el instanceof HTMLInputElement))
            return;
        if (lang === 'bm') {
            const bm = STRINGS.bm[key];
            if (!bm)
                return;
            if (!el.dataset.enPh)
                el.dataset.enPh = el.placeholder;
            el.placeholder = bm;
        }
        else if (el.dataset.enPh) {
            el.placeholder = el.dataset.enPh;
            delete el.dataset.enPh;
        }
    });
    // dynamic JS-rendered sections re-render in current language
    try {
        const jb = window.JB;
        jb?.renderOperators?.();
        jb?.renderSaved?.();
        jb?.renderGov?.();
        jb?.renderBiz?.();
        jb?.renderPassport?.();
        jb?.renderDeps?.();
    }
    catch { /* sections may not be mounted yet */ }
    try {
        localStorage.setItem(LANG_KEY, lang);
    }
    catch { /* fresh */ }
    emit();
}
export function initLang() {
    let saved = 'en';
    try {
        saved = localStorage.getItem(LANG_KEY) === 'bm' ? 'bm' : 'en';
    }
    catch { /* fresh */ }
    if (saved === 'bm')
        applyLang('bm');
    return saved;
}
export function toggleLang() {
    applyLang(lang === 'en' ? 'bm' : 'en');
    return lang;
}
/** Translate a key at runtime for JS-generated markup. */
export function t(key, fallback) {
    const bm = STRINGS[lang][key];
    if (lang === 'bm' && bm)
        return bm;
    return fallback;
}
