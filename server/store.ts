/** Server-side data store. Demo build: JSON file persistence (Vercel-compatible
 *  ephemeral per-instance store seeded deterministically). Production swap: the
 *  store interface maps 1:1 to schema.sql tables (PostgreSQL via any managed DB).
 *  No secrets in code — connection strings would come from env vars. */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Station, Destination, Operator, UserRecord, Booking, Review, Collection, Plan,
} from './types.js';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

/* ---------- password hashing (scrypt, salted — never plaintext) ---------- */
export function hashPassword(pw: string, salt?: string): string {
  const s = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, s, 32).toString('hex');
  return `${s}:${hash}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(pw, salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex'));
}
export function newToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

interface DB {
  stations: Station[];
  destinations: Destination[];
  operators: Operator[];
  users: UserRecord[];
  bookings: Booking[];
  reviews: Review[];
  collections: Collection[];
  plans: Plan[];
  sessions: Record<string, { email: string; role: string; exp: number }>;
  auditLogs: import('./types.js').AuditLog[];
  notifications: import('./types.js').Notification[];
  transactions: import('./types.js').Transaction[];
  userStatus: Record<string, 'active' | 'suspended'>;
  meta: { schema: string; label: string };
}

/** Deterministic seed — real Johor places, clearly a demo dataset. */
function seed(): DB {
  const stations: Station[] = [
    { id: 'JBW', name: 'JB Sentral', district: 'Johor Bahru', x: 6, gems: 'Street food night walk · Dataran Bandaraya', ets: true },
    { id: 'KUI', name: 'Kulai', district: 'Kulai', x: 20, gems: 'Gunung Pulai waterfalls · fruit farms', ets: true },
    { id: 'KLG', name: 'Kluang', district: 'Kluang', x: 36, gems: 'Rail Coffee 1938 · UK Farm', ets: true },
    { id: 'BPS', name: 'Batu Pahat', district: 'Batu Pahat', x: 52, gems: 'Pantai Minyak Beku · river cruises', ets: true },
    { id: 'MUR', name: 'Muar', district: 'Muar', x: 68, gems: 'Bandar Maharani walk · firefly cruise', ets: true },
    { id: 'SGM', name: 'Segamat', district: 'Segamat', x: 84, gems: 'Durian orchards · Ulu Endau homestay', ets: true },
    { id: 'GMS', name: 'Gemas', district: 'Gemas', x: 95, gems: 'Royal town trails · railway memorial', ets: true },
  ];

  const destinations: Destination[] = [
    { id: 'legoland', name: 'LEGOLAND Malaysia', district: 'Johor Bahru', category: 'Family', desc: "Asia's first LEGOLAND — seven themed lands and a water park.", image: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?auto=format&fit=crop&w=1200&q=80', badge: 'Family Icon', highlights: ['7 themed lands', 'Miniland Asia', '45 min from JB Sentral'], access: '15 km / 25 min drive from JB Sentral (ride-hailing or taxi)', entry: 'From RM 199 (theme park); combo tickets available', hours: 'Daily, 10:00 - 18:00 (varies by season)', history: 'Opened 15 September 2012 as the first LEGOLAND in Asia, part of the MEDINI Iskandar development anchoring the Johor-Singapore economic corridor.', stationId: 'JBW' },
    { id: 'desaru', name: 'Desaru Coast', district: 'Kota Tinggi', category: 'Beach', desc: 'Premium 17 km beachfront with resorts and an adventure waterpark.', image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80', badge: 'Blue Flag Beach', highlights: ['17 km of sand', 'Waterpark', 'Desaru Link shuttle'], access: '~90 km from JB Sentral - drive via Kota Tinggi or take the Desaru Coast shuttle', entry: 'Beach free; Waterpark from RM 95 adult', hours: 'Beach open 24h; Waterpark 10:00 - 18:00', history: 'Developed under Malaysia\'s tourism corridor plans and opened in stages from 2019; home to one of Asia\'s largest waterparks.', stationId: null },
    { id: 'kotatinggi', name: 'Kota Tinggi Waterfalls', district: 'Kota Tinggi', category: 'Nature', desc: "The legendary Lombong Falls — Johor's classic riverside escape.", image: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80', badge: 'Nature Classic', highlights: ['Lombong Falls', 'Riverside sheds'], access: '~50 km from JB Sentral - car or taxi via Jalan Kota Tinggi', entry: 'Small park entry fee (single digits RM)', hours: 'Daily, 08:00 - 18:00', history: 'A riverside recreation park since the early 20th century, on the Johor River above Kota Tinggi town.', stationId: null },
    { id: 'mersing', name: 'Mersing Islands', district: 'Mersing', category: 'Beach', desc: 'Gateway to turquoise islands and coral reefs.', image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80', badge: 'Island Escape', highlights: ['Pulau Rawa', 'Snorkelling', 'Ferries Mar–Oct'], access: 'Drive or bus from JB (3-4 h); Mersing sits on the east-coast route, no ETS station', entry: 'Marine-park conservation fee applies per island', hours: 'Ferries daytime; overnight island stays available', history: 'A fishing and ferry town for decades - the jetty departs for Johor Marine Park islands protected since the 1990s.', stationId: null },
    { id: 'jbcity', name: 'Johor Bahru City', district: 'Johor Bahru', category: 'Urban', desc: 'Heritage shophouses, rooftop dining and the Causeway buzz.', image: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=80', badge: 'Urban Gateway', highlights: ['Heritage trail', 'RTS Link'], access: 'Walkable from JB Sentral - the heritage core starts at the jetty end', entry: 'Free to explore', hours: 'Always open; heritage walk best in the morning or evening', history: 'Founded 1855 as Iskandar Puteri under Temenggong Daeng Ibrahim, renamed by Sultan Abu Bakar; grew with rubber, the 1923 Causeway, and today the RTS Link.', stationId: 'JBW' },
    { id: 'ledang', name: 'Gunung Ledang', district: 'Tangkak', category: 'Nature', desc: 'Myth-shrouded Mount Ophir with mossy forest and summit views.', image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80', badge: 'Legendary Peak', highlights: ['1,276 m summit', 'Puteri Falls'], access: 'Drive via Tangkak town (~2 h from JB); no rail station nearby', entry: 'Park permit ~RM 5-15; guide compulsory for the summit', hours: 'Entry 07:00 - 17:00; summit treks start pre-dawn', history: 'Central to the Malay legend of Puteri Gunung Ledang; gazetted a national park in 2001 and one of Johor\'s most climbed peaks.', stationId: null },
    { id: 'endauroompin', name: 'Endau-Rompin National Park', district: 'Mersing / Segamat', category: 'Nature', desc: 'A 250-million-year-old rainforest with hornbills and jungle rivers.', image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80', badge: 'Ancient Rainforest', highlights: ['Guided treks', 'Kampung Peta entry'], access: 'Drive via Kahang then 4WD track (~3 h from Kluang station)', entry: 'Park permit + compulsory guide; packages from ~RM 150/pax', hours: 'Day visits & overnight camping; permits booked ahead', history: 'Gazetted in 1993; protects one of Peninsular Malaysia\'s last lowland forest blocks dating to the Pleistocene era.', stationId: null },
    { id: 'mosque', name: 'Sultan Abu Bakar State Mosque', district: 'Johor Bahru', category: 'Culture', desc: "Victorian-Moorish architecture overlooking the strait.", image: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=80', badge: 'Architectural Icon', highlights: ['1892–1900', 'Heritage listed'], access: '5 km / 10 min drive from JB Sentral', entry: 'Free (visitor dress code applies)', hours: 'Daily outside prayer sessions', history: 'Commissioned by Sultan Abu Bakar, built 1892-1900 by Tuan Haji Mohamed Arif in Victorian-Moorish style; National Heritage-listed and still a working state mosque.', stationId: 'JBW' },
    { id: 'railcoffee', name: 'Kluang Rail Coffee', district: 'Kluang', category: 'Food', desc: 'The 1938 floor-seated coffee ritual beside the tracks.', image: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=80', badge: 'Since 1938', highlights: ['4 min from ETS', 'Lakam dish'], access: '200 m walk from Kluang ETS station', entry: 'RM 8-15 per set', hours: 'Daily from ~07:30 to late afternoon', history: 'Opened in 1938 by the Hainanese Lim family as trains stopped at Kluang station; the original outlet still serves coffee steps from the platform.', stationId: 'KLG' },
  ];

  const operators: Operator[] = [
    { id: 'OP-001', name: 'Kluang Rail Coffee (Original)', category: 'Food', district: 'Kluang', stationId: 'KLG', distanceKm: 0.2, location: 'Jln Station, Kluang', description: 'Floor-seated coffee ritual since 1938.', priceMin: 8, priceMax: 15, ownerEmail: 'owner@demo.johor', whatsapp: '+60 12-345 6789', status: 'live', councilVerified: true, ssmVerified: true, ssmNumber: 'SA0123456-K', verifiedBy: 'Kluang District Council', verifiedAt: '2026-11-20', rejectionReason: null, rating: 4.9, reviewCount: 61 },
    { id: 'OP-002', name: 'Warung Kak Pah — Lakam', category: 'Food', district: 'Kluang', stationId: 'KLG', distanceKm: 2.1, location: 'Kluang town', description: "Kluang's signature Lakam fish-head dish.", priceMin: 12, priceMax: 25, ownerEmail: 'owner@demo.johor', whatsapp: '+60 13-201 4455', status: 'live', councilVerified: true, ssmVerified: true, ssmNumber: 'SA0778899-K', verifiedBy: 'Kluang District Council', verifiedAt: '2026-11-22', rejectionReason: null, rating: 4.8, reviewCount: 40 },
    { id: 'OP-003', name: 'Zenxin Organic Park', category: 'Nature', district: 'Kluang', stationId: 'KLG', distanceKm: 6, location: 'Jln Batu Pahat, Kluang', description: 'Organic farm walks and vegetable picking.', priceMin: 5, priceMax: 5, ownerEmail: 'michael@example.demo', whatsapp: '+60 12-555 0182', status: 'live', councilVerified: true, verifiedBy: 'District Council', verifiedAt: '2026-11-15', rejectionReason: null, ssmVerified: false, ssmNumber: null, rating: 4.7, reviewCount: 35 },
    { id: 'OP-004', name: 'Ulu Endau Homestay & Batik', category: 'Culture', district: 'Segamat', stationId: 'SGM', distanceKm: 18, location: 'Ulu Endau, Segamat', description: 'Batik canting workshop with kampung lunch.', priceMin: 45, priceMax: 90, ownerEmail: 'rosnah@example.demo', whatsapp: '+60 19-774 2280', status: 'live', councilVerified: true, verifiedBy: 'District Council', verifiedAt: '2026-11-15', rejectionReason: null, ssmVerified: false, ssmNumber: null, rating: 5, reviewCount: 22 },
    { id: 'OP-005', name: 'Segamat Durian Orchard Trail', category: 'Food', district: 'Segamat', stationId: 'SGM', distanceKm: 9, location: 'Kampung Kubai, Segamat', description: 'Musang King tasting straight from the tree (Nov–Feb).', priceMin: 30, priceMax: 60, ownerEmail: 'zul@example.demo', whatsapp: '+60 11-883 9120', status: 'live', councilVerified: true, verifiedBy: 'District Council', verifiedAt: '2026-11-15', rejectionReason: null, ssmVerified: false, ssmNumber: null, rating: 4.9, reviewCount: 28 },
    { id: 'OP-006', name: 'Gunung Pulai Fruit Farm Loop', category: 'Nature', district: 'Kulai', stationId: 'KUI', distanceKm: 12, location: 'Gunung Pulai, Kulai', description: 'Gentle 4 km orchard and waterfall loop with a local guide.', priceMin: 25, priceMax: 40, ownerEmail: 'ahmad@example.demo', whatsapp: '+60 17-602 3381', status: 'live', councilVerified: true, verifiedBy: 'District Council', verifiedAt: '2026-11-15', rejectionReason: null, ssmVerified: false, ssmNumber: null, rating: 4.8, reviewCount: 33 },
    { id: 'OP-007', name: 'Bandar Maharani Heritage Walk', category: 'Culture', district: 'Muar', stationId: 'MUR', distanceKm: 1.5, location: 'Muar town centre', description: 'Pre-war shophouse walk ending at otak-otak stalls.', priceMin: 0, priceMax: 18, ownerEmail: 'youth@example.demo', whatsapp: '+60 14-550 7766', status: 'live', councilVerified: true, verifiedBy: 'District Council', verifiedAt: '2026-11-15', rejectionReason: null, ssmVerified: false, ssmNumber: null, rating: 4.7, reviewCount: 44 },
    { id: 'OP-008', name: 'Firefly Cruise Co-op', category: 'Family', district: 'Muar', stationId: 'MUR', distanceKm: 24, location: 'Sungai Sarang Buaya, Muar', description: "Evening firefly boat rides by a fishermen's cooperative.", priceMin: 20, priceMax: 35, ownerEmail: 'roslan@example.demo', whatsapp: '+60 16-640 5512', status: 'live', councilVerified: true, verifiedBy: 'District Council', verifiedAt: '2026-11-15', rejectionReason: null, ssmVerified: false, ssmNumber: null, rating: 4.9, reviewCount: 26 },
    { id: 'OP-009', name: 'Hj. Imran River Cruise', category: 'Nature', district: 'Batu Pahat', stationId: 'BPS', distanceKm: 7.5, location: 'Sungei Beku, Batu Pahat', description: 'Sunset river cruise with village storytelling.', priceMin: 18, priceMax: 30, ownerEmail: 'imran@example.demo', whatsapp: '+60 12-880 4471', status: 'pending', councilVerified: false, ssmVerified: false, ssmNumber: null, verifiedBy: null, verifiedAt: null, rejectionReason: null, rating: null, reviewCount: 0 },
    { id: 'OP-010', name: 'Mak Long Kuih Traditional', category: 'Food', district: 'Segamat', stationId: 'SGM', distanceKm: 14, location: 'Jementah, Segamat', description: 'Third-generation kuih — onde-onde, kuih lapis, bahulu.', priceMin: 6, priceMax: 15, ownerEmail: 'maklong@example.demo', whatsapp: '+60 18-227 6604', status: 'pending', councilVerified: false, ssmVerified: false, ssmNumber: null, verifiedBy: null, verifiedAt: null, rejectionReason: null, rating: null, reviewCount: 0 },
  ];

  // Demo accounts — passwords hashed; ALL demo data clearly labelled in UI
  const users: UserRecord[] = [
    { id: 'U-1', email: 'aisyah@demo.johor', name: 'Aisyah (Visitor)', role: 'visitor', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
    { id: 'U-2', email: 'owner@demo.johor', name: 'Warung Kak Pah', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
    { id: 'U-3', email: 'gov@demo.johor', name: 'Tourism Johor Officer', role: 'gov', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
    { id: 'U-4', email: 'admin@demo.johor', name: 'Platform Administrator', role: 'admin', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
  ];

  const now = new Date().toISOString().slice(0, 10);
  const demoBookings: Booking[] = [
    { id: 'BK-DEMO01', operatorId: 'OP-001', userEmail: 'aisyah@demo.johor', date: '2026-12-08', time: '10:00', pax: 4, amount: 44, status: 'completed' },
    { id: 'BK-DEMO02', operatorId: 'OP-002', userEmail: 'aisyah@demo.johor', date: '2026-12-08', time: '12:00', pax: 4, amount: 74, status: 'completed' },
    { id: 'BK-DEMO03', operatorId: 'OP-001', userEmail: 'visitor1@demo.johor', date: '2026-12-09', time: '10:00', pax: 2, amount: 22, status: 'confirmed' },
    { id: 'BK-DEMO04', operatorId: 'OP-001', userEmail: 'visitor2@demo.johor', date: '2026-12-10', time: '11:00', pax: 3, amount: 15, status: 'completed' },
    { id: 'BK-DEMO05', operatorId: 'OP-006', userEmail: 'aisyah@demo.johor', date: '2026-12-11', time: '08:30', pax: 4, amount: 100, status: 'pending' },
  ];
  const demoReviews: Review[] = [
    { id: 'RV-D1', operatorId: 'OP-001', userEmail: 'aisyah@demo.johor', rating: 5, text: 'Best coffee in Johor, a real experience!', date: '2026-12-08', reply: null, replyAt: null },
    { id: 'RV-D2', operatorId: 'OP-002', userEmail: 'aisyah@demo.johor', rating: 5, text: 'Lakam was incredible - Ibu Pah treated us like family.', date: '2026-12-08', reply: 'Thank you! Come again soon. - Ibu Pah', replyAt: '2026-12-09' },
  ];
  const demoTx: import('./types.js').Transaction[] = [
    { id: 'TR-D1', bookingId: 'BK-DEMO01', operatorId: 'OP-001', ownerEmail: 'owner@demo.johor', amount: 44, method: 'FPX', status: 'completed', createdAt: '2026-12-08' },
    { id: 'TR-D2', bookingId: 'BK-DEMO02', operatorId: 'OP-002', ownerEmail: 'owner@demo.johor', amount: 74, method: 'FPX', status: 'completed', createdAt: '2026-12-08' },
    { id: 'TR-D3', bookingId: 'BK-DEMO04', operatorId: 'OP-001', ownerEmail: 'owner@demo.johor', amount: 15, method: 'QR', status: 'completed', createdAt: '2026-12-10' },
  ];

  return {
    stations, destinations, operators, users,
    bookings: demoBookings, reviews: demoReviews, collections: [], plans: [], sessions: {},
    auditLogs: [], notifications: [
      { id: 'NT-1', targetEmail: 'owner@demo.johor', type: 'booking', title: 'New booking received', message: 'BK-DEMO01 - 4 pax at Kluang Rail Coffee', read: false, createdAt: now, recordId: 'BK-DEMO01' },
      { id: 'NT-2', targetEmail: 'gov@demo.johor', type: 'verification', title: '2 businesses awaiting verification', message: 'Hj. Imran River Cruise and Mak Long Kuih need review', read: false, createdAt: now, recordId: null },
    ],
    transactions: demoTx,
    userStatus: {},
    meta: { schema: 'jelajah_v3', label: 'DEMONSTRATION DATASET — seeded sample records, not official statistics' },
  };
}

/* ---------- persistence ---------- */
function load(): DB {
  try {
    if (fs.existsSync(DATA_FILE)) return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as DB;
  } catch { /* corrupt file → reseed */ }
  const fresh = seed();
  persist(fresh);
  return fresh;
}
function persist(db: DB): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(db));
  } catch { /* read-only fs (some hosts) → in-memory only */ }
}

export class Store {
  private db: DB = load();
  private save = (): void => persist(this.db);

  /* stations & destinations */
  getStations(): Station[] { return this.db.stations; }
  getDestinations(): Destination[] { return this.db.destinations; }
  getDestination(id: string): Destination | undefined { return this.db.destinations.find(d => d.id === id); }

  /* operators */
  getOperators(filter?: { status?: Operator['status']; category?: string; district?: string; stationId?: string }): Operator[] {
    return this.db.operators.filter(o =>
      (!filter?.status || o.status === filter.status) &&
      (!filter?.category || o.category === filter.category) &&
      (!filter?.district || o.district === filter.district) &&
      (!filter?.stationId || o.stationId === filter.stationId));
  }
  getOperator(id: string): Operator | undefined { return this.db.operators.find(o => o.id === id); }
  addOperator(o: Partial<Operator> & { name: string }): Operator {
    const nu = { id: `OP-${Date.now().toString(36)}`, status: 'pending' as const,
      verifiedBy: null, verifiedAt: null, rejectionReason: null, rating: null,
      reviewCount: 0, councilVerified: false, ...o } as Operator;
    this.db.operators.push(nu); this.save();
    return nu;
  }
  updateOperator(id: string, patch: Partial<Operator>, actorRole: string): Operator | undefined {
    const o = this.getOperator(id);
    if (!o) return undefined;
    // owners may not self-verify
    if (actorRole !== 'gov' && actorRole !== 'admin') {
      delete patch.councilVerified; delete patch.status;
      delete patch.ssmVerified; delete patch.ssmNumber;
    }
    Object.assign(o, patch); this.save();
    return o;
  }
  deleteOperator(id: string, actorRole: string): boolean {
    if (actorRole !== 'gov' && actorRole !== 'admin') return false;
    const before = this.db.operators.length;
    this.db.operators = this.db.operators.filter(o => o.id !== id);
    this.save();
    return this.db.operators.length < before;
  }
  setOperatorStatus(id: string, status: Operator['status'], officer?: string, reason?: string): Operator | undefined {
    const o = this.getOperator(id);
    if (!o) return undefined;
    o.status = status;
    if (status === 'live') {
      o.councilVerified = true;
      o.verifiedBy = officer ?? 'District Council';
      o.verifiedAt = new Date().toISOString().slice(0, 10);
      o.rejectionReason = null;
    }
    if (status === 'rejected') {
      o.rejectionReason = reason ?? 'Does not meet verification requirements.';
    }
    this.save();
    return o;
  }

  /* auth */
  getUser(email: string): UserRecord | undefined { return this.db.users.find(u => u.email === email.toLowerCase()); }
  addUser(email: string, name: string, role: UserRecord['role'], pw: string): UserRecord {
    const nu: UserRecord = { id: `U-${Date.now().toString(36)}`, email: email.toLowerCase(), name, role, passwordHash: hashPassword(pw), createdAt: new Date().toISOString().slice(0, 10) };
    this.db.users.push(nu); this.save();
    return nu;
  }
  createSession(email: string, role: string): string {
    const token = newToken();
    this.db.sessions[token] = { email, role, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 };
    this.save();
    return token;
  }
  getSession(token: string): { email: string; role: string } | null {
    const s = this.db.sessions[token];
    if (!s || s.exp < Date.now()) { delete this.db.sessions[token]; return null; }
    return { email: s.email, role: s.role };
  }
  destroySession(token: string): void { delete this.db.sessions[token]; this.save(); }

  /* bookings / reviews / collections / plans */
  addBooking(b: Omit<Booking, 'id'>): Booking {
    const nu: Booking = { id: `BK-${Date.now().toString(36).toUpperCase()}`, ...b };
    this.db.bookings.push(nu); this.save();
    return nu;
  }
  getBookings(email: string): Booking[] { return this.db.bookings.filter(b => b.userEmail === email); }
  getBookingsForOperator(opId: string): Booking[] { return this.db.bookings.filter(b => b.operatorId === opId); }

  addReview(r: Omit<Review, 'id' | 'date' | 'reply' | 'replyAt'>): Review {
    const nu = { id: `RV-${Date.now().toString(36)}`, date: new Date().toISOString().slice(0, 10),
      reply: null as string | null, replyAt: null as string | null, ...r } as Review;
    this.db.reviews.push(nu);
    const op = this.getOperator(nu.operatorId);
    if (op) {
      const revs = this.db.reviews.filter(x => x.operatorId === nu.operatorId);
      op.reviewCount = revs.length;
      op.rating = Math.round(revs.reduce((s, x) => s + x.rating, 0) / revs.length * 10) / 10;
    }
    this.save();
    return nu;
  }
  getReviews(operatorId?: string): Review[] {
    return operatorId ? this.db.reviews.filter(r => r.operatorId === operatorId) : this.db.reviews;
  }
  replyReview(reviewId: string, reply: string): Review | undefined {
    const r = this.db.reviews.find(x => x.id === reviewId);
    if (r) { r.reply = reply; r.replyAt = new Date().toISOString().slice(0, 10); this.save(); }
    return r;
  }

  getCollections(email: string): Collection[] { return this.db.collections.filter(c => c.userEmail === email); }
  toggleCollection(email: string, opId: string): boolean {
    let col = this.db.collections.find(c => c.userEmail === email && c.name === 'Saved Places');
    if (!col) { col = { id: `CO-${Date.now().toString(36)}`, userEmail: email, name: 'Saved Places', operatorIds: [] }; this.db.collections.push(col); }
    const i = col.operatorIds.indexOf(opId);
    if (i >= 0) col.operatorIds.splice(i, 1); else col.operatorIds.push(opId);
    this.save();
    return col.operatorIds.includes(opId);
  }
  isSaved(email: string, opId: string): boolean {
    return this.getCollections(email).some(c => c.name === 'Saved Places' && c.operatorIds.includes(opId));
  }
  createCollection(email: string, name: string): Collection {
    const c: Collection = { id: `CO-${Date.now().toString(36)}`, userEmail: email, name, operatorIds: [] };
    this.db.collections.push(c); this.save();
    return c;
  }
  addPlan(p: Omit<Plan, 'id' | 'status' | 'createdAt'>): Plan {
    const nu: Plan = { id: `PL-${Date.now().toString(36).toUpperCase()}`, status: 'draft', createdAt: new Date().toISOString(), ...p };
    this.db.plans.push(nu); this.save();
    return nu;
  }
  getPlans(email: string): Plan[] { return this.db.plans.filter(p => p.userEmail === email); }

  /* ---------- audit log ---------- */
  audit(userEmail: string, role: string, action: string, description: string, recordId: string | null = null): void {
    this.db.auditLogs.unshift({
      id: `AL-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      userEmail, userRole: role, action, description, recordId,
      createdAt: new Date().toISOString(),
    });
    this.save();
  }
  getAuditLogs(): import('./types.js').AuditLog[] { return this.db.auditLogs; }

  /* ---------- notifications ---------- */
  notify(targetEmail: string, type: import('./types.js').Notification['type'], title: string, message: string, recordId: string | null = null): void {
    this.db.notifications.unshift({
      id: `NT-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      targetEmail, type, title, message, read: false, createdAt: new Date().toISOString(), recordId,
    });
    this.save();
  }
  notifyRole(role: string, type: import('./types.js').Notification['type'], title: string, message: string, recordId: string | null = null): void {
    for (const u of this.db.users.filter(x => x.role === role)) {
      this.notify(u.email, type, title, message, recordId);
    }
  }
  getNotifications(email: string): import('./types.js').Notification[] {
    const role = this.db.users.find(u => u.email === email)?.role;
    return this.db.notifications.filter(n =>
      n.targetEmail === email || (role && n.targetEmail === 'role:' + role));
  }
  markNotificationRead(id: string): void {
    const n = this.db.notifications.find(x => x.id === id);
    if (n) { n.read = true; this.save(); }
  }

  /* ---------- user management (admin) ---------- */
  getAllUsers(): Array<UserRecord & { status: string }> {
    return this.db.users.map(u => ({ ...u, status: this.db.userStatus[u.email] ?? 'active' }));
  }
  setUserStatus(email: string, status: 'active' | 'suspended'): boolean {
    if (!this.getUser(email)) return false;
    this.db.userStatus[email] = status;
    this.save();
    return true;
  }
  updateUserRole(email: string, role: string): boolean {
    const u = this.getUser(email);
    if (!u) return false;
    (u as any).role = role;
    this.save();
    return true;
  }
  deleteUserAccount(email: string): boolean {
    const before = this.db.users.length;
    this.db.users = this.db.users.filter(u => u.email !== email.toLowerCase());
    return this.db.users.length < before;
  }

  /* ---------- transactions (owner revenue) ---------- */
  addTransaction(t: import('./types.js').Transaction): void {
    this.db.transactions.push(t); this.save();
  }
  getTransactions(ownerEmail: string): import('./types.js').Transaction[] {
    return this.db.transactions.filter(t => t.ownerEmail === ownerEmail);
  }
  getOwnerRevenue(ownerEmail: string): { total: number; monthly: Array<{ month: string; amount: number }>; pending: number; completed: number } {
    const tx = this.getTransactions(ownerEmail);
    const total = tx.filter(t => t.status === 'completed').reduce((sum, t) => sum + t.amount, 0);
    const monthlyMap = new Map<string, number>();
    for (const t of tx.filter(x => x.status === 'completed')) {
      const m = t.createdAt.slice(0, 7);
      monthlyMap.set(m, (monthlyMap.get(m) ?? 0) + t.amount);
    }
    return {
      total,
      monthly: [...monthlyMap.entries()].map(([month, amount]) => ({ month, amount })),
      pending: tx.filter(t => t.status === 'pending').reduce((sum, t) => sum + t.amount, 0),
      completed: tx.filter(t => t.status === 'completed').length,
    };
  }

  /* ---------- booking status updates (owner) ---------- */
  setBookingStatus(bookingId: string, status: Booking['status'], actorEmail: string, actorRole: string): Booking | undefined {
    const b = this.db.bookings.find(x => x.id === bookingId);
    if (!b) return undefined;
    const op = this.getOperator(b.operatorId);
    if (actorRole !== 'gov' && actorRole !== 'admin' && op && op.ownerEmail !== actorEmail) return undefined;
    b.status = status;
    this.audit(actorEmail, actorRole, 'booking_' + status, `Booking ${bookingId} -> ${status}`, bookingId);
    this.notify(b.userEmail, 'booking', `Booking ${status}`, `Your booking ${bookingId} is now ${status}.`, bookingId);
    this.save();
    return b;
  }
  getBookingsForOwner(ownerEmail: string): Booking[] {
    const ops = this.db.operators.filter(o => o.ownerEmail === ownerEmail).map(o => o.id);
    return this.db.bookings.filter(b => ops.includes(b.operatorId));
  }

  /* stats for dashboards (grounded in actual records) */
  stats(): Record<string, number | string> {
    return {
      operators: this.db.operators.length,
      live: this.db.operators.filter(o => o.status === 'live').length,
      pending: this.db.operators.filter(o => o.status === 'pending').length,
      ssmVerified: this.db.operators.filter(o => o.ssmVerified).length,
      bookings: this.db.bookings.length,
      reviews: this.db.reviews.length,
      plans: this.db.plans.length,
      districts: new Set(this.db.operators.map(o => o.district)).size,
      label: this.db.meta.label,
    };
  }
  metricsByDistrict(): Array<{ district: string; count: number; live: number }> {
    const map = new Map<string, { count: number; live: number }>();
    for (const o of this.db.operators) {
      const m = map.get(o.district) ?? { count: 0, live: 0 };
      m.count++; if (o.status === 'live') m.live++;
      map.set(o.district, m);
    }
    return [...map.entries()].map(([district, v]) => ({ district, ...v })).sort((a, b) => b.count - a.count);
  }
}

export const store = new Store();
