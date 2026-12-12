/** Feature orchestrator: renders all dynamic sections and binds global handlers.
 *  Thin layer over the TS modules; legacy inline features remain functional
 *  through the window-adapter at the bottom. */
import { JDB } from '../db.js';
import { el, toast } from './dom.js';
import { getSession, isLoggedIn, hasRole } from './auth.js';
/* ---------- operator marketplace (search/filter/saved) ---------- */
export function renderOperators() {
    const grid = document.getElementById('ogrid');
    if (!grid)
        return;
    const q = document.getElementById('opSearch')?.value.toLowerCase() ?? '';
    const cat = document.getElementById('opCat')?.value ?? '';
    const dist = document.getElementById('opDistrict')?.value ?? '';
    let list = JDB.getOperators({ status: 'live' });
    if (cat)
        list = list.filter(o => o.category === cat);
    if (dist)
        list = list.filter(o => o.district === dist);
    if (q)
        list = list.filter(o => `${o.name} ${o.description} ${o.location}`.toLowerCase().includes(q));
    const noResults = document.getElementById('noResults');
    if (noResults)
        noResults.style.display = list.length ? 'none' : 'block';
    const session = getSession();
    grid.innerHTML = list.map(o => {
        const saved = session && session.role === 'public' && JDB.isSaved(session.email, o.id);
        return `
    <div class="ocard">
      <button class="heart ${saved ? 'saved' : ''}" onclick="JB.toggleHeart('${o.id}', this)">${saved ? '❤️' : '🤍'}</button>
      <div class="cat" style="color:${o.color}">${o.category}</div>
      <div class="nm">${o.name}<span class="vb">✔ Verified</span>${o.ssm_verified ? '<span class="vb" style="color:var(--acc2)">SSM</span>' : ''}</div>
      <div class="lc">📍 ${o.location || o.district}${o.rating ? ` · ${o.rating}★ (${o.review_count})` : ''}</div>
      <p class="pp">${o.description}</p>
      <div class="ft">
        <span class="pr">${o.price_display}</span>
        <button class="btn-book" onclick="JB.bookOp('${o.id}')">💬 Book via WhatsApp</button>
      </div>
    </div>`;
    }).join('');
    updateSavedCount();
}
export function updateSavedCount() {
    const session = getSession();
    const n = session ? JDB.getCollections(session.email).reduce((s, c) => s + c.operator_ids.length, 0) : 0;
    const node = document.getElementById('savedCount');
    if (node)
        node.textContent = String(n);
}
export function toggleHeart(opId, btn) {
    const session = getSession();
    if (!session || session.role !== 'public') {
        toast('Login as a public user to save places.');
        return;
    }
    const nowSaved = JDB.toggleCollectionItem(session.email, opId);
    btn.classList.toggle('saved', nowSaved);
    btn.textContent = nowSaved ? '❤️' : '🤍';
    toast(nowSaved ? '🔖 Saved to your collection!' : 'Removed from saved places.');
    updateSavedCount();
}
/* ---------- WhatsApp-style booking ---------- */
export function bookOp(opId) {
    const o = JDB.getOperator(opId);
    if (!o)
        return;
    window.__op = { name: o.name, loc: o.location || o.district, price: o.price_display, id: o.id };
    const chat2 = document.getElementById('chat2');
    const qrow2 = document.getElementById('qrow2');
    if (!chat2 || !qrow2)
        return;
    const add = (who, txt) => {
        const d = el('div', { class: `m2 ${who}` }, txt);
        chat2.appendChild(d);
        chat2.scrollTop = chat2.scrollHeight;
    };
    document.getElementById('ovl')?.classList.add('open');
    add('b', `Great choice! ${o.name} (${o.location || o.district}).\nPrice: ${o.price_display}\nSlots today: 10:00am · 2:30pm · 4:00pm\nWhich suits your free time?`);
    qrow2.innerHTML = ['10:00am', '2:30pm', '4:00pm']
        .map(s => `<button class="q2" onclick="JB.waPick('${s}')">${s}</button>`).join('');
}
export function waPick(txt) {
    const w = window.__op;
    if (!w)
        return;
    const chat2 = document.getElementById('chat2');
    const qrow2 = document.getElementById('qrow2');
    if (!chat2 || !qrow2)
        return;
    const add = (who, txt, delay = 0) => {
        setTimeout(() => {
            const d = el('div', { class: `m2 ${who}` }, txt);
            chat2.appendChild(d);
            chat2.scrollTop = chat2.scrollHeight;
        }, delay);
    };
    const me = el('div', { class: 'm2 u' }, txt);
    chat2.appendChild(me);
    qrow2.innerHTML = '';
    if (['10:00am', '2:30pm', '4:00pm'].includes(txt)) {
        const op = JDB.getOperator(w.id);
        const b = JDB.addBooking({
            operator_id: w.id, visitor_id: 'V-004', time: txt.replace(/(am|pm)/, ':00'),
            pax: 2, amount: op?.price_min ?? 20, channel: 'whatsapp',
        });
        add('b', `Booked ✅ ${w.name} at ${txt}.\nBooking ID: ${b.id}.\nThe operator confirms via WhatsApp within 1 hour.`, 500);
        add('b', '💡 100% of this payment reaches the operator — Jelajah Johor takes 0% commission. Terima kasih! 🎉', 1600);
    }
}
/* ---------- role / workspace switching ---------- */
const PUBLIC_SECTIONS = ['sec-ops'];
export function setRole(role) {
    document.querySelectorAll('.rolebtn').forEach(b => b.classList.remove('on'));
    document.body.classList.toggle('appmode', role !== 'public');
    document.body.classList.toggle('gov-theme', role === 'gov');
    document.body.classList.toggle('biz-theme', role === 'biz');
    const govBar = document.getElementById('appbar-gov');
    const bizBar = document.getElementById('appbar-biz');
    if (govBar)
        govBar.style.display = role === 'gov' ? 'flex' : '';
    if (bizBar)
        bizBar.style.display = role === 'biz' ? 'flex' : '';
    document.getElementById('dash-gov')?.classList.toggle('show', role === 'gov');
    document.getElementById('dash-biz')?.classList.toggle('show', role === 'biz');
    document.getElementById('dash-admin')?.classList.toggle('show', role === 'admin');
    for (const id of PUBLIC_SECTIONS) {
        const node = document.getElementById(id);
        if (node)
            node.style.display = role === 'public' ? '' : 'none';
    }
    for (const sel of ['.ai-sec', '.map-sec', '.impact', '.divider', '.travel-sec']) {
        document.querySelector(sel)?.toggleAttribute('hidden', role !== 'public');
    }
    document.querySelectorAll('.ovl').forEach(o => o.classList.remove('open'));
    if (role === 'gov')
        window.renderGov?.();
    if (role === 'biz')
        window.renderBiz?.();
    if (role === 'admin')
        window.renderAdmin?.();
    if (role === 'public')
        renderOperators();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function exitAppMode() {
    document.body.classList.remove('appmode', 'gov-theme', 'biz-theme');
    document.getElementById('appbar-gov')?.style.setProperty('display', '');
    document.getElementById('appbar-biz')?.style.setProperty('display', '');
    document.getElementById('dash-gov')?.classList.remove('show');
    document.getElementById('dash-biz')?.classList.remove('show');
    for (const id of PUBLIC_SECTIONS) {
        const node = document.getElementById(id);
        if (node)
            node.style.display = '';
    }
    for (const sel of ['.ai-sec', '.map-sec', '.impact', '.divider', '.travel-sec']) {
        document.querySelector(sel)?.removeAttribute('hidden');
    }
    renderOperators();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function doLogout() {
    // lazily imported to avoid a cycle with legacy auth UI
    window.legacyLogout?.();
    exitAppMode();
    toast('Logged out. See you soon!');
}
export function isLoggedInPublic() {
    return isLoggedIn() && hasRole('public');
}
/* ---------- global adapter (inline HTML handlers bind to JB.*) ---------- */
import * as api from './features.js';
import * as authModal from './auth-modal.js';
import * as bizForms from './biz-forms.js';
import * as govForms from './gov-forms.js';
import { renderAdmin } from './admin.js';
import { logout } from './auth.js';
import { toggleTheme, toggleLang } from './state.js';
const JB = {
    ...api,
    renderOperators, toggleHeart, bookOp, waPick, setRole, exitAppMode,
    doLogout: () => { logout(); exitAppMode(); toast('Logged out. See you soon!'); },
    // auth modal + registration
    showLogin: authModal.showLogin, closeAuth: authModal.closeAuth, swapAuth: authModal.swapAuth,
    doLogin: authModal.doLogin, doRegister: authModal.doRegister, guardRole: authModal.guardRole,
    // WhatsApp assistant
    openWa: authModal.openWa, closeWa: authModal.closeWa, waPickAssistant: authModal.waPickAssistant,
    // concierge
    resetChat: authModal.resetChat, shareItin: authModal.shareItin,
    // business forms
    bizNewForm: bizForms.bizNewForm, bizSaveListing: bizForms.bizSaveListing, bizUploadSsm: api.bizUploadSsm,
    // gov forms
    govAddBiz: govForms.govAddBiz, govSaveBiz: govForms.govSaveBiz, govCreateEmail: api.govCreateEmail,
    // theme & language
    toggleTheme, toggleLang,
};
window.JB = JB;
window.openOpDetail = api.openOpDetail;
window.renderAdmin = renderAdmin;
// Install legacy global aliases so existing inline HTML handlers keep working.
const aliases = {
    ...JB,
    // generic fallbacks used in generated markup
    renderSaved: api.renderSaved,
    createCollection: api.createCollection,
    unsaveOp: api.unsaveOp,
    openPlanWizard: api.openPlanWizard,
    pwPick: api.pwPick, pwToggleInterest: api.pwToggleInterest,
    pwBuild: api.pwBuild, pwBook: api.pwBook, pwShare: api.pwShare,
    nlGo: api.nlGo, nlFill: api.nlFill,
    renderDeps: api.renderDeps,
    simStamp: api.simStamp, renderPassport: api.renderPassport,
    simImpact: api.simImpact,
    renderGov: api.renderGov, renderBiz: api.renderBiz,
    govVerifySsm: api.govVerifySsm, govEditBiz: api.govEditBiz, govDeleteBiz: api.govDeleteBiz,
    approveReg: api.approveReg, rejectReg: api.rejectReg, approveSeed: api.approveSeed,
    bizEditListing: api.bizEditListing, bizDeleteListing: api.bizDeleteListing,
    pickPersona: api.pickPersona,
};
for (const [k, v] of Object.entries(aliases)) {
    if (typeof v === 'function')
        window[k] = v;
}
