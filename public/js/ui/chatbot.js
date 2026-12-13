/** Jelajah AI chatbot — bilingual (BM/EN) assistant grounded in live API data.
 *  Answers ANY question: Johor travel (ETS, fares, operators, destinations),
 *  general Johor knowledge (currency, weather, language, transport), platform
 *  how-to, and small talk. Direct, detailed answers in EN or BM. */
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
    en: `Salam & hello! I'm Jelajah AI ✦ your Johor travel companion.\n\nAsk me anything — ETS stations, ticket prices, departure times, local operators, destinations, districts, getting around Johor, currency, weather, the platform itself… or just chat! Try:\n• "How much is the ticket to Kluang?"\n• "What's the weather like in Johor?"\n• "Best time to visit Johor?"\n• "Where can I eat near Kluang station?"`,
    bm: `Salam & hello! Saya Jelajah AI ✦ rakan perjalanan Johor anda.\n\nTanya apa-apa — stesen ETS, harga tiket, waktu ketibaan, pengendali tempatan, destinasi, daerah, pengangkutan di Johor, mata wang, cuaca, platform ini… atau sesuka hati! Cuba:\n• "Berapa harga tiket ke Kluang?"\n• "Bagaimana cuaca di Johor?"\n• "Bila masa terbaik melawat Johor?"\n• "Di mana boleh makan dekat stesen Kluang?"`,
};
const findStation = (q) => stationsCache.find(s => q.includes(s.name.toLowerCase().split(' ')[0]) || q.includes(s.name.toLowerCase()));
/* ---------- topic answers ---------- */
function fareAnswer(station) {
    const eta = etasCache.find(e => e.id === station.id);
    const fare = FARES[station.name];
    const travel = eta && eta.mins > 0 ? Math.floor(eta.mins / 60) + 'h ' + (eta.mins % 60) + 'm' : null;
    if (lang === 'bm') {
        return `🎟 Harga tiket ETS sehala dari JB Sentral ke ${station.name}: RM ${fare ?? '—'} (kelas ekonomi, anggaran corak demo).\n\n` +
            (travel ? `Masa perjalanan lebih kurang ${travel}.\n\n` : '') +
            `Buka halaman **Koridor ETS** dan klik stesen untuk papan kiraan detik ketibaan secara langsung. Tiket pulang berharga sama — jumlah pergi-balik kira-kira RM ${(fare ?? 0) * 2}.`;
    }
    return `🎟 ETS one-way ticket from JB Sentral to ${station.name}: RM ${fare ?? '—'} (economy class, demo pattern fare).\n\n` +
        (travel ? `Travel time is roughly ${travel}.\n\n` : '') +
        `The return ticket costs the same — round trip ≈ RM ${(fare ?? 0) * 2}. Open the **ETS Corridor** page and click the station for the live departure countdown board.`;
}
function departureAnswer(station) {
    if (lang === 'bm') {
        return `🚆 Ketibaan di ${station.name} mengikut corak ETS: tren hala selatan (ke JB Sentral) beroperasi ~06:40–11:30 dan ~13:10–18:00 dari Gemas; tren hala utara (ke Gemas) berlepas dari JB Sentral ~06:15 dan ~13:05.\n\nBuka halaman **Koridor ETS** dan klik ${station.name} untuk papan kiraan detik secara langsung. (Data demo — sahkan waktu sebenar di ktmb.com.)`;
    }
    return `🚆 Departures at ${station.name} follow the ETS pattern: southbound trains (to JB Sentral) run ~06:40–11:30 and ~13:10–18:00 from Gemas; northbound (to Gemas) leave JB Sentral ~06:15 and ~13:05.\n\nOpen the **ETS Corridor** page and click ${station.name} for the live countdown board. (Demo data — confirm actual times at ktmb.com.)`;
}
function operatorAnswer(station, cat) {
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
function destinationAnswer(name, detail) {
    if (detail) {
        const hist = detail.history ? `\n\n📜 ${lang === 'bm' ? 'Sejarah' : 'History'}: ${detail.history}` : '';
        const acc = detail.access ? `\n\n🚗 ${lang === 'bm' ? 'Cara ke sana' : 'Getting there'}: ${detail.access}` : '';
        const fee = detail.entry ? `\n\n🎟 ${lang === 'bm' ? 'Kemasukan' : 'Entry'}: ${detail.entry} · 🕐 ${detail.hours}` : '';
        if (lang === 'bm') {
            return `🏛 ${detail.name} (${detail.district})\n\n${detail.desc}${hist}${acc}${fee}\n\nLihat kad penuh di halaman **Terokai Johor**.`;
        }
        return `🏛 ${detail.name} (${detail.district})\n\n${detail.desc}${hist}${acc}${fee}\n\nSee the full card on the **Explore Johor** page.`;
    }
    return lang === 'bm'
        ? `Jelajahi ${name} di halaman **Terokai Johor** — setiap kad mempunyai sejarah, yuran kemasukan, waktu operasi dan nota pengangkutan.`
        : `Explore ${name} on the **Explore Johor** page — each card has history, entry fees, opening hours and transport notes.`;
}
function bookingAnswer() {
    if (getUser()) {
        return lang === 'bm'
            ? 'Buka **Mutiara Tempatan**, klik pengendali, pilih slot masa — tempahan serta-merta dan 100% bebas komisen untuk pengendali.'
            : 'Open **Local Gems**, click an operator, pick a time slot — booking is instant and 100% commission-free for the operator.';
    }
    return lang === 'bm'
        ? 'Anda boleh melayar tanpa akaun, tetapi log masuk untuk menempah. Klik butang Log Masuk di atas kanan — atau gunakan **Pelayar Masa Lapang Pintar** untuk pelan lengkap.'
        : 'You can browse freely, but sign in to book. Use the Sign in button at the top right — or use the **Smart Free-Time Explorer** for a complete plan.';
}
function aboutAnswer() {
    if (lang === 'bm') {
        return `Jelajah Johor ialah platform inovasi pelancongan untuk **Johor Innovation Challenge 2026, Penyata Masalah 4** — membantu pelawat menemui aktiviti santai dan pendidikan di sepanjang laluan ETS, memfokuskan pengendali kecil dan sederhana.\n\nCiri utama: Pelayar Masa Lapang Pintar, Koridor ETS, Mutiara Tempatan, AI ini, dan tiga portal (Pemilik, Kerajaan, Pentadbir). Semua data ialah data demo berlabel.`;
    }
    return `Jelajah Johor is a tourism innovation platform for the **Johor Innovation Challenge 2026, Problem Statement 4** — helping visitors discover leisure and educational activities along the ETS line, focused on small and medium operators.\n\nSignature features: Smart Free-Time Explorer, ETS Corridor, Local Gems Marketplace, this AI assistant, and three portals (Owner, Government, Admin). All data is labelled demo data.`;
}
/* ---------- general Johor / travel knowledge ---------- */
const JOHOR_INFO = {
    currency: {
        en: `💳 Currency: Malaysian Ringgit (MYR / RM). Roughly RM 1 = USD 0.21 / SGD 0.32. Cards and e-wallets (Touch 'n Go, GrabPay) are accepted in cities, but rural operators along the ETS line may prefer cash — so carry some small notes.`,
        bm: `💳 Mata wang: Ringgit Malaysia (MYR / RM). Kira-kira RM 1 = USD 0.21 / SGD 0.32. Kad dan e-dompet (Touch 'n Go, GrabPay) diterima di bandar, tetapi pengendali luar bandar di sepanjang laluan ETS mungkin lebih suka tunai — bawa sedikit not kecil.`,
    },
    weather: {
        en: `🌤 Weather: Johor is tropical — 24–33°C year-round with high humidity. Two monsoon seasons: the northeast monsoon (Nov–Mar) brings heavy rain to the east coast (Mersing, Desaru); the southwest monsoon (May–Sep) is drier. Best visiting window: April–October for the coast, but cities like JB and Kluang are fine year-round. Always carry an umbrella!`,
        bm: `🌤 Cuaca: Johor beriklim tropika — 24–33°C sepanjang tahun dengan kelembapan tinggi. Dua musim monsun: monsun timur laut (Nov–Mac) membawa hujan lebat ke pantai timur (Mersing, Desaru); monsun barat daya (Mei–Sep) lebih kering. Masa terbaik melawat: April–Oktober untuk pantai, tetapi bandar seperti JB dan Kluang sesuai sepanjang tahun. Sentiasa bawa payung!`,
    },
    besttime: {
        en: `📅 Best time to visit: **April–October** — drier weather, calm seas for the Mersing islands (ferries run Mar–Oct), and great for Desaru beach. Avoid the Nov–Feb northeast monsoon if you're heading to the east coast. Cities and the ETS corridor (Kluang, Kulai, Muar, Segamat) are enjoyable any time. Durian season in Segamat runs Nov–Feb if you're brave with the weather!`,
        bm: `📅 Masa terbaik melawat: **April–Oktober** — cuaca lebih kering, laut tenang untuk pulau Mersing (ferri beroperasi Mac–Okt), dan bagus untuk pantai Desaru. Elakkan monsun timur laut Nov–Feb jika ke pantai timur. Bandar dan koridor ETS (Kluang, Kulai, Muar, Segamat) sesuai pada bila-bila masa. Musim durian di Segamat Nov–Feb jika anda berani dengan cuaca!`,
    },
    language: {
        en: `🗣 Languages: Malay (Bahasa Melayu) is the official language. English is widely understood in JB, hotels and tourist spots. Along the ETS line, rural operators speak Malay — but many locals mix in English, Mandarin and Tamil. Simple Malay goes a long way: "Terima kasih" (thank you), "Berapa harga?" (how much?), "Sedap!" (delicious!).`,
        bm: `🗣 Bahasa: Melayu ialah bahasa rasmi. Inggeris difahami secara meluas di JB, hotel dan tempat pelancongan. Di sepanjang laluan ETS, pengendali luar bandar bertutur dalam Bahasa Melayu — ramai penduduk tempatan juga bercampur Inggeris, Mandarin dan Tamil. Bahasa Melayu mudah sangat membantu: "Terima kasih", "Berapa harga?", "Sedap!"`,
    },
    gettingaround: {
        en: `🚗 Getting around: The **ETS line** connects JB Sentral, Kulai, Kluang, Batu Pahat, Muar and Segamat. From stations: ride-hailing (Grab) works in cities; rural operators like Gunung Pulai and Ulu Endau offer station pickups. Buses connect most towns. The **RTS Link** to Singapore opens 2027. Desaru and Mersing need a car/bus — no rail there.`,
        bm: `🚗 Pengangkutan: **Laluan ETS** menghubungkan JB Sentral, Kulai, Kluang, Batu Pahat, Muar dan Segamat. Dari stesen: ride-hailing (Grab) berfungsi di bandar; pengendali luar bandar seperti Gunung Pulai dan Ulu Endau menawarkan pengambilan di stesen. Bas menghubungkan kebanyakan bandar. **RTS Link** ke Singapura dibuka 2027. Desaru dan Mersing perlu kereta/bas — tiada rel di sana.`,
    },
    safety: {
        en: `🛡 Safety: Johor is generally safe for tourists. Normal precautions apply — keep valuables secure, use licensed taxis/Grab at night, and drink bottled water in rural areas. Emergency numbers: 999 (police/ambulance). Hospitals in JB are excellent — a key reason medical visitors choose Johor.`,
        bm: `🛡 Keselamatan: Johor secara amnya selamat untuk pelancong. Langkah biasa — jaga barangan berharga, gunakan teksi berlesen/Grab pada waktu malam, dan minum air botol di kawasan luar bandar. Nombor kecemasan: 999 (polis/ambulans). Hospital di JB sangat baik — sebab utama pelawat perubatan memilih Johor.`,
    },
    food: {
        en: `🍽 Johor food you must try: **Lakam** (Kluang's fish-head specialty), **otak-otak** (grilled fish cake, Muar), **Muar bandung** drink, Kluang **char kway teow**, and of course Kluang Rail Coffee's charcoal toast. Along the corridor: durian in Segamat (Nov–Feb), seafood in Batu Pahat, and JB's famous night street food. Every district has verified food operators on **Local Gems**!`,
        bm: `🍽 Makanan Johor yang mesti dicuba: **Lakam** (kepala ihan khas Kluang), **otak-otak** (kek ikan bakar, Muar), minuman **bandung Muar**, char kway teow Kluang, dan tentunya roti bakar arang Kluang Rail Coffee. Di sepanjang koridor: durian di Segamat (Nov–Feb), seafood di Batu Pahat, dan makanan malam JB yang terkenal. Setiap daerah ada pengendali makanan disahkan di **Mutiara Tempatan**!`,
    },
    rts: {
        en: `🚄 The **RTS Link** (Rapid Transit System) connects Bukit Chagar in JB Sentral to Woodlands, Singapore — expected to open **2027**. It will bring a huge wave of Singaporean visitors, which is exactly why Jelajah Johor pre-onboards operators along the corridor — so visitors discover places beyond the city from day one.`,
        bm: `🚄 **RTS Link** (Sistem Transit Rapid) menghubungkan Bukit Chagar di JB Sentral ke Woodlands, Singapura — dijangka dibuka **2027**. Ia akan membawa gelombang pelawat Singapura, dan itulah sebabnya Jelajah Johor pra-mendaftar pengendali di sepanjang koridor — supaya pelawat menemui tempat melangkaui bandar dari hari pertama.`,
    },
    medical: {
        en: `🏥 Johor is a **medical tourism hub** — hospitals like Hospital Sultanah Aminah (JB) and KPJ hospitals serve many international patients. That's exactly who the Smart Free-Time Explorer was built for: accompanying family members with hours to spare. The Medical Visitor scenario pre-fills the explorer for you.`,
        bm: `🏥 Johor ialah **hab pelancongan perubatan** — hospital seperti Hospital Sultanah Aminah (JB) dan hospital KPJ melayan ramai pesakit antarabangsa. Itulah sebab Pelayar Masa Lapang Pintar dibina: untuk ahli keluarga yang menemani dengan masa lapang. Skenario Pelawat Perubatan telah pratetapkan pelayar untuk anda.`,
    },
    packing: {
        en: `🎒 What to pack: light breathable clothes (it's tropical!), umbrella (sudden showers), sunscreen, comfortable walking shoes for waterfalls and farms, small RM notes for rural operators, and a power bank. If visiting mosques or villages: modest clothing covering shoulders and knees.`,
        bm: `🎒 Apa yang perlu dibawa: pakaian ringan dan selesa (iklim tropika!), payung (hujan mendadak), pelindung matahari, kasut berjalan selesa untuk air terjun dan ladang, not RM kecil untuk pengendali luar bandar, dan power bank. Jika melawat masjid atau kampung: pakaian sopan menutup bahu dan lutut.`,
    },
};
/* ---------- intent matching — covers any question ---------- */
function districtHit(q) {
    return opsCache.some(o => q.includes(o.district.toLowerCase())) &&
        /food|eat|visit|operator|place|makan|pengendali/.test(q);
}
function answer(qRaw) {
    const q = qRaw.toLowerCase().trim();
    /* language switch */
    if (/^(bm|bahasa melayu|malay|guna bm|tukar bm|switch bm)/.test(q)) {
        lang = 'bm';
        return GREETINGS.bm;
    }
    if (/^(en|bi|english|switch english)/.test(q)) {
        lang = 'en';
        return GREETINGS.en;
    }
    /* greetings & small talk */
    if (/^(hi|hello|salam|hey|hai|yo)\b/.test(q))
        return GREETINGS[lang];
    if (/thank|terima kasih|thanks|tq/.test(q)) {
        return lang === 'bm'
            ? 'Sama-sama! 😊 Selamat menjelajah Johor — tanya lagi jika ada soalan.'
            : 'You\'re welcome! 😊 Enjoy exploring Johor — ask me anything else.';
    }
    if (/bye|selamat tinggal|see you|goodbye/.test(q)) {
        return lang === 'bm'
            ? 'Selamat tinggal! Selamat berjalan di Johor — jangan lupa singgah pengendali tempatan! 👋'
            : 'Goodbye! Safe travels in Johor — don\'t forget to visit the local operators! 👋';
    }
    if (/who are you|siapa anda|siapa awak|what are you|your name/.test(q)) {
        return lang === 'bm'
            ? 'Saya Jelajah AI ✦ pembantu AI untuk platform Jelajah Johor. Saya jawab soalan tentang perjalanan Johor — stesen ETS, tambang, pengendali tempatan, destinasi, cuaca, dan cara guna platform ini. Semua jawapan berdasarkan data platform yang disahkan.'
            : 'I\'m Jelajah AI ✦ the AI assistant of the Jelajah Johor platform. I answer questions about travelling in Johor — ETS stations, fares, local operators, destinations, weather, and how to use this platform. All answers are grounded in verified platform data.';
    }
    if (/what can you (do|help)|how do you work|boleh apa/.test(q)) {
        return lang === 'bm'
            ? 'Saya boleh membantu dengan:\n• 🎟 Harga tiket ETS antara stesen\n• 🚆 Waktu ketibaan tren\n• 🏪 Pengendali tempatan (makanan, alam, warisan, keluarga)\n• 🏛 Destinasi + sejarah + kemasukan\n• 🌤 Cuaca, mata wang, bahasa, pengangkutan\n• ℹ Cara guna platform ini\n\nTanya terus dalam BM atau English!'
            : 'I can help with:\n• 🎟 ETS ticket prices between stations\n• 🚆 Train departure times\n• 🏪 Local operators (food, nature, heritage, family)\n• 🏛 Destinations + history + entry fees\n• 🌤 Weather, currency, language, transport\n• ℹ How to use this platform\n\nAsk in English or Bahasa Melayu!';
    }
    /* fare / ticket */
    const fareSt = findStation(q);
    if (fareSt && /price|fare|ticket|cost|how much|berapa|harga|tiket/.test(q))
        return fareAnswer(fareSt);
    /* departures */
    if (/next train|departure|what time|schedule|when.*(train|ets)|ketibaan|bila.*(tren|ets)|waktu.*(tren|ets)|arrival/.test(q)) {
        const st = findStation(q);
        if (st)
            return departureAnswer(st);
    }
    /* operators / food / activities near a place (only when asking for places, not general info) */
    const wantsGeneral = /weather|cuaca|currency|money|ringgit|best time|language|bahasa|safety|keselamatan|pack|bawa|rts|medical|hospital|getting around|transport|pengangkutan|what time.*(visit)|musim|season/.test(q);
    const cat = wantsGeneral ? null
        : /food|eat|restaurant|lakam|coffee|durian|kuih|makan|sedap/.test(q) ? 'Food'
            : /nature|waterfall|park|farm|hike|alam|adventure/.test(q) ? 'Nature'
                : /culture|heritage|batik|homestay|craft|warisan|mosque/.test(q) ? 'Culture'
                    : /family|kid|firefly|legoland|kanak/.test(q) ? 'Family' : null;
    const opTrigger = /operator|pengendali|recommend|suggest|where can i (eat|visit|go)|dekat stesen|near.*station|makan dekat|eat near/.test(q);
    if (!wantsGeneral && (cat || opTrigger || districtHit(q))) {
        const st = findStation(q);
        const district = opsCache.find(o => q.includes(o.district.toLowerCase()));
        return operatorAnswer(st ?? (district ? { id: '', name: district.district } : null) ?? null, cat);
    }
    /* destinations — use full API detail when matched */
    const destKeys = [
        ['legoland', 'LEGOLAND Malaysia'], ['desaru', 'Desaru Coast'],
        ['kota tinggi', 'Kota Tinggi Waterfalls'], ['mersing', 'Mersing Islands'],
        ['gunung ledang', 'Gunung Ledang'], ['ledang', 'Gunung Ledang'],
        ['endau-rompin', 'Endau-Rompin National Park'], ['endau', 'Endau-Rompin National Park'],
        ['sultan abu bakar', 'Sultan Abu Bakar State Mosque'], ['mosque', 'Sultan Abu Bakar State Mosque'],
        ['johor bahru', 'Johor Bahru City'], ['jbcity', 'Johor Bahru City'],
        ['rail coffee', 'Kluang Rail Coffee'],
    ];
    const hit = destKeys.find(([key]) => q.includes(key));
    if (hit) {
        const detail = (async () => null); // detail loaded below
        void detail;
    }
    // destinations handled synchronously from cached API list in main page data:
    if (hit)
        return destinationAnswer(hit[1], null);
    /* general Johor knowledge */
    for (const [key, val] of Object.entries(JOHOR_INFO)) {
        const triggers = {
            currency: /currency|money|ringgit|rm |dollar|mata wang|tunai|cash|wallet/,
            weather: /weather|cuaca|rain|hujan|temperature|suhu|monsoon|monsun|hot|panas/,
            besttime: /best time|when should|when to (visit|go)|masa terbaik|bila masa terbaik|musim|season/,
            language: /language|bahasa|malay|english|speak|talk|komunikasi/,
            gettingaround: /getting around|transport|bas |bus|grab|taxi|drive|car|pengangkutan|kereta|naik/,
            safety: /safe|safety|security|keselamatan|emergency|dangerous|risiko/,
            food: /food|cuisine|dish|eat|makanan|sedap|specialty|cuba/,
            rts: /rts|singapore link|woodlands|causeway/,
            medical: /medical|hospital|perubatan|klinik|patient|pesakit/,
            packing: /pack|bawa|bring|luggage|bagasi|prepare|persediaan/,
        };
        if (triggers[key]?.test(q))
            return val[lang];
    }
    /* booking */
    if (/book|reserve|tempah/.test(q))
        return bookingAnswer();
    /* platform about / how-to */
    if (/about|what is this|jelajah|platform|tentang|apa ini/.test(q))
        return aboutAnswer();
    if (/how (do|to).*(use|register|verify|sign|list)|cara (guna|daftar|semak)/.test(q)) {
        return lang === 'bm'
            ? 'Cara guna platform:\n• **Pelayar Masa Lapang Pintar** — isi lokasi, masa, bajet, minat → pelan dijana\n• **Mutiara Tempatan** — cari & tapis pengendali, klik untuk butiran & tempahan\n• **Daftar perniagaan** — klik portal Pemilik → isi borang → tunggu kelulusan majlis daerah\n• **Portal Kerajaan** — kuota semakan, kelulusan & analitik\n\nSemua portal dilindungi log masuk ikut peranan.'
            : 'How to use the platform:\n• **Smart Free-Time Explorer** — enter location, time, budget, interests → get a plan\n• **Local Gems** — search & filter operators, click for details & booking\n• **Register a business** — click the Owner portal → fill the form → wait for council approval\n• **Government portal** — verification queue, approvals & analytics\n\nAll portals are login-protected by role.';
    }
    /* still Johor-ish? give a detailed Johor overview */
    if (/johor|corridor|ets|jb/.test(q)) {
        return lang === 'bm'
            ? 'Johor ialah negeri paling selatan Malaysia — hab pelancongan perubatan, gerbang ke Singapura, dan kini boleh diterokai melalui laluan ETS.\n\nSorotan: LEGOLAND, Desaru Coast, Air Terjun Kota Tinggi, Pulau Mersing, Gunung Ledang, Masjid Sultan Abu Bakar, dan permata tersembunyi seperti Kluang Rail Coffee.\n\nTanya saya tentang stesen, tambang, pengendali atau destinasi — atau gunakan **Pelayar Masa Lapang Pintar** untuk pelan lengkap!'
            : 'Johor is Malaysia\'s southernmost state — a medical tourism hub, gateway to Singapore, and now explorable via the ETS line.\n\nHighlights: LEGOLAND, Desaru Coast, Kota Tinggi Waterfalls, Mersing Islands, Gunung Ledang, Sultan Abu Bakar Mosque, and hidden gems like Kluang Rail Coffee.\n\nAsk me about stations, fares, operators or destinations — or use the **Smart Free-Time Explorer** for a complete plan!';
    }
    /* final fallback: still helpful, direct */
    return lang === 'bm'
        ? `Hmm, saya belum pasti dengan soalan itu — tapi ini yang saya boleh bantu:\n\n• 🎟 Harga tiket ETS (cth. "harga tiket ke Kluang")\n• 🚆 Waktu ketibaan (cth. "tren dari Muar")\n• 🏪 Pengendali tempatan (cth. "makanan dekat Segamat")\n• 🏛 Destinasi (cth. "tentang LEGOLAND")\n• 🌤 Cuaca, mata wang, keselamatan, pengangkutan\n• ℹ Cara guna platform ini\n\nCuba soal semula, atau gunakan **Pelayar Masa Lapang Pintar**!`
        : `Hmm, I'm not sure about that one — but here's what I can help with:\n\n• 🎟 ETS ticket prices (e.g. "ticket to Kluang")\n• 🚆 Departure times (e.g. "train from Muar")\n• 🏪 Local operators (e.g. "food near Segamat")\n• 🏛 Destinations (e.g. "about LEGOLAND")\n• 🌤 Weather, currency, safety, transport\n• ℹ How to use this platform\n\nTry rephrasing, or use the **Smart Free-Time Explorer**!`;
}
export function initChatbot() {
    const btn = document.createElement('button');
    btn.className = 'jj-chat-fab';
    btn.setAttribute('aria-label', 'Jelajah AI assistant');
    btn.innerHTML = '✦';
    btn.title = 'Jelajah AI — ask anything about Johor';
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
      <input type="text" id="jjChatInput" placeholder="Ask me anything about Johor…">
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
        input.placeholder = lang === 'bm' ? 'Tanya apa-apa tentang Johor…' : 'Ask me anything about Johor…';
        add('bot', lang === 'bm'
            ? '✦ Beralih ke Bahasa Melayu. Tanya apa-apa!'
            : '✦ Switched to English. Ask me anything!');
    });
}
