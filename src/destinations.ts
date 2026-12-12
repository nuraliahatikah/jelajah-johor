/** Featured Johor destinations, categories and hidden gems. */

export interface Destination {
  id: string;
  name: string;
  desc: string;
  location: string;
  category: CategoryId;
  img: string;
  badge: string;
  highlights: string[];
}

export type CategoryId = 'nature' | 'beach' | 'heritage' | 'food' | 'family' | 'shopping';

export const CATEGORIES: Array<{ id: CategoryId; name: string; icon: string; blurb: string }> = [
  { id: 'nature',    name: 'Nature & Adventure',  icon: '⛰️', blurb: 'Rainforests, waterfalls & peaks' },
  { id: 'beach',     name: 'Beaches & Islands',   icon: '🏖️', blurb: 'Golden coasts & island escapes' },
  { id: 'heritage',  name: 'Heritage & Culture',  icon: '🕌', blurb: 'Royal history & living traditions' },
  { id: 'food',      name: 'Food & Culinary',     icon: '🍜', blurb: 'Iconic dishes & local classics' },
  { id: 'family',    name: 'Family Attractions',  icon: '🎡', blurb: 'Theme parks & family fun' },
  { id: 'shopping',  name: 'Shopping & Lifestyle',icon: '🛍️', blurb: 'Bazaars, malls & crafts' },
];

export const DESTINATIONS: Destination[] = [
  {
    id: 'legoland',
    name: 'LEGOLAND Malaysia',
    desc: 'Asia\'s first LEGOLAND — seven themed lands with rides, Miniland\'s brick-built Asian landmarks and a water park.',
    location: 'Iskandar Puteri, Johor Bahru',
    category: 'family',
    img: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?auto=format&fit=crop&w=1200&q=80',
    badge: 'Family Icon',
    highlights: ['7 themed lands', 'LEGOLAND Water Park', 'Miniland Asia', '45 min from JB Sentral'],
  },
  {
    id: 'desaru',
    name: 'Desaru Coast',
    desc: 'A premium 17 km beachfront with resorts, an adventure waterpark and one of the region\'s finest golf coastlines.',
    location: 'Kota Tinggi (East Coast)',
    category: 'beach',
    img: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
    badge: 'Blue Flag Beach',
    highlights: ['17 km of sand', 'Adventure Waterpark', 'Golf courses', 'Direct via Desaru Link'],
  },
  {
    id: 'kotatinggi',
    name: 'Kota Tinggi Waterfalls',
    desc: 'The legendary Lombong Falls cascading over granite rocks — Johor\'s favourite riverside picnic escape since the 1920s.',
    location: 'Kota Tinggi',
    category: 'nature',
    img: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80',
    badge: 'Nature Classic',
    highlights: ['Lombong Falls', 'Riverside sheds', 'Johor River views', '40 min from JB'],
  },
  {
    id: 'mersing',
    name: 'Mersing Islands',
    desc: 'The gateway to the Seribuat archipelago — Pulau Tioman\'s neighbour islands with turquoise water and coral reefs.',
    location: 'Mersing (East Coast)',
    category: 'beach',
    img: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80',
    badge: 'Island Escape',
    highlights: ['Pulau Rawa & Aur', 'Coral snorkelling', 'Ferry jetty town', 'Season Mar–Oct'],
  },
  {
    id: 'jbcity',
    name: 'Johor Bahru City',
    desc: 'The state capital — heritage shophouses, the Causeway buzz, rooftop dining and duty-free shopping all in one skyline.',
    location: 'Johor Bahru',
    category: 'shopping',
    img: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=80',
    badge: 'Urban Gateway',
    highlights: ['JB Heritage Trail', 'Duty-free zone', 'Rooftop cafés', 'RTS Link to Singapore'],
  },
  {
    id: 'gunungledang',
    name: 'Gunung Ledang',
    desc: 'Myth-shrouded Mount Ophir — a legendary summit with mossy forest, waterfalls and panoramic strait views.',
    location: 'Tangkak (North Johor)',
    category: 'nature',
    img: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
    badge: 'Legendary Peak',
    highlights: ['1,276 m summit', 'Puteri Falls', 'Mossy forest trail', 'Legend of Puteri Gunung Ledang'],
  },
  {
    id: 'endauroompin',
    name: 'Endau-Rompin National Park',
    desc: 'One of Malaysia\'s oldest rainforests — 250-million-year-old ecosystem with rare hornbills and jungle rivers.',
    location: 'Mersing / Segamat',
    category: 'nature',
    img: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80',
    badge: 'Ancient Rainforest',
    highlights: ['250-million-year-old forest', 'Kampung Peta entry', 'Hornbill watching', 'Guided jungle treks'],
  },
  {
    id: 'mosque',
    name: 'Sultan Abu Bakar State Mosque',
    desc: 'Johor\'s crown jewel of architecture — Victorian-Moorish design atop a hill overlooking the Straits of Johor.',
    location: 'Jalan Skudai, Johor Bahru',
    category: 'heritage',
    img: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=80',
    badge: 'Architectural Icon',
    highlights: ['Victorian-Moorish design', '1892–1900 construction', 'Strait views', 'National Heritage listing'],
  },
  {
    id: 'kluang',
    name: 'Kluang Rail Coffee',
    desc: 'The 1938 floor-seated coffee ritual beside the railway tracks — toast, half-boiled eggs and living history.',
    location: 'Kluang',
    category: 'food',
    img: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=80',
    badge: 'Since 1938',
    highlights: ['Riverside stalls', 'Lakam fish-head dish', '4 min from ETS platform', 'Heritage brew'],
  },
];

export interface HiddenGem {
  icon: string;
  name: string;
  desc: string;
  tag: string;
}

export const HIDDEN_GEMS: HiddenGem[] = [
  { icon: '🛂', name: 'Ulu Endau Homestay & Batik', desc: 'Hands-on batik canting with village hosts in Segamat — listed nowhere else until now.', tag: 'Culture' },
  { icon: '☕', name: 'Kluang Rail Coffee (Original)', desc: 'The 1938 floor-seated ritual 4 minutes from the ETS platform.', tag: 'Food' },
  { icon: '🦚', name: 'Firefly Cruise Co-op', desc: 'Evening firefly boat rides on Sungai Sarang Buaya run by a fishermen\'s cooperative.', tag: 'Nature' },
  { icon: '🍈', name: 'Segamat Durian Orchard Trail', desc: 'Taste Musang King straight from the tree with farmer En. Zul, Nov–Feb.', tag: 'Food' },
  { icon: '🌊', name: 'Pantai Minyak Beku', desc: 'Batu Pahat\'s legendary rock well on the coast, with sunset river cruises nearby.', tag: 'Nature' },
  { icon: '🏛️', name: 'Bandar Maharani Heritage Walk', desc: 'Muar\'s pre-war shophouses ending at riverside otak-otak stalls.', tag: 'Heritage' },
];

export const HERITAGE_FACTS: Array<[string, string]> = [
  ['1895', 'Constitution of modern Johor by Sultan Abu Bakar'],
  ['1938', 'Kluang Rail Coffee opens beside the tracks'],
  ['6+', 'Royal towns & heritage trails across the state'],
  ['250M', 'Years of rainforest history in Endau-Rompin'],
];
