/** Jelajah AI chatbot — floating assistant grounded in the live API data.
 *  Answers about stations, operators, fares, departures, destinations.
 *  Falls back to helpful guidance when it can't answer. */
import { api } from '../lib/api.js';
import { getUser } from '../lib/session.js';
let opsCache = [];
let stationsCache = [];
let etasCache = [];
async function refreshData() {
    try {
        const [o, s] = await Promise.all([api.operators(), api.stations()]);
        opsCache = o.operators;
        stationsCache = s.stations;
        etasCache = s.etas;
    }
    catch { /* offline */ }
}
const GREETING = `Salam & hello! I'm Jelajah AI ✦ your Johor travel assistant.\n\nAsk me about ETS stations, ticket prices, departure times, local operators, or destinations. Try:\n• "How much is the ticket to Kluang?"\n• "What time is the next train from Kulai?"\n• "Where can I eat near Kluang station?"`;
/** Simple intent matching over live API data. */
function answer(qRaw) {
    const q = qRaw.toLowerCase();
    void opsCache;
    void stationsCache;
    void etasCache;
    // fare / ticket price
    const fareMatch = stationsCache.find(s => q.includes(s.name.toLowerCase().split(' ')[0]) &&
        /price|fare|ticket|cost|how much|rm/.test(q));
    if (fareMatch) {
        const eta = etasCache.find(e => e.id === fareMatch.id);
        const FARES = {
            'JB Sentral': 0, 'Kulai': 16, 'Kluang': 25, 'Batu Pahat': 36,
            'Muar': 45, 'Segamat': 55, 'Gemas': 64,
        };
        const fare = FARES[fareMatch.name];
        return fareMatch.name === 'JB Sentral'
            ? 'JB Sentral is the origin station — fares are counted FROM there. Trains to JB Sentral arrive from Gemas daily.'
            : `🎟 ETS one-way ticket from JB Sentral to ${fareMatch.name}: RM ${fare ?? eta?.fare ?? '—'} (economy class, demo pattern fare).\n\nTravel time is roughly ${eta ? Math.floor(eta.mins / 60) + 'h ' + (eta.mins % 60) + 'm' : '—'}. Open the ETS Corridor page and click the station for live departure times.`;
    }
    // next train / departure times
    if (/next train|departure|what time|schedule|when.*(train|ets)/.test(q)) {
        const st = stationsCache.find(s => q.includes(s.name.toLowerCase().split(' ')[0]));
        if (st) {
            return `🚆 Departures from ${st.name} follow the ETS pattern: southbound trains (to JB Sentral) run ~06:40–11:30 and ~13:10–18:00 from Gemas; northbound (to Gemas) leave JB Sentral ~06:15 and ~13:05.\n\nOpen the **ETS Corridor** page and click ${st.name} for the live countdown board.`;
        }
        return 'Which station? Ask e.g. "next train from Kluang" — or open the ETS Corridor page and click any station for live departures.';
    }
    // operators by station / food / category
    const catMatch = opsCache.filter(o => (/food|eat|restaurant|lakam|coffee|durian|kuih/.test(q) && o.category === 'Food') ||
        (/nature|waterfall|park|farm|hike/.test(q) && o.category === 'Nature') ||
        (/culture|heritage|batik|homestay|craft/.test(q) && o.category === 'Culture') ||
        (/family|kid|firefly|legoland/.test(q) && o.category === 'Family'));
    const stMatch = stationsCache.find(s => q.includes(s.name.toLowerCase().split(' ')[0]));
    let list = catMatch.length ? catMatch : opsCache;
    if (stMatch)
        list = list.filter(o => o.stationId === stMatch.id);
    if (/where can i (eat|visit|go)|recommend|suggest|operator|place/.test(q) || (catMatch.length && stMatch)) {
        if (!list.length)
            return `No verified operators in that filter yet — new ones are added as councils verify them. Try another station or interest!`;
        const lines = list.slice(0, 4).map(o => `• ${o.name} — ${o.category}, RM ${o.priceMin}–${o.priceMax}, ${o.rating ? o.rating + '★' : 'new'} (${o.district})`);
        return `${stMatch ? 'Verified operators near ' + stMatch.name + ':\n\n' : 'Here are verified local operators:\n\n'}${lines.join('\n')}\n\nOpen **Local Gems** to see full profiles and book via WhatsApp.`;
    }
    // destinations
    if (/destin|legoland|desaru|mosque|waterfall|ledang|endauroompin|island|mersing/.test(q)) {
        return 'Explore Johor\'s destinations on the **Explore Johor** page — each card has history, entry fees, opening hours and how to get there. LEGOLAND and JB Sentral attractions are ETS-connected; Desaru, Mersing and Gunung Ledang need onward transport.';
    }
    // greeting
    if (/^(hi|hello|salam|hey)/.test(q))
        return GREETING;
    // booking help
    if (/book|reserve/.test(q)) {
        return getUser()
            ? 'Open **Local Gems**, click an operator, pick a time slot — booking is instant and 100% commission-free for the operator.'
            : 'You can browse freely, but sign in to book. Sign in from the top-right button — or just ask me about stations, fares and operators first!';
    }
    // fallback
    return `I'm best at Johor ETS and local-operator questions. Try:\n• "Ticket price to Segamat"\n• "Next train from Muar"\n• "Where can I eat near Kulai?"\n• "Tell me about Desaru"\n\nFor the full experience, use the **Smart Explorer** — it builds a complete free-time plan for you.`;
}
export function initChatbot() {
    // floating button
    const btn = document.createElement('button');
    btn.className = 'jj-chat-fab';
    btn.setAttribute('aria-label', 'Jelajah AI assistant');
    btn.innerHTML = '✦';
    btn.title = 'Jelajah AI — ask about ETS, fares, operators';
    document.body.appendChild(btn);
    // panel
    const panel = document.createElement('div');
    panel.className = 'jj-chat-panel';
    panel.innerHTML = `
    <div class="jj-chat-head">
      <span class="jj-chat-orb">✦</span>
      <div><b>Jelajah AI</b><small>Grounded in live platform data</small></div>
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
                add('bot', GREETING);
            input.focus();
        }
    });
    panel.querySelector('.jj-chat-x')?.addEventListener('click', () => panel.classList.remove('open'));
    panel.querySelector('#jjChatSend')?.addEventListener('click', send);
    input.addEventListener('keydown', e => { if (e.key === 'Enter')
        send(); });
}
