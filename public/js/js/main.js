/** Jelajah Johor — application entry point. */
import { JDB } from './db.js';
import { initTheme, initLang } from './ui/state.js';
import { countUp, initReveal, initProgressBar } from './ui/dom.js';
import { bootConcierge, initDeps, initFeed, renderPassport, renderGov, renderBiz, simImpact } from './ui/features.js';
import { buildRailMap, startTrainIdle } from './ui/railmap.js';
import { bootPremium, renderDistricts } from './ui/premium.js';
import { renderExplorer, initAdminUser } from './ui/admin.js';
import { renderOperators } from './ui/app.js';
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
    // seamless heritage ticker
    const jt = document.getElementById('jtrack');
    if (jt)
        jt.innerHTML += jt.innerHTML;
    // premium homepage
    initAdminUser();
    bootPremium();
    renderDistricts();
    renderExplorer();
    // dynamic sections
    buildRailMap();
    startTrainIdle();
    renderOperators();
    bootConcierge();
    initDeps();
    initFeed();
    renderPassport();
    renderGov();
    renderBiz();
    const sim = document.getElementById('simRange');
    if (sim)
        sim.addEventListener('input', () => simImpact());
    simImpact();
    // impact counters + bars animate when scrolled into view
    const io = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting)
                continue;
            io.unobserve(entry.target);
            const card = entry.target;
            const bar = card.querySelector('.bar i');
            if (bar)
                bar.style.width = `${bar.dataset.w ?? '50'}%`;
            const big = card.querySelector('.big');
            if (big) {
                const final = big.dataset.final;
                if (final)
                    countUp(big, parseInt(final.replace(/,/g, ''), 10), 1600, v => `RM ${v.toLocaleString()}`);
                else if (big.dataset.count)
                    countUp(big, Number(big.dataset.count), 1400, v => `${v}${big.dataset.suffix ?? ''}`);
            }
        }
    }, { threshold: 0.4 });
    document.querySelectorAll('.icard').forEach(c => io.observe(c));
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
}
else {
    boot();
}
