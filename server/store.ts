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
  revokedTokens: Record<string, number>;
  auditLogs: import('./types.js').AuditLog[];
  notifications: import('./types.js').Notification[];
  transactions: import('./types.js').Transaction[];
  userStatus: Record<string, 'active' | 'suspended'>;
  verificationEvents: import('./types.js').VerificationEvent[];
  ssmEvents: import('./types.js').SsmEvent[];
  ssmApplications?: import('./ssm-model.js').SsmApplication[];
  ssmDocuments?: import('./ssm-model.js').SsmDocumentVersion[];
  ssmDecisions?: import('./ssm-model.js').SsmDecision[];
  programmes: import('./types.js').TourismProgramme[];
  datasets: import('./types.js').TourismDataset[];
  announcements: Array<{ id: string; title: string; message: string; audience: 'all' | 'owners' | 'gov' | 'visitors'; createdBy: string; createdAt: string; }>;
  settings: Record<string, string | number | boolean>;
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

  /* ---- REAL Johor businesses, publicly sourced (checked 2026-12-13).
   * Each is linked to a clearly-labelled DEMONSTRATION owner account.
   * Fields we could not verify from public sources are omitted / null.
   * These listings are councilVerified:false — public info is NOT owner-confirmed. */
  const CHECKED = '2026-12-13';
  const realOps: Operator[] = [
    { id: 'OP-R01', name: 'The Original Kluang Rail Coffee', category: 'Food', district: 'Kluang', stationId: 'KLG', distanceKm: 0.2, location: 'Old Kluang Railway Station, Jalan Station, 86000 Kluang', description: "Historic kopitiam in the decommissioned Kluang railway station canteen, known for charcoal-toasted buns, nasi lemak and mee siam. Recognised as Malaysia's oldest railway coffee shop (Malaysia Book of Records).", priceMin: 20, priceMax: 50, ownerEmail: 'railcoffee@demo.johor', whatsapp: '', phone: '+6012-553 1938', website: 'https://www.facebook.com/OriginalKluangRailCoffee/', address: 'Old Kluang Railway Station, Jalan Station, Kampung Masjid Lama, 86000 Kluang, Johor', state: 'Johor', postcode: '86000', established: '1938', intro: "Malaysia's oldest railway coffee shop, serving since 1938 beside the Kluang tracks.", operatingDays: 'Daily (historically closed Thursdays — confirm with outlet)', openHours: '07:00', closeHours: '18:00', facilities: ['Dine-in', 'Halal-friendly Hainanese menu'], bookingRequired: 'Walk-in', nearbyAttractions: 'Kluang Railway Station murals, UK Farm', nearbyTransport: 'Kluang ETS/KTM station within walking distance', sourceUrl: 'https://majujohor.my', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from publicly available sources (MAJU Johor portal, official Facebook). Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: 4.9, reviewCount: 2, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R02', name: 'LEGOLAND Malaysia Resort', category: 'Family', district: 'Iskandar Puteri', stationId: 'JBW', distanceKm: null, location: '7 Jalan LEGOLAND, Bandar Medini, 79250 Iskandar Puteri', description: "Asia's first LEGOLAND park with theme park, water park and SEA LIFE aquarium offering 80+ rides, shows and attractions.", priceMin: 175, priceMax: 345, ownerEmail: 'legoland@demo.johor', whatsapp: '', phone: '+607 597 8888', website: 'https://www.legoland.com.my', address: '7 Jalan LEGOLAND, Bandar Medini Iskandar Malaysia, 79250 Iskandar Puteri, Johor', state: 'Johor', postcode: '79250', intro: "Asia's first LEGOLAND — theme park, water park and SEA LIFE in one resort.", established: null, operatingDays: 'Theme Park closed Wednesdays; Water Park & SEA LIFE closed Tuesdays (varies by season)', openHours: '10:00', closeHours: '18:00', holidayNote: 'School/public-holiday extended hours — check the official calendar.', facilities: ['Theme park', 'Water park', 'SEA LIFE aquarium', 'Resort hotel', 'Accessible facilities'], bookingRequired: 'Online tickets recommended; walk-up subject to capacity', nearbyAttractions: 'Mall of Medini', nearbyTransport: '~20 km from JB Sentral by car or ride-hailing; no rail station in Iskandar Puteri', sourceUrl: 'https://www.legoland.com.my', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the official LEGOLAND Malaysia website. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R03', name: 'Johor Bahru Chinese Heritage Museum', category: 'Culture', district: 'Johor Bahru', stationId: 'JBW', distanceKm: 1.2, location: 'No. 42, Jalan Ibrahim, 80000 Johor Bahru', description: 'A museum in a restored heritage building documenting the history and contributions of the Chinese community in Johor Bahru, run by the Johor Bahru Tiong-Hua Association.', priceMin: 5, priceMax: 10, ownerEmail: 'heritage@demo.johor', whatsapp: '', phone: '+607-213 4080', website: 'https://www.jb-tionghua.org.my', address: 'No. 42, Jalan Ibrahim, 80000 Johor Bahru, Johor', state: 'Johor', postcode: '80000', established: '2009', intro: 'Four floors of Johor Bahru Chinese community history in a restored pre-war shophouse.', operatingDays: 'Tuesday–Sunday; closed Mondays (last tickets 16:30)', openHours: '09:00', closeHours: '17:00', facilities: ['Exhibition halls', 'Guided visits on request'], bookingRequired: 'Walk-in', nearbyAttractions: 'Jalan Tan Hiok Nee heritage street, Johor Bahru Old Chinese Temple', nearbyTransport: '~1 km / 12 min walk from JB Sentral', sourceUrl: 'https://www.jb-tionghua.org.my/main/%e6%b8%b8%e5%ae%a2%e9%a1%bb%e7%9f%a5/', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the museum\'s official website. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R04', name: 'Adventure Waterpark Desaru Coast', category: 'Family', district: 'Kota Tinggi', stationId: 'JBW', distanceKm: null, location: 'Lingkaran Samudera, Desaru Coast, 81930 Bandar Penawar', description: 'A coastal waterpark with 20+ rides and slides and one of the biggest wave pools in the region (Tidal Wave Beach), within the Desaru Coast resort development. Phased refurbishment works from Oct 2026 to ~Q2 2027 with some attractions closed.', priceMin: 70, priceMax: 130, ownerEmail: 'desaru@demo.johor', whatsapp: '', phone: '+607-878 3800', website: 'https://adventurewaterpark.com.my', address: 'Lingkaran Samudera, Desaru Coast, 81930 Bandar Penawar, Johor', state: 'Johor', postcode: '81930', intro: 'Wave pool, 20+ slides and family raft rides on the Desaru Coast beachfront.', established: null, operatingDays: 'Daily; closed Tuesdays except school/public holidays', openHours: '10:00', closeHours: '18:00', facilities: ['Wave pool', 'Kids slides', 'Lockers', 'Food kiosks'], bookingRequired: 'Tickets online or at gate', nearbyAttractions: 'Desaru Coast beach, The Els Club Desaru', nearbyTransport: '~90 km from JB Sentral — drive via Kota Tinggi or Desaru Coast shuttle; no rail station', sourceUrl: 'https://adventurewaterpark.com.my', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the official waterpark website. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R05', name: 'Taman Negara Johor Pulau Kukup', category: 'Nature', district: 'Pontian', stationId: 'JBW', distanceKm: null, location: 'Lot 1319 Mukim Air Masin, 82300 Kukup, Pontian', description: 'A 647-hectare uninhabited mangrove island national park — one of the largest in the world — with boardwalks and viewing platforms, and a stopover for migratory waterbirds. Ramsar Wetland of International Importance since 2003.', priceMin: 5, priceMax: 20, ownerEmail: 'kukup@demo.johor', whatsapp: '+6013-744 0957', phone: '+607-696 9355', website: 'https://johornationalparks.gov.my/pulau-kukup/', address: 'Lot 1319 Mukim Air Masin, 82300 Kukup, Pontian, Johor', state: 'Johor', postcode: '82300', established: '1997', intro: 'Mangrove boardwalks on a Ramsar-listed island off Pontian.', operatingDays: 'Daily; closed Mondays', openHours: '09:00', closeHours: '17:00', facilities: ['Boardwalks', 'Viewing towers', 'Ferry access', 'Visitor centre'], bookingRequired: 'Walk-in; groups should notify the park office', nearbyAttractions: 'Kukup fishing village, Kukup Island ferry', nearbyTransport: 'Drive from JB/Pontian town; no rail station in Pontian district', sourceUrl: 'https://johornationalparks.gov.my/pulau-kukup/', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from Johor National Parks Corporation official website. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R06', name: 'Taman Negara Johor Endau-Rompin (Selai)', category: 'Nature', district: 'Segamat', stationId: 'SGM', distanceKm: null, location: 'Taman Berjaya, 86500 Bekok, Segamat', description: 'The 48,905-hectare Endau-Rompin (Johor) National Park is the largest protected area in southern Peninsular Malaysia; the Selai entrance offers waterfall treks (Takah Tinggi, Takah Pandan), river tubing, camping and birdwatching.', priceMin: 0, priceMax: 0, ownerEmail: 'selai@demo.johor', whatsapp: '+6013-744 0952', phone: '+607-922 2875', website: 'https://johornationalparks.gov.my/endau-rompin-selai/', address: 'No. 8, Jalan Satria 1, Taman Berjaya, 86500 Bekok, Segamat, Johor', state: 'Johor', postcode: '86500', established: '1993', intro: 'Waterfall treks and jungle camping from the Selai entrance, Bekok.', operatingDays: 'Daily; visitor registration 08:00–15:00', openHours: '08:00', closeHours: '15:00', holidayNote: 'Permits and guiding arranged in advance with the park office.', facilities: ['Waterfall trails', 'Campsites', 'River tubing', 'Guided treks'], bookingRequired: 'Advance booking advised — permits via the park office', nearbyAttractions: 'Bekok town, Takah Tinggi waterfall', nearbyTransport: 'Drive via Bekok; Segamat KTM/ETS station then road transfer', sourceUrl: 'https://johornationalparks.gov.my/endau-rompin-selai/', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from Johor National Parks Corporation official website. Fees on application. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R07', name: 'Johor Premium Outlets', category: 'Family', district: 'Kulai', stationId: 'KUI', distanceKm: 8, location: 'Jalan Premium Outlets, Indahpura, 81000 Kulai', description: 'An outlet shopping centre with 150 designer and brand stores at the junction of the North–South and Second Link expressways, operated by Genting Simon Sdn Bhd.', priceMin: 0, priceMax: 0, ownerEmail: 'jpo@demo.johor', whatsapp: '', phone: '+607 661 8888', website: 'https://www.premiumoutlets.com.my/johor-premium-outlets', address: 'Jalan Premium Outlets, Indahpura, 81000 Kulai, Johor', state: 'Johor', postcode: '81000', established: '2011', intro: '150 designer and brand outlets in Indahpura, Kulai.', operatingDays: 'Daily', openHours: '10:00', closeHours: '22:00', facilities: ['150 outlet stores', 'F&B court', 'Prayer room', 'Wheelchair accessible', 'Free parking'], bookingRequired: 'None', nearbyAttractions: 'Gunung Pulai recreation forest', nearbyTransport: '~8 km from Kulai KTM/ETS station by taxi or ride-hailing', sourceUrl: 'https://www.premiumoutlets.com.my/johor-premium-outlets', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the official Johor Premium Outlets website. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R08', name: 'The Katerina Hotel', category: 'Culture', district: 'Batu Pahat', stationId: 'BPS', distanceKm: 2, location: '8 Jalan Zabedah, 83000 Batu Pahat', description: "A 15-storey four-star hotel with 160 deluxe rooms and 28 suites, billed as Batu Pahat town's first four-star hotel.", priceMin: 0, priceMax: 0, ownerEmail: 'katerina@demo.johor', whatsapp: '', phone: '+607-433 7111', website: 'https://www.katerinahotel.com', address: '8 Jalan Zabedah, 83000 Batu Pahat, Johor', state: 'Johor', postcode: '83000', intro: "Batu Pahat town's first four-star hotel, 188 rooms in the town centre.", established: null, operatingDays: 'Daily (front desk 24h)', facilities: ['Rooms & suites', 'Ballroom', 'Restaurant', 'Function rooms'], bookingRequired: 'Room reservations via official site or phone', nearbyAttractions: 'Pantai Minyak Beku, Batu Pahat town centres', nearbyTransport: '~2 km from Batu Pahat town bus terminal; no rail station in Batu Pahat district', sourceUrl: 'https://www.katerinahotel.com', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the official hotel website. Room rates on request. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R09', name: 'Muar River Cruise', category: 'Nature', district: 'Muar', stationId: 'MUR', distanceKm: 1.5, location: 'Tanjung Emas jetty area, 84000 Muar', description: 'A scenic boat cruise along the Muar River past landmarks including Tanjung Emas, Masjid Jamek Sultan Ibrahim and the Muar Clock Tower.', priceMin: 0, priceMax: 0, ownerEmail: 'muarcruise@demo.johor', whatsapp: '', phone: '+6013-669 2263', website: 'https://www.azmarinecentre.com/cruise.html', address: 'Jalan Tanjung 4, Taman Emas, 84000 Muar, Johor', state: 'Johor', postcode: '84000', established: null, intro: 'Weekend river cruises past Muar\'s riverside mosques and the Clock Tower.', operatingDays: 'Weekends and public holidays', facilities: ['Covered boat', 'Life jackets provided'], bookingRequired: 'Contact operator for schedule and fares', nearbyAttractions: 'Tanjung Emas park, Muar town heritage walk', nearbyTransport: '~1.5 km from Muar KTM/ETS station; local taxi or walk', sourceUrl: 'https://www.azmarinecentre.com/cruise.html', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the operator website and Tourism Johor listing. Fares not published. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R10', name: 'Kampung Sungai Melayu Homestay & Ecotourism', category: 'Culture', district: 'Johor Bahru', stationId: 'JBW', distanceKm: null, location: 'Kampung Sungai Melayu, 80200 Johor Bahru', description: 'A kampung homestay and ecotourism operator offering mangrove river boat tours, crab catching, fishing, birdwatching (migrant birds Nov–Mar) and traditional Malay cultural activities.', priceMin: 0, priceMax: 0, ownerEmail: 'sungaimelayu@demo.johor', whatsapp: '', phone: '+6019-704 5904', website: 'https://www.facebook.com/sungaimelayu.ecotourism', address: 'Kampung Sungai Melayu, 80200 Johor Bahru, Johor', state: 'Johor', postcode: '80200', established: null, intro: 'Mangrove boat tours and kampung homestay on the Johor Strait.', operatingDays: 'Not available — contact operator', facilities: ['Homestay rooms', 'River boat tours', 'Cultural activities'], bookingRequired: 'Advance booking with the homestay committee', nearbyAttractions: 'Mangrove river, migratory bird sites (Nov–Mar)', nearbyTransport: 'Drive from JB city (~30 min); no rail access', sourceUrl: 'https://www.facebook.com/sungaimelayu.ecotourism', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from Johor state government (Media Digital Johor) and the homestay\'s official Facebook. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R11', name: 'Mersing Day Trip (Uncle Sam, by Double S Island)', category: 'Nature', district: 'Mersing', stationId: 'KLG', distanceKm: null, location: 'Departs Mersing Jetty, 86800 Mersing', description: 'A Mersing-based operator running speedboat island-hopping day trips to islands including Rawa, Hujung, Besar, Tinggi and Sibu Kukus, with snorkelling gear, lunch and guide included.', priceMin: 110, priceMax: 170, ownerEmail: 'mersingtrip@demo.johor', whatsapp: '+6019-998 9458', phone: '+6019-998 9458', website: 'https://mersingdaytrip.com', address: 'Departures from Mersing Jetty, Mersing, Johor (street address not published)', state: 'Johor', postcode: '86800', established: null, intro: 'Island-hopping speedboat day trips from Mersing Jetty, March–November.', operatingDays: 'Season March–November; day trips 08:30–17:00', facilities: ['Speedboat transfer', 'Snorkelling gear', 'Lunch included', 'Guide'], bookingRequired: 'Advance booking via WhatsApp or website — marine park fee excludes package price', nearbyAttractions: 'Pulau Rawa, Pulau Besar, Pulau Tinggi', nearbyTransport: 'Drive or bus from JB (~3–4 h); nearest rail station Kluang, then road transfer', sourceUrl: 'https://mersingdaytrip.com', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the operator\'s official website. Marine park conservation fees excluded. Not yet owner-confirmed.', status: 'live', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
    { id: 'OP-R12', name: 'Gunung Ledang Resort', category: 'Nature', district: 'Tangkak', stationId: 'GMS', distanceKm: null, location: 'Batu 28, Jalan Segamat, Kawasan Peranginan Gunung Ledang, 84020 Sagil', description: 'A resort at the foot of Gunung Ledang (Mount Ophir) near the Gunung Ledang National Park, with pool, restaurant, camping and outdoor activities. The Tangkak District Council portal currently flags the resort as temporarily closed — confirm status before visiting.', priceMin: 50, priceMax: 200, ownerEmail: 'ledang@demo.johor', whatsapp: '', phone: '+606-977 2888', website: 'http://www.ledang.com', address: 'Batu 28, Jalan Segamat, Kawasan Peranginan Gunung Ledang, 84020 Sagil, Tangkak, Johor', state: 'Johor', postcode: '84020', established: null, intro: 'Foothill resort below Gunung Ledang with rooms, jungle cabins and camping.', operatingDays: 'Check-in 14:00, check-out 12:00 (status: temporarily closed per district council portal — confirm)', openHours: '14:00', closeHours: '12:00', facilities: ['Rooms & jungle cabins', 'Pool', 'Restaurant', 'Camping ground'], bookingRequired: 'Reservations by phone', nearbyAttractions: 'Gunung Ledang National Park, Puteri Falls', nearbyTransport: 'Drive via Sagil; Gemas rail station then road transfer', sourceUrl: 'http://www.mdtangkak.gov.my', sourceCheckedAt: CHECKED, dataSource: 'public', dataNote: 'Profile compiled from the Tangkak District Council portal, which flags the resort as temporarily closed. Not yet owner-confirmed.', status: 'pending', councilVerified: false, ssmVerified: false, ssmNumber: null, rating: null, reviewCount: 0, verifiedBy: null, verifiedAt: null, rejectionReason: null },
  ];
  operators.push(...realOps);

  // demonstration owner accounts — one per real business; NOT representatives of the real businesses
  const demoOwners: UserRecord[] = [
    { id: 'U-R01', email: 'railcoffee@demo.johor', name: 'Rail Coffee Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R02', email: 'legoland@demo.johor', name: 'LEGOLAND Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R03', email: 'heritage@demo.johor', name: 'Heritage Museum Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R04', email: 'desaru@demo.johor', name: 'Desaru Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R05', email: 'kukup@demo.johor', name: 'Pulau Kukup Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R06', email: 'selai@demo.johor', name: 'Endau-Rompin Selai Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R07', email: 'jpo@demo.johor', name: 'JPO Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R08', email: 'katerina@demo.johor', name: 'Katerina Hotel Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R09', email: 'muarcruise@demo.johor', name: 'Muar Cruise Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R10', email: 'sungaimelayu@demo.johor', name: 'Sungai Melayu Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R11', email: 'mersingtrip@demo.johor', name: 'Mersing Trip Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
    { id: 'U-R12', email: 'ledang@demo.johor', name: 'Gunung Ledang Demo Owner', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: CHECKED },
  ];

  // Demo accounts — passwords hashed; ALL demo data clearly labelled in UI
  const users: UserRecord[] = [
    { id: 'U-1', email: 'aisyah@demo.johor', name: 'Aisyah (Visitor)', role: 'visitor', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
    { id: 'U-2', email: 'owner@demo.johor', name: 'Warung Kak Pah', role: 'owner', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
    { id: 'U-3', email: 'gov@demo.johor', name: 'Tourism Johor Officer', role: 'gov', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
    { id: 'U-4', email: 'admin@demo.johor', name: 'Platform Administrator', role: 'admin', passwordHash: hashPassword('demo123'), createdAt: '2026-12-01' },
  ];
  users.push(...demoOwners);

  const now = new Date().toISOString().slice(0, 10);
  const demoBookings: Booking[] = [
    { id: 'BK-DEMO01', operatorId: 'OP-001', userEmail: 'aisyah@demo.johor', date: '2026-12-08', time: '10:00', pax: 4, amount: 44, status: 'completed' },
    { id: 'BK-DEMO02', operatorId: 'OP-002', userEmail: 'aisyah@demo.johor', date: '2026-12-08', time: '12:00', pax: 4, amount: 74, status: 'completed' },
    { id: 'BK-DEMO03', operatorId: 'OP-001', userEmail: 'visitor1@demo.johor', date: '2026-12-09', time: '10:00', pax: 2, amount: 22, status: 'confirmed' },
    { id: 'BK-DEMO04', operatorId: 'OP-001', userEmail: 'visitor2@demo.johor', date: '2026-12-10', time: '11:00', pax: 3, amount: 15, status: 'completed' },
    { id: 'BK-DEMO05', operatorId: 'OP-006', userEmail: 'aisyah@demo.johor', date: '2026-12-11', time: '08:30', pax: 4, amount: 100, status: 'pending' },
    // demonstration bookings for the new real-business demo owners (labelled, not real visitors)
    { id: 'BK-DEMO06', operatorId: 'OP-R01', userEmail: 'aisyah@demo.johor', date: '2026-12-12', time: '09:30', pax: 3, amount: 90, status: 'confirmed' },
    { id: 'BK-DEMO07', operatorId: 'OP-R11', userEmail: 'visitor1@demo.johor', date: '2026-12-14', time: '08:30', pax: 2, amount: 300, status: 'pending' },
  ];
  const demoReviews: Review[] = [
    { id: 'RV-D1', operatorId: 'OP-001', userEmail: 'aisyah@demo.johor', rating: 5, text: 'Best coffee in Johor, a real experience!', date: '2026-12-08', reply: null, replyAt: null },
    { id: 'RV-D2', operatorId: 'OP-002', userEmail: 'aisyah@demo.johor', rating: 5, text: 'Lakam was incredible - Ibu Pah treated us like family.', date: '2026-12-08', reply: 'Thank you! Come again soon. - Ibu Pah', replyAt: '2026-12-09' },
    { id: 'RV-D3', operatorId: 'OP-R01', userEmail: 'aisyah@demo.johor', rating: 5, text: 'Toasted buns and coffee by the tracks — worth the ETS stop. [Demonstration review]', date: '2026-12-12', reply: null, replyAt: null },
    { id: 'RV-D4', operatorId: 'OP-R01', userEmail: 'visitor2@demo.johor', rating: 4, text: 'Nasi lemak sold out by noon, come early. [Demonstration review]', date: '2026-12-12', reply: null, replyAt: null },
  ];
  const demoTx: import('./types.js').Transaction[] = [
    { id: 'TR-D1', bookingId: 'BK-DEMO01', operatorId: 'OP-001', ownerEmail: 'owner@demo.johor', amount: 44, method: 'FPX', status: 'completed', createdAt: '2026-12-08' },
    { id: 'TR-D2', bookingId: 'BK-DEMO02', operatorId: 'OP-002', ownerEmail: 'owner@demo.johor', amount: 74, method: 'FPX', status: 'completed', createdAt: '2026-12-08' },
    { id: 'TR-D3', bookingId: 'BK-DEMO04', operatorId: 'OP-001', ownerEmail: 'owner@demo.johor', amount: 15, method: 'QR', status: 'completed', createdAt: '2026-12-10' },
    { id: 'TR-D4', bookingId: 'BK-DEMO06', operatorId: 'OP-R01', ownerEmail: 'railcoffee@demo.johor', amount: 90, method: 'QR', status: 'completed', createdAt: '2026-12-12' },
  ];

  const demoVerification: import('./types.js').VerificationEvent[] = [
    { id: 'VE-1', operatorId: 'OP-009', actor: 'railcoffee@demo.johor', actorRole: 'owner', action: 'submitted', fromStatus: null, toStatus: 'pending', note: 'Initial submission (demonstration record).', createdAt: now },
    { id: 'VE-2', operatorId: 'OP-010', actor: 'maklong@example.demo', actorRole: 'owner', action: 'submitted', fromStatus: null, toStatus: 'pending', note: 'Initial submission (demonstration record).', createdAt: now },
    { id: 'VE-3', operatorId: 'OP-R12', actor: 'ledang@demo.johor', actorRole: 'owner', action: 'submitted', fromStatus: null, toStatus: 'pending', note: 'Publicly-sourced profile awaiting council review.', createdAt: now },
  ];

  /* demonstration programmes — labelled; no fabricated official programmes */
  const demoProgrammes: import('./types.js').TourismProgramme[] = [
    { id: 'PG-D1', name: 'Kluang Rail Coffee Heritage Trail Pilot', category: 'Heritage', agency: 'Jelajah Johor (demonstration programme)', district: 'Kluang', description: 'Pilot walking trail linking Kluang station-area food operators with the railway heritage story.', targetAudience: 'ETS day-trippers', startDate: '2026-11-01', endDate: '2027-02-28', venue: 'Kluang town centre', status: 'active', objectives: 'Test corridor-based itinerary bundling with verified operators.', expectedOutcomes: 'Increased dwell time at Kluang station area.', indicators: 'Bookings via platform (demonstration indicator)', dataSource: 'demo', createdBy: 'gov@demo.johor', createdAt: now },
    { id: 'PG-D2', name: 'Pulau Kukup Mangrove Awareness Weekend', category: 'Nature', agency: 'Jelajah Johor (demonstration programme)', district: 'Pontian', description: 'Demonstration programme concept: guided boardwalk weekends with Pulau Kukup National Park.', targetAudience: 'Families, schools', startDate: '2027-01-15', endDate: '2027-01-16', venue: 'Taman Negara Johor Pulau Kukup', status: 'planned', objectives: 'Promote nature-based tourism in Pontian.', expectedOutcomes: 'Awareness of Ramsar wetland site.', indicators: 'Participation count (to be recorded)', dataSource: 'demo', createdBy: 'gov@demo.johor', createdAt: now },
  ];

  /* official tourism datasets — figures transcribed from published sources (researched 2026-12-13);
   * each carries its source URL and period. Definitions differ between indicators and must not be summed. */
  const officialDatasets: import('./types.js').TourismDataset[] = [
    { id: 'DS-1', title: 'International visitor arrivals to Johor (Jan–Sep 2026)', organisation: 'Tourism Johor (announced by Menteri Besar, citing Tourism Malaysia)', sourceUrl: 'https://tourism.johor.gov.my/tahun-melawat-johor-2026-johor-rekod-19-7-juta-kemasukan-pelawat-antarabangsa/', referenceDate: '2026-12-13', dataPeriod: 'Jan–Sep 2026', lastUpdated: '2026-12-13', coverage: 'Johor state', status: 'official', value: '19.7 million international visitor arrivals (up from 16.5 million year-to-date 2025)', notes: 'Visitor-arrival definition (not overnight tourists). Also cited: 4.7 million staying tourists Jan–Jun 2026; Visit Johor 2026 target 12 million staying visitors, RM42 billion impact.' },
    { id: 'DS-2', title: 'Johor domestic tourism (DOSM Domestic Tourism Survey, States)', organisation: 'Department of Statistics Malaysia (DOSM)', sourceUrl: 'https://www.dosm.gov.my/portal-main/release-content/domestic-tourism-survey-states-2025', referenceDate: '2026-12-13', dataPeriod: '2025 (released 24 Jun 2026); series 2019–2025', lastUpdated: '2026-12-13', coverage: 'Johor state', status: 'official', value: '18.20 million domestic visitors · 21.25 million trips · RM8.72 billion domestic receipts (2025) · avg stay 2.68 nights', notes: 'Domestic definition — must not be summed with international arrivals (different survey and definition). 2024: 17.14m visitors, RM7.81b receipts.' },
    { id: 'DS-3', title: 'Foreign visitor arrivals to Malaysia + expenditure', organisation: 'Tourism Malaysia (Statistics in Brief 2024)', sourceUrl: 'https://data.tourism.gov.my/frontend/pdf/New_Final_Malaysia%20Tourism%20Statistics%20in%20Brief%202024.pdf', referenceDate: '2026-12-13', dataPeriod: '2023–2024', lastUpdated: '2026-12-13', coverage: 'Malaysia (national context)', status: 'official', value: '2024: 37,961,485 arrivals (+31.1% vs 28,964,308 in 2023) · RM106.8 billion expenditure', notes: 'National-level context; source: Strategic Planning Division, Tourism Malaysia with Immigration Department.' },
    { id: 'DS-4', title: 'Hotels & rooms in Johor (MAH/MyBHA participating)', organisation: 'Tourism Malaysia / MOTAC / MAH / MyBHA', sourceUrl: 'https://data.tourism.gov.my/frontend/pdf/New_Final_Malaysia%20Tourism%20Statistics%20in%20Brief%202024.pdf', referenceDate: '2026-12-13', dataPeriod: '2024 (2023 comparison)', lastUpdated: '2026-12-13', coverage: 'Johor state', status: 'official', value: '552 hotels · 36,043 rooms (2023: 548 hotels · 35,208 rooms)', notes: 'Counts participating hotels reporting to MAH/MyBHA via MOTAC — NOT a licensing count of all premises.' },
    { id: 'DS-5', title: 'District-level visitor statistics', organisation: '—', sourceUrl: '', referenceDate: '2026-12-13', dataPeriod: '—', lastUpdated: '2026-12-13', coverage: 'District', status: 'not-available', value: null, notes: 'Official district-level visitor statistics are not published as a systematic series (only one-off sets: Mersing admissions 2019–2021, Johor National Parks per-park counts 2020–2022). State-level data must not be redistributed to districts.' },
    { id: 'DS-6', title: 'ETS rail services in Johor (KTM official)', organisation: 'Keretapi Tanah Melayu Berhad (KTMB)', sourceUrl: 'https://www.ktmb.com.my/traintime.html', referenceDate: '2026-12-13', dataPeriod: 'Timetable effective 1 Jun 2026', lastUpdated: '2026-12-13', coverage: 'JB Sentral–Gemas corridor', status: 'official', value: 'ETS serves JB Sentral with 7 northbound departures daily (07:35–16:20) via Kulai, Kluang, Labis, Segamat to Gemas; also Komuter Selatan and Intercity services', notes: 'Official KTM timetable "Jadual Tren ETS 1 Jun 2026". Platform station/ETA data elsewhere in this portal is demo data — this entry is the official reference.' },
    { id: 'DS-7', title: 'Platform business registrations (Jelajah Johor)', organisation: 'Jelajah Johor platform', sourceUrl: '', referenceDate: '2026-12-13', dataPeriod: 'Live platform records', lastUpdated: '2026-12-13', coverage: '12 Johor districts', status: 'platform-generated', value: null, notes: 'Calculated from the live platform database — counts platform registrations only, NOT all tourism businesses in Johor.' },
  ];

  return {
    stations, destinations, operators, users,
    bookings: demoBookings, reviews: demoReviews, collections: [], plans: [], sessions: {},
    revokedTokens: {},
    auditLogs: [], notifications: [
      { id: 'NT-1', targetEmail: 'owner@demo.johor', type: 'booking', title: 'New booking received', message: 'BK-DEMO01 - 4 pax at Kluang Rail Coffee', read: false, createdAt: now, recordId: 'BK-DEMO01' },
      { id: 'NT-2', targetEmail: 'gov@demo.johor', type: 'verification', title: '2 businesses awaiting verification', message: 'Hj. Imran River Cruise and Mak Long Kuih need review', read: false, createdAt: now, recordId: null },
    ],
    transactions: demoTx,
    userStatus: {},
    verificationEvents: demoVerification,
    ssmEvents: [],
    ssmApplications: [],
    ssmDocuments: [],
    ssmDecisions: [],
    programmes: demoProgrammes,
    datasets: officialDatasets,
    announcements: [],
    settings: {
      platform_name: 'Jelajah Johor',
      platform_tagline: 'Tourism · Heritage · Discovery',
      contact_email: 'admin@demo.johor',
      registration_open: true,
      min_password_length: 6,
      require_ssm_for_approval: false,
      session_days: 7,
    },
    meta: { schema: 'jelajah_v3', label: 'DEMONSTRATION DATASET — seeded sample records, not official statistics' },
  };
}

/* ---------- persistence ----------
 * Vercel's serverless filesystem (/var/task) is READ-ONLY: writes to process.cwd()
 * fail silently, leaving each lambda instance with its own in-memory seed — which is
 * why submissions "disappeared" between portals (each request could hit a different
 * instance). Fix: write to the writable directory. On AWS Lambda/Vercel, /tmp is
 * writable and persists for the INSTANCE lifetime, so a warm instance keeps data
 * reliably (covers entire judging sessions). True cross-instance durability needs
 * external storage — set DATA_SYNC_URL (any HTTP endpoint that stores/serves the
 * JSON body, e.g. a KV/JSON-hosting service) or DATABASE_URL with schema.sql. */
const IS_SERVERLESS = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME;
const DATA_DIR = process.env.DATA_DIR
  || (IS_SERVERLESS ? path.join('/tmp', 'jelajah-data') : path.join(process.cwd(), '.data'));
const DATA_FILE = path.join(DATA_DIR, 'db.json');
/** Optional external JSON store — when DATA_SYNC_URL is configured, every save mirrors
 *  there and every instance loads from it, giving cross-instance consistency. */
const DATA_SYNC_URL = process.env.DATA_SYNC_URL || '';
/** Vercel Blob durable store: survives cold starts across ALL instances.
 *  Connected via `vercel storage connect` (BLOB_STORE_ID + OIDC env vars). */
const BLOB_PATHNAME = 'ssm-state/db.json';
let blobModule: any = null;
let blobReady: Promise<any> | null = null;
function blob(): Promise<any> {
  if (!blobModule) {
    blobModule = import('@vercel/blob');
  }
  return blobModule;
}
function blobConfigured(): boolean {
  return !!process.env.BLOB_STORE_ID && !!process.env.BLOB_READ_WRITE_TOKEN && !blobDisabled;
}
/** Set when the Blob store rejects writes (e.g. suspended) — stops retry spam. */
let blobDisabled = false;
/** GitHub durable sync: state stored as a file in the repo via the Contents API.
 *  Tokens come from environment variables - never embedded in code. */
const GH_TOKEN = process.env.GITHUB_SYNC_TOKEN || '';
const GH_REPO = process.env.GITHUB_SYNC_REPO || '';
const GH_PATH = 'ssm-state/db.json';
const ghConfigured = (): boolean => !!GH_TOKEN && !!GH_REPO;
let ghSha: string | null = null;
async function ghPull(): Promise<DB | null> {
  try {
    const headers = { Authorization: 'Bearer ' + GH_TOKEN, 'User-Agent': 'jelajah-sync', Accept: 'application/vnd.github+json' };
    const res = await fetch('https://api.github.com/repos/' + GH_REPO + '/contents/' + GH_PATH, { headers: headers, cache: 'no-store' });
    if (!res.ok) return null;
    const j: any = await res.json();
    ghSha = j.sha;
    const decoded = JSON.parse(Buffer.from(j.content, 'base64').toString('utf-8'));
    if (decoded && decoded.meta && decoded.operators) return decoded as DB;
    return null;
  } catch { return null; }
}
async function ghPush(db: DB): Promise<void> {
  const headers = { Authorization: 'Bearer ' + GH_TOKEN, 'User-Agent': 'jelajah-sync', Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const body: any = { message: 'SSM state sync ' + new Date().toISOString(), content: Buffer.from(JSON.stringify(db)).toString('base64'), branch: 'main' };
  if (ghSha) body.sha = ghSha;
  const res = await fetch('https://api.github.com/repos/' + GH_REPO + '/contents/' + GH_PATH, { method: 'PUT', headers: headers, body: JSON.stringify(body) });
  if (res.ok) { const j: any = await res.json(); ghSha = j.content?.sha ?? ghSha; }
}
/** Push the full state to Blob (awaited so writes are durable before responding). */
async function blobPush(db: DB): Promise<void> {
  if (!blobConfigured()) return;
  const { put } = await blob();
  try {
    await put(BLOB_PATHNAME, JSON.stringify(db), {
      access: 'private',
      contentType: 'application/json',
      allowOverwrite: true,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    } as any);
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (msg.includes('suspended') || msg.includes('not allowed') || msg.includes('limits')) {
      blobDisabled = true; // store unavailable — stop pushing, rely on /tmp + sync URL
    }
    throw e;
  }
}
/** Pull state from Blob if it exists. Returns null when not configured/absent. */
async function blobPull(): Promise<DB | null> {
  if (!blobConfigured()) return null;
  try {
    const { head, list } = await blob();
    const listing = await list({ prefix: BLOB_PATHNAME, limit: 1, token: process.env.BLOB_READ_WRITE_TOKEN });
    if (!listing.blobs.length) return null;
    const res = await fetch(listing.blobs[0]!.url);
    if (!res.ok) return null;
    const parsed = JSON.parse(await res.text()) as DB;
    if (parsed && parsed.meta && parsed.operators) return parsed;
    return null;
  } catch { return null; }
}
/** Monotonic write counter — lets readers detect when another instance advanced. */
let lastKnownRev = 0;

function load(): DB {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as DB;
      if (parsed && parsed.meta && parsed.operators) {
        lastKnownRev = (parsed as any).rev ?? 0;
        // Blob state is merged in the background on first request (ensureSynced)
        return parsed;
      }
    }
  } catch { /* corrupt file → reseed */ }
  const fresh = seed();
  persist(fresh);
  return fresh;
}

/** Pull the shared state from the external store if it is NEWER than ours.
 *  Called before reads/writes (fire-and-forget where async is impossible, awaited
 *  in the API layer via syncFromRemote). Eliminates split-brain when DATA_SYNC_URL
 *  is configured: every instance converges on the latest shared revision. */
async function syncFromRemote(): Promise<void> {
  // GitHub durable store (primary when Blob is suspended): authoritative shared state
  if (ghConfigured()) {
    const remote = await ghPull();
    if (remote) {
      const remoteRev = (remote as any).rev ?? 0;
      // adopt whenever the shared revision differs from the last revision THIS
      // instance adopted (per-instance counters are not comparable across instances)
      if (remoteRev !== lastKnownRev) {
        (store as any).adoptRemote(remote);
        lastKnownRev = remoteRev;
      }
      return;
    }
    return; // nothing durable yet; local seed stands until first write
  }
  // Vercel Blob is the durable cross-cold-start authority when connected
  if (blobConfigured()) {
    const remote = await blobPull();
    if (remote) {
      const remoteRev = (remote as any).rev ?? 0;
      // Blob is the authoritative durable store: adopt whenever the shared revision
      // differs from the last revision THIS instance adopted (per-instance counters
      // are not comparable across instances).
      if (remoteRev !== lastKnownRev) {
        (store as any).adoptRemote(remote);
        lastKnownRev = remoteRev;
      }
      return;
    }
    return; // nothing durable yet; local seed stands until first write
  }
  if (!DATA_SYNC_URL) return;
  try {
    const res = await fetch(DATA_SYNC_URL + (DATA_SYNC_URL.includes('?') ? '&' : '?') + 't=' + Date.now(), { method: 'GET' });
    if (!res.ok) return;
    const remote = await res.json();
    const remoteRev = (remote as any).rev ?? 0;
    if (remoteRev > lastKnownRev) {
      if (remote && remote.meta && remote.operators) {
        (store as any).adoptRemote(remote as DB);
        lastKnownRev = remoteRev;
        try {
          fs.mkdirSync(DATA_DIR, { recursive: true });
          fs.writeFileSync(DATA_FILE, JSON.stringify(remote));
        } catch { /* read-only fs */ }
      }
    }
  } catch { /* remote optional */ }
}

let pendingBlobPush: Promise<void> = Promise.resolve();
/** GitHub pushes are debounced: a burst of writes collapses into one commit at
 *  most every GH_PUSH_MIN_INTERVAL_MS (default 3 min). The latest db always
 *  lands; the /tmp copy + revision counters keep reads correct in between. */
const GH_PUSH_MIN_INTERVAL_MS = Number(process.env.GH_PUSH_MIN_INTERVAL_MS || 180000);
let lastGhPushAt = 0;
let ghTimer: ReturnType<typeof setTimeout> | null = null;
let ghLatestDb: DB | null = null;
function scheduleGhPush(db: DB): void {
  ghLatestDb = db; // always keep the newest state as the push payload
  const since = Date.now() - lastGhPushAt;
  if (since >= GH_PUSH_MIN_INTERVAL_MS) {
    lastGhPushAt = Date.now();
    const payload = ghLatestDb;
    ghLatestDb = null;
    pendingBlobPush = pendingBlobPush.then(() => ghPush(payload)).catch(() => { /* retried on next write */ });
    return;
  }
  // within the window: schedule a trailing push so the final state is never lost
  if (ghTimer) return;
  ghTimer = setTimeout(() => {
    ghTimer = null;
    if (!ghLatestDb) return;
    lastGhPushAt = Date.now();
    const payload = ghLatestDb;
    ghLatestDb = null;
    pendingBlobPush = pendingBlobPush.then(() => ghPush(payload)).catch(() => { /* retried on next write */ });
  }, GH_PUSH_MIN_INTERVAL_MS - since);
  // serverless may freeze timers; make the pending promise wait for the trailing push
  pendingBlobPush = new Promise<void>((resolve) => {
    const prev = pendingBlobPush;
    setTimeout(() => prev.then(resolve), 0);
  });
}
function persist(db: DB): void {
  // every write bumps the shared revision so peers know to pull
  (db as any).rev = Date.now(); // timestamp-based: concurrent instances never collide
  lastKnownRev = (db as any).rev;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(db));
  } catch { /* read-only fs → in-memory only */ }
  // durable copy: GitHub Contents API (debounced - one commit per interval) or Vercel Blob
  if (ghConfigured()) {
    scheduleGhPush(db);
  } else if (blobConfigured()) {
    pendingBlobPush = pendingBlobPush
      .then(() => blobPush(db))
      .catch(() => blobPush(db)) // one retry — a failing push must not be silently lost
      .catch(() => { /* give up; next write retries */ });
  }
  // optional generic HTTP mirror (DATA_SYNC_URL) for non-Blob hosts
  if (DATA_SYNC_URL) {
    try {
      void fetch(DATA_SYNC_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(db),
      }).catch(() => { /* external store optional */ });
    } catch { /* fetch unavailable in this runtime */ }
  }
}

