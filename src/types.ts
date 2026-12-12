/** Domain model types shared across the whole app. */

export type StationId = 'JBW' | 'KUI' | 'KLG' | 'BPS' | 'MUR' | 'SGM' | 'GMS';
export type Category = 'Food' | 'Nature' | 'Culture' | 'Family';
export type OperatorStatus = 'pending' | 'live' | 'rejected';
export type Role = 'public' | 'gov' | 'biz' | 'admin';

export interface Station {
  id: StationId;
  name: string;
  district: string;
  /** % position along the rail visual (6–95) */
  x: number;
  gems: string;
  note: string;
}

export interface ServiceStop { station: string; time: string; }

export interface EtsService {
  id: string;
  direction: 'southbound' | 'northbound';
  origin: string;
  destination: string;
  stops: ServiceStop[];
  fare_full: number;
}

export interface Operator {
  id: string;
  name: string;
  category: Category;
  district: string;
  station_id: StationId;
  distance_km: number | null;
  location: string;
  description: string;
  price_min: number | null;
  price_max: number | null;
  price_display: string;
  owner: string;
  owner_email?: string;
  whatsapp: string;
  email: string;
  status: OperatorStatus;
  verified_by: string | null;
  verified_at: string | null;
  rating: number | null;
  review_count: number;
  photos: number;
  color: string;
  ssm_verified?: boolean;
  reg_id?: string;
  monthly_bookings?: number;
  monthly_income?: number;
}

export interface User {
  id: string;
  email: string;
  role: Role;
  name: string;
  password: string;
}

export interface Session {
  role: Role;
  email: string;
  regId?: string;
}

export interface Collection {
  id: string;
  user_email: string;
  name: string;
  operator_ids: string[];
}

export interface Plan {
  id: string;
  user_email: string;
  collection_id: string;
  station_id: StationId;
  window_label: string;
  interests: string[];
  stops: string[];
  total_rm: number;
  status: 'draft' | 'booked';
  created_at: string;
}

export interface Review {
  id: string;
  operator_id: string;
  visitor_id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  date: string;
}

export interface Booking {
  id: string;
  operator_id: string;
  visitor_id: string;
  date: string;
  time: string;
  pax: number;
  amount: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  channel: 'app' | 'whatsapp';
}

export interface SsmDoc {
  id: string;
  operator_id: string;
  owner_email: string;
  ssm_number: string;
  business_name: string;
  file_name: string;
  uploaded_at: string;
  status: 'pending' | 'verified' | 'rejected';
  verified_by: string | null;
  verified_at: string | null;
}

export interface TestEmail {
  id: string;
  email: string;
  purpose: string;
  created_by: string;
  created_at: string;
}

export interface Registration {
  id: string;
  name: string;
  desc: string;
  price: string;
  owner: string;
  wa: string;
  cat: Category;
  loc: string;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
}

export interface Payout {
  id: string;
  operator_id: string;
  week: string;
  date: string;
  amount: number;
  bank: string;
  status: 'paid' | 'pending';
}

export interface DistrictMetric {
  district: string;
  rural_spend: number;
  operator_count: number;
  share_pct: number;
}

export interface MonthlySpend { month: string; rm_thousand: number; }

export interface PlanStat { station_id: StationId; plans: number; }
export interface InterestStat { name: string; pct: number; }

export interface ItineraryLeg {
  t: string;
  ttl: string;
  d: string;
  m: string[];
  v?: boolean;
}

export interface Itinerary {
  title: string;
  chips: Array<[string, string]>;
  legs: ItineraryLeg[];
}

export interface VisitInfo {
  id: string;
  name: string;
  segment: 'medical' | 'business' | 'leisure' | 'education';
  home: string;
}

/** Result of parsing a natural-language trip request. */
export interface TripQuery {
  raw: string;
  hours: number;
  hoursLabel: string;
  station: Station;
  interests: Category[];
  budget: number | null;
}
