/**
 * JDB — persistent database layer (localStorage-backed).
 * Mirrors schema.sql 1:1; swap for a REST API in production.
 */
class Database {
    /** Guaranteed snapshot after init(). */
    get db() {
        if (!this._db)
            throw new Error('Database not initialised');
        return this._db;
    }
    set db(value) { this._db = value; }
    constructor() {
        this._db = null;
        this.listeners = new Set();
        this.init();
    }
    load() {
        try {
            const raw = localStorage.getItem(Database.KEY);
            return raw ? JSON.parse(raw) : null;
        }
        catch {
            return null;
        }
    }
    save() {
        try {
            localStorage.setItem(Database.KEY, JSON.stringify(this.db));
        }
        catch { /* quota */ }
    }
    uid(prefix) {
        return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    }
    init() {
        let loaded = this.load();
        if (loaded && loaded.meta.schema !== 'jelajah_db_v3')
            loaded = null;
        this.db = loaded ?? this.emptySnapshot();
        if (!loaded)
            this.seed();
    }
    emptySnapshot() {
        return {
            stations: [], ets_services: [], operators: [], visitors: [], bookings: [],
            reviews: [], users: [], collections: [], plans: [], plan_stats: [],
            interest_stats: [], ssm_docs: [], test_emails: [], gov_metrics: [],
            monthly_spend: [], registrations: [], payouts: [],
            meta: { schema: 'jelajah_db_v3', seeded: '' },
        };
    }
    reset() { localStorage.removeItem(Database.KEY); this.init(); this.emit(); }
    onChange(fn) { this.listeners.add(fn); }
    emit() { this.listeners.forEach(fn => fn()); }
    seed() {
        const stations = [
            { id: 'JBW', name: 'JB Sentral', district: 'Johor Bahru', x: 6, gems: 'Street food night walk · Dataran Bandaraya', note: 'Gateway · RTS Link + ETS terminus' },
            { id: 'KUI', name: 'Kulai', district: 'Kulai', x: 20, gems: 'Gunung Pulai waterfalls · fruit farms', note: '3 hidden gems' },
            { id: 'KLG', name: 'Kluang', district: 'Kluang', x: 36, gems: 'Rail Coffee since 1938 · UK Farm', note: '5 hidden gems' },
            { id: 'BPS', name: 'Batu Pahat', district: 'Batu Pahat', x: 52, gems: 'Pantai Minyak Beku · Busout cafe street', note: '4 hidden gems' },
            { id: 'MUR', name: 'Muar', district: 'Muar', x: 68, gems: 'Bandar Maharani heritage walk · Tanjung Emas', note: '6 hidden gems' },
            { id: 'SGM', name: 'Segamat', district: 'Segamat', x: 84, gems: 'Durian orchards · Ulu Endau homestays', note: '4 hidden gems' },
            { id: 'GMS', name: 'Gemas', district: 'Gemas', x: 95, gems: 'Royal town trails · railway memorial', note: 'Line junction' },
        ];
        const ets_services = [
            { id: 'ET-2741', direction: 'southbound', origin: 'Gemas', destination: 'JB Sentral', fare_full: 46,
                stops: [{ station: 'Gemas', time: '06:40' }, { station: 'Segamat', time: '07:25' }, { station: 'Muar', time: '08:20' }, { station: 'Batu Pahat', time: '09:05' }, { station: 'Kluang', time: '09:55' }, { station: 'Kulai', time: '10:40' }, { station: 'JB Sentral', time: '11:30' }] },
            { id: 'ET-2743', direction: 'southbound', origin: 'Gemas', destination: 'JB Sentral', fare_full: 46,
                stops: [{ station: 'Gemas', time: '13:10' }, { station: 'Segamat', time: '13:55' }, { station: 'Muar', time: '14:50' }, { station: 'Batu Pahat', time: '15:35' }, { station: 'Kluang', time: '16:25' }, { station: 'Kulai', time: '17:10' }, { station: 'JB Sentral', time: '18:00' }] },
            { id: 'ET-2742', direction: 'northbound', origin: 'JB Sentral', destination: 'Gemas', fare_full: 46,
                stops: [{ station: 'JB Sentral', time: '06:15' }, { station: 'Kulai', time: '07:05' }, { station: 'Kluang', time: '07:50' }, { station: 'Batu Pahat', time: '08:40' }, { station: 'Muar', time: '09:25' }, { station: 'Segamat', time: '10:20' }, { station: 'Gemas', time: '11:05' }] },
            { id: 'ET-2744', direction: 'northbound', origin: 'JB Sentral', destination: 'Gemas', fare_full: 46,
                stops: [{ station: 'JB Sentral', time: '13:05' }, { station: 'Kulai', time: '13:55' }, { station: 'Kluang', time: '14:40' }, { station: 'Batu Pahat', time: '15:30' }, { station: 'Muar', time: '16:15' }, { station: 'Segamat', time: '17:10' }, { station: 'Gemas', time: '17:55' }] },
        ];
        const operators = [
            { id: 'OP-001', name: 'Kluang Rail Coffee (Original)', category: 'Food', district: 'Kluang', station_id: 'KLG', distance_km: 0.2,
                location: 'Kluang Rail Coffee, Jln Station, Kluang', color: '#e5b83a',
                description: 'Floor-seated coffee ritual since 1938. Toast, half-boiled eggs, history in every cup.',
                price_min: 8, price_max: 15, price_display: 'RM 8–15',
                owner: 'Puan Fatimah binti Omar', whatsapp: '+60 12-345 6789', email: 'railcoffee@kluang.my',
                status: 'live', verified_by: 'Kluang District Council', verified_at: '2026-09-14',
                rating: 4.9, review_count: 61, photos: 4, monthly_bookings: 87, monthly_income: 3480 },
            { id: 'OP-002', name: 'Warung Kak Pah — Lakam', category: 'Food', district: 'Kluang', station_id: 'KLG', distance_km: 2.1,
                location: 'Kluang town, Jln Hisham', color: '#c96a7e',
                description: "Kluang's signature Lakam fish-head dish that never made it onto the big food apps — until today.",
                price_min: 12, price_max: 25, price_display: 'RM 12–25',
                owner: 'Puan Halimah binti Pah', owner_email: 'biz@kluang.my', whatsapp: '+60 13-201 4455', email: 'kakpah@kluang.my',
                status: 'live', verified_by: 'Kluang District Council', verified_at: '2026-09-20',
                rating: 4.8, review_count: 40, photos: 4, monthly_bookings: 63, monthly_income: 2110 },
            { id: 'OP-003', name: 'Zenxin Organic Park', category: 'Nature', district: 'Kluang', station_id: 'KLG', distance_km: 6.0,
                location: 'Jln Batu Pahat, Kluang', color: '#5fae7c',
                description: 'Walk organic farm rows, pick your own vegetables. Gentle outdoor activity for medical visitors.',
                price_min: 5, price_max: 5, price_display: 'RM 5 entry',
                owner: 'Mr Michael Foo', whatsapp: '+60 12-555 0182', email: 'hello@zenxin.com.my',
                status: 'live', verified_by: 'Kluang District Council', verified_at: '2026-09-21',
                rating: 4.7, review_count: 35, photos: 6, monthly_bookings: 41, monthly_income: 1200 },
            { id: 'OP-004', name: 'Ulu Endau Homestay & Batik', category: 'Culture', district: 'Segamat', station_id: 'SGM', distance_km: 18.0,
                location: 'Ulu Endau, Segamat district', color: '#a84e6e',
                description: 'Hands-on batik canting with village host Ibu Ros, plus kampung lunch. Listed nowhere else — until now.',
                price_min: 45, price_max: 90, price_display: 'RM 45–90',
                owner: 'Puan Rosnah binti Idris', whatsapp: '+60 19-774 2280', email: 'ululendau@segamat.my',
                status: 'live', verified_by: 'Segamat District Council', verified_at: '2026-10-02',
                rating: 5.0, review_count: 22, photos: 5 },
            { id: 'OP-005', name: 'Segamat Durian Orchard Trail', category: 'Food', district: 'Segamat', station_id: 'SGM', distance_km: 9.0,
                location: 'Kampung Kubai, Segamat', color: '#e5b83a',
                description: "Farmer En. Zul's orchard. Taste Musang King straight from the tree, Nov–Feb season.",
                price_min: 30, price_max: 60, price_display: 'RM 30–60',
                owner: 'En. Zulkifli bin Mahmud', whatsapp: '+60 11-883 9120', email: 'zulorchard@segamat.my',
                status: 'live', verified_by: 'Segamat District Council', verified_at: '2026-10-09',
                rating: 4.9, review_count: 28, photos: 3 },
            { id: 'OP-006', name: 'Gunung Pulai Fruit Farm Loop', category: 'Nature', district: 'Kulai', station_id: 'KUI', distance_km: 12.0,
                location: 'Gunung Pulai, Kulai', color: '#5fae7c',
                description: 'Gentle 4 km orchard & waterfall loop with local guide Ahmad. Station pickup included.',
                price_min: 25, price_max: 40, price_display: 'RM 25–40',
                owner: 'En. Ahmad Faizal bin Salleh', whatsapp: '+60 17-602 3381', email: 'gploop@kulai.my',
                status: 'live', verified_by: 'Kulai Community Office', verified_at: '2026-09-28',
                rating: 4.8, review_count: 33, photos: 5 },
            { id: 'OP-007', name: 'Bandar Maharani Heritage Walk', category: 'Culture', district: 'Muar', station_id: 'MUR', distance_km: 1.5,
                location: 'Bandar Maharani, Muar town centre', color: '#a84e6e',
                description: 'Self-guided walk of pre-war shophouses, ending at a riverside family otak-otak stall.',
                price_min: 0, price_max: 18, price_display: 'Free',
                owner: 'Persatuan Pemuda Muar', whatsapp: '+60 14-550 7766', email: 'heritage@muar.my',
                status: 'live', verified_by: 'Muar Municipal Council', verified_at: '2026-09-30',
                rating: 4.7, review_count: 44, photos: 6 },
            { id: 'OP-008', name: 'Firefly Cruise Co-op', category: 'Family', district: 'Muar', station_id: 'MUR', distance_km: 24.0,
                location: 'Sungai Sarang Buaya, Muar district', color: '#7a9cc0',
                description: "Evening firefly boat rides run by a fishermen's cooperative. Booked only via WhatsApp — until now.",
                price_min: 20, price_max: 35, price_display: 'RM 20–35',
                owner: 'En. Roslan bin Hassan (co-op chairman)', whatsapp: '+60 16-640 5512', email: 'fireflies@muar.my',
                status: 'live', verified_by: 'Muar Municipal Council', verified_at: '2026-10-12',
                rating: 4.9, review_count: 26, photos: 3 },
            { id: 'OP-009', name: 'Hj. Imran River Cruise', category: 'Nature', district: 'Batu Pahat', station_id: 'BPS', distance_km: 7.5,
                location: 'Sungei Beku river mouth, Batu Pahat', color: '#5fae7c',
                description: 'Sunset river cruise to Pantai Minyak Beku with village storytelling by Hj. Imran.',
                price_min: 18, price_max: 30, price_display: 'RM 18–30',
                owner: 'Hj. Imran bin Bakar', whatsapp: '+60 12-880 4471', email: 'rivercruise@batupahat.my',
                status: 'pending', verified_by: null, verified_at: null, rating: null, review_count: 0, photos: 5 },
            { id: 'OP-010', name: 'Mak Long Kuih Traditional', category: 'Food', district: 'Segamat', station_id: 'SGM', distance_km: 14.0,
                location: 'Jementah, Segamat', color: '#e5b83a',
                description: 'Third-generation traditional kuih maker — onde-onde, kuih lapis, and bahulu baked fresh daily.',
                price_min: 6, price_max: 15, price_display: 'RM 6–15',
                owner: 'Mak Long Aminah binti Yassin', whatsapp: '+60 18-227 6604', email: 'maklong@segamat.my',
                status: 'pending', verified_by: null, verified_at: null, rating: null, review_count: 0, photos: 2 },
        ];
        const visitors = [
            { id: 'V-001', name: 'Aisyah (medical stay, JB)', segment: 'medical', home: 'Kuala Lumpur' },
            { id: 'V-002', name: 'Daniel (Singapore stopover)', segment: 'business', home: 'Singapore' },
            { id: 'V-003', name: 'Tan family (ETS day-trip)', segment: 'leisure', home: 'KL Sentral' },
            { id: 'V-004', name: 'Nurul & friends (weekend)', segment: 'leisure', home: 'Pasir Gudang' },
            { id: 'V-005', name: 'Mr Ng (education tour)', segment: 'education', home: 'Singapore' },
        ];
        const bookings = [
            { id: 'JB-2026-1041', operator_id: 'OP-001', visitor_id: 'V-003', date: '2026-12-08', time: '14:20', pax: 4, amount: 52, status: 'completed', channel: 'app' },
            { id: 'JB-2026-1042', operator_id: 'OP-002', visitor_id: 'V-003', date: '2026-12-08', time: '15:30', pax: 4, amount: 74, status: 'completed', channel: 'app' },
            { id: 'JB-2026-1043', operator_id: 'OP-006', visitor_id: 'V-002', date: '2026-12-08', time: '09:00', pax: 2, amount: 50, status: 'completed', channel: 'whatsapp' },
            { id: 'JB-2026-1044', operator_id: 'OP-007', visitor_id: 'V-002', date: '2026-12-07', time: '10:45', pax: 2, amount: 0, status: 'completed', channel: 'app' },
            { id: 'JB-2026-1045', operator_id: 'OP-003', visitor_id: 'V-001', date: '2026-12-07', time: '11:00', pax: 1, amount: 5, status: 'completed', channel: 'app' },
            { id: 'JB-2026-1046', operator_id: 'OP-004', visitor_id: 'V-004', date: '2026-12-06', time: '14:00', pax: 3, amount: 135, status: 'completed', channel: 'whatsapp' },
            { id: 'JB-2026-1047', operator_id: 'OP-005', visitor_id: 'V-004', date: '2026-12-06', time: '09:30', pax: 3, amount: 90, status: 'completed', channel: 'app' },
            { id: 'JB-2026-1048', operator_id: 'OP-008', visitor_id: 'V-005', date: '2026-12-06', time: '20:00', pax: 5, amount: 100, status: 'completed', channel: 'whatsapp' },
            { id: 'JB-2026-1049', operator_id: 'OP-001', visitor_id: 'V-001', date: '2026-12-10', time: '14:20', pax: 2, amount: 26, status: 'confirmed', channel: 'app' },
            { id: 'JB-2026-1050', operator_id: 'OP-002', visitor_id: 'V-002', date: '2026-12-10', time: '12:15', pax: 2, amount: 46, status: 'confirmed', channel: 'app' },
            { id: 'JB-2026-1051', operator_id: 'OP-003', visitor_id: 'V-003', date: '2026-12-11', time: '10:00', pax: 5, amount: 25, status: 'confirmed', channel: 'app' },
            { id: 'JB-2026-1052', operator_id: 'OP-006', visitor_id: 'V-004', date: '2026-12-12', time: '08:30', pax: 4, amount: 100, status: 'pending', channel: 'whatsapp' },
            { id: 'JB-2026-1053', operator_id: 'OP-007', visitor_id: 'V-005', date: '2026-12-12', time: '09:00', pax: 6, amount: 0, status: 'pending', channel: 'app' },
        ];
        const reviews = [
            { id: 'RV-01', operator_id: 'OP-001', visitor_id: 'V-003', rating: 5, text: 'First time visiting Kluang with my kids — the QR booking made it so easy. The coffee ritual is real!', date: '2026-12-08' },
            { id: 'RV-02', operator_id: 'OP-002', visitor_id: 'V-001', rating: 5, text: 'I had 5 free hours between treatments. Ibu Pah treated me like family. This dish deserves to be famous.', date: '2026-12-07' },
            { id: 'RV-03', operator_id: 'OP-004', visitor_id: 'V-004', rating: 5, text: 'Ibu Ros taught us batik from zero. Bringing home our own canting pieces. Best RM45 we ever spent.', date: '2026-12-06' },
            { id: 'RV-04', operator_id: 'OP-008', visitor_id: 'V-005', rating: 5, text: 'The fireflies were magical. Our co-op boatman knew every tree by name.', date: '2026-12-06' },
            { id: 'RV-05', operator_id: 'OP-006', visitor_id: 'V-002', rating: 4, text: 'Great gentle hike between meetings. Ahmad picked us up right at Kulai station.', date: '2026-12-08' },
        ];
        const users = [
            { id: 'U-001', email: 'gov@johor.gov.my', role: 'gov', name: 'Tourism Johor Officer', password: 'demo123' },
            { id: 'U-002', email: 'biz@kluang.my', role: 'biz', name: 'Warung Kak Pah', password: 'demo123' },
            { id: 'U-003', email: 'aisyah@gmail.com', role: 'public', name: 'Aisyah (Visitor)', password: 'demo123' },
        ];
        const collections = [
            { id: 'CO-01', user_email: 'aisyah@gmail.com', name: 'My JB trip', operator_ids: ['OP-001', 'OP-002'] },
            { id: 'CO-02', user_email: 'aisyah@gmail.com', name: 'Near the hospital', operator_ids: ['OP-003', 'OP-006'] },
            { id: 'CO-03', user_email: 'aisyah@gmail.com', name: 'Kluang day trip', operator_ids: ['OP-001', 'OP-002', 'OP-003'] },
        ];
        const plans = [
            { id: 'PL-01', user_email: 'aisyah@gmail.com', collection_id: 'CO-03', station_id: 'KLG', window_label: '3 hours', interests: ['Crafts', 'Local food'], stops: ['OP-001', 'OP-002', 'OP-003'], total_rm: 63, status: 'booked', created_at: '2026-12-09' },
            { id: 'PL-02', user_email: 'aisyah@gmail.com', collection_id: 'CO-01', station_id: 'JBW', window_label: 'Full day', interests: ['Heritage'], stops: ['OP-007', 'OP-001'], total_rm: 25, status: 'draft', created_at: '2026-12-10' },
            { id: 'PL-03', user_email: 'aisyah@gmail.com', collection_id: 'CO-02', station_id: 'KUI', window_label: '6 hours', interests: ['Farms and nature'], stops: ['OP-006', 'OP-003'], total_rm: 30, status: 'booked', created_at: '2026-12-11' },
        ];
        const plan_stats = [
            { station_id: 'JBW', plans: 520 }, { station_id: 'KLG', plans: 390 },
            { station_id: 'KUI', plans: 360 }, { station_id: 'SGM', plans: 330 },
        ];
        const interest_stats = [
            { name: 'Crafts', pct: 34 }, { name: 'Local food', pct: 28 }, { name: 'Heritage', pct: 19 },
            { name: 'Farms and nature', pct: 12 }, { name: 'Learning', pct: 7 },
        ];
        const ssm_docs = [
            { id: 'SSM-01', operator_id: 'OP-002', owner_email: 'biz@kluang.my',
                ssm_number: 'SA0123456-K', business_name: 'Warung Kak Pah — Lakam',
                file_name: 'ssm-warung-kakpah.pdf', uploaded_at: '2026-11-20',
                status: 'verified', verified_by: 'Tourism Johor Officer', verified_at: '2026-11-22' },
        ];
        const test_emails = [
            { id: 'TE-01', email: 'gov@johor.gov.my', purpose: 'GOV demo account', created_by: 'gov@johor.gov.my', created_at: '2026-09-01' },
            { id: 'TE-02', email: 'biz@kluang.my', purpose: 'Business demo', created_by: 'gov@johor.gov.my', created_at: '2026-09-01' },
            { id: 'TE-03', email: 'aisyah@gmail.com', purpose: 'Public demo', created_by: 'gov@johor.gov.my', created_at: '2026-09-01' },
        ];
        const gov_metrics = [
            { district: 'Kluang', rural_spend: 744000, operator_count: 38, share_pct: 31 },
            { district: 'Kulai', rural_spend: 576000, operator_count: 31, share_pct: 24 },
            { district: 'Muar', rural_spend: 456000, operator_count: 24, share_pct: 19 },
            { district: 'Segamat', rural_spend: 264000, operator_count: 14, share_pct: 11 },
            { district: 'Batu Pahat', rural_spend: 216000, operator_count: 9, share_pct: 9 },
            { district: 'Others', rural_spend: 144000, operator_count: 4, share_pct: 6 },
        ];
        const monthly_spend = [
            { month: 'Jul', rm_thousand: 180 }, { month: 'Aug', rm_thousand: 210 },
            { month: 'Sep', rm_thousand: 195 }, { month: 'Oct', rm_thousand: 260 },
            { month: 'Nov', rm_thousand: 310 }, { month: 'Dec', rm_thousand: 395 },
        ];
        const payouts = [
            { id: 'PO-001', operator_id: 'OP-002', week: 'Week 1', date: '2026-11-03', amount: 780, bank: 'Maybank ****8821', status: 'paid' },
            { id: 'PO-002', operator_id: 'OP-002', week: 'Week 2', date: '2026-11-10', amount: 925, bank: 'Maybank ****8821', status: 'paid' },
            { id: 'PO-003', operator_id: 'OP-002', week: 'Week 3', date: '2026-11-17', amount: 810, bank: 'Maybank ****8821', status: 'paid' },
            { id: 'PO-004', operator_id: 'OP-002', week: 'Week 4', date: '2026-11-24', amount: 965, bank: 'Maybank ****8821', status: 'paid' },
        ];
        this.db = {
            stations, ets_services, operators, visitors, bookings, reviews, users,
            collections, plans, plan_stats, interest_stats, ssm_docs, test_emails,
            gov_metrics, monthly_spend, registrations: [], payouts,
            meta: { schema: 'jelajah_db_v3', seeded: '2026-12-10' },
        };
        this.save();
    }
    /* ---- stations & transit ---- */
    getStations() { return this.db.stations; }
    getServices() { return this.db.ets_services; }
    /* ---- operators ---- */
    getOperators(filter) {
        return this.db.operators.filter(o => (!filter?.status || o.status === filter.status) &&
            (!filter?.category || o.category === filter.category) &&
            (!filter?.station_id || o.station_id === filter.station_id));
    }
    getOperator(id) { return this.db.operators.find(o => o.id === id); }
    addOperator(o) {
        const nu = {
            id: this.uid('OP'), status: 'live', verified_by: null, verified_at: null,
            rating: null, review_count: 0, photos: 0, color: '#e5b83a',
            district: 'Kluang', station_id: 'KLG', distance_km: null, location: '',
            description: '', price_min: null, price_max: null, price_display: '',
            owner: '', whatsapp: '', email: '', category: 'Food', ...o,
        };
        this.db.operators.push(nu);
        this.save();
        this.emit();
        return nu;
    }
    updateOperator(id, patch) {
        const o = this.db.operators.find(x => x.id === id);
        if (o) {
            Object.assign(o, patch);
            this.save();
            this.emit();
        }
        return o;
    }
    deleteOperator(id) {
        this.db.operators = this.db.operators.filter(x => x.id !== id);
        this.save();
        this.emit();
    }
    /* ---- registrations ---- */
    addRegistration(reg) {
        const r = { id: this.uid('REG'), status: 'pending', submitted_at: new Date().toISOString(), ...reg };
        this.db.registrations.push(r);
        this.db.operators.push({
            id: this.uid('OP'), name: r.name, category: r.cat, district: r.loc,
            station_id: this.db.stations.find(s => s.name === r.loc)?.id ?? 'JBW',
            distance_km: null, location: r.loc, color: '#e5b83a', description: r.desc,
            price_min: null, price_max: null, price_display: r.price,
            owner: r.owner, whatsapp: r.wa, email: '',
            status: 'pending', verified_by: null, verified_at: null,
            rating: null, review_count: 0, photos: 0, reg_id: r.id,
        });
        this.save();
        this.emit();
        return r;
    }
    getRegistrations(status) {
        return status ? this.db.registrations.filter(r => r.status === status) : this.db.registrations;
    }
    setRegistrationStatus(regId, status, verifiedBy) {
        const r = this.db.registrations.find(x => x.id === regId);
        if (r)
            r.status = status;
        const op = this.db.operators.find(o => o.reg_id === regId);
        if (op) {
            op.status = status === 'approved' ? 'live' : status;
            if (status === 'approved') {
                op.verified_by = verifiedBy ?? 'District Council';
                op.verified_at = new Date().toISOString().slice(0, 10);
            }
        }
        this.save();
        this.emit();
        return op;
    }
    /* ---- bookings ---- */
    getBookings(filter) {
        return this.db.bookings.filter(b => (!filter?.operator_id || b.operator_id === filter.operator_id) &&
            (!filter?.status || b.status === filter.status));
    }
    addBooking(bk) {
        const b = {
            id: `JB-2026-${Math.floor(1000 + Math.random() * 9000)}`,
            date: new Date().toISOString().slice(0, 10), status: 'confirmed', ...bk,
        };
        this.db.bookings.push(b);
        const op = this.db.operators.find(o => o.id === b.operator_id);
        if (op) {
            op.monthly_bookings = (op.monthly_bookings ?? 0) + 1;
            op.monthly_income = (op.monthly_income ?? 0) + b.amount;
        }
        this.save();
        this.emit();
        return b;
    }
    /* ---- reviews ---- */
    getReviews(operator_id) {
        return operator_id ? this.db.reviews.filter(r => r.operator_id === operator_id) : this.db.reviews;
    }
    addReview(rv) {
        const r = { id: this.uid('RV'), date: new Date().toISOString().slice(0, 10), ...rv };
        this.db.reviews.push(r);
        const revs = this.db.reviews.filter(x => x.operator_id === rv.operator_id);
        const op = this.db.operators.find(o => o.id === rv.operator_id);
        if (op) {
            op.review_count = revs.length;
            op.rating = Math.round(revs.reduce((s, x) => s + x.rating, 0) / revs.length * 10) / 10;
        }
        this.save();
        this.emit();
        return r;
    }
    /* ---- collections & plans ---- */
    getCollections(email) { return this.db.collections.filter(c => c.user_email === email); }
    toggleCollectionItem(email, opId) {
        let col = this.db.collections.find(c => c.user_email === email && c.name === 'Saved Places');
        if (!col) {
            col = { id: this.uid('CO'), user_email: email, name: 'Saved Places', operator_ids: [] };
            this.db.collections.push(col);
        }
        const i = col.operator_ids.indexOf(opId);
        if (i >= 0)
            col.operator_ids.splice(i, 1);
        else
            col.operator_ids.push(opId);
        this.save();
        this.emit();
        return col.operator_ids.includes(opId);
    }
    isSaved(email, opId) {
        const col = this.db.collections.find(c => c.user_email === email && c.name === 'Saved Places');
        return !!col && col.operator_ids.includes(opId);
    }
    createCollection(email, name) {
        const c = { id: this.uid('CO'), user_email: email, name, operator_ids: [] };
        this.db.collections.push(c);
        this.save();
        this.emit();
        return c;
    }
    addPlan(p) {
        const nu = { id: this.uid('PL'), status: 'draft', created_at: new Date().toISOString().slice(0, 10), ...p };
        this.db.plans.push(nu);
        this.save();
        this.emit();
        return nu;
    }
    getPlans(email) { return email ? this.db.plans.filter(p => p.user_email === email) : this.db.plans; }
    setPlanStatus(planId, status) {
        const p = this.db.plans.find(x => x.id === planId);
        if (p) {
            p.status = status;
            this.save();
            this.emit();
        }
    }
    /* ---- payouts ---- */
    getPayouts(operator_id) {
        return operator_id ? this.db.payouts.filter(p => p.operator_id === operator_id) : this.db.payouts;
    }
    /* ---- SSM docs ---- */
    addSsmDoc(d) {
        const nu = { id: this.uid('SSM'), status: 'pending', uploaded_at: new Date().toISOString().slice(0, 10), verified_by: null, verified_at: null, ...d };
        this.db.ssm_docs.push(nu);
        this.save();
        this.emit();
        return nu;
    }
    getSsmDocs(status) {
        return status ? this.db.ssm_docs.filter(d => d.status === status) : this.db.ssm_docs;
    }
    setSsmStatus(id, status, by) {
        const d = this.db.ssm_docs.find(x => x.id === id);
        if (d) {
            d.status = status;
            d.verified_by = by ?? 'Tourism Johor';
            d.verified_at = new Date().toISOString().slice(0, 10);
            this.save();
            this.emit();
        }
        return d;
    }
    /* ---- test emails / users ---- */
    getTestEmails() { return this.db.test_emails; }
    addTestEmail(email, purpose, by) {
        const nu = { id: this.uid('TE'), email, purpose, created_by: by, created_at: new Date().toISOString().slice(0, 10) };
        this.db.test_emails.push(nu);
        this.save();
        this.emit();
        return nu;
    }
    getUser(email) { return this.db.users.find(u => u.email === email.toLowerCase()); }
    addUser(u) {
        const nu = { id: this.uid('U'), ...u };
        this.db.users.push(nu);
        this.save();
        this.emit();
        return nu;
    }
    /* ---- analytics ---- */
    getGovMetrics() { return this.db.gov_metrics; }
    getMonthlySpend() { return this.db.monthly_spend; }
    getPlanStats() { return this.db.plan_stats; }
    getInterestStats() { return this.db.interest_stats; }
    getVisitors() { return this.db.visitors; }
    getStats() {
        const live = this.db.operators.filter(o => o.status === 'live').length + 112;
        const routed = this.db.gov_metrics.reduce((s, m) => s + m.rural_spend, 0);
        return { towns: this.db.stations.length, operators: live, routed, uplift: 71 };
    }
}
Database.KEY = 'jelajah_db_v3';
export const JDB = new Database();