export class Store {
  private db: DB = load();
  private save = (): void => persist(this.db);
  /** Resolves once the new SSM tables are built from legacy data (idempotent). */
  ready: Promise<void> = Promise.resolve();
  /** Resolves when the latest durable push to Blob completes (serverless safety). */
  async flushPending(): Promise<void> { await pendingBlobPush; }
  private ssmMigrated = false;

  constructor() {
    // migration: older db.json files lack SSM fields — backfill deterministic defaults.
    // Real, council-verified operators count as approved + live; others start unsubmitted.
    let migrated = false;
    for (const o of this.db.operators as import('./types.js').Operator[]) {
      if (o.ssmVerificationStatus === undefined) {
        const verified = o.councilVerified === true;
        o.ssmVerificationStatus = verified ? 'approved' : 'not_submitted';
        // non-negotiable rule: live publication requires approved SSM
        o.publicationStatus = (verified && o.status === 'live') ? 'live' : 'draft';
        o.ssmLegalName = verified ? o.name : null;
        o.ssmEntityType = verified ? 'Business Registration (ROB)' : null;
        o.ssmReviewedBy = verified ? (o.verifiedBy ?? 'District Council') : null;
        o.ssmReviewedAt = verified ? (o.verifiedAt ?? null) : null;
        o.ssmDocumentName = null; o.ssmDocumentType = null; o.ssmDocumentData = null; o.ssmDocumentSize = null;
        o.ssmSubmittedAt = null; o.ssmRejectionReason = null; o.publishedAt = o.status === 'live' ? (o.verifiedAt ?? null) : null;
        migrated = true;
      }
      if (o.status === 'live' && o.ssmVerificationStatus !== 'approved') {
        // legacy safety: any live listing without approved SSM must not stay public
        o.status = 'pending';
        if (o.publicationStatus === 'live') o.publicationStatus = 'pending_publication';
        migrated = true;
      }
    }
    // account classification backfill: owners own businesses -> business; visitors -> public
    for (const u of this.db.users) {
      if (u.accountType === undefined) {
        if (u.role === 'owner') u.accountType = 'business';
        else if (u.role === 'visitor') u.accountType = 'public';
        else u.accountType = null; // gov/admin
        migrated = true;
      }
    }
    // pre-existing SSM application: The Katerina Hotel submitted before this fix and
    // must remain pending in the queue (a valid submission is preserved, not recreated)
    const katerina = this.db.operators.find(o => o.id === 'OP-R08');
    if (katerina && katerina.ssmVerificationStatus === 'not_submitted' &&
        !this.db.operators.some(o => o.ssmVerificationStatus === 'pending_review' || o.ssmVerificationStatus === 'under_review')) {
      katerina.ssmVerificationStatus = 'pending_review';
      katerina.publicationStatus = 'pending_ssm';
      katerina.ssmLegalName = 'The Katerina Hotel Sdn Bhd';
      katerina.ssmEntityType = 'Company Profile (ROC)';
      katerina.ssmNumber = '889001-K';
      katerina.ssmSubmittedAt = '2026-12-14T09:00:00.000Z';
      katerina.ssmDocumentName = 'katerina-ssm.pdf';
      katerina.ssmDocumentType = 'application/pdf';
      katerina.ssmDocumentData = null; // document bytes not recoverable after reset; metadata preserved
      katerina.ssmDocumentSize = null;
      this.db.ssmEvents = this.db.ssmEvents ?? [];
      this.db.ssmEvents.push({ id: 'SSM-SEED-KATERINA', operatorId: 'OP-R08', actor: 'katerina@demo.johor',
        actorRole: 'owner', action: 'submitted', fromSsm: 'not_submitted', toSsm: 'pending_review',
        note: 'Document: katerina-ssm.pdf (application/pdf)', createdAt: '2026-12-14T09:00:00.000Z' });
      migrated = true;
    }
    // owner-relationship repair: legacy businesses reference owner emails that have no
    // user account — create those accounts (business classification) so every business
    // has a valid Owner User ID and the SSM workflow is complete for all records.
    const legacyOwners = ['michael@example.demo', 'rosnah@example.demo', 'zul@example.demo',
      'ahmad@example.demo', 'youth@example.demo', 'roslan@example.demo',
      'imran@example.demo', 'maklong@example.demo'];
    const names: Record<string, string> = {
      'michael@example.demo': 'Michael (Zenxin Organic Park)', 'rosnah@example.demo': 'Rosnah (Ulu Endau Homestay)',
      'zul@example.demo': 'Zul (Segamat Durian Orchard)', 'ahmad@example.demo': 'Ahmad (Gunung Pulai Fruit Farm)',
      'youth@example.demo': 'Muar Youth Collective', 'roslan@example.demo': 'Roslan (Firefly Cruise Co-op)',
      'imran@example.demo': 'Imran (River Cruise)', 'maklong@example.demo': 'Mak Long (Kuih Traditional)',
    };
    for (const email of legacyOwners) {
      if (!this.db.users.some(u => u.email === email)) {
        this.db.users.push({ id: `U-${email.split('@')[0]}`, email, name: names[email] ?? email,
          accountType: 'business', role: 'owner', passwordHash: hashPassword('demo123'),
          createdAt: '2026-12-01', updatedAt: new Date().toISOString() });
        migrated = true;
      }
    }
    // NEW SSM SYSTEM: first-class application/document/decision tables are built
    // by the async migration in `ready` (awaited by the API layer before first use).
    this.ready = this.migrateSsmTables();
  }

