/** Typed client for the Jelajah Johor REST API. */
const BASE = '/api';
const TOKEN_KEY = 'jj_token';
function headers(auth = true) {
    const h = { 'Content-Type': 'application/json' };
    if (auth) {
        const token = localStorage.getItem(TOKEN_KEY);
        if (token)
            h.Authorization = `Bearer ${token}`;
    }
    return h;
}
async function request(method, path, body, auth = true) {
    const res = await fetch(`${BASE}${path}`, {
        method,
        headers: headers(auth),
        body: body != null ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
        // accurate error classes: 401 = unauthenticated/expired, 403 = authenticated but forbidden
        const status = res.status;
        const serverMsg = json.error;
        const msg = status === 401
            ? (serverMsg ?? 'Session expired — please sign in again.')
            : status === 403
                ? (serverMsg ?? 'Access denied — your account does not have permission for this action.')
                : (serverMsg ?? `API error ${status}`);
        const e = new Error(msg);
        e.status = status;
        throw e;
    }
    return json;
}
/* auth */
export const api = {
    login: (email, password) => request('POST', '/auth/login', { email, password }, false),
    register: (email, name, password, role) => request('POST', '/auth/register', { email, name, password, role }, false),
    me: () => request('GET', '/auth/me'),
    logout: () => request('POST', '/auth/logout'),
    /* public */
    stations: () => request('GET', '/stations', undefined, false),
    destinations: () => request('GET', '/destinations', undefined, false),
    destination: (id) => request('GET', `/destinations/${id}`, undefined, false),
    operators: () => request('GET', '/operators', undefined, false),
    operator: (id) => request('GET', `/operators/${id}`, undefined, false),
    search: (q, category, district) => request('POST', '/search', { q, category, district }, false),
    explorer: (q) => request('POST', '/explorer', q, false),
    corridor: () => request('GET', '/corridor', undefined, false),
    timetable: (stationId) => request('GET', `/timetable/${stationId}`, undefined, false),
    /* authenticated */
    me_bookings: () => request('GET', '/bookings'),
    addBooking: (operatorId, time, pax, amount) => request('POST', '/bookings', { operatorId, time, pax, amount }),
    addReview: (operatorId, rating, text) => request('POST', '/reviews', { operatorId, rating, text }),
    replyReview: (reviewId, reply) => request('POST', `/reviews/${reviewId}/reply`, { reply }),
    collections: () => request('GET', '/collections'),
    toggleSaved: (operatorId) => request('POST', '/collections/toggle', { operatorId }),
    plans: () => request('GET', '/plans'),
    addPlan: (plan) => request('POST', '/plans', plan),
    /* owner */
    myListings: () => request('GET', '/owner/listings'),
    ownerBookings: () => request('GET', '/owner/bookings'),
    setBookingStatus: (bookingId, action) => request('POST', `/owner/bookings/${action}`, { bookingId }),
    ownerRevenue: () => request('GET', '/owner/revenue'),
    getNotifications: () => request('GET', '/notifications'),
    markNotificationRead: (id) => request('POST', `/notifications/${id}`),
    govBusinesses: () => request('GET', '/gov/businesses'),
    govReports: () => request('GET', '/gov/reports'),
    adminUsers: () => request('GET', '/admin/users'),
    adminCreate: (data) => request('POST', '/admin/users', data),
    adminRole: (email, role) => request('POST', `/admin/users/role`, { email, role }),
    adminStatus: (email, status) => request('POST', `/admin/users/status`, { email, status }),
    adminAudit: () => request('GET', '/admin/audit'),
    addListing: (data) => request('POST', '/owner/listings', data),
    updateListing: (id, patch) => request('PATCH', `/owner/listings/${id}`, patch),
    patchListing: (id, patch) => request('PATCH', `/owner/listings/${id}`, patch),
    deleteListing: (id) => request('DELETE', `/owner/listings/${id}`),
    /* gov */
    queue: () => request('GET', '/gov/queue'),
    approve: (operatorId) => request('POST', '/gov/approve', { operatorId }),
    reject: (operatorId, reason) => request('POST', '/gov/reject', { operatorId, reason }),
    verify: (operatorId, action, note) => request('POST', `/gov/verify/${action}`, { operatorId, note }),
    verificationHistory: () => request('GET', '/gov/history'),
    programmes: () => request('GET', '/gov/programmes'),
    addProgramme: (data) => request('POST', '/gov/programmes', data),
    updateProgramme: (id, patch) => request('PATCH', `/gov/programmes/${id}`, patch),
    deleteProgramme: (id) => request('DELETE', `/gov/programmes/${id}`),
    datasets: () => request('GET', '/gov/datasets'),
    updateDataset: (id, patch) => request('PATCH', `/gov/datasets/${id}`, patch),
    submitSsm: (data) => request('POST', '/owner/ssm', data),
    ssmDocument: (operatorId) => request('GET', `/owner/ssm/document?operatorId=${encodeURIComponent(operatorId)}`),
    ssmQueue: () => request('GET', '/ssm/queue'),
    ssmReview: (operatorId, action, note) => request('POST', `/ssm/review/${action}`, { operatorId, note }),
    ssmHistory: (operatorId) => request('GET', `/ssm/queue`),
    publishBusiness: (operatorId) => request('POST', '/owner/publish', { operatorId }),
    unpublishBusiness: (operatorId) => request('POST', '/owner/unpublish', { operatorId }),
    resubmit: (operatorId, patch, note) => request('POST', '/owner/listings/resubmit', { operatorId, patch, note }),
    intel: () => request('GET', '/gov/intel'),
    govIntel: () => request('GET', '/gov/intel'),
    /* admin */
    adminStats: () => request('GET', '/admin/stats'),
    adminListings: () => request('GET', '/admin/listings'),
    adminDelete: (id) => request('DELETE', `/admin/listings/${id}`),
    adminDestinations: () => request('GET', '/admin/destinations'),
    adminAddDestination: (data) => request('POST', '/admin/destinations', data),
    adminUpdateDestination: (id, patch) => request('PATCH', `/admin/destinations/${id}`, patch),
    adminDeleteDestination: (id) => request('DELETE', `/admin/destinations/${id}`),
    adminAnnouncements: () => request('GET', '/admin/announcements'),
    adminSendAnnouncement: (data) => request('POST', '/admin/announcements', data),
    adminSettings: () => request('GET', '/admin/settings'),
    adminUpdateSettings: (patch) => request('PATCH', '/admin/settings', patch),
    adminUserDetail: (email) => request('GET', `/admin/user/${encodeURIComponent(email)}`),
    adminVerification: () => request('GET', '/admin/verification'),
    adminRoles: () => request('GET', '/admin/roles'),
};
export function getToken() { return localStorage.getItem(TOKEN_KEY); }
export function setToken(token) { localStorage.setItem(TOKEN_KEY, token); }
export function clearToken() { localStorage.removeItem(TOKEN_KEY); }
