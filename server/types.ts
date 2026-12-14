/** Shared domain types (server + client). */

export type Role = 'visitor' | 'owner' | 'gov' | 'admin';
/** Canonical account roles (new registration flow). Legacy roles map 1:1:
 *  visitor -> public_user, owner -> business_owner. Both are accepted and
 *  treated as equivalent everywhere for backward compatibility. */
export type CanonicalRole = 'business_owner' | 'public_user' | 'government' | 'admin';
export type AccountType = 'business' | 'public';
export type Category = 'Food' | 'Nature' | 'Culture' | 'Family';
export type StationId = 'JBW' | 'KUI' | 'KLG' | 'BPS' | 'MUR' | 'SGM' | 'GMS';

export interface Station {
  id: StationId;
  name: string;
  district: string;
  /** position % along the corridor visual */
  x: number;
  gems: string;
  /** true if the district itself is ETS-served */
  ets: true;
}

export interface Destination {
  id: string;
  name: string;
  district: string;
  category: Category | 'Beach' | 'Urban';
  desc: string;
  image: string;
  badge: string;
  highlights: string[];
  /** nearest ETS station, or null when onward transport is required */
  stationId: StationId | null;
  /** how to get there (honest demo-labelled guidance) */
  access: string;
  entry: string;
  hours: string;
  history: string;
}

/** Where each business profile field-set came from. */
export type DataSource = 'public' | 'owner' | 'demo';

export interface Operator {
  id: string;
  name: string;
  category: Category;
  district: string;
  stationId: StationId;
  distanceKm: number | null;
  location: string;
  description: string;
  priceMin: number;
  priceMax: number;
  ownerEmail: string;
  /** direct user relationship (new architecture); falls back to ownerEmail lookup */
  ownerUserId?: string;
  whatsapp: string;
  /** pending | live | rejected — legacy; use status (below) which includes workflow states */
  status: 'pending' | 'live' | 'rejected';
  /** extended workflow status; falls back to `status` when absent */
  workflowStatus?: ListingStatus;

  /* ---------- SSM verification (separate from listing publication) ---------- */
  /** not_submitted | pending_review | under_review | approved | rejected | resubmission_required | expired */
  ssmVerificationStatus?: SsmStatus;
  /** draft | pending_ssm | pending_publication | live | rejected | suspended | unpublished */
  publicationStatus?: PublicationStatus;
  ssmLegalName?: string | null;
  ssmEntityType?: string | null;
  ssmRegistrationDate?: string | null;
  ssmRegistrationExpiryDate?: string | null;
  ssmRegisteredAddress?: string | null;
  ssmOperatingAddress?: string | null;
  /** private — never returned by public endpoints */
  ssmSubmissionId?: string;
  createdAt?: string;
  ssmDocumentName?: string | null;
  ssmDocumentType?: string | null;
  ssmDocumentData?: string | null;   // base64 payload, private
  ssmDocumentSize?: number | null;
  ssmSubmittedAt?: string | null;
  ssmReviewedBy?: string | null;
  ssmReviewedAt?: string | null;
  ssmRejectionReason?: string | null;
  /** officer remarks saved with the approval decision */
  ssmApprovalNotes?: string | null;
  publishedAt?: string | null;
  councilVerified: boolean;
  ssmVerified: boolean;
  ssmNumber: string | null;
  rating: number | null;
  reviewCount: number;
  verifiedBy: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  /* --- rich profile (publicly sourced or owner-submitted) --- */
  intro?: string;
  address?: string;
  state?: string;
  postcode?: string;
  phone?: string;
  website?: string;
  facebook?: string;
  instagram?: string;
  established?: string | null;
  operatingDays?: string;
  openHours?: string;
  closeHours?: string;
  holidayNote?: string;
  facilities?: string[];
  bookingRequired?: string;
  nearbyAttractions?: string;
  nearbyTransport?: string;
  sourceUrl?: string;
  sourceCheckedAt?: string;
  dataSource?: DataSource;
  dataNote?: string;
  logo?: string | null;
  coverImage?: string | null;
  gallery?: string[];
}