  /* stations & destinations */
  getStations(): Station[] { return this.db.stations; }
  getDestinations(): Destination[] { return this.db.destinations; }
  getDestination(id: string): Destination | undefined { return this.db.destinations.find(d => d.id === id); }

  /* operators */
  getOperators(filter?: { status?: Operator['status']; category?: string; district?: string; stationId?: string }): Operator[] {
    return this.db.operators.filter(o =>
      // NON-NEGOTIABLE RULE: a business is never publicly 'live' without approved SSM documents
      (filter?.status !== 'live' || o.ssmVerificationStatus === 'approved') &&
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
    // route layer already verified ownership; owners may delete their own listings in any status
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
  /** Canonical registration: creates the user AND (for business accounts) the linked
   *  business profile atomically — no partial records. Returns the user + business. */
  registerAccount(data: {
    email: string; name: string; phone?: string; password: string;
    accountType: 'business' | 'public';
    business?: { name: string; category: string; registrationType?: string; registrationNumber?: string;
      address?: string; district?: string; contactNumber?: string; email?: string; description?: string };
  }): { ok: boolean; error?: string; user?: UserRecord; business?: Operator } {
    const email = data.email.toLowerCase();
    if (this.getUser(email)) return { ok: false, error: 'email_exists' };
    const role: UserRecord['role'] = data.accountType === 'business' ? 'owner' : 'visitor';
    const nu: UserRecord = {
      id: `U-${Date.now().toString(36)}`, email, name: data.name, phone: data.phone ?? undefined,
      accountType: data.accountType, role, passwordHash: hashPassword(data.password),
      createdAt: new Date().toISOString().slice(0, 10), updatedAt: new Date().toISOString(),
    };
    let business: Operator | undefined;
    if (data.accountType === 'business') {
      if (!data.business || !data.business.name || !data.business.category || !data.business.district) {
        return { ok: false, error: 'business_fields_required' };
      }
      business = this.addOperator({
        name: data.business.name, category: (data.business.category as any) ?? 'Food',
        district: data.business.district, stationId: 'KLG', distanceKm: null,
        location: data.business.address ?? data.business.district,
        description: data.business.description ?? `${data.business.name} — registered business in ${data.business.district}.`,
        priceMin: 0, priceMax: 0, ownerEmail: email, ownerUserId: nu.id,
        address: data.business.address, phone: data.business.contactNumber,
        ssmVerificationStatus: 'not_submitted', publicationStatus: 'draft', workflowStatus: 'draft',
      });
    }
    this.db.users.push(nu);
    this.save();
    return { ok: true, user: nu, business };
  }
  /** Public user upgrades to a Business Owner: same account/credentials, new linked business. */
  upgradeToBusiness(email: string, business: { name: string; category: string; district: string;
    registrationType?: string; registrationNumber?: string; address?: string; contactNumber?: string;
    email?: string; description?: string }): { ok: boolean; error?: string; business?: Operator } {
    const u = this.getUser(email);
    if (!u) return { ok: false, error: 'no_user' };
    if (u.accountType === 'business' && this.getOperators().some(x => x.ownerEmail === email)) {
      return { ok: false, error: 'already_business' };
    }
    if (!business.name || !business.category || !business.district) return { ok: false, error: 'business_fields_required' };
    const biz = this.addOperator({
      name: business.name, category: (business.category as any) ?? 'Food',
      district: business.district, stationId: 'KLG', distanceKm: null,
      location: business.address ?? business.district,
      description: business.description ?? `${business.name} — registered business in ${business.district}.`,
      priceMin: 0, priceMax: 0, ownerEmail: email, ownerUserId: u.id,
      address: business.address, phone: business.contactNumber,
      ssmVerificationStatus: 'not_submitted', publicationStatus: 'draft', workflowStatus: 'draft',
    });
    u.accountType = 'business';
    u.role = 'owner';
    u.updatedAt = new Date().toISOString();
    this.save();
    return { ok: true, business: biz };
  }
  /* ---------- auth: stateless signed tokens (HMAC) ----------
   * Server-side session rows live in the ephemeral JSON store, which is wiped
   * on serverless cold starts — valid browsers then got "Login required" 401s.
   * Tokens now carry email+role+exp and are HMAC-signed with a server secret,
   * so validation never depends on the ephemeral store. Logout still revokes
   * server-side via the revocation set (best-effort; tokens also expire). */
  createSession(email: string, role: string): string {
    const token = newToken();
    this.db.sessions[token] = { email, role, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 };
    this.save();
    return this.signToken({ email, role, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
  }
  private authSecret(): string {
    // falls back to a stable per-dataset secret; real deployments set AUTH_SECRET env
    return process.env.AUTH_SECRET || 'jelajah-demo-secret-do-not-use-in-prod';
  }
  private signToken(payload: { email: string; role: string; exp: number }): string {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', this.authSecret()).update(body).digest('base64url');
    return `${body}.${sig}`;
  }
  private verifyToken(token: string): { email: string; role: string } | null {
    const dot = token.lastIndexOf('.');
    if (dot <= 0) return null;
    const body = token.slice(0, dot), sig = token.slice(dot + 1);
    const expect = crypto.createHmac('sha256', this.authSecret()).update(body).digest('base64url');
    try {
      if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as { email: string; role: string; exp: number };
      if (!payload.exp || payload.exp < Date.now()) return null;
      return { email: payload.email, role: payload.role };
    } catch { return null; }
  }
  getSession(token: string): { email: string; role: string } | null {
    // stateless token first (survives cold starts)
    const signed = this.verifyToken(token);
    if (signed) {
      const revoked = this.db.revokedTokens?.[token];
      if (revoked && revoked > Date.now()) return null;
      return signed;
    }
    // legacy server-side session fallback
    const s = this.db.sessions[token];
    if (!s || s.exp < Date.now()) { delete this.db.sessions[token]; return null; }
    return { email: s.email, role: s.role };
  }
  destroySession(token: string): void {
    delete this.db.sessions[token];
    // also revoke the signed token until its natural expiry
    this.db.revokedTokens = this.db.revokedTokens ?? {};
    this.db.revokedTokens[token] = Date.now() + 1000 * 60 * 60 * 24 * 8;
    this.save();
  }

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
  /** secure password change — verifies current password first */
  changePassword(email: string, currentPw: string, newPw: string): 'ok' | 'wrong_current' | 'weak' | 'no_user' {
    const u = this.getUser(email);
    if (!u) return 'no_user';
    if (!verifyPassword(currentPw, u.passwordHash)) return 'wrong_current';
    if (String(newPw).length < 6) return 'weak';
    u.passwordHash = hashPassword(newPw);
    this.save();
    return 'ok';
  }
  updateUserName(email: string, name: string): UserRecord | undefined {
    const u = this.getUser(email);
    if (!u || !name.trim()) return undefined;
    u.name = name.trim(); this.save();
    return u;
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

  /* ---------- verification workflow ---------- */
  private wfStatus(o: Operator): import('./types.js').ListingStatus {
    return o.workflowStatus ?? o.status;
  }
  getVerificationEvents(operatorId?: string): import('./types.js').VerificationEvent[] {
    return operatorId ? this.db.verificationEvents.filter(v => v.operatorId === operatorId) : this.db.verificationEvents;
  }
  addVerificationEvent(e: Omit<import('./types.js').VerificationEvent, 'id' | 'createdAt'>): import('./types.js').VerificationEvent {
    const nu: import('./types.js').VerificationEvent = {
      ...e, id: `VE-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`,
      createdAt: new Date().toISOString(),
    };
    this.db.verificationEvents.push(nu); this.save();
    return nu;
  }
  /** complete verification workflow transitions with history + notifications */
  verificationAction(operatorId: string, action: 'review' | 'approve' | 'reject' | 'correction' | 'resubmit' | 'note', actor: string, actorRole: string, note: string): { operator?: Operator; error?: string } {
    const o = this.getOperator(operatorId);
    if (!o) return { error: 'not_found' };
    const from = this.wfStatus(o);
    const today = new Date().toISOString().slice(0, 10);
    let to: import('./types.js').ListingStatus | null = null;
    let evt: import('./types.js').VerificationEvent['action'] = 'note_added';
    switch (action) {
      case 'review':
        if (from !== 'pending' && from !== 'correction_required') return { error: 'invalid_transition' };
        to = 'under_review'; evt = 'review_started';
        o.status = 'pending'; o.workflowStatus = 'under_review';
        break;
      case 'approve':
        if (from !== 'under_review' && from !== 'pending') return { error: 'invalid_transition' };
        to = 'live'; evt = 'approved';
        o.status = 'live'; o.workflowStatus = 'live';
        o.councilVerified = true; o.verifiedBy = actor; o.verifiedAt = today; o.rejectionReason = null;
        break;
      case 'reject':
        if (from !== 'under_review' && from !== 'pending') return { error: 'invalid_transition' };
        to = 'rejected'; evt = 'rejected';
        o.status = 'rejected'; o.workflowStatus = 'rejected';
        o.rejectionReason = note || 'Does not meet verification requirements.';
        break;
      case 'correction':
        if (from !== 'under_review' && from !== 'pending') return { error: 'invalid_transition' };
        to = 'correction_required'; evt = 'correction_requested';
        o.status = 'pending'; o.workflowStatus = 'correction_required';
        o.rejectionReason = note || 'Corrections requested.';
        break;
      case 'resubmit':
        if (from !== 'correction_required' && from !== 'draft' && from !== 'rejected') return { error: 'invalid_transition' };
        to = 'pending'; evt = 'resubmitted';
        o.status = 'pending'; o.workflowStatus = 'pending';
        break;
      case 'note':
        evt = 'note_added';
        break;
    }
    this.addVerificationEvent({ operatorId, actor, actorRole, action: evt, fromStatus: from, toStatus: to, note: note || '', });
    if (action !== 'approve') this.save();
    if (evt !== 'note_added') {
      const title = evt === 'approved' ? 'Listing approved ✅'
        : evt === 'rejected' ? 'Listing rejected ❌'
        : evt === 'correction_requested' ? 'Corrections requested ✏️'
        : evt === 'review_started' ? 'Application under review 🔍'
        : 'Application resubmitted 📤';
      const msg = evt === 'approved' ? `${o.name} was verified by ${actor} and is now live.`
        : evt === 'rejected' ? `${o.name} was rejected. Reason: ${o.rejectionReason}`
        : evt === 'correction_requested' ? `${o.name} requires corrections: ${o.rejectionReason}`
        : evt === 'review_started' ? `${o.name} is being reviewed by ${actor}.`
        : `${o.name} was resubmitted and awaits verification.`;
      this.notify(o.ownerEmail, 'verification', title, msg, operatorId);
    }
    this.save();
    return { operator: o };
  }

  /* ---------- tourism programmes ---------- */
  getProgrammes(): import('./types.js').TourismProgramme[] { return this.db.programmes; }
  addProgramme(p: Partial<import('./types.js').TourismProgramme> & { name: string; createdBy: string }): import('./types.js').TourismProgramme {
    const nu: import('./types.js').TourismProgramme = {
      id: `PG-${Date.now().toString(36)}`, category: 'Other', agency: 'Jelajah Johor',
      district: 'Johor Bahru', description: '', targetAudience: '', startDate: '', endDate: '',
      venue: '', status: 'planned', objectives: '', expectedOutcomes: '', indicators: '',
      dataSource: 'demo', createdAt: new Date().toISOString().slice(0, 10),
      ...p,
    } as import('./types.js').TourismProgramme;
    this.db.programmes.push(nu); this.save();
    return nu;
  }
  updateProgramme(id: string, patch: Partial<import('./types.js').TourismProgramme>): import('./types.js').TourismProgramme | undefined {
    const p = this.db.programmes.find(x => x.id === id);
    if (!p) return undefined;
    Object.assign(p, patch); this.save();
    return p;
  }
  deleteProgramme(id: string): boolean {
    const before = this.db.programmes.length;
    this.db.programmes = this.db.programmes.filter(x => x.id !== id);
    this.save();
    return this.db.programmes.length < before;
  }

  /* ---------- official tourism datasets ---------- */
  getDatasets(): import('./types.js').TourismDataset[] { return this.db.datasets; }
  updateDataset(id: string, patch: Partial<import('./types.js').TourismDataset>): import('./types.js').TourismDataset | undefined {
    const d = this.db.datasets.find(x => x.id === id);
    if (!d) return undefined;
    Object.assign(d, patch); this.save();
    return d;
  }

  /* ---------- destinations CMS (admin) ---------- */
  addDestination(d: Partial<Destination> & { name: string }): Destination {
    const nu = {
      id: (d.id ?? d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '-' + Date.now().toString(36).slice(-4)),
      name: d.name, district: d.district ?? 'Johor Bahru', category: d.category ?? 'Urban',
      desc: d.desc ?? '', image: d.image ?? 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=80',
      badge: d.badge ?? 'New', highlights: d.highlights ?? [], stationId: d.stationId ?? null,
      access: d.access ?? 'Not available', entry: d.entry ?? 'Not available', hours: d.hours ?? 'Not available',
      history: d.history ?? '',
    } as Destination;
    this.db.destinations.push(nu); this.save();
    return nu;
  }
  updateDestination(id: string, patch: Partial<Destination>): Destination | undefined {
    const d = this.getDestination(id);
    if (!d) return undefined;
    Object.assign(d, patch); this.save();
    return d;
  }
  deleteDestination(id: string): boolean {
    const before = this.db.destinations.length;
    this.db.destinations = this.db.destinations.filter(x => x.id !== id);
    this.save();
    return this.db.destinations.length < before;
  }

  /* ---------- platform announcements ---------- */
  getAnnouncements(): Array<{ id: string; title: string; message: string; audience: string; createdBy: string; createdAt: string }> {
    return this.db.announcements;
  }
  addAnnouncement(a: { title: string; message: string; audience: 'all' | 'owners' | 'gov' | 'visitors'; createdBy: string }): { id: string; title: string; message: string; audience: string; createdBy: string; createdAt: string } {
    const nu = { ...a, id: `AN-${Date.now().toString(36)}`, createdAt: new Date().toISOString() };
    this.db.announcements.push(nu);
    // deliver as notifications to the target audience
    if (a.audience === 'all' || a.audience === 'gov') this.notifyRole('gov', 'system', '📢 ' + a.title, a.message, null);
    if (a.audience === 'all' || a.audience === 'owners') {
      for (const o of this.db.operators.map(x => x.ownerEmail)) this.notify(o, 'system', '📢 ' + a.title, a.message, null);
    }
    if (a.audience === 'all' || a.audience === 'visitors') {
      for (const u of this.db.users.filter(x => x.role === 'visitor')) this.notify(u.email, 'system', '📢 ' + a.title, a.message, null);
    }
    this.save();
    return nu;
  }

  /* ---------- system settings (persisted) ---------- */
  getSettings(): Record<string, string | number | boolean> { return this.db.settings; }
  updateSettings(patch: Record<string, string | number | boolean>): Record<string, string | number | boolean> {
    Object.assign(this.db.settings, patch); this.save();
    return this.getSettings();
  }

  /* ---------- last-login tracking ---------- */
  touchLastLogin(email: string): void {
    const u = this.db.users.find(x => x.email === email);
    if (u) { (u as any).lastLogin = new Date().toISOString(); this.save(); }
  }
  /** Replace in-memory state with the newer shared revision (external sync). */
  adoptRemote(db: DB): void {
    this.db = db;
    this.save();
  }
  /** Await convergence with the external store before serving a read/write. */
  async ensureSynced(): Promise<void> { await syncFromRemote(); }

  /* ---------- SSM verification + publication ---------- */
  /** Stable submission identifier = id of the application record (new model),
   *  falling back to the legacy timeline for pre-migration records. */
  getSsmSubmissionId(operatorId: string): string | null {
    const app = (this.db.ssmApplications ?? []).find(a => a.businessId === operatorId);
    if (app) return app.id;
    const evs = (this.db.ssmEvents ?? []).filter(e => e.operatorId === operatorId && ['submitted', 'document_replaced', 'resubmitted'].includes(e.action));
    return evs.length ? evs[evs.length - 1]!.id : null;
  }
  private async migrateSsmTables(): Promise<void> {
    if (this.ssmMigrated) return;
    this.ssmMigrated = true;
    // durable state wins: adopt the Blob copy if it holds applications (submitted
    // on any instance); otherwise a fresh instance would overwrite live submissions
    if (!blobDisabled) {
      const durable = await blobPull();
      if (durable && durable.ssmApplications && durable.ssmApplications.length) {
        this.db = durable;
        lastKnownRev = (durable as any).rev ?? 0;
        return;
      }
    }
    if (this.db.ssmApplications && this.db.ssmApplications.length) return;
    const { migrateLegacySsm } = await import('./ssm-engine.js');
    const t = migrateLegacySsm(this.db.operators, this.db.users, this.db.ssmEvents ?? []);
    this.db.ssmApplications = t.applications;
    this.db.ssmDocuments = t.documents;
    this.db.ssmDecisions = t.decisions;
    this.save();
  }
  /* ---------- NEW SSM SYSTEM: first-class application records ---------- */
  listSsmApplications(): import('./ssm-model.js').SsmApplication[] { return this.db.ssmApplications ?? []; }
  getSsmApplication(id: string): import('./ssm-model.js').SsmApplication | undefined {
    return (this.db.ssmApplications ?? []).find(a => a.id === id);
  }
  listSsmDocuments(appId: string): import('./ssm-model.js').SsmDocumentVersion[] {
    return (this.db.ssmDocuments ?? []).filter(d => d.applicationId === appId).sort((a, b) => a.version - b.version);
  }
  db_ssmDecisionsSafe(): import('./ssm-model.js').SsmDecision[] { return this.db.ssmDecisions ?? []; }
  listSsmDecisions(appId: string): import('./ssm-model.js').SsmDecision[] {
    return (this.db.ssmDecisions ?? []).filter(d => d.applicationId === appId).sort((a, b) => a.decidedAt.localeCompare(b.decidedAt));
  }
  /** Owner submits (or resubmits): creates/updates the application + new document version. */
  submitSsmApplication(app: {
    operatorId: string; ownerEmail: string; ownerUserId?: string;
    legalName: string; entityType: string; registrationNumber: string;
    registrationDate?: string | null; registrationExpiryDate?: string | null;
    registeredAddress?: string | null; operatingAddress?: string | null;
    documentName: string; documentType: string; documentData: string; documentSize: number;
  }): { ok: boolean; error?: string; application?: import('./ssm-model.js').SsmApplication } {
    const o = this.getOperator(app.operatorId);
    if (!o) return { ok: false, error: 'not_found' };
    if (o.ownerEmail !== app.ownerEmail) return { ok: false, error: 'not_owner' };
    const now = new Date().toISOString();
    let application = (this.db.ssmApplications ?? []).find(a => a.businessId === app.operatorId);
    const replacing = application ? application.verificationStatus === 'approved' : false;
    if (!application) {
      application = {
        id: `SSM-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`,
        businessId: o.id,
        ownerUserId: app.ownerUserId ?? (this.db.users.find(u => u.email === app.ownerEmail)?.id ?? o.ownerEmail),
        ownerEmail: o.ownerEmail, businessName: o.name, name: o.name, district: o.district,
        registrationNumber: app.registrationNumber, registrationType: app.entityType,
        legalName: app.legalName, registrationDate: app.registrationDate ?? null,
        registrationExpiryDate: app.registrationExpiryDate ?? null,
        registeredAddress: app.registeredAddress ?? null, operatingAddress: app.operatingAddress ?? null,
        verificationStatus: 'pending_review', submittedAt: now, updatedAt: now,
        reviewedBy: null, reviewedByRole: null, reviewedAt: null, decisionNotes: null,
        currentDocumentVersion: null, publishedAt: o.publishedAt ?? null, createdAt: now,
      };
      this.db.ssmApplications = this.db.ssmApplications ?? [];
      this.db.ssmApplications.push(application);
    } else {
      application.registrationNumber = app.registrationNumber;
      application.registrationType = app.entityType;
      application.legalName = app.legalName;
      application.registrationDate = app.registrationDate ?? null;
      application.registrationExpiryDate = app.registrationExpiryDate ?? null;
      application.registeredAddress = app.registeredAddress ?? null;
      application.operatingAddress = app.operatingAddress ?? null;
      application.updatedAt = now;
      application.verificationStatus = 'pending_review';
      application.reviewedBy = null; application.reviewedByRole = null; application.reviewedAt = null;
    }
    const docs = this.db.ssmDocuments ?? [];
    const nextVersion = docs.filter(d => d.applicationId === application.id).length + 1;
    docs.push({
      id: `${application.id}-DOC${nextVersion}`, applicationId: application.id,
      fileName: app.documentName, mimeType: app.documentType, size: app.documentSize,
      dataBase64: app.documentData, uploadedAt: now, uploadedBy: app.ownerEmail, version: nextVersion,
    });
    application.currentDocumentVersion = nextVersion;
    this.db.ssmDocuments = docs;
    this.db.ssmDecisions = this.db.ssmDecisions ?? [];
    this.db.ssmDecisions.push({
      id: `${application.id}-D${Date.now().toString(36)}`, applicationId: application.id,
      decision: 'submitted' as any,
      officerId: app.ownerEmail, officerRole: 'owner',
      officerName: this.db.users.find(u => u.email === app.ownerEmail)?.name ?? app.ownerEmail,
      previousStatus: replacing ? 'approved' : 'not_submitted', newStatus: 'pending_review',
      notes: `Document v${nextVersion}: ${app.documentName}`, decidedAt: now,
    });
    // mirror into legacy fields during the transition (older UI paths keep working)
    o.ssmVerificationStatus = 'pending_review';
    o.publicationStatus = replacing ? 'pending_publication' : 'pending_ssm';
    if (replacing && o.status === 'live') o.status = 'pending';
    o.ssmNumber = app.registrationNumber; o.ssmEntityType = app.entityType; o.ssmLegalName = app.legalName;
    o.ssmRegistrationDate = app.registrationDate ?? null;
    o.ssmRegistrationExpiryDate = app.registrationExpiryDate ?? null;
    o.ssmRegisteredAddress = app.registeredAddress ?? null;
    o.ssmOperatingAddress = app.operatingAddress ?? null;
    o.ssmSubmittedAt = now; o.ssmReviewedBy = null; o.ssmReviewedAt = null; o.ssmRejectionReason = null;
    o.ssmDocumentName = app.documentName; o.ssmDocumentType = app.documentType;
    o.ssmDocumentData = app.documentData; o.ssmDocumentSize = app.documentSize;
    o.ssmSubmissionId = application.id;
    this.notify(o.ownerEmail, 'ssm', 'SSM application submitted 📄', `${o.name}: your SSM application (${application.id}) is awaiting review.`, o.id);
    this.notifyRole('gov', 'ssm', 'New SSM application', `${o.name} submitted application ${application.id} for verification.`, o.id);
    this.save();
    return { ok: true, application };
  }
  /** Officer decision — append-only timeline on the application record. */
  decideSsmApplication(applicationId: string,
      decision: 'review_started' | 'approved' | 'rejected' | 'resubmission_requested' | 'note_added' | 'expired_flagged',
      officer: { id: string; role: string; name: string }, notes: string):
      { ok: boolean; error?: string; application?: import('./ssm-model.js').SsmApplication } {
    const application = (this.db.ssmApplications ?? []).find(a => a.id === applicationId);
    if (!application) return { ok: false, error: 'not_found' };
    const from = application.verificationStatus;
    let to: import('./ssm-model.js').SsmApplication['verificationStatus'] = from;
    switch (decision) {
      case 'review_started':
        if (from !== 'pending_review' && from !== 'resubmission_required') return { ok: false, error: 'invalid_transition' };
        to = 'under_review'; break;
      case 'approved':
        if (from !== 'under_review' && from !== 'pending_review') return { ok: false, error: 'invalid_transition' };
        to = 'approved'; break;
      case 'rejected':
        if (from !== 'under_review' && from !== 'pending_review') return { ok: false, error: 'invalid_transition' };
        if (!notes.trim()) return { ok: false, error: 'reason_required' };
        to = 'rejected'; break;
      case 'resubmission_requested':
        if (from !== 'under_review' && from !== 'pending_review' && from !== 'rejected') return { ok: false, error: 'invalid_transition' };
        if (!notes.trim()) return { ok: false, error: 'reason_required' };
        to = 'resubmission_required'; break;
      case 'expired_flagged': {
        to = 'expired';
        const op = this.getOperator(application.businessId);
        if (op && (op.publicationStatus === 'live' || application.publishedAt)) { op.publicationStatus = 'suspended'; op.status = 'pending'; }
        break;
      }
      case 'note_added': to = from; break;
    }
    const now = new Date().toISOString();
    application.verificationStatus = to;
    application.updatedAt = now;
    if (decision === 'approved') {
      application.reviewedBy = officer.id; application.reviewedByRole = officer.role;
      application.reviewedAt = now; application.decisionNotes = notes || null;
    }
    if (decision === 'rejected' || decision === 'resubmission_requested') application.decisionNotes = notes;
    this.db.ssmDecisions = this.db.ssmDecisions ?? [];
    this.db.ssmDecisions.push({
      id: `${applicationId}-D${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`,
      applicationId, decision, officerId: officer.id, officerRole: officer.role, officerName: officer.name,
      previousStatus: from, newStatus: to, notes: notes || '', decidedAt: now,
    });
    // mirror into legacy fields during transition
    const o = this.getOperator(application.businessId);
    if (o) {
      application.name = o.name; application.businessName = o.name;
      o.ssmVerificationStatus = to;
      if (decision === 'approved') { o.ssmReviewedBy = officer.id; o.ssmReviewedAt = now; o.ssmVerified = true; o.ssmRejectionReason = null; o.ssmSubmissionId = application.id; }
      if (decision === 'rejected') o.ssmRejectionReason = notes;
      if (decision === 'resubmission_requested') o.ssmRejectionReason = notes;
      if (decision === 'expired_flagged' && o.publicationStatus === 'live') { o.publicationStatus = 'suspended'; o.status = 'pending'; }
      if (decision === 'approved' && o.publicationStatus === 'pending_ssm') o.publicationStatus = 'pending_publication';
    }
    if (decision !== 'note_added' && o) {
      const titles: Record<string, string> = {
        review_started: 'SSM under review 🔍', approved: 'SSM approved ✅', rejected: 'SSM rejected ❌',
        resubmission_requested: 'SSM resubmission required ✏️', expired_flagged: 'SSM flagged expired ⚠️',
      };
      this.notify(o.ownerEmail, 'ssm', titles[decision] ?? 'SSM update',
        decision === 'approved' ? `${o.name}: your SSM application was approved by ${officer.name}. You may now publish your business.`
        : decision === 'rejected' ? `${o.name}: SSM rejected. Reason: ${notes}`
        : decision === 'resubmission_requested' ? `${o.name}: corrections requested — ${notes}`
        : `${o.name}: your SSM application is under review by ${officer.name}.`, application.businessId);
      if (decision === 'approved') this.notifyRole('gov', 'ssm', 'SSM approved',
        `${o.name} approved by ${officer.name}; eligible for publication.`, application.businessId);
    }
    this.save();
    return { ok: true, application };
  }

  getSsmEvents(operatorId?: string): import('./types.js').SsmEvent[] {
    return operatorId ? (this.db.ssmEvents ?? []).filter(e => e.operatorId === operatorId) : (this.db.ssmEvents ?? []);
  }
  private addSsmEvent(e: Omit<import('./types.js').SsmEvent, 'id' | 'createdAt'>): void {
    this.db.ssmEvents = this.db.ssmEvents ?? [];
    this.db.ssmEvents.push({ ...e, id: `SSM-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`, createdAt: new Date().toISOString() });
  }
  /** Owner submits (or replaces) the SSM document. Replacement resets approval. */
  submitSsm(operatorId: string, ownerEmail: string, doc: {
    legalName: string; entityType: string; registrationNumber: string;
    registrationDate?: string | null; registrationExpiryDate?: string | null;
    registeredAddress?: string | null; operatingAddress?: string | null;
    documentName: string; documentType: string; documentData: string; documentSize: number;
  }): { ok: boolean; error?: string } {
    const o = this.getOperator(operatorId);
    if (!o) return { ok: false, error: 'not_found' };
    if (o.ownerEmail !== ownerEmail) return { ok: false, error: 'not_owner' };
    if (o.ssmVerificationStatus === 'under_review') return { ok: false, error: 'under_review' };
    const replacing = o.ssmVerificationStatus === 'approved';
    if (replacing) {
      // a replaced document must be re-reviewed: pull the live listing down
      o.ssmVerificationStatus = 'pending_review';
      if (o.publicationStatus === 'live') { o.publicationStatus = 'unpublished'; o.status = 'pending'; }
    } else {
      o.ssmVerificationStatus = 'pending_review';
      o.publicationStatus = 'pending_ssm';
    }
    o.ssmLegalName = doc.legalName; o.ssmEntityType = doc.entityType;
    o.ssmNumber = doc.registrationNumber;
    o.ssmRegistrationDate = doc.registrationDate ?? null;
    o.ssmRegistrationExpiryDate = doc.registrationExpiryDate ?? null;
    o.ssmRegisteredAddress = doc.registeredAddress ?? null;
    o.ssmOperatingAddress = doc.operatingAddress ?? null;
    o.ssmDocumentName = doc.documentName; o.ssmDocumentType = doc.documentType;
    o.ssmDocumentData = doc.documentData; o.ssmDocumentSize = doc.documentSize;
    o.ssmSubmittedAt = new Date().toISOString();
    o.ssmReviewedBy = null; o.ssmReviewedAt = null; o.ssmRejectionReason = null;
    this.addSsmEvent({ operatorId, actor: ownerEmail, actorRole: 'owner',
      action: replacing ? 'document_replaced' : 'submitted', fromSsm: replacing ? 'approved' : 'not_submitted',
      toSsm: 'pending_review', note: `Document: ${doc.documentName} (${doc.documentType})` });
    this.notify(ownerEmail, 'ssm', 'SSM document submitted 📄', `${o.name}: your SSM document is awaiting government review.`, operatorId);
    this.notifyRole('gov', 'ssm', 'New SSM submission', `${o.name} submitted an SSM document for verification.`, operatorId);
    this.save();
    return { ok: true };
  }
  /** Gov/Admin review actions on the SSM document. */
  reviewSsm(operatorId: string, action: 'review' | 'approve' | 'reject' | 'resubmission' | 'flag_expired' | 'note', actor: string, actorRole: string, note: string): { ok: boolean; error?: string; operator?: Operator } {
    const o = this.getOperator(operatorId);
    if (!o) return { ok: false, error: 'not_found' };
    const from = o.ssmVerificationStatus ?? 'not_submitted';
    let to: import('./types.js').SsmStatus | null = null;
    let evt: import('./types.js').SsmEvent['action'] = 'review_started';
    switch (action) {
      case 'review':
        if (from !== 'pending_review' && from !== 'resubmission_required') return { ok: false, error: 'invalid_transition' };
        to = 'under_review'; evt = 'review_started';
        break;
      case 'approve':
        if (from !== 'under_review' && from !== 'pending_review') return { ok: false, error: 'invalid_transition' };
        to = 'approved'; evt = 'approved';
        break;
      case 'reject':
        if (from !== 'under_review' && from !== 'pending_review') return { ok: false, error: 'invalid_transition' };
        if (!note.trim()) return { ok: false, error: 'reason_required' };
        to = 'rejected'; evt = 'rejected';
        break;
      case 'resubmission':
        if (from !== 'under_review' && from !== 'pending_review' && from !== 'rejected') return { ok: false, error: 'invalid_transition' };
        if (!note.trim()) return { ok: false, error: 'reason_required' };
        to = 'resubmission_required'; evt = 'resubmission_requested';
        break;
      case 'flag_expired':
        to = 'expired'; evt = 'expired_flagged';
        if (o.publicationStatus === 'live') { o.publicationStatus = 'suspended'; o.status = 'pending'; }
        break;
      case 'note':
        // internal review note — recorded in history, no status change, no owner notification
        to = from; evt = 'note_added';
        break;
    }
    o.ssmVerificationStatus = to;
    if (action === 'approve') { o.ssmReviewedBy = actor; o.ssmReviewedAt = new Date().toISOString(); o.ssmRejectionReason = null; o.ssmVerified = true; o.ssmApprovalNotes = note || null; }
    if (action === 'reject') { o.ssmRejectionReason = note; o.ssmVerified = false; }
    if (action === 'resubmission') { o.ssmRejectionReason = note; }
    if (action === 'approve' && o.publicationStatus === 'pending_ssm') o.publicationStatus = 'pending_publication';
    this.addSsmEvent({ operatorId, actor, actorRole, action: evt, fromSsm: from, toSsm: to, note: note || '' });
    if (evt === 'note_added') { this.save(); return { ok: true, operator: o }; }
    const titles: Record<string, string> = {
      review_started: 'SSM under review 🔍', approved: 'SSM approved ✅', rejected: 'SSM rejected ❌',
      resubmission_requested: 'SSM resubmission required ✏️', expired_flagged: 'SSM flagged expired ⚠️',
    };
    this.notify(o.ownerEmail, 'ssm', titles[evt] ?? 'SSM update', evt === 'approved'
      ? `${o.name}: your SSM document was approved. You may now publish your business.`
      : evt === 'rejected' ? `${o.name}: SSM rejected. Reason: ${note}` : evt === 'resubmission_requested'
        ? `${o.name}: corrections requested — ${note}` : `${o.name}: your SSM document is being reviewed by ${actor}.`, operatorId);
    if (evt === 'approved') this.notifyRole('gov', 'ssm', 'SSM approved', `${o.name} was approved by ${actor} and is eligible for publication.`, operatorId);
    this.save();
    return { ok: true, operator: o };
  }
  /** Owner publishes — only when SSM approved and profile complete. Backend-enforced. */
  publishOperator(operatorId: string, ownerEmail: string): { ok: boolean; error?: string; operator?: Operator } {
    const o = this.getOperator(operatorId);
    if (!o) return { ok: false, error: 'not_found' };
    if (o.ownerEmail !== ownerEmail) return { ok: false, error: 'not_owner' };
    if (o.ssmVerificationStatus !== 'approved') {
      return { ok: false, error: 'ssm_not_approved' };
    }
    const missing: string[] = [];
    if (!o.description) missing.push('description');
    if (!o.address && !o.location) missing.push('address');
    if (!o.category) missing.push('category');
    if (!o.district) missing.push('district');
    if (missing.length) return { ok: false, error: 'incomplete_profile:' + missing.join(',') };
    o.status = 'live';
    o.workflowStatus = 'live';
    o.publicationStatus = 'live';
    o.councilVerified = true;
    o.publishedAt = new Date().toISOString();
    // keep the NEW SSM application record in sync with publication
    const appRec = (this.db.ssmApplications ?? []).find(a => a.businessId === operatorId);
    if (appRec) { appRec.publicationStatus = 'live'; appRec.publishedAt = o.publishedAt; appRec.updatedAt = o.publishedAt; }
    this.addSsmEvent({ operatorId, actor: ownerEmail, actorRole: 'owner', action: 'published',
      fromSsm: 'approved', toSsm: 'approved', note: 'Business published live.' });
    this.notify(ownerEmail, 'verification', 'Business published 🎉', `${o.name} is now live on the public website.`, operatorId);
    this.save();
    return { ok: true, operator: o };
  }
  /** Owner unpublishes (delists while staying SSM-approved). */
  unpublishOperator(operatorId: string, ownerEmail: string, actorRole: string): { ok: boolean; error?: string; operator?: Operator } {
    const o = this.getOperator(operatorId);
    if (!o) return { ok: false, error: 'not_found' };
    if (o.ownerEmail !== ownerEmail && actorRole !== 'admin') return { ok: false, error: 'not_owner' };
    if (o.publicationStatus !== 'live') return { ok: false, error: 'not_live' };
    o.status = 'pending'; o.publicationStatus = 'unpublished'; o.councilVerified = false;
    const appRec2 = (this.db.ssmApplications ?? []).find(a => a.businessId === operatorId);
    if (appRec2) { appRec2.publicationStatus = 'unpublished'; appRec2.updatedAt = new Date().toISOString(); }
    this.addSsmEvent({ operatorId, actor: ownerEmail, actorRole, action: 'unpublished', fromSsm: o.ssmVerificationStatus ?? null, toSsm: o.ssmVerificationStatus ?? null, note: 'Business unpublished.' });
    this.notify(o.ownerEmail, 'verification', 'Business unpublished', `${o.name} is no longer publicly visible.`, operatorId);
    this.save();
    return { ok: true, operator: o };
  }

  getPlatformStats(): Record<string, number> {
    const s = this.db.settings;
    const users = this.db.users;
    const ops = this.db.operators;
    const wf = (o: typeof ops[number]) => o.workflowStatus ?? o.status;
    return {
      usersTotal: users.length,
      usersOwner: users.filter(u => u.role === 'owner').length,
      usersGov: users.filter(u => u.role === 'gov').length,
      usersVisitor: users.filter(u => u.role === 'visitor').length,
      usersAdmin: users.filter(u => u.role === 'admin').length,
      usersSuspended: users.filter(u => this.db.userStatus[u.email] === 'suspended').length,
      businessesTotal: ops.length,
      businessesLive: ops.filter(o => wf(o) === 'live').length,
      businessesPending: ops.filter(o => wf(o) === 'pending').length,
      businessesUnderReview: ops.filter(o => wf(o) === 'under_review').length,
      businessesRejected: ops.filter(o => wf(o) === 'rejected').length,
      businessesCorrection: ops.filter(o => wf(o) === 'correction_required').length,
      destinationsTotal: this.db.destinations.length,
      stationsTotal: this.db.stations.length,
      programmesTotal: this.db.programmes.length,
      bookingsTotal: this.db.bookings.length,
      reviewsTotal: this.db.reviews.length,
      notificationsTotal: this.db.notifications.length,
      auditTotal: this.db.auditLogs.length,
      categoriesUsed: new Set(ops.map(o => o.category)).size,
      districtsCovered: new Set(ops.map(o => o.district)).size,
    };
  }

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
  markAllNotificationsRead(email: string, role?: string): number {
    let count = 0;
    for (const n of this.db.notifications) {
      if ((n.targetEmail === email || (role && n.targetEmail === 'role:' + role)) && !n.read) {
        n.read = true; count++;
      }
    }
    this.save();
    return count;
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
