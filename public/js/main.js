/** Jelajah Johor v3 - frontend application entry. Every section is API-driven. */
import { api, getToken, setToken, clearToken } from './lib/api.js';
import { initSession, login, logout, getUser, hasRole } from './lib/session.js';
import { runExplorer } from './lib/explorer-client.js';
import { openStationModal } from './ui/station-modal.js';
import { buildPortalShell, loadOwnerPortal, loadGovPortal, loadAdminPortal } from './ui/portals.js';
import { initChatbot } from './ui/chatbot.js';
/* ---------- tiny DOM helpers ---------- */
const $ = (id) => {
    const n = document.getElementById(id);
    if (!n)
        throw new Error('#' + id + ' missing');
    return n;
};
const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
function toast(msg) {
    const t = document.createElement('div');
    t.className = 'jj-toast';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3400);
}
const fmtMins = (m) => m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
/* ---------- session chrome ---------- */
let paintSession = () => { paintSessionBody(); };
function paintSessionBody() {
    const u = getUser();
    const btn = document.getElementById('jjLoginBtn');
    if (!btn)
        return;
    if (u) {
        btn.textContent = 'Sign out';
        btn.onclick = () => void performLogout();
    }
    else {
        btn.textContent = 'Sign in';
        btn.onclick = () => openAuth('login');
    }
}
/** Single logout path for the whole app: invalidate the backend session,
 *  clear local state, then return to the public homepage (#home route). */
