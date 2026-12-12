/** Jelajah AI chatbot — bilingual (BM/EN) assistant grounded in live API data.
 *  Answers anything about Johor travel: ETS, fares, departures, operators,
 *  destinations, districts, history, booking — direct and detailed. */
import { api } from '../lib/api.js';
import { getUser } from '../lib/session.js';
let opsCache = [];
let stationsCache = [];
let etasCache = [];
let lang = 'en';
async function refreshData() {
    try {
        const [o, s] = await Promise.all([api.operators(), api.stations()]);
        opsCache = o.operators;
        stationsCache = s.stations;
        etasCache = s.etas;
    }
    catch { /* offline */ }
}
const FARES = {
    'JB Sentral': 0, 'Kulai': 16, 'Kluang': 25, 'Batu Pahat': 36,
    'Muar': 45, 'Segamat': 55, 'Gemas': 64,
};
const GREETINGS = {
    en: `Salam & hello! I'm Jelajah AI ✦ your Johor travel assistant.\n\nI can answer anything about travelling in Johor — ETS stations, ticket prices, departure times, local operators, destinations, districts and their history. Try asking:\n• "How much is the ticket to Kluang?"\n• "What time is the next train from Kulai?"\n• "Where can I eat near Kluang station?"\n• "Tell me about Muar"`,
    bm: `Salam & hello! Saya Jelajah AI ✦ pembantu perjalanan Johor anda.\n\nSaya boleh jawab apa-apa soalan tentang perjalanan di Johor — stesen ETS, harga tiket, waktu ketibaan, pengendali tempatan, destinasi, daerah dan sejarahnya. Cuba tanya:\n• "Berapa harga tiket ke Kluang?"\n• "Bila ketibaan tren dari Kulai?"\n• "Di mana boleh makan dekat stesen Kluang?"\n• "Ceritakan tentang Muar"`,
};
const findStation = (q) => stationsCache.find(s => q.includes(s.name.toLowerCase().split(' ')[0]) || q.includes(s.name.toLowerCase()));
/* ---------- topic answers ---------- */
function fareAnswer(station, q) {
    const eta = etasCache.find(e => e.id === station.id);
    const fare = FARES[station.name];
    const travel = eta && eta.mins > 0 ? Math.floor(eta.mins / 60) + 'h ' + (eta.mins % 60) + 'm' : null;
    if (lang === 'bm') {
        return `🎟 Harga tiket ETS sehala dari JB Sentral ke ${station.name}: RM ${fare ?? '—'} (kelas ekonomi, anggaran corak demo).\n\n` +
            (travel ? `Masa perjalanan lebih kurang ${travel}.\n\n` : '') +
            `Buka halaman **Koridor ETS** dan klik stesen untuk papan kiraan detik ketibaan secara langsung.`;
    }
    return `🎟 ETS one-way ticket from JB Sentral to ${station.name}: RM ${fare ?? '—'} (economy class, demo pattern fare).\n\n` +
        (travel ? `Travel time is roughly ${travel}.\n\n` : '') +
        `Open the **ETS Corridor** page and click the station for the live departure countdown board.`;
}
function departureAnswer(station) {
    if (lang === 'bm') {
        return `🚆 Ketibaan di ${station.name} mengikut corak ETS: tren hala selatan (ke JB Sentral) beroperasi ~06:40–11:30 dan ~13:10–18:00 dari Gemas; tren hala utara (ke Gemas) berlepas dari JB Sentral ~06:15 dan ~13:05.\n\nBuka halaman **Koridor ETS** dan klik ${station.name} untuk papan kiraan detik secara langsung. (Data demo — sahkan waktu sebenar di ktmb.com.)`;
    }
    return `🚆 Departures at ${station.name} follow the ETS pattern: southbound trains (to JB Sentral) run ~06:40–11:30 and ~13:10–18:00 from Gemas; northbound (to Gemas) leave JB Sentral ~06:15 and ~13:05.\n\nOpen the **ETS Corridor** page and click ${station.name} for the live countdown board. (Demo data — confirm actual times at ktmb.com.)`;
}
function operatorAnswer(station, cat, q) {
    let list = opsCache;
    if (cat)
        list = list.filter(o => o.category === cat);
    if (station)
        list = list.filter(o => o.stationId === station.id);
    if (!list.length) {
        return lang === 'bm'
            ? 'Tiada pengendali disahkan dalam tapisan itu lagi — pengendali baharu ditambah sebaik sahaja majlis daerah mengesahkan mereka. Cuba stesen atau minat lain!'
            : 'No verified operators in that filter yet — new ones are added as councils verify them. Try another station or interest!';
    }
    const intro = station
        ? (lang === 'bm' ? `Pengendali disahkan berhampiran ${station.name}:` : `Verified operators near ${station.name}:`)
        : (lang === 'bm' ? 'Pengendali tempatan yang disahkan:' : 'Verified local operators:');
    const lines = list.slice(0, 5).map(o => `• ${o.name} — ${o.category}, RM ${o.priceMin}–${o.priceMax}, ${o.rating ? o.rating + '★' : 'new'} (${o.district})`);
    const cta = lang === 'bm'
        ? 'Buka **Mutiara Tempatan** untuk profil penuh dan tempahan WhatsApp.'
        : 'Open **Local Gems** for full profiles and WhatsApp booking.';
    return `${intro}\n\n${lines.join('\n')}\n\n${cta}`;
}
function destinationAnswer(name) {
    return lang === 'bm'
        ? `Jelajahi ${name} di halaman **Terokai Johor** — setiap kad mempunyai sejarah, yuran kemasukan, waktu operasi dan nota pengangkutan. Destinasi yang bersambung ETS ditanda 🚆; yang lain memerlukan pengangkutan seterusnya (🚗).`
        : `Explore ${name} on the **Explore Johor** page — each card has history, entry fees, opening hours and transport notes. ETS-connected destinations are marked 🚆; others need onward transport (🚗).`;
}
function bookingAnswer() {
    if (getUser()) {
        return lang === 'bm'
            ? 'Buka **Mutiara Tempatan**, klik pengendali, pilih slot masa — tempahan serta-merta dan 100% bebas komisen untuk pengendali.'
            : 'Open **Local Gems**, click an operator, pick a time slot — booking is instant and 100% commission-free for the operator.';
    }
    return lang === 'bm'
        ? 'Anda boleh melayar tanpa akaun, tetapi log masuk untuk menempah. Klik butang Log Masuk di atas kanan.'
        : 'You can browse freely, but sign in to book. Use the Sign in button at the top right.';
}
function aboutAnswer() {
    if (lang === 'bm') {
        return `Jelajah Johor ialah platform inovasi pelancongan untuk **Johor Innovation Challenge 2026, Penyata Masalah 4** — membantu pelawat menemui aktiviti santai dan pendidikan di sepanjang laluan ETS, memfokuskan pengendali kecil dan sederhana.\n\nCiri utama: Pelayar Masa Lapang Pintar, Koridor ETS, Mutiara Tempatan, dan tiga portal (Pemilik, Kerajaan, Pentadbir). Semua data ialah data demo berlabel.`;
    }
    return `Jelajah Johor is a tourism innovation platform for the **Johor Innovation Challenge 2026, Problem Statement 4** — helping visitors discover leisure and educational activities along the ETS line, focused on small and medium operators.\n\nSignature features: Smart Free-Time Explorer, ETS Corridor, Local Gems, and three portals (Owner, Government, Admin). All data is labelled demo data.`;
}
/** Intent matching over live API data — covers travel + platform + general Johor questions. */
function answer(qRaw) {
    const q = qRaw.toLowerCase();
    /* language switch */
    if (/^(bm|bahasa melayu|malay|guna bm|tukar bm)/.test(q)) {
        lang = 'bm';
        return GREETINGS.bm;
    }
    if (/^(en|bi|english|switch english)/.test(q)) {
        lang = 'en';
        return GREETINGS.en;
    }
    /* greetings */
    if (/^(hi|hello|salam|hey|hai)/.test(q))
        return GREETINGS[lang];
    /* fare / ticket */
    const fareSt = findStation(q);
    if (fareSt && /price|fare|ticket|cost|how much|berapa|harga|tiket/.test(q))
        return fareAnswer(fareSt, q);
    /* departures */
    if (/next train|departure|what time|schedule|when.*(train|ets)|ketibaan|bila.*(tren|ets)|waktu.*(tren|ets)/.test(q)) {
        const st = findStation(q);
        if (st)
            return departureAnswer(st);
    }
    /* operators / food / activities near a place */
    const cat = /food|eat|restaurant|lakam|coffee|durian|kuih|makan/.test(q) ? 'Food'
        : /nature|waterfall|park|farm|hike|alam/.test(q) ? 'Nature'
            : /culture|heritage|batik|homestay|craft|warisan/.test(q) ? 'Culture'
                : /family|kid|firefly|legoland|kanak/.test(q) ? 'Family' : null;
    if (cat || /operator|recommend|suggest|where can i|near|dekat|pengendali/.test(q)) {
        const st = findStation(q);
        const district = opsCache.find(o => q.includes(o.district.toLowerCase()));
        return operatorAnswer(st ?? (district ? { id: '', name: district.district } : null) ?? null, cat, q);
    }
    /* destinations / places */
    const dests = ['legoland', 'desaru', 'kota tinggi', 'mersing', 'gunung ledang', 'endau-rompin',
        'sultan abu bakar', 'mosque', 'johor bahru', 'muar', 'kluang', 'segamat', 'kulai'];
    const destHit = dests.find(d => q.includes(d));
    if (destHit || /destin|place|visit|about/.test(q)) {
        if (destHit) {
            const nice = destHit.replace(/\b\w/g, c => c.toUpperCase());
            return destinationAnswer(nice);
        }
    }
    /* booking */
    if (/book|reserve|tempah/.test(q))
        return bookingAnswer();
    /* platform about */
    if (/about|jelajah|platform|what is this|tentang|apa ini/.test(q))
        return aboutAnswer();
    /* fallback: direct + detailed guidance */
    return lang === 'bm'
        ? `Saya pakar dalam soalan perjalanan Johor — ETS, tambang, pengendali tempatan, destinasi dan daerah.\n\nContoh soalan:\n• "Berapa harga tiket ke Segamat?"\n• "Bila ketibaan tren di Muar?"\n• "Di mana boleh makan dekat Kluang?"\n• "Ceritakan tentang Desaru"\n\nUntuk perancangan penuh, gunakan **Pelayar Masa Lapang Pintar** — ia bina pelan lengkap ikut masa lapang anda.`
        : `I'm best at Johor travel questions — ETS, fares, local operators, destinations and districts.\n\nExample questions:\n• "How much is the ticket to Segamat?"\n• "When does the train arrive at Muar?"\n• "Where can I eat near Kluang?"\n• "Tell me about Desaru"\n\nFor full planning, use the **Smart Free-Time Explorer** — it builds a complete plan around your free time.`;
}
export function initChatbot() {
    const btn = document.createElement('button');
    btn.className = 'jj-chat-fab';
    btn.setAttribute('aria-label', 'Jelajah AI assistant');
    btn.innerHTML = '✦';
    btn.title = 'Jelajah AI — ask about ETS, fares, operators';
    document.body.appendChild(btn);
    const panel = document.createElement('div');
    panel.className = 'jj-chat-panel';
    panel.innerHTML = `
    <div class="jj-chat-head">
      <span class="jj-chat-orb">✦</span>
      <div><b>Jelajah AI</b><small id="jjChatSub">Grounded in live platform data</small></div>
      <button class="jj-chat-lang" id="jjChatLang" title="Switch language">BM</button>
      <button class="jj-chat-x" aria-label="Close">✕</button>
    </div>
    <div class="jj-chat-body" id="jjChatBody"></div>
    <div class="jj-chat-input">
      <input type="text" id="jjChatInput" placeholder="Ask about ETS, fares, operators…">
      <button id="jjChatSend" aria-label="Send">➤</button>
    </div>`;
    document.body.appendChild(panel);
    const body = panel.querySelector('#jjChatBody');
    const input = panel.querySelector('#jjChatInput');
    const sub = panel.querySelector('#jjChatSub');
    const add = (who, text) => {
        const d = document.createElement('div');
        d.className = 'jj-msg ' + who;
        d.textContent = text;
        body.appendChild(d);
        body.scrollTop = body.scrollHeight;
    };
    const send = () => {
        const text = input.value.trim();
        if (!text)
            return;
        add('user', text);
        input.value = '';
        setTimeout(() => add('bot', answer(text)), 450);
    };
    btn.addEventListener('click', async () => {
        panel.classList.toggle('open');
        if (panel.classList.contains('open')) {
            await refreshData();
            if (!body.children.length)
                add('bot', GREETINGS[lang]);
            input.focus();
        }
    });
    panel.querySelector('.jj-chat-x')?.addEventListener('click', () => panel.classList.remove('open'));
    panel.querySelector('#jjChatSend')?.addEventListener('click', send);
    input.addEventListener('keydown', e => { if (e.key === 'Enter')
        send(); });
    // BM/BI toggle inside the chat
    panel.querySelector('#jjChatLang')?.addEventListener('click', () => {
        lang = lang === 'en' ? 'bm' : 'en';
        const btnL = panel.querySelector('#jjChatLang');
        btnL.textContent = lang === 'en' ? 'BM' : 'BI';
        sub.textContent = lang === 'bm' ? 'Berdasarkan data platform langsung' : 'Grounded in live platform data';
        input.placeholder = lang === 'bm' ? 'Tanya tentang ETS, tambang, pengendali…' : 'Ask about ETS, fares, operators…';
        add('bot', lang === 'bm'
            ? '✦ Beralih ke Bahasa Melayu. Tanya apa-apa!'
            : '✦ Switched to English. Ask me anything!');
    });
}
