/** Auth modal + registration flows (ported from the legacy prototype). */
import { JDB } from '../db.js';
import { getSession, login, loginAs, logout } from './auth.js';
import { toast } from './dom.js';
import { setRole } from './app.js';
import { t, currentLang } from './state.js';
export function showLogin(hintRole) {
    const session = getSession();
    if (session) {
        logout();
        return;
    }
    swapAuth('login');
    const err = document.getElementById('authErr');
    if (err) {
        err.textContent = hintRole === 'public'
            ? 'Public login — save places to your collection.'
            : 'Please login to access this dashboard.';
        err.style.display = 'block';
    }
    document.getElementById('authOvl')?.classList.add('open');
}
export function closeAuth() {
    document.getElementById('authOvl')?.classList.remove('open');
}
export function swapAuth(pane) {
    const loginPane = document.getElementById('loginPane');
    const regPane = document.getElementById('regPane');
    const err = document.getElementById('authErr');
    if (loginPane)
        loginPane.style.display = pane === 'login' ? '' : 'none';
    if (regPane)
        regPane.style.display = pane === 'register' ? '' : 'none';
    if (err)
        err.style.display = 'none';
}
export function authErr(msg) {
    const e = document.getElementById('authErr');
    if (e) {
        e.textContent = msg;
        e.style.display = 'block';
    }
}
export function doLogin() {
    const emailEl = document.getElementById('aEmail');
    const passEl = document.getElementById('aPass');
    const result = login(emailEl?.value ?? '', passEl?.value ?? '');
    if (!result.ok) {
        authErr(result.error ?? 'Login failed');
        return;
    }
    closeAuth();
    const session = getSession();
    const roleBtn = document.querySelectorAll('.rolebtn')[session.role === 'gov' ? 1 : session.role === 'biz' ? 2 : 0];
    setRole(session.role);
    if (roleBtn) {
        document.querySelectorAll('.rolebtn').forEach(b => b.classList.remove('on'));
        roleBtn.classList.add('on');
    }
    toast(`Selamat datang, welcome! Logged in as ${session.role}.`);
}
/** Role-button gate: public is free; gov/biz require the matching session. */
export function guardRole(role) {
    const session = getSession();
    if (session?.role === role) {
        setRole(role);
        return;
    }
    if (role === 'public') {
        setRole('public');
        return;
    }
    if (role === 'biz') {
        swapAuth('register');
        authErr('Please login to access this dashboard.');
        document.getElementById('authOvl')?.classList.add('open');
        return;
    }
    swapAuth('login');
    authErr('Please login to access this dashboard.');
    document.getElementById('authOvl')?.classList.add('open');
}
export function doRegister() {
    const g = (id) => document.getElementById(id)?.value.trim() ?? '';
    const name = g('rName'), desc = g('rDesc'), price = g('rPrice'), owner = g('rOwner'), wa = g('rWa');
    const cat = document.getElementById('rCat')?.value ?? 'Food';
    const loc = document.getElementById('rLoc')?.value ?? 'Kluang';
    if (!name || !desc || !price || !owner || !wa) {
        authErr(t('errFill', 'Please fill in all fields.'));
        return;
    }
    const reg = JDB.addRegistration({ name, desc, price, owner, wa, cat: cat, loc });
    loginAs({ role: 'biz', email: owner.toLowerCase().replace(/\s+/g, '.') + '@pending.jb' });
    const form = document.getElementById('regForm');
    if (form)
        form.style.display = 'none';
    const ok = document.getElementById('regOk');
    if (ok) {
        ok.innerHTML = currentLang() === 'bm'
            ? t('okReg', '✅ Pendaftaran dihantar!')
            : '✅ <b>Registration submitted!</b> Your listing is now in the district council verification queue and goes live only after approval — you\'ll be notified via WhatsApp.<br><br>Switch to the <b>🏛️ Government</b> role to approve your own listing in the verification queue!';
        ok.style.display = 'block';
    }
    void reg;
}
/* ---------- WhatsApp assistant modal ---------- */
let waTimers = [];
export function openWa(index) {
    const ops = JDB.getOperators({ status: 'live' });
    const op = typeof index === 'number' ? ops[index] : JDB.getOperator(index);
    if (!op)
        return;
    window.__op = { name: op.name, loc: op.location || op.district, price: op.price_display, id: op.id };
    const nameEl = document.getElementById('phName');
    if (nameEl)
        nameEl.textContent = op.name;
    const chat = document.getElementById('chat2');
    const qrow = document.getElementById('qrow2');
    if (!chat || !qrow)
        return;
    chat.innerHTML = '';
    qrow.innerHTML = '';
    document.getElementById('ovl')?.classList.add('open');
    const m2 = (who, txt, delay) => {
        waTimers.push(setTimeout(() => {
            const d = document.createElement('div');
            d.className = `m2 ${who}`;
            d.textContent = txt;
            chat.appendChild(d);
            chat.scrollTop = chat.scrollHeight;
        }, delay));
    };
    m2('b', `Salam! I'm the Jelajah Johor assistant 👋 I get small operators like you listed for FREE — no website, no app, no fees. Just chat.`, 300);
    m2('b', 'First: BM or English?', 1100);
    qrow.innerHTML = ['Bahasa Melayu', 'English', 'Book this operator']
        .map(x => `<button class="q2" onclick="JB.waPickAssistant('${x.replace(/'/g, '')}')">${x}</button>`).join('');
}
export function closeWa() {
    waTimers.forEach(clearTimeout);
    waTimers = [];
    document.getElementById('ovl')?.classList.remove('open');
}
export function waPickAssistant(txt) {
    const w = window.__op;
    if (!w)
        return;
    const chat = document.getElementById('chat2');
    const qrow = document.getElementById('qrow2');
    if (!chat || !qrow)
        return;
    const userMsg = document.createElement('div');
    userMsg.className = 'm2 u';
    userMsg.textContent = txt;
    chat.appendChild(userMsg);
    qrow.innerHTML = '';
    const m2 = (who, msg, delay) => {
        waTimers.push(setTimeout(() => {
            const d = document.createElement('div');
            d.className = `m2 ${who}`;
            d.textContent = msg;
            chat.appendChild(d);
            chat.scrollTop = chat.scrollHeight;
        }, delay));
    };
    if (txt === 'Book this operator') {
        m2('b', `Great choice! ${w.name} (${w.loc}).\nPrice: ${w.price}\nSlots today: 10:00am · 2:30pm · 4:00pm\nWhich suits your free time?`, 600);
        waTimers.push(setTimeout(() => {
            qrow.innerHTML = ['10:00am', '2:30pm', '4:00pm']
                .map(s => `<button class="q2" onclick="JB.waPickAssistant('${s}')">${s}</button>`).join('');
        }, 1300));
    }
    else if (['10:00am', '2:30pm', '4:00pm'].includes(txt)) {
        const op = JDB.getOperator(w.id);
        const b = JDB.addBooking({
            operator_id: w.id, visitor_id: 'V-004', time: txt.replace(/(am|pm)/, ':00'),
            pax: 2, amount: op?.price_min ?? 20, channel: 'whatsapp',
        });
        m2('b', `Booked ✅ ${w.name} at ${txt}.\nBooking ID: ${b.id}.\nThe operator confirms via WhatsApp within 1 hour.`, 600);
        m2('b', '💡 100% of this payment reaches the operator — Jelajah Johor takes 0% commission. Terima kasih! 🎉', 1700);
    }
    else {
        const bm = txt === 'Bahasa Melayu';
        m2('b', bm ? 'Bagus! Soalan 1: Apakah aktiviti anda?' : "Great! Q1: What's your activity?", 600);
        m2('b', bm ? 'Soalan 2: Harga dan waktu operasi?' : 'Q2: Price range & opening hours?', 1500);
        m2('b', bm
            ? `✅ Siap! Senarai anda dijana automatik:\n\n• ${w.name}\n• ${w.price}\n• ${w.loc}\n• Status: Pengesahan majlis daerah (1–2 hari)\n\nAnda kini kelihatan kepada pelawat di seluruh laluan ETS. Kos: RM0 🎉`
            : `✅ Done! Your listing is auto-generated:\n\n• ${w.name}\n• ${w.price}\n• ${w.loc}\n• Status: District council verification (1–2 days)\n\nYou're now visible to visitors along the whole ETS line. Cost: RM0 🎉`, 2700);
        waTimers.push(setTimeout(() => {
            qrow.innerHTML = '<button class="q2" onclick="JB.waPickAssistant(\'Book this operator\')">Book this operator</button>';
        }, 3400));
    }
}
/* ---------- AI concierge chat ---------- */
export function resetChat() {
    document.getElementById('itin')?.classList.remove('show');
    const chat = document.getElementById('chatbody');
    if (chat)
        chat.innerHTML = '';
    const train = document.getElementById('train');
    if (train)
        train.style.left = 'calc(6% - 16px)';
    window.JB?.bootConcierge?.();
}
export function shareItin() {
    const title = document.getElementById('itTitle')?.textContent ?? '';
    if (!title) {
        toast('Generate an itinerary first.');
        return;
    }
    const stops = [...document.querySelectorAll('#legs .leg .ttl')].map(n => n.textContent?.trim() ?? '');
    const text = `${title} — ${stops.join(' → ')} · Plan yours with #JelajahJohor`;
    navigator.clipboard?.writeText(text)
        .then(() => toast('🔗 Itinerary copied — paste it anywhere!'))
        .catch(() => toast('Share: ' + text.slice(0, 70) + '…'));
}