async function performLogout() {
    try {
        await logout(); // calls POST /api/auth/logout (server revokes the token), clears token + local user
    }
    catch {
        // network failure: still clear local credentials so no stale session remains client-side
        clearToken();
    }
    paintSession();
    // hide any open portal content immediately
    for (const did of ['ownerDash', 'govDash', 'adminDash']) {
        const el = document.getElementById(did);
        if (el) {
            el.classList.remove('open');
            el.style.display = 'none';
        }
    }
    toast('Signed out.');
    // public homepage: '/' (hash router's home view)
    if (location.hash && location.hash !== '#home') {
        location.hash = '#home';
    }
    else {
        showPage('home');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.performLogout = performLogout;
function showDash(id) {
    showPage(id);
}
function rerole(role) {
    if (role === 'owner') {
        void loadOwnerPortal().then(() => showPage('ownerDash'));
    }
    else if (role === 'gov') {
        void loadGovPortal().then(() => showPage('govDash'));
    }
    else if (role === 'admin') {
        void loadAdminPortal().then(() => showPage('adminDash'));
    }
}
/* ---------- PAGE ROUTER (one button = one page) ---------- */
const PAGES = ['home', 'explorer', 'destinations', 'districts', 'cats', 'corridor', 'marketplace',
    'ownerDash', 'govDash', 'adminDash'];
function showPage(id, updateHash = true) {
    const dashViews = ['ownerDash', 'govDash', 'adminDash'];
    const gates = {
        ownerDash: ['owner', 'admin'], govDash: ['gov', 'admin'], adminDash: ['admin'],
    };
    // auth gate: every entry point funnels through here
    if (gates[id] && !hasRole(...gates[id])) {
        openAuth('login');
        toast('Sign in to open this portal.');
        return;
    }
    const isDash = dashViews.includes(id);
    // public sections: visible on home + their own page
    for (const pid of ['explorer', 'destinations', 'districts', 'cats', 'corridor', 'marketplace']) {
        const el = document.getElementById(pid);
        if (!el)
            continue;
        el.style.display = (id === 'home' || id === pid) ? '' : 'none';
    }
    // dashboards: gated
    for (const did of dashViews) {
        const el = document.getElementById(did);
        if (!el)
            continue;
        const allowed = (did === 'ownerDash' && hasRole('owner', 'admin')) ||
            (did === 'govDash' && hasRole('gov', 'admin')) ||
            (did === 'adminDash' && hasRole('admin'));
        if (isDash)
            el.classList.toggle('open', did === id && allowed);
        else
            el.classList.remove('open');
        // belt-and-braces: also set inline display so no CSS ordering issue can hide/show wrongly
        el.style.display =
            (isDash && did === id && allowed) ? 'grid' : 'none';
    }
    // inside a dash, load data and open the Overview view so content is never blank
    if (isDash) {
        const prefix = id === 'ownerDash' ? 'own' : id === 'govDash' ? 'gov' : 'adm';
        document.querySelectorAll('.portal-view').forEach(v => {
            v.classList.toggle('open', v.id.startsWith(prefix) && v.id.includes('Overview'));
        });
        // ensure views have fresh data every time the portal is opened
        void (async () => {
            try {
                if (id === 'ownerDash')
                    await loadOwnerPortal();
                else if (id === 'govDash')
                    await loadGovPortal();
                else if (id === 'adminDash')
                    await loadAdminPortal();
            }
            catch { /* surfaced by loaders */ }
        })();
        const crumb = document.getElementById(prefix + 'Crumb');
        if (crumb)
            crumb.textContent = 'Overview';
    }
    // hero only on home
    const hero = document.querySelector('.jhero');
    if (hero)
        hero.style.display = id === 'home' ? '' : 'none';
    // active nav state
    document.querySelectorAll('.jlink[data-page]').forEach(el => {
        el.classList.toggle('active', el.getAttribute('data-page') === id);
    });
    if (updateHash && location.hash !== '#' + id) {
        history.replaceState(null, '', '#' + id);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function routeFromHash() {
    const hash = (location.hash || '#home').replace('#', '');
    const id = PAGES.includes(hash) ? hash : 'home';
    // lazy-load dashboard data on route
    if (id === 'ownerDash')
        void loadOwnerPortal();
    if (id === 'govDash')
        void loadGovPortal();
    if (id === 'adminDash')
        void loadAdminPortal();
    showPage(id, false);
}
window.addEventListener('hashchange', routeFromHash);
/* ---------- auth ---------- */
function openAuth(mode) {
    document.getElementById('authOvl')?.classList.add('open');
    const lp = document.getElementById('authLoginPane');
    const rp = document.getElementById('authRegPane');
    if (lp)
        lp.style.display = mode === 'login' ? '' : 'none';
    if (rp)
        rp.style.display = mode === 'register' ? '' : 'none';
    const err = document.getElementById('authErr');
    if (err)
        err.style.display = 'none';
}
function bindAuth() {
    document.getElementById('authClose')?.addEventListener('click', () => document.getElementById('authOvl')?.classList.remove('open'));
    document.getElementById('authSwapReg')?.addEventListener('click', () => openAuth('register'));
    document.getElementById('authSwapLogin')?.addEventListener('click', () => openAuth('login'));
    document.getElementById('authLoginBtn')?.addEventListener('click', async () => {
        const email = document.getElementById('authEmail').value;
        const pw = document.getElementById('authPass').value;
        try {
            const u = await login(email, pw);
            document.getElementById('authOvl')?.classList.remove('open');
            toast('Welcome, ' + u.name + '! Signed in as ' + u.role + '.');
            paintSession();
            rerole(u.role);
        }
        catch (e) {
            const err = document.getElementById('authErr');
            if (err) {
                err.textContent = e.message;
                err.style.display = 'block';
            }
        }
    });
    // account-type selection: business or public (mandatory first step)
    let chosenAccountType = null;
    const showRegStep = (step) => {
        document.getElementById('regTypeStep').style.display = step === 'type' ? '' : 'none';
        document.getElementById('regFormStep').style.display = step === 'form' ? '' : 'none';
    };
    const chooseType = (type) => {
        chosenAccountType = type;
        document.getElementById('regTypeBadge').innerHTML = type === 'business'
            ? '🏪 <span style="color:var(--j-blue)">Business Account</span> <a id="changeType" style="color:var(--j-gold);cursor:pointer;font-size:12px">(change)</a>'
            : '🧳 <span style="color:var(--j-sage-2)">Public Account</span> <a id="changeType" style="color:var(--j-gold);cursor:pointer;font-size:12px">(change)</a>';
        document.getElementById('regBizFields').style.display = type === 'business' ? '' : 'none';
        showRegStep('form');
        document.getElementById('changeType')?.addEventListener('click', () => showRegStep('type'));
    };
    document.getElementById('pickBusiness')?.addEventListener('click', () => chooseType('business'));
    document.getElementById('pickPublic')?.addEventListener('click', () => chooseType('public'));
    // when the register pane opens, always start at the type step
    document.getElementById('authSwapReg')?.addEventListener('click', () => { chosenAccountType = null; showRegStep('type'); }, { once: true });
    document.getElementById('authRegBtn')?.addEventListener('click', async () => {
        const err = document.getElementById('authErr');
        try {
            const val = (id) => document.getElementById(id).value.trim();
            const name = val('regName'), email = val('regEmail'), pass = val('regPass'), pass2 = val('regPass2'), phone = val('regPhone');
            if (!chosenAccountType) {
                if (err) {
                    err.textContent = 'Please choose an account type first.';
                    err.style.display = 'block';
                }
                return;
            }
            if (pass !== pass2) {
                if (err) {
                    err.textContent = 'Passwords do not match.';
                    err.style.display = 'block';
                }
                return;
            }
            const body = { email, name, phone: phone || undefined, password: pass, accountType: chosenAccountType };
            if (chosenAccountType === 'business') {
                body.business = {
                    name: val('bizName'), category: document.getElementById('bizCategory').value,
                    registrationType: document.getElementById('bizRegType').value,
                    registrationNumber: val('bizRegNo') || undefined, address: val('bizAddress') || undefined,
                    district: document.getElementById('bizDistrict').value,
                    contactNumber: val('bizContact') || undefined, email: val('bizEmail2') || undefined,
                    description: val('bizDesc') || undefined,
                };
            }
            const res = await fetch('/api/auth/register-account', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
            });
            const j = await res.json();
            if (!res.ok)
                throw new Error(j.error ?? 'Registration failed.');
            setToken(j.token);
            const jUser = j.user;
            await initSession();
            document.getElementById('authOvl')?.classList.remove('open');
            paintSession();
            if (chosenAccountType === 'business' && j.business) {
                toast('🏪 Welcome, ' + jUser.name + '! Business "' + j.business.name + '" created (ID: ' + j.business.id + '). Next: submit your SSM document in the Business Owner Portal.');
                paintSession();
                rerole('owner');
            }
            else {
                toast('🧳 Welcome, ' + jUser.name + '! Your Public Account is ready — explore Johor!');
                paintSession();
                showPage('home');
            }
        }
        catch (e) {
            if (err) {
                err.textContent = e.message;
                err.style.display = 'block';
            }
        }
    });
}
// Business upgrade flow (Public Account -> Business Account, same credentials)
const paintUpgradeLink = () => {
    const u = getUser();
    const link = document.getElementById('upgradeLink');
    const linkBox = link?.closest('.jfooter-links');
    if (link && linkBox)
        linkBox.style.display = (u && u.accountType === 'public') ? '' : 'none';
};
const basePaintSession = paintSession;
paintSession = () => { basePaintSession(); paintUpgradeLink(); };
document.getElementById('upgradeLink')?.addEventListener('click', (e) => {
    e.preventDefault();
    const u = getUser();
    if (!u) {
        openAuth('login');
        return;
    }
    if (u.accountType !== 'public') {
        toast('This account is already a Business Account.');
        return;
    }
    document.getElementById('upgradeOvl')?.classList.add('open');
});
document.getElementById('upgradeClose')?.addEventListener('click', () => document.getElementById('upgradeOvl')?.classList.remove('open'));
document.getElementById('upgradeBtn')?.addEventListener('click', async () => {
    const err = document.getElementById('upgradeErr');
    const val = (id) => document.getElementById(id).value.trim();
    const body = {
        business: {
            name: val('upBizName'), category: document.getElementById('upBizCategory').value,
            district: document.getElementById('upBizDistrict').value,
            registrationType: document.getElementById('upBizRegType').value,
            registrationNumber: val('upBizRegNo') || undefined, address: val('upBizAddress') || undefined,
            contactNumber: val('upBizContact') || undefined, description: val('upBizDesc') || undefined,
        },
    };
    try {
        const res = await fetch('/api/auth/upgrade-business', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (getToken() ?? '') },
            body: JSON.stringify(body),
        });
        const j = await res.json();
        if (!res.ok)
            throw new Error(j.error ?? 'Upgrade failed.');
        await initSession();
        document.getElementById('upgradeOvl')?.classList.remove('open');
        toast('🏪 Business "' + j.business.name + '" created (ID: ' + j.business.id + '). Welcome to the Business Owner Portal — next: submit your SSM document.');
        paintSession();
        rerole('owner');
    }
    catch (e) {
        if (err) {
            err.textContent = e.message;
            err.style.display = 'block';
        }
    }
});
// inline HTML onclick handlers need showPage on window
window.showPage = showPage;
window.loadOwnerPortal = loadOwnerPortal;
window.loadGovPortal = loadGovPortal;
window.loadAdminPortal = loadAdminPortal;
window.openStationModal = openStationModal;
window.openOperatorModal = openOperator;
/* ---------- hero / destinations / districts / categories ---------- */
async function loadHero() {
    const { stations } = await api.stations();
    const { operators } = await api.operators();
    const t = document.getElementById('heroTowns');
    const o = document.getElementById('heroOps');
    if (t)
        t.textContent = String(stations.length);
    if (o)
        o.textContent = operators.length + '+';
    document.getElementById('heroPlanBtn')?.addEventListener('click', () => showPage('explorer'));
    document.getElementById('heroCorridorBtn')?.addEventListener('click', () => showPage('corridor'));
}
async function loadDestinations() {
    const { destinations } = await api.destinations();
    const grid = document.getElementById('destGrid');
    if (!grid)
        return;
    const sizes = ['jdest-tall', 'jdest-wide', 'jdest-small', 'jdest-small', 'jdest-wide', 'jdest-tall', 'jdest-small', 'jdest-small', 'jdest-small'];
    grid.innerHTML = destinations.map((d, i) => '<article class="jdest ' + sizes[i % sizes.length] + '" data-id="' + d.id + '">' +
        '<div class="jdest-img"><span class="jdest-badge">' + esc(d.badge) + '</span>' +
        '<img src="' + esc(d.image) + '" alt="' + esc(d.name) + '" loading="lazy"></div>' +
        '<div class="jdest-body"><div class="jdest-loc">📍 ' + esc(d.district) + (d.stationId ? ' · 🚆 ETS' : ' · 🚗') + '</div>' +
        '<h3 class="jdest-name">' + esc(d.name) + '</h3>' +
        '<p class="jdest-desc">' + esc(d.desc) + '</p>' +
        '<button class="jdest-more">Explore More</button></div></article>').join('');
    grid.querySelectorAll('[data-id]').forEach(card => card.addEventListener('click', () => { void openDestination(card.dataset.id); }));
    observeReveal(grid);
}
async function openDestination(id) {
    try {
        const { destination } = await api.destination(id);
        const modal = document.createElement('div');
        modal.className = 'ovl open';
        modal.id = 'destOvl';
        modal.innerHTML =
            '<div class="opdetail" role="dialog" aria-modal="true" aria-label="Destination details: ' + esc(destination.name) + '"><button class="authx" aria-label="Close dialog" onclick="document.getElementById(&apos;destOvl&apos;).remove()">✕</button>' +
                '<div class="jdest-detail-img" style="background-image:url(&quot;' + destination.image + '&quot;)"></div>' +
                '<div style="padding:22px 26px 26px">' +
                '<span class="jdest-badge" style="position:static;display:inline-block;margin-bottom:12px">' + esc(destination.badge) + '</span>' +
                '<h3 style="font-family:var(--j-display);font-size:30px;color:var(--j-navy);margin:0 0 6px">' + esc(destination.name) + '</h3>' +
                '<div class="jdest-loc">📍 ' + esc(destination.district) + (destination.stationId ? ' · 🚆 ETS-connected' : ' · 🚗 onward transport required') + '</div>' +
                '<p style="font-size:14.5px;line-height:1.7;color:var(--muted);margin:14px 0 12px">' + esc(destination.desc) + '</p>' +
                '<div style="background:var(--card2);border-radius:12px;padding:12px 15px;margin-bottom:12px">' +
                '<div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:var(--j-gold);margin-bottom:6px">HISTORY</div>' +
                '<div style="font-size:13px;line-height:1.65;color:var(--ink)">' + esc(destination.history || 'Heritage background coming soon.') + '</div></div>' +
                '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px">' +
                '<div style="background:var(--card2);border-radius:10px;padding:10px 12px"><b style="font-size:12px;color:var(--j-navy)">🚗 Getting there</b><br><span style="font-size:12px;color:var(--muted)">' + esc(destination.access || 'See operator directions.') + '</span></div>' +
                '<div style="background:var(--card2);border-radius:10px;padding:10px 12px"><b style="font-size:12px;color:var(--j-navy)">🎟 Entry &amp; hours</b><br><span style="font-size:12px;color:var(--muted)">' + esc(destination.entry || '—') + ' · ' + esc(destination.hours || '—') + '</span></div></div>' +
                '<div style="font-size:11.5px;font-weight:800;letter-spacing:1.5px;color:var(--j-gold);margin-bottom:10px">HIGHLIGHTS</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px">' + destination.highlights.map((h) => '<span class="sp-item">' + esc(h) + '</span>').join('') + '</div>' +
                '<button class="btn-primary" style="margin:16px 0 0" id="dvPlan">🧭 Plan a visit</button>' +
                '</div></div>';
        document.body.appendChild(modal);
        modal.querySelector('#dvPlan')?.addEventListener('click', () => {
            modal.remove();
            showPage('explorer');
        });
        modal.addEventListener('click', e => { if (e.target === modal)
            modal.remove(); });
    }
    catch {
        toast('Could not load destination.');
    }
}
function loadCategories() {
    const grid = document.getElementById('catGrid');
    if (!grid)
        return;
    const cats = [
        { id: 'Food', icon: '🍜', name: 'Food & Culinary', blurb: 'Iconic dishes & local classics' },
        { id: 'Nature', icon: '⛰️', name: 'Nature & Adventure', blurb: 'Rainforests, falls & farms' },
        { id: 'Culture', icon: '🕌', name: 'Heritage & Culture', blurb: 'Royal history & traditions' },
        { id: 'Family', icon: '🎡', name: 'Family Attractions', blurb: 'Theme parks & family fun' },
    ];
    grid.innerHTML = cats.map(c => '<button class="jcat" data-cat="' + c.id + '"><div class="jcat-ico">' + c.icon + '</div>' +
        '<div class="jcat-name">' + c.name + '</div><div class="jcat-count">' + c.blurb + '</div></button>').join('');
    grid.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
        const sel = document.getElementById('mktCat');
        if (sel)
            sel.value = b.dataset.cat;
        void loadMarketplace();
        showPage('marketplace');
    }));
}
async function loadDistricts() {
    const { stations } = await api.stations();
    const grid = document.getElementById('districtGrid');
    if (!grid)
        return;
    const etsDistricts = new Set(stations.map((s) => s.district));
    const all = [
        ['Johor Bahru', '🏙️', 'Capital - heritage, food, Causeway gateway'],
        ['Kulai', '🌿', 'Waterfalls and fruit farms'],
        ['Kluang', '☕', 'Rail-town coffee culture'],
        ['Batu Pahat', '🌅', 'Coastal legends and river cruises'],
        ['Muar', '👑', 'Royal town - heritage and otak-otak'],
        ['Segamat', '🍈', 'Durian heartland and homestays'],
        ['Kota Tinggi', '💧', 'Lombong Falls, Desaru gateway'],
        ['Mersing', '🏝️', 'Gateway to the islands'],
        ['Pontian', '🦐', 'Fisherman villages, Kukup mangroves'],
        ['Tangkak', '⛰️', 'Gunung Ledang - the legendary peak'],
    ];
    grid.innerHTML = all.map(([d, icon, blurb]) => '<button class="jdistrict ' + (etsDistricts.has(d) ? 'has-station' : '') + '" data-d="' + d + '">' +
        '<span class="jd-station ' + (etsDistricts.has(d) ? '' : 'jd-drive') + '">' + (etsDistricts.has(d) ? '🚆 ETS' : '🚗 onward') + '</span>' +
        '<div class="jd-ico">' + icon + '</div><div class="jd-name">' + d + '</div>' +
        '<div class="jd-blurb">' + blurb + '</div></button>').join('');
    grid.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
        const sel = document.getElementById('mktDistrict');
        if (sel) {
            const match = Array.from(sel.options).find(o => o.text === b.dataset.d);
            if (match)
                sel.value = match.value;
        }
        void loadMarketplace();
        document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' });
    }));
}
/* ---------- marketplace ---------- */
async function loadMarketplace() {
    const qEl = document.getElementById('mktSearch');
    const cEl = document.getElementById('mktCat');
    const dEl = document.getElementById('mktDistrict');
    const q = qEl?.value.trim() ?? '';
    const cat = cEl?.value ?? '';
    const district = dEl?.value ?? '';
    const { operators } = (q || cat || district)
        ? await api.search(q, cat || undefined, district || undefined)
        : await api.operators();
    const grid = document.getElementById('mktGrid');
    if (!grid)
        return;
    const u = getUser();
    const empty = document.getElementById('mktEmpty');
    if (empty)
        empty.style.display = operators.length ? 'none' : 'block';
    grid.innerHTML = operators.map((o) => '<div class="ocard" data-op="' + o.id + '">' +
        '<div class="cat" style="color:#8a6a2b">' + esc(o.category) + '</div>' +
        '<div class="nm">' + esc(o.name) + '<span class="vb">✔ Verified</span>' + (o.ssmVerified ? '<span class="vb">✔ SSM</span>' : '') + '</div>' +
        '<div class="lc">📍 ' + esc(o.location) + (o.rating ? ' · ' + o.rating + '★ (' + o.reviewCount + ')' : '') + '</div>' +
        '<p class="pp">' + esc(o.description) + '</p>' +
        '<div class="ft"><span class="pr">RM ' + o.priceMin + '-' + o.priceMax + '</span>' +
        '<button class="btn-book" data-book="' + o.id + '">💬 Enquire</button></div></div>').join('');
    grid.querySelectorAll('[data-book]').forEach(b => b.addEventListener('click', () => { void openOperator(b.dataset.book); }));
    grid.querySelectorAll('.ocard').forEach(card => card.addEventListener('click', e => {
        if (e.target.closest('button'))
            return;
        void openOperator(card.dataset.op);
    }));
    observeReveal(grid);
}
function debounce(fn, ms) {
    let h;
    return ((...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); });
}
function bindMarketplace() {
    const s = document.getElementById('mktSearch');
    s?.addEventListener('input', debounce(() => { void loadMarketplace(); }, 300));
    document.getElementById('mktCat')?.addEventListener('change', () => { void loadMarketplace(); });
    document.getElementById('mktDistrict')?.addEventListener('change', () => { void loadMarketplace(); });
    document.getElementById('mktClear')?.addEventListener('click', () => {
        const se = document.getElementById('mktSearch');
        const ce = document.getElementById('mktCat');
        const de = document.getElementById('mktDistrict');
        if (se)
            se.value = '';
        if (ce)
            ce.value = '';
        if (de)
            de.value = '';
        void loadMarketplace();
    });
}
/* ---------- operator detail (reviews + booking) ---------- */
async function openOperator(id) {
    try {
        const { operator: o, reviews } = await api.operator(id);
        const u = getUser();
        const modal = document.createElement('div');
        modal.className = 'ovl open';
        modal.id = 'opOvl';
        modal.innerHTML =
            '<div class="opdetail" role="dialog" aria-modal="true" aria-label="Business details: ' + esc(o.name) + '"><button class="authx" aria-label="Close dialog" onclick="document.getElementById(&quot;opOvl&quot;).remove()">✕</button>' +
                '<div class="odhead"><div class="odthumb">🍽️</div><div><h3>' + esc(o.name) + '</h3>' +
                '<div class="odloc">📍 ' + esc(o.location) + (o.distanceKm != null ? ' · ' + o.distanceKm + ' km from station' : '') + '</div></div></div>' +
                '<div class="odstats">' +
                '<div class="odstat"><b style="color:var(--j-gold)">' + (o.rating ?? '-') + '</b><span>RATING</span></div>' +
                '<div class="odstat"><b style="color:var(--j-blue)">' + o.reviewCount + '</b><span>REVIEWS</span></div>' +
                '<div class="odstat"><b style="color:var(--j-sage-2)">' + (o.priceMin || o.priceMax ? 'RM ' + o.priceMin + '-' + o.priceMax : 'On request') + '</b><span>PRICE</span></div>' +
                '<div class="odstat"><b>' + (o.councilVerified ? '✔' : '⏳') + '</b><span>' + (o.councilVerified ? 'VERIFIED' : 'PENDING') + '</span></div></div>' +
                (o.intro ? '<p style="font-size:13px;color:var(--j-navy);font-weight:600;margin:10px 0 0">' + esc(o.intro) + '</p>' : '') +
                '<p style="font-size:13.5px;color:var(--muted);line-height:1.6">' + esc(o.description) + '</p>' +
                '<div class="det-rows" style="margin-top:12px">' +
                '<div class="det-row"><b>Address</b><span>' + esc(o.address ?? 'Not available') + '</span></div>' +
                '<div class="det-row"><b>Contact</b><span>' + esc(o.phone || 'Not available') + '</span></div>' +
                '<div class="det-row"><b>Operating days</b><span>' + esc(o.operatingDays ?? 'Not available') + '</span></div>' +
                '<div class="det-row"><b>Hours</b><span>' + (o.openHours ? esc(o.openHours + '–' + (o.closeHours ?? '?')) : 'Not available') + '</span></div>' +
                ((o.facilities ?? []).length ? '<div class="det-row"><b>Facilities</b><span>' + esc(o.facilities.join(', ')) + '</span></div>' : '') +
                (o.website ? '<div class="det-row"><b>Official page</b><span><a href="' + esc(o.website) + '" target="_blank" rel="noopener">' + esc(o.website) + '</a></span></div>' : '') +
                (o.sourceUrl ? '<div class="det-row"><b>Info source</b><span><a href="' + esc(o.sourceUrl) + '" target="_blank" rel="noopener">View source</a>' + (o.sourceCheckedAt ? ' · checked ' + esc(o.sourceCheckedAt) : '') + '</span></div>' : '') +
                (o.dataNote ? '<div class="det-row"><b>Note</b><span style="font-size:12px">' + esc(o.dataNote) + '</span></div>' : '') +
                '</div>' +
                '<div style="margin-top:14px"><div style="font-size:11.5px;font-weight:800;letter-spacing:1.5px;color:var(--muted);margin-bottom:6px">VISITOR REVIEWS</div>' +
                (reviews.length
                    ? reviews.map((r) => '<div class="rvrow"><span class="stars">' + '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating) + '</span>' +
                        '<div class="rvt">"' + esc(r.text) + '"</div><div class="rvwho">' + esc(r.userEmail) + ' · ' + r.date + '</div></div>').join('')
                    : '<div style="font-size:12.5px;color:var(--muted);padding:6px 0">No reviews yet.</div>') + '</div>' +
                (u
                    ? '<div style="display:flex;gap:8px;margin-top:12px"><select id="rvRating" style="padding:9px;border-radius:10px;border:1px solid var(--j-line)"><option value="5">★★★★★</option><option value="4">★★★★</option><option value="3">★★★</option></select>' +
                        '<input id="rvText" placeholder="Share your experience…" style="flex:1;padding:9px;border-radius:10px;border:1px solid var(--j-line)">' +
                        '<button class="btn-mini ok" id="rvPost">Post</button></div>' +
                        '<div style="margin-top:14px">' +
                        '<div style="font-size:11.5px;font-weight:800;letter-spacing:1.5px;color:var(--muted);margin-bottom:6px">BOOK A SLOT (DEMO)</div>' +
                        '<div style="display:flex;gap:8px;flex-wrap:wrap" id="bkSlots">' +
                        '<button class="btn-mini" data-slot="10:00">10:00</button>' +
                        '<button class="btn-mini" data-slot="12:00">12:00</button>' +
                        '<button class="btn-mini" data-slot="14:30">14:30</button>' +
                        '<button class="btn-mini" data-slot="16:00">16:00</button>' +
                        '</div></div>'
                    : '<div style="font-size:12px;color:var(--muted);margin-top:10px">Sign in to leave a review or book.</div>') +
                '</div>';
        document.body.appendChild(modal);
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', 'Business profile: ' + o.name);
        modal.addEventListener('click', e => { if (e.target === modal)
            modal.remove(); });
        const escH = (ev) => { if (ev.key === 'Escape') {
            modal.remove();
            document.removeEventListener('keydown', escH);
        } };
        document.addEventListener('keydown', escH);
        modal.querySelector('#rvPost')?.addEventListener('click', async () => {
            try {
                await api.addReview(id, Number(modal.querySelector('#rvRating').value), modal.querySelector('#rvText').value);
                toast('⭐ Review posted!');
                modal.remove();
                void loadMarketplace();
            }
            catch (e) {
                toast(e.message);
            }
        });
        modal.querySelectorAll('#bkSlots [data-slot]').forEach(b => b.addEventListener('click', () => {
            b.textContent = '…';
            api.addBooking(id, b.dataset.slot, 2, o.priceMin)
                .then(r => { toast('✅ Booked! ID: ' + r.booking.id + ' at ' + r.booking.time); modal.remove(); })
                .catch((e) => { toast(e.message); b.textContent = b.dataset.slot; });
        }));
    }
    catch (e) {
        toast(e.message);
    }
}
/* ---------- smart free-time explorer ---------- */
const DURATIONS = ['2 hours', '3 hours', '4 hours', '5 hours', '6 hours', 'Full day'];
const SCENARIOS = [
    { icon: '🩺', label: 'Medical Visitor', q: { stationId: 'JBW', duration: '4 hours', budget: 60, interests: ['Food', 'Culture'] } },
    { icon: '💼', label: 'Business Traveller', q: { stationId: 'KLG', duration: '3 hours', interests: ['Food', 'Culture'] } },
    { icon: '🚆', label: 'ETS Traveller', q: { stationId: 'KLG', duration: '5 hours', interests: ['Food', 'Nature'] } },
    { icon: '🌤️', label: 'Leisure', q: { stationId: 'KUI', duration: 'Full day', interests: ['Nature', 'Food'] } },
    { icon: '🎓', label: 'Educational', q: { stationId: 'SGM', duration: 'Full day', interests: ['Culture', 'Family'] } },
];
const explorerQuery = {
    location: '', stationId: 'KLG', duration: '4 hours', budget: 60, pax: 2,
    interests: ['Food', 'Culture'], walkableOnly: false,
};
async function initExplorer() {
    const { stations } = await api.stations();
    const stEl = document.getElementById('xqStation');
    if (stEl)
        stEl.innerHTML = stations.map((s) => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
    const duEl = document.getElementById('xqDuration');
    if (duEl)
        duEl.innerHTML = DURATIONS.map(d => '<option' + (d === '4 hours' ? ' selected' : '') + '>' + d + '</option>').join('');
    const sc = document.getElementById('xqScenarios');
    if (sc) {
        sc.innerHTML = SCENARIOS.map((s, i) => '<button class="xq-scenario" data-i="' + i + '"><span class="xq-sc-ico">' + s.icon + '</span><span class="xq-sc-label">' + s.label + '</span></button>').join('');
        sc.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
            Object.assign(explorerQuery, SCENARIOS[Number(b.dataset.i)].q);
            syncExplorerForm();
            toast('Scenario applied - adjust anything and explore.');
            void runExplorerUI();
        }));
    }
    ['xqLocation', 'xqStation', 'xqDuration', 'xqBudget', 'xqPax'].forEach(id => document.getElementById(id)?.addEventListener('change', syncQueryFromForm));
    document.getElementById('xqChips')?.querySelectorAll('.xq-chip').forEach(chip => chip.addEventListener('click', () => {
        const v = chip.dataset.i;
        if (v === 'walk')
            explorerQuery.walkableOnly = !explorerQuery.walkableOnly;
        else {
            const idx = explorerQuery.interests.indexOf(v);
            if (idx >= 0)
                explorerQuery.interests.splice(idx, 1);
            else
                explorerQuery.interests.push(v);
        }
        chip.classList.toggle('on');
    }));
    document.getElementById('xqGo')?.addEventListener('click', () => { void runExplorerUI(); });
}
function syncQueryFromForm() {
    const loc = document.getElementById('xqLocation');
    const st = document.getElementById('xqStation');
    const du = document.getElementById('xqDuration');
    const bd = document.getElementById('xqBudget');
    const px = document.getElementById('xqPax');
    if (loc)
        explorerQuery.location = loc.value;
    if (st)
        explorerQuery.stationId = st.value;
    if (du)
        explorerQuery.duration = du.value;
    if (bd)
        explorerQuery.budget = bd.value ? Number(bd.value) : null;
    if (px)
        explorerQuery.pax = Math.max(1, Number(px.value) || 1);
}
function syncExplorerForm() {
    const loc = document.getElementById('xqLocation');
    const st = document.getElementById('xqStation');
    const du = document.getElementById('xqDuration');
    const bd = document.getElementById('xqBudget');
    const px = document.getElementById('xqPax');
    if (loc)
        loc.value = explorerQuery.location;
    if (st)
        st.value = explorerQuery.stationId;
    if (du)
        du.value = explorerQuery.duration;
    if (bd)
        bd.value = explorerQuery.budget != null ? String(explorerQuery.budget) : '';
    if (px)
        px.value = String(explorerQuery.pax);
    document.getElementById('xqChips')?.querySelectorAll('.xq-chip').forEach(chip => {
        const v = chip.dataset.i;
        chip.classList.toggle('on', v === 'walk' ? explorerQuery.walkableOnly : explorerQuery.interests.includes(v));
    });
}
async function runExplorerUI() {
    syncQueryFromForm();
    const r = await runExplorer(explorerQuery);
    const st = document.getElementById('xqStation');
    const stationName = st?.selectedOptions[0]?.textContent ?? '';
    const out = document.getElementById('xqResult');
    if (!out)
        return;
    out.innerHTML =
        '<div class="xq-result"><div class="xqr-head"><div>' +
            '<div class="xqr-kicker">YOUR FREE-TIME PLAN · DEMO ESTIMATES</div>' +
            '<h3 class="xqr-title">' + r.stops.length + ' experience' + (r.stops.length !== 1 ? 's' : '') + ' near ' + esc(stationName) + ' for your ' + esc(explorerQuery.duration) + '</h3></div>' +
            '<div class="xqr-totals">' +
            '<div class="xqr-total"><b>' + fmtMins(r.totalMinutes) + '</b><span>est. activity time</span></div>' +
            '<div class="xqr-total"><b>RM ' + r.totalSpend + '</b><span>est. spend</span></div>' +
            '<div class="xqr-total ' + (r.withinBudget ? 'ok' : 'over') + '"><b>' + (r.withinBudget ? '✓' : '⚠') + '</b><span>' + (r.withinBudget ? 'within budget' : 'over budget') + '</span></div></div></div>' +
            r.stops.map((s, i) => '<div class="xqr-stop"><div class="xqr-idx">' + (i + 1) + '</div>' +
                '<div class="xqr-body"><div class="xqr-name">' + esc(s.operator.name) + '<span class="vb">✔ Verified</span></div>' +
                '<div class="xqr-meta">📍 ' + esc(s.operator.location) + ' · ' + s.operator.category + ' · RM ' + s.operator.priceMin + '-' + s.operator.priceMax +
                (s.operator.distanceKm != null ? ' · ' + s.operator.distanceKm + ' km from station' : '') + '</div>' +
                '<div class="xqr-desc">' + esc(s.operator.description) + '</div>' +
                '<div class="xqr-why">✦ <b>Recommended because</b> ' + s.reasons.map(esc).join(', ') + '.</div>' +
                '<div class="xqr-why xqr-est">⏱ Suggested activity: ~' + s.estMinutes + ' minutes (estimate)</div></div>' +
                '<div class="xqr-actions"><button class="btn-mini ok" data-detail="' + s.operator.id + '">Details</button>' +
                '<button class="btn-mini" data-book="' + s.operator.id + '">💬 Book</button></div></div>').join('') +
            '<div class="xqr-note">ℹ️ ' + esc(r.note) + '</div>' +
            '<button class="btn-line" style="margin-top:12px" id="xqRe">↺ Regenerate</button>';
    out.querySelectorAll('[data-detail]').forEach(b => b.addEventListener('click', () => { void openOperator(b.dataset.detail); }));
    out.querySelectorAll('[data-book]').forEach(b => b.addEventListener('click', () => {
        if (!getUser()) {
            openAuth('login');
            return toast('Sign in to book.');
        }
        api.addBooking(b.dataset.book, '10:00', explorerQuery.pax, explorerQuery.budget ?? 0)
            .then(r => toast('✅ Booked! ID: ' + r.booking.id))
            .catch((e) => toast(e.message));
    }));
    document.getElementById('xqRe')?.addEventListener('click', () => { void runExplorerUI(); });
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
/* ---------- corridor ---------- */
async function loadCorridor() {
    const { stations, etas, operatorsByStation } = await api.corridor();
    const rail = document.getElementById('corridorLine');
    if (!rail)
        return;
    const X0 = 60, X1 = 850, Y = 95;
    const etaMap = new Map(etas.map((e) => [e.id, e]));
    rail.innerHTML =
        '<line x1="' + X0 + '" y1="' + Y + '" x2="' + X1 + '" y2="' + Y + '" stroke="var(--j-gold)" stroke-width="4" stroke-linecap="round"/>' +
            stations.map((s) => {
                const x = X0 + ((s.x - 6) / 89) * (X1 - X0);
                const eta = etaMap.get(s.id);
                const ops = operatorsByStation[s.id] ?? [];
                // accessible name must equal the element's raw textContent (Lighthouse label-content-name-mismatch);
                // SVG textContent concatenates text nodes without separators, so each <text> carries a trailing space
                const badgeTxt = ops.length ? String(ops.length) + ' ' : '';
                const nameTxt = esc(s.name) + ' ';
                const etaTxt = (eta && eta.mins > 0 ? fmtMins(eta.mins) + ' · RM ' + eta.fare : 'origin') + ' ';
                const opsTxt = (ops.length ? ops.length + ' operator' + (ops.length > 1 ? 's' : '') : 'awaiting onboarding');
                const visName = badgeTxt + nameTxt + etaTxt + opsTxt;
                return '<g class="cpin" data-st="' + s.id + '" role="button" tabindex="0" aria-label="' + visName.replace(/"/g, '&quot;') + '">' +
                    '<rect class="pinhit" x="' + (x - 45) + '" y="' + (Y - 60) + '" width="90" height="120" fill="transparent"/>' +
                    '<circle cx="' + x + '" cy="' + Y + '" r="9" fill="#fff" stroke="' + (ops.length ? 'var(--j-gold)' : 'var(--j-blue)') + '" stroke-width="3" opacity="' + (ops.length ? 1 : 0.55) + '"/>' +
                    (ops.length ? '<circle cx="' + (x + 26) + '" cy="' + (Y - 44) + '" r="9" fill="var(--j-blue)"/><text x="' + (x + 26) + '" y="' + (Y - 40) + '" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="800">' + badgeTxt + '</text>' : '') +
                    '<text x="' + x + '" y="' + (Y - 50) + '" text-anchor="middle" font-weight="800" font-size="12.5">' + nameTxt + '</text>' +
                    '<text class="sub" x="' + x + '" y="' + (Y - 30) + '" text-anchor="middle">' + etaTxt + '</text>' +
                    '<text class="sub" x="' + x + '" y="' + (Y + 34) + '" text-anchor="middle">' + opsTxt + '</text></g>';
            }).join('');
    rail.querySelectorAll('.cpin').forEach(pin => pin.addEventListener('click', () => { void openStationModal(pin.dataset.st); }));
}
/* ---------- dashboards ---------- */
async function loadOwner() {
    if (!hasRole('owner', 'admin'))
        return;
    try {
        const { listings, bookings, stats } = await api.myListings();
        const k = document.getElementById('ownStats');
        if (k)
            k.innerHTML =
                '<div class="panel kpi"><div class="big" style="color:var(--j-blue)">' + stats.listings + '</div><div class="cap">My listings</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-gold)">' + bookings.length + '</div><div class="cap">Bookings received</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-sage-2)">0%</div><div class="cap">Commission - keep everything</div></div>';
        const list = document.getElementById('ownListings');
        if (list) {
            list.innerHTML = listings.map((o) => '<div class="lr-row"><div class="lr-i"><div class="lr-n">' + esc(o.name) + ' ' +
                (o.status === 'live' ? '<span class="vb">Live</span>' : '<span class="pillpend">Pending</span>') +
                '</div><div class="lr-s">' + esc(o.district) + ' · RM ' + o.priceMin + '-' + o.priceMax + '</div></div>' +
                '<button class="btn-mini danger" data-del="' + o.id + '">Delete</button></div>').join('') ||
                '<div style="font-size:13px;color:var(--muted)">No listings yet - add your first below.</div>';
            list.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Delete this listing?'))
                    return;
                await api.deleteListing(b.dataset.del);
                toast('🗑️ Listing deleted.');
                void loadOwnerPortal();
            }));
        }
        const form = document.getElementById('ownAddForm');
        if (form)
            form.onsubmit = async (e) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(form).entries());
                try {
                    await api.addListing(data);
                    toast('🏪 Listing submitted - pending council approval.');
                    form.reset();
                    void loadOwner();
                }
                catch (err) {
                    toast(err.message);
                }
            };
    }
    catch (e) {
        toast(e.message);
    }
}
async function loadGov() {
    if (!hasRole('gov', 'admin'))
        return;
    try {
        const { pending } = await api.queue();
        const { stats, byDistrict, label } = await api.intel();
        const k = document.getElementById('govKpis');
        if (k)
            k.innerHTML =
                '<div class="panel kpi"><div class="big" style="color:var(--j-blue)">' + stats.live + '</div><div class="cap">Live operators</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-gold)">' + stats.ssmVerified + '</div><div class="cap">SSM-verified</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-sage-2)">' + stats.plans + '</div><div class="cap">Plans generated</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-maroon)">' + stats.bookings + '</div><div class="cap">Bookings routed</div></div>';
        const dist = document.getElementById('govDistricts');
        if (dist)
            dist.innerHTML = byDistrict.map((m) => '<div class="trow"><span class="dn">' + esc(m.district) + '</span>' +
                '<span class="db"><i style="width:' + Math.min(100, m.count * 12) + '%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span>' +
                '<span class="dv">' + m.count + ' (' + m.live + ' live)</span></div>').join('');
        const lbl = document.getElementById('govLabel');
        if (lbl)
            lbl.textContent = label;
        const q = document.getElementById('govQueue');
        if (q) {
            q.innerHTML = pending.map((o) => '<div class="vrow"><div class="vi"><div class="vn">' + esc(o.name) + '</div>' +
                '<div class="vl">' + esc(o.district) + ' · ' + esc(o.category) + ' · RM ' + o.priceMin + '-' + o.priceMax + ' · ' + esc(o.ownerEmail) + '</div></div>' +
                '<button class="btn-ok" data-ok="' + o.id + '">Approve</button>' +
                '<button class="btn-no" data-no="' + o.id + '">✕</button></div>').join('') ||
                '<div style="font-size:13px;color:var(--j-sage-2);padding:8px 0">🎉 Queue cleared.</div>';
            q.querySelectorAll('[data-ok]').forEach(b => b.addEventListener('click', async () => {
                await api.approve(b.dataset.ok);
                toast('✅ Approved - listing is live.');
                void loadGovPortal();
                void loadMarketplace();
            }));
            q.querySelectorAll('[data-no]').forEach(b => b.addEventListener('click', async () => {
                await api.reject(b.dataset.no, 'Does not meet verification requirements.');
                toast('Rejected.');
                void loadGovPortal();
            }));
        }
    }
    catch (e) {
        toast(e.message);
    }
}
async function loadAdmin() {
    if (!hasRole('admin'))
        return;
    try {
        const { stats, label } = await api.adminStats();
        const { operators } = await api.adminListings();
        const k = document.getElementById('admKpis');
        if (k)
            k.innerHTML =
                '<div class="panel kpi"><div class="big">' + operators.length + '</div><div class="cap">Total listings</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-gold)">' + stats.pending + '</div><div class="cap">Pending</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-sage-2)">' + stats.bookings + '</div><div class="cap">Bookings</div></div>' +
                    '<div class="panel kpi"><div class="big" style="color:var(--j-blue)">' + stats.reviews + '</div><div class="cap">Reviews</div></div>';
        const lbl = document.getElementById('admLabel');
        if (lbl)
            lbl.textContent = label;
        const list = document.getElementById('admList');
        if (list) {
            list.innerHTML = operators.map((o) => '<div class="lr-row"><div class="lr-i"><div class="lr-n">' + esc(o.name) + ' <span class="pillpend">' + o.status + '</span></div>' +
                '<div class="lr-s">' + esc(o.district) + ' · ' + esc(o.ownerEmail) + '</div></div>' +
                '<button class="btn-mini danger" data-del="' + o.id + '">Delete</button></div>').join('');
            list.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Admin: permanently delete this listing?'))
                    return;
                await api.adminDelete(b.dataset.del);
                toast('Deleted.');
                void loadAdminPortal();
                void loadMarketplace();
            }));
        }
    }
    catch (e) {
        toast(e.message);
    }
}
/* ---------- reveal / nav / boot ---------- */
let revealObs = null;
function observeReveal(scope) {
    revealObs ?? (revealObs = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) {
            e.target.classList.add('vis');
            revealObs?.unobserve(e.target);
        }
    }), { threshold: 0.08 }));
    (scope ?? document).querySelectorAll('.jrv:not(.vis)').forEach(el => revealObs.observe(el));
}
function initThemeToggle() {
    document.getElementById('themeBtn')?.addEventListener('click', () => {
        document.body.classList.toggle('night');
        const night = document.body.classList.contains('night');
        const btn = document.getElementById('themeBtn');
        if (btn)
            btn.textContent = night ? '☀️' : '🌙';
        try {
            localStorage.setItem('jj-theme', night ? 'night' : 'day');
        }
        catch { /* fresh */ }
    });
    try {
        if (localStorage.getItem('jj-theme') === 'night') {
            document.body.classList.add('night');
            const btn = document.getElementById('themeBtn');
            if (btn)
                btn.textContent = '☀️';
        }
    }
    catch { /* fresh */ }
}
function initNav() {
    initThemeToggle();
    const nav = document.querySelector('.jnav');
    const burger = document.querySelector('.jburger');
    const drawer = document.querySelector('.jmobile');
    window.addEventListener('scroll', () => nav?.classList.toggle('scrolled', window.scrollY > 24), { passive: true });
    burger?.addEventListener('click', () => { burger.classList.toggle('open'); drawer?.classList.toggle('open'); });
    drawer?.querySelectorAll('a,button').forEach(el => el.addEventListener('click', () => { burger?.classList.remove('open'); drawer?.classList.remove('open'); }));
    // one button = one page (router handles auth gates)
    const pageBtns = [
        ['ownerNav', 'ownerDash'], ['govNav', 'govDash'], ['adminNav', 'adminDash'],
    ];
    for (const [btnId, page] of pageBtns) {
        document.getElementById(btnId)?.addEventListener('click', () => showPage(page));
    }
}
async function boot() {
    initNav();
    initChatbot();
    bindAuth();
    const sessionUser = await initSession();
    paintSession();
    // restore portal data after refresh so views are never empty
    if (sessionUser) {
        if (sessionUser.role === 'owner')
            void loadOwnerPortal();
        else if (sessionUser.role === 'gov')
            void loadGovPortal();
        else if (sessionUser.role === 'admin')
            void loadAdminPortal();
    }
    await Promise.all([
        loadHero(), loadDestinations(), loadDistricts(), loadCorridor(), initExplorer(),
    ]);
    loadCategories();
    bindMarketplace();
    await loadMarketplace();
    observeReveal();
    buildPortalShell('owner');
    buildPortalShell('gov');
    buildPortalShell('admin');
    routeFromHash();
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { void boot(); });
}
else {
    void boot();
}
