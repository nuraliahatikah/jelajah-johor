/** Typed client for the Jelajah Johor REST API. */

const BASE = '/api';
const TOKEN_KEY = 'jj_token';

export interface SessionUser { email: string; name: string; role: string }

function headers(auth = true): HeadersInit {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) h.Authorization = `Bearer ${token}`;
  }
  return h;
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: headers(auth),
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    // accurate error classes: 401 = unauthenticated/expired, 403 = authenticated but forbidden
    const status = res.status;
    const serverMsg = (json as { error?: string }).error;
    const msg = status === 401
      ? (serverMsg ?? 'Session expired — please sign in again.')
      : status === 403
        ? (serverMsg ?? 'Access denied — your account does not have permission for this action.')
        : (serverMsg ?? `API error ${status}`);
    const e = new Error(msg) as Error & { status?: number };
    e.status = status;
    throw e;
  }
  return json as T;
}

/* auth */
export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: SessionUser }>('POST', '/auth/login', { email, password }, false),
  register: (email: string, name: string, password: string, role: string) =>
    request<{ token: string; user: SessionUser }>('POST', '/auth/register', { email, name, password, role }, false),
  me: () => request<{ user: SessionUser }>('GET', '/auth/me'),
  logout: () => request<{ ok: boolean }>('POST', '/auth/logout'),

  /* public */
  stations: () => request<{ stations: unknown[]; etas: Array<{ id: string; mins: number; fare: number }> }>('GET', '/stations', undefined, false),
  destinations: () => request<{ destinations: unknown[] }>('GET', '/destinations', undefined, false),
  destination: (id: string) => request<{ destination: any }>('GET', `/destinations/${id}`, undefined, false),
  operators: () => request<{ operators: unknown[] }>('GET', '/operators', undefined, false),
  operator: (id: string) => request<{ operator: any; reviews: any[]; saved: boolean }>('GET', `/operators/${id}`, undefined, false),
  search: (q: string, category?: string, district?: string) =>
    request<{ operators: any[] }>('POST', '/search', { q, category, district }, false),
  explorer: (q: unknown) => request<any>('POST', '/explorer', q, false),
  corridor: () => request<any>('GET', '/corridor', undefined, false),
  timetable: (stationId: string) =>
    request<{ station: any; departures: Array<{ serviceId: string; direction: string; destination: string; departsAt: string; minutesUntil: number }>; fareFromJb: number | null; label: string }>('GET', `/timetable/${stationId}`, undefined, false),

  /* authenticated */
  me_bookings: () => request<{ bookings: any[] }>('GET', '/bookings'),
  addBooking: (operatorId: string, time: string, pax: number, amount: number) =>
    request<{ booking: any }>('POST', '/bookings', { operatorId, time, pax, amount }),
  addReview: (operatorId: string, rating: number, text: string) =>
    request<{ review: any }>('POST', '/reviews', { operatorId, rating, text }),
  replyReview: (reviewId: string, reply: string) =>
    request<{ review: any }>('POST', `/reviews/${reviewId}/reply`, { reply }),
  collections: () => request<{ collections: any[] }>('GET', '/collections'),
  toggleSaved: (operatorId: string) => request<{ saved: boolean }>('POST', '/collections/toggle', { operatorId }),
  plans: () => request<{ plans: any[] }>('GET', '/plans'),
  addPlan: (plan: unknown) => request<{ plan: any }>('POST', '/plans', plan),

  /* owner */
  myListings: () => request<{ listings: any[]; bookings: any[]; stats: any }>('GET', '/owner/listings'),
  ownerBookings: () => request<{ bookings: any[] }>('GET', '/owner/bookings'),
  setBookingStatus: (bookingId: string, action: string) =>
    request<{ booking: any }>('POST', `/owner/bookings/${action}`, { bookingId }),
  ownerRevenue: () => request<{ revenue: any; transactions: any[] }>('GET', '/owner/revenue'),
  getNotifications: () => request<{ notifications: any[] }>('GET', '/notifications'),
  markNotificationRead: (id: string) => request<{ ok: boolean }>('POST', `/notifications/${id}`),
  govBusinesses: () => request<{ operators: any[] }>('GET', '/gov/businesses'),
  govReports: () => request<any>('GET', '/gov/reports'),
  adminUsers: () => request<{ users: any[] }>('GET', '/admin/users'),
  adminCreate: (data: unknown) => request<{ user: any }>('POST', '/admin/users', data),
  adminRole: (email: string, role: string) => request<{ ok: boolean }>('POST', `/admin/users/role`, { email, role }),
  adminStatus: (email: string, status: string) => request<{ ok: boolean }>('POST', `/admin/users/status`, { email, status }),
  adminAudit: () => request<{ logs: any[] }>('GET', '/admin/audit'),
  addListing: (data: unknown) => request<{ operator: any }>('POST', '/owner/listings', data),
  updateListing: (id: string, patch: Record<string, unknown>) => request<{ operator: any }>('PATCH', `/owner/listings/${id}`, patch),
  patchListing: (id: string, patch: unknown) => request<{ operator: any }>('PATCH', `/owner/listings/${id}`, patch),
  deleteListing: (id: string) => request<{ ok: boolean }>('DELETE', `/owner/listings/${id}`),

  /* gov */
  queue: () => request<{ pending: any[] }>('GET', '/gov/queue'),
  approve: (operatorId: string) => request<{ operator: any }>('POST', '/gov/approve', { operatorId }),
  reject: (operatorId: string, reason: string) => request<{ operator: any }>('POST', '/gov/reject', { operatorId, reason }),
  verify: (operatorId: string, action: 'review' | 'approve' | 'reject' | 'correction' | 'note', note?: string) =>
    request<{ operator: any }>('POST', `/gov/verify/${action}`, { operatorId, note }),
  verificationHistory: () => request<{ events: any[] }>('GET', '/gov/history'),
  programmes: () => request<{ programmes: any[] }>('GET', '/gov/programmes'),
  addProgramme: (data: unknown) => request<{ programme: any }>('POST', '/gov/programmes', data),
  updateProgramme: (id: string, patch: unknown) => request<{ programme: any }>('PATCH', `/gov/programmes/${id}`, patch),
  deleteProgramme: (id: string) => request<{ ok: boolean }>('DELETE', `/gov/programmes/${id}`),
  datasets: () => request<{ datasets: any[] }>('GET', '/gov/datasets'),
  updateDataset: (id: string, patch: unknown) => request<{ dataset: any }>('PATCH', `/gov/datasets/${id}`, patch),
  submitSsm: (data: Record<string, unknown>) => request<{ ok: boolean }>('POST', '/owner/ssm', data),
  ssmDocument: (operatorId: string) => request<any>('GET', `/owner/ssm/document?operatorId=${encodeURIComponent(operatorId)}`),
  ssmQueue: () => request<{ queue: any[]; events: any[] }>('GET', '/ssm/queue'),
  ssmReview: (operatorId: string, action: string, note?: string) => request<{ operator: any }>('POST', `/ssm/review/${action}`, { operatorId, note }),
  ssmHistory: (operatorId: string) => request<{ events: any[] }>('GET', `/ssm/queue`),
  publishBusiness: (operatorId: string) => request<{ operator: any }>('POST', '/owner/publish', { operatorId }),
  unpublishBusiness: (operatorId: string) => request<{ operator: any }>('POST', '/owner/unpublish', { operatorId }),
    resubmit: (operatorId: string, patch?: Record<string, unknown>, note?: string) =>
    request<{ operator: any }>('POST', '/owner/listings/resubmit', { operatorId, patch, note }),
  intel: () => request<{ stats: Record<string, any>; byDistrict: any[]; label: string }>('GET', '/gov/intel'),
  govIntel: () => request<{ stats: Record<string, any>; byDistrict: any[]; label: string }>('GET', '/gov/intel'),

  /* admin */
  adminStats: () => request<{ stats: Record<string, any>; platform?: Record<string, number>; label: string }>('GET', '/admin/stats'),
  adminListings: () => request<{ operators: any[] }>('GET', '/admin/listings'),
  adminDelete: (id: string) => request<{ ok: boolean }>('DELETE', `/admin/listings/${id}`),
  adminDestinations: () => request<{ destinations: any[] }>('GET', '/admin/destinations'),
  adminAddDestination: (data: unknown) => request<{ destination: any }>('POST', '/admin/destinations', data),
  adminUpdateDestination: (id: string, patch: unknown) => request<{ destination: any }>('PATCH', `/admin/destinations/${id}`, patch),
  adminDeleteDestination: (id: string) => request<{ ok: boolean }>('DELETE', `/admin/destinations/${id}`),
  adminAnnouncements: () => request<{ announcements: any[] }>('GET', '/admin/announcements'),
  adminSendAnnouncement: (data: { title: string; message: string; audience?: string }) => request<{ announcement: any }>('POST', '/admin/announcements', data),
  adminSettings: () => request<{ settings: Record<string, any> }>('GET', '/admin/settings'),
  adminUpdateSettings: (patch: Record<string, unknown>) => request<{ settings: Record<string, any> }>('PATCH', '/admin/settings', patch),
  adminUserDetail: (email: string) => request<any>('GET', `/admin/user/${encodeURIComponent(email)}`),
  adminVerification: () => request<{ events: any[]; byOfficer: Record<string, number>; operators: any[] }>('GET', '/admin/verification'),
  adminRoles: () => request<{ roles: any[] }>('GET', '/admin/roles'),
};

export function getToken(): string | null { return localStorage.getItem(TOKEN_KEY); }
export function setToken(token: string): void { localStorage.setItem(TOKEN_KEY, token); }
export function clearToken(): void { localStorage.removeItem(TOKEN_KEY); }