export type SsmStatus =
  | 'not_submitted' | 'pending_review' | 'under_review' | 'approved'
  | 'rejected' | 'resubmission_required' | 'expired';

export type PublicationStatus =
  | 'draft' | 'pending_ssm' | 'pending_publication' | 'live'
  | 'rejected' | 'suspended' | 'unpublished';

export interface SsmEvent {
  id: string;
  operatorId: string;
  actor: string;
  actorRole: string;
  action: 'submitted' | 'review_started' | 'approved' | 'rejected' | 'resubmission_requested' | 'resubmitted' | 'document_replaced' | 'published' | 'unpublished' | 'suspended' | 'expired_flagged' | 'note_added';
  fromSsm: SsmStatus | null;
  toSsm: SsmStatus | null;
  note: string;
  createdAt: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  phone?: string;
  /** business | public — set at registration; government/admin have no accountType */
  accountType?: AccountType | null;
  role: Role;
  passwordHash: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Booking {
  id: string;
  operatorId: string;
  userEmail: string;
  date: string;
  time: string;
  pax: number;
  amount: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export interface Review {
  id: string;
  operatorId: string;
  userEmail: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  date: string;
  reply: string | null;
  replyAt: string | null;
}

export interface Collection {
  id: string;
  userEmail: string;
  name: string;
  operatorIds: string[];
}

export interface Plan {
  id: string;
  userEmail: string;
  stationId: StationId;
  duration: string;
  budget: number | null;
  interests: Category[];
  stopIds: string[];
  totalRm: number;
  status: 'draft' | 'booked';
  createdAt: string;
}

export interface ExplorerQuery {
  location: string;
  stationId: StationId;
  duration: string;
  budget: number | null;
  pax: number;
  interests: Category[];
  walkableOnly: boolean;
}

export interface ScoredStop {
  operator: Operator;
  reasons: string[];
  estMinutes: number;
}

export interface ExplorerResult {
  stops: ScoredStop[];
  totalMinutes: number;
  totalSpend: number;
  withinBudget: boolean;
  note: string;
}


export interface AuditLog {
  id: string;
  userEmail: string;
  userRole: string;
  action: string;
  description: string;
  recordId: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  targetEmail: string;   // or role-wide like 'role:gov'
  type: 'booking' | 'review' | 'verification' | 'ssm' | 'system';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  recordId: string | null;
}

export interface UserStatus {
  status: 'active' | 'suspended';
  suspendedAt: string | null;
}

export interface Transaction {
  id: string;
  bookingId: string;
  operatorId: string;
  ownerEmail: string;
  amount: number;
  method: string;
  status: 'completed' | 'pending';
  createdAt: string;
}

/* ---------- government portal ---------- */

/** Verification workflow: draft → pending → under_review → live | rejected | correction_required */
export type ListingStatus = 'draft' | 'pending' | 'under_review' | 'live' | 'rejected' | 'correction_required';

export interface VerificationEvent {
  id: string;
  operatorId: string;
  actor: string;        // email
  actorRole: string;
  action: 'submitted' | 'review_started' | 'approved' | 'rejected' | 'correction_requested' | 'resubmitted' | 'note_added';
  fromStatus: ListingStatus | null;
  toStatus: ListingStatus | null;
  note: string;
  createdAt: string;
}

export interface TourismProgramme {
  id: string;
  name: string;
  category: string;
  agency: string;
  district: string;
  description: string;
  targetAudience: string;
  startDate: string;
  endDate: string;
  venue: string;
  status: 'planned' | 'active' | 'completed' | 'archived';
  objectives: string;
  expectedOutcomes: string;
  indicators: string;
  /** demo programmes are clearly labelled; real ones carry a source */
  dataSource: 'demo' | 'official';
  sourceUrl?: string;
  createdBy: string;
  createdAt: string;
}

export interface TourismDataset {
  id: string;
  title: string;
  organisation: string;
  sourceUrl: string;
  referenceDate: string;
  dataPeriod: string;
  lastUpdated: string;
  coverage: string;      // 'Johor state' | 'Malaysia' | district etc.
  status: 'official' | 'platform-generated' | 'not-available';
  value: string | null;
  notes: string;
}
