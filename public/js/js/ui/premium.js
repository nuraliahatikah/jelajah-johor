/** Premium homepage: nav, hero, destinations, categories, heritage, gems, footer. */
import { CATEGORIES, DESTINATIONS, HIDDEN_GEMS, HERITAGE_FACTS } from '../destinations.js';
import { JDB } from '../db.js';
import { toast } from './dom.js';
/* ---------- navigation ---------- */
export function initNav() {
    const nav = document.querySelector('.jnav');
    const burger = document.querySelector('.jburger');
    const mobile = document.querySelector('.jmobile');
    if (!nav)
        return;
    const onScroll = () => { nav.classList.toggle('scrolled', window.scrollY > 24); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    burger?.addEventListener('click', () => {
        burger.classList.toggle('open');
        mobile?.classList.toggle('open');
    });
    // close drawer when a link is tapped
    mobile?.querySelectorAll('a, button').forEach(el => el.addEventListener('click', () => {
        burger?.classList.remove('open');
        mobile?.classList.remove('open');
    }));
}
/* ---------- destinations ---------- */
const GRID_SIZES = ['jdest-tall', 'jdest-wide', 'jdest-small', 'jdest-small', 'jdest-wide', 'jdest-tall', 'jdest-small', 'jdest-small', 'jdest-small'];
function destCard(d, i) {
    const size = GRID_SIZES[i % GRID_SIZES.length];
    return `
  <article class="jdest ${size} jrv" data-dest="${d.id}">
    <div class="jdest-img">
      <span class="jdest-badge">${d.badge}</span>
      <img src="${d.img}" alt="${d.name} — ${d.location}" loading="lazy">
    </div>
    <div class="jdest-body">
      <div class="jdest-loc">📍 ${d.location}</div>
      <h3 class="jdest-name">${d.name}</h3>
      <p class="jdest-desc">${d.desc}</p>
      <button class="jdest-more">Explore More</button>
    </div>
  </article>`;
}
export function renderDestinations() {
    const grid = document.getElementById('destGrid');
    if (!grid)
        return;
    grid.innerHTML = DESTINATIONS.map(destCard).join('');
    grid.querySelectorAll('[data-dest]').forEach(card => {
        card.addEventListener('click', () => openDestination(card.dataset.dest));
    });
    observeReveal(grid);
}
export function openDestination(id) {
    const d = DESTINATIONS.find(x => x.id === id);
    if (!d)
        return;
    const modal = document.createElement('div');
    modal.className = 'ovl open';
    modal.id = 'destOvl';
    modal.innerHTML = `<div class="opdetail jdest-detail">
    <button class="authx" onclick="document.getElementById('destOvl').remove()">✕</button>
    <div class="jdest-detail-img" style="background-image:url('${d.img}')"></div>
    <div style="padding:22px 26px 26px">
      <span class="jdest-badge" style="position:static; display:inline-block; margin-bottom:12px">${d.badge}</span>
      <h3 style="font-family:var(--j-display); font-size:30px; color:var(--j-navy); margin:0 0 6px">${d.name}</h3>
      <div class="jdest-loc" style="margin-bottom:14px">📍 ${d.location}</div>
      <p style="font-size:14.5px; line-height:1.7; color:var(--muted); margin:0 0 18px">${d.desc}</p>
      <div style="font-size:11.5px; font-weight:800; letter-spacing:1.5px; color:var(--j-gold); margin-bottom:10px">HIGHLIGHTS</div>
      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:20px">
        ${d.highlights.map(h => `<span class="sp-item">${h}</span>`).join('')}
      </div>
      <button class="btn-primary" style="margin:0" onclick="document.getElementById('destOvl').remove(); document.getElementById('plan')?.scrollIntoView({behavior:'smooth'})">🧭 Plan a visit with Jelajah</button>
    </div>
  </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal)
        modal.remove(); });
}
/* ---------- categories ---------- */
export function renderCategories() {
    const grid = document.getElementById('catGrid');
    if (!grid)
        return;
    grid.innerHTML = CATEGORIES.map(c => `
    <button class="jcat jrv" data-cat="${c.id}">
      <div class="jcat-ico">${c.icon}</div>
      <div class="jcat-name">${c.name}</div>
      <div class="jcat-count">${c.blurb}</div>
    </button>`).join('');
    grid.querySelectorAll('[data-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
            const cat = btn.dataset.cat;
            // map category to marketplace equivalents and filter
            const sel = document.getElementById('opCat');
            const map = {
                nature: 'Nature', beach: 'Nature', heritage: 'Culture',
                food: 'Food', family: 'Family', shopping: 'Culture',
            };
            if (sel)
                sel.value = map[cat] ?? '';
            window.JB?.renderOperators?.();
            document.getElementById('sec-ops')?.scrollIntoView({ behavior: 'smooth' });
            toast(`Filtered experiences: ${CATEGORIES.find(c => c.id === cat)?.name}`);
        });
    });
    observeReveal(grid);
}
/* ---------- hidden gems ---------- */
export function renderGems() {
    const grid = document.getElementById('gemGrid');
    if (!grid)
        return;
    grid.innerHTML = HIDDEN_GEMS.map(g => `
    <div class="jgem jrv">
      <div class="jgem-ico">${g.icon}</div>
      <div>
        <div class="jgem-name">${g.name}</div>
        <div class="jgem-desc">${g.desc}</div>
        <span class="jgem-tag">${g.tag}</span>
      </div>
    </div>`).join('');
    observeReveal(grid);
}
export function renderHeritageFacts() {
    const el = document.getElementById('heritageFacts');
    if (!el)
        return;
    el.innerHTML = HERITAGE_FACTS.map(([b, s]) => `
    <div class="jfact"><b>${b}</b><span>${s}</span></div>`).join('');
}
/* ---------- hero stats ---------- */
export function renderHeroStats() {
    const stats = JDB.getStats();
    const wrap = document.getElementById('heroStats');
    if (!wrap)
        return;
    wrap.innerHTML = `
    <div class="jhero-stat"><b>${stats.towns}</b><span>Towns on the ETS line</span></div>
    <div class="jhero-stat"><b>${stats.operators}+</b><span>Verified operators</span></div>
    <div class="jhero-stat"><b>RM ${(stats.routed / 1e6).toFixed(1)}M</b><span>Routed to rural operators</span></div>
    <div class="jhero-stat"><b>${stats.uplift}%</b><span>Operator income uplift</span></div>`;
}
/* ---------- reveal observer ---------- */
let revealObs = null;
export function observeReveal(scope) {
    if (!revealObs) {
        revealObs = new IntersectionObserver(entries => {
            for (const e of entries) {
                if (e.isIntersecting) {
                    e.target.classList.add('vis');
                    revealObs?.unobserve(e.target);
                }
            }
        }, { threshold: 0.1 });
    }
    const root = scope ?? document;
    root.querySelectorAll('.jrv:not(.vis)').forEach(el => revealObs.observe(el));
}
/* ---------- boot all premium sections ---------- */
export function bootPremium() {
    initNav();
    renderDestinations();
    renderCategories();
    renderGems();
    renderHeritageFacts();
    renderHeroStats();
    observeReveal();
}
/* ---------- districts ---------- */
const DISTRICTS = [
    { name: 'Johor Bahru', icon: '🏙️', blurb: 'Capital city — heritage, food and the Causeway gateway', station: 'JBW', highlights: 'Sultan Abu Bakar Mosque · JB Heritage Trail' },
    { name: 'Kulai', icon: '🌿', blurb: 'Waterfalls, fruit farms and nature loops', station: 'KUI', highlights: 'Gunung Pulai · orchard trails' },
    { name: 'Kluang', icon: '☕', blurb: 'Rail-town coffee culture and UK Farm', station: 'KLG', highlights: 'Rail Coffee 1938 · Zenxin Organic Park' },
    { name: 'Batu Pahat', icon: '🌅', blurb: 'Coastal legends and river cruises', station: 'BPS', highlights: 'Pantai Minyak Beku · Hj. Imran cruise' },
    { name: 'Muar', icon: '👑', blurb: 'Royal town — heritage shophouses and otak-otak', station: 'MUR', highlights: 'Bandar Maharani Walk · firefly cruise' },
    { name: 'Segamat', icon: '🍈', blurb: 'Durian heartland, homestays and batik', station: 'SGM', highlights: 'Ulu Endau · durian orchards' },
    { name: 'Kota Tinggi', icon: '💧', blurb: 'Lombong Falls and Desaru Coast gateway', station: null, highlights: 'Kota Tinggi Waterfalls · Desaru' },
    { name: 'Mersing', icon: '🏝️', blurb: 'Gateway to the island archipelago', station: null, highlights: 'Pulau Rawa · snorkelling' },
    { name: 'Pontian', icon: '🦐', blurb: 'Fisherman villages and Kukup mangroves', station: null, highlights: 'Kukup Island · seafood' },
    { name: 'Tangkak', icon: '⛰️', blurb: 'Gunung Ledang — the legendary peak', station: null, highlights: 'Mount Ophir trails · Puteri Falls' },
];
export function renderDistricts() {
    const grid = document.getElementById('districtGrid');
    if (!grid)
        return;
    grid.innerHTML = DISTRICTS.map(d => `
    <button class="jdistrict jrv ${d.station ? 'has-station' : ''}" data-district="${d.name}">
      ${d.station ? '<span class="jd-station">🚆 ETS</span>' : '<span class="jd-station jd-drive">🚗 onward</span>'}
      <div class="jd-ico">${d.icon}</div>
      <div class="jd-name">${d.name}</div>
      <div class="jd-blurb">${d.blurb}</div>
      <div class="jd-high">${d.highlights}</div>
    </button>`).join('');
    observeReveal(grid);
    grid.querySelectorAll('[data-district]').forEach(btn => {
        btn.addEventListener('click', () => {
            const name = btn.dataset.district;
            // jump to marketplace filtered by district
            const sel = document.getElementById('opDistrict');
            if (sel) {
                const match = [...sel.options].find(o => o.text === name);
                if (match)
                    sel.value = match.value;
            }
            window.JB?.renderOperators?.();
            document.getElementById('sec-ops')?.scrollIntoView({ behavior: 'smooth' });
            toast(`Showing operators in ${name}`);
        });
    });
}
