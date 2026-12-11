/** Jelajah Johor — application entry point. */
import { JDB } from './db.js';
import { initTheme, toggleTheme, initLang, toggleLang } from './ui/state.js';
import { countUp, initReveal, initProgressBar } from './ui/dom.js';
import './ui/app.js';
/* ---------- boot ---------- */
function boot() {
    initTheme();
    initLang();
    initProgressBar();
    initReveal('section > .sec-tag, .stat, .icard, .ocard, .panel, .depboard, .passport');
    // hero counters
    const st1 = document.getElementById('st1');
    const st2 = document.getElementById('st2');
    const st3 = document.getElementById('st3');
    const st4 = document.getElementById('st4');
    const stats = JDB.getStats();
    if (st1)
        countUp(st1, stats.towns, 1200, v => String(v));
    if (st2)
        countUp(st2, stats.operators, 1400, v => `${v}+`);
    if (st3)
        countUp(st3, stats.routed / 1e6, 1600, v => `RM ${v.toFixed(1)}M`);
    if (st4)
        countUp(st4, stats.uplift, 1400, v => `${v}%`);
    // nav toggles
    document.getElementById('themeBtn')?.addEventListener('click', () => toggleTheme());
    document.getElementById('langBtn')?.addEventListener('click', () => toggleLang());
    // seamless heritage ticker
    const jt = document.getElementById('jtrack');
    if (jt)
        jt.innerHTML += jt.innerHTML;
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
}
else {
    boot();
}
