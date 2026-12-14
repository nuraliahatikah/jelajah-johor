/** REST API router — shared by Vercel serverless function and local dev server. */
import { store, verifyPassword } from './store.js';
import { runExplorer, corridorEtas } from './explorer.js';
function stripSsm(op) {
    if (!op || typeof op !== 'object')
        return op;
    const { ssmDocumentData, ssmDocumentName, ssmDocumentType, ssmDocumentSize, ...rest } = op;
    return rest;
}
function ok(json, status = 200) { return { status, json }; }
function err(status, message) { return { status, json: { error: message } }; }
function auth(req) {
    if (!req.token)
        return null;
    return store.getSession(req.token);
}
function requireRole(req, roles) {
    const session = auth(req);
    if (!session)
        return err(401, 'Login required.');
    if (!roles.includes(session.role))
        return err(403, 'Insufficient permissions for this role.');
    return session;
}
/** Inner router — returns an ApiResponse or null if route not matched. */
/** Public entry: runs the router, then flushes the durable push for mutations
 *  so the data is in Blob BEFORE the HTTP response reaches the client. */
export async function handleApi(req) {
    // NEW SSM SYSTEM: ensure first-class application tables are migrated, and converge
    // with the shared store (no-op unless DATA_SYNC_URL is configured)
    await store.ready;
    await store.ensureSynced();
    const response = await handleApiInner(req);
    if (req.method !== 'GET') {
        await store.flushPending(); // durable write completes before the client is told "success"
    }
    return response;
}
async function handleApiInner(req) {
    const { method, path } = req;
    const seg = path.replace(/^\/api\//, '').split('/').filter(Boolean);
    const [root, id, action] = seg;
    /* ---------- public: stations / destinations / corridor ---------- */
    if (root === 'stations' && method === 'GET')
        return ok({ stations: store.getStations(), etas: corridorEtas() });
    if (root === 'destinations' && id && method === 'GET') {
        const d = store.getDestination(id);
        return d ? ok({ destination: d }) : err(404, 'Destination not found.');
    }
    if (root === 'destinations' && method === 'GET') {
        return ok({ destinations: store.getDestinations() });
    }
    /* ---------- public: operators (by-id before list) ---------- */
    if (root === 'operators' && id && method === 'GET') {
        const op = store.getOperator(id);
        if (!op)
            return err(404, 'Operator not found.');
        const session = auth(req);
        const isOwner = session && (session.email === op.ownerEmail || session.role === 'admin');
        return ok({ operator: stripSsm(op), reviews: store.getReviews(id), saved: session ? store.isSaved(session.email, id) : false,
            canManage: !!isOwner });
    }
    if (root === 'operators' && method === 'GET') {
        return ok({ operators: store.getOperators({ status: 'live' }).map(stripSsm) });
    }
    // search (public)
    if (root === 'search' && method === 'POST') {
        const { q, category, district } = req.body ?? {};
        let list = store.getOperators({ status: 'live' }).map(stripSsm);
        if (category)
            list = list.filter(o => o.category === category);
        if (district)
            list = list.filter(o => o.district === district);
        if (q)
            list = list.filter(o => `${o.name} ${o.description} ${o.location}`.toLowerCase().includes(String(q).toLowerCase()));
        return ok({ operators: list });
    }
    /* ---------- auth ---------- */
    if (root === 'auth' && id === 'login' && method === 'POST') {
        const { email, password } = req.body ?? {};
        const user = email ? store.getUser(String(email)) : undefined;
        if (!user || !password || !verifyPassword(String(password), user.passwordHash)) {
            store.audit(String(email ?? 'unknown'), 'unknown', 'failed_login', `Failed login attempt for ${email}`, null);
            return err(401, 'Wrong email or password.');
        }
        const token = store.createSession(user.email, user.role);
        store.touchLastLogin(user.email);
        store.audit(user.email, user.role, 'login', `${user.name} signed in`, null);
        return ok({ token, user: { email: user.email, name: user.name, role: user.role, accountType: user.accountType ?? null } });
    }
    if (root === 'auth' && id === 'register' && method === 'POST') {
        const { email, name, password, role } = req.body ?? {};
        if (!email || !name || !password)
            return err(400, 'Email, name and password are required.');
        if (!/\S+@\S+\.\S+/.test(email))
            return err(400, 'Enter a valid email.');
        if (String(password).length < 6)
            return err(400, 'Password must be at least 6 characters.');
        if (store.getUser(email))
            return err(409, 'An account with this email already exists.');
        const r = role === 'owner' ? 'owner' : 'visitor';
        const user = store.addUser(String(email), String(name), r, String(password));
        const token = store.createSession(user.email, user.role);
        store.audit(user.email, user.role, 'register_account', `${user.name} created a ${r} account`, user.id);
        store.notifyRole('admin', 'system', 'New user registration', `${user.name} (${r}) registered.`, user.id);
        return ok({ token, user: { email: user.email, name: user.name, role: user.role } }, 201);
    }
    if (root === 'auth' && id === 'me' && method === 'GET') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        const user = store.getUser(session.email);
        return ok({ user: { email: user.email, name: user.name, role: user.role } });
    }
    if (root === 'auth' && id === 'logout' && method === 'POST') {
        const session = auth(req);
        if (session)
            store.audit(session.email, session.role, 'logout', `${session.email} signed out`, null);
        if (req.token)
            store.destroySession(req.token);
        return ok({ ok: true });
    }
    /* ---------- explorer (public, explainable) ---------- */
    if (root === 'explorer' && method === 'POST') {
        const b = req.body ?? {};
        const q = {
            location: String(b.location ?? ''),
            stationId: b.stationId ?? 'KLG',
            duration: b.duration ?? '4 hours',
            budget: b.budget != null && b.budget !== '' ? Number(b.budget) : null,
            pax: Math.max(1, Number(b.pax) || 1),
            interests: (b.interests ?? ['Food']),
            walkableOnly: !!b.walkableOnly,
        };
        return ok(runExplorer(q));
    }
    if (root === 'timetable' && id && method === 'GET') {
        const { nextDepartures, FARES_FROM_JB } = await import('./ets.js');
        const station = store.getStations().find(s => s.id === id);
        if (!station)
            return err(404, 'Station not found.');
        return ok({
            station,
            departures: nextDepartures(station.name, 4),
            fareFromJb: FARES_FROM_JB[station.name] ?? null,
            label: 'Demo timetable following the published KTM ETS pattern. Confirm live times at ktmb.com.',
        });
    }
    if (root === 'corridor' && method === 'GET') {
        return ok({
            stations: store.getStations(),
            etas: corridorEtas(),
            operatorsByStation: Object.fromEntries(store.getStations().map(s => [s.id, store.getOperators({ status: 'live', stationId: s.id })])),
        });
    }
    /* ---------- authenticated: bookings / reviews / collections / plans ---------- */
    if (root === 'bookings') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        if (method === 'GET')
            return ok({ bookings: store.getBookings(session.email) });
        if (method === 'POST') {
            const { operatorId, time, pax, amount } = req.body ?? {};
            const op = operatorId ? store.getOperator(operatorId) : undefined;
            if (!op)
                return err(404, 'Operator not found.');
            const b = store.addBooking({
                operatorId: op.id, userEmail: session.email,
                date: new Date().toISOString().slice(0, 10),
                time: String(time ?? '10:00'), pax: Math.max(1, Number(pax) || 1),
                amount: Number(amount) || op.priceMin, status: 'confirmed',
            });
            return ok({ booking: b }, 201);
        }
    }
    if (root === 'reviews' && id === undefined && method === 'POST') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required to review.');
        const { operatorId, rating, text } = req.body ?? {};
        const op = operatorId ? store.getOperator(operatorId) : undefined;
        if (!op)
            return err(404, 'Operator not found.');
        const stars = Math.min(5, Math.max(1, Number(rating) || 5));
        const review = store.addReview({ operatorId: op.id, userEmail: session.email, rating: stars, text: String(text ?? ''), reply: null, replyAt: null });
        store.notify(op.ownerEmail, 'review', 'New customer review', `${stars}★ review received for ${op.name}.`, review.id);
        return ok({ review }, 201);
    }
    if (root === 'collections') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        if (method === 'GET')
            return ok({ collections: store.getCollections(session.email) });
        if (method === 'POST' && id === 'toggle') {
            const { operatorId } = req.body ?? {};
            if (!store.getOperator(operatorId))
                return err(404, 'Operator not found.');
            return ok({ saved: store.toggleCollection(session.email, operatorId) });
        }
    }
    if (root === 'plans') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        if (method === 'GET')
            return ok({ plans: store.getPlans(session.email) });
        if (method === 'POST') {
            const { stationId, duration, budget, interests, stopIds, totalRm } = req.body ?? {};
            const plan = store.addPlan({
                userEmail: session.email, stationId: stationId ?? 'KLG',
                duration: String(duration ?? '4 hours'), budget: budget ?? null,
                interests: (interests ?? []), stopIds: stopIds ?? [],
                totalRm: Number(totalRm) || 0,
            });
            return ok({ plan }, 201);
        }
    }
    /* ---------- SSM verification + publication ---------- */
    const SSM_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
    const SSM_TYPES = {
        'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png',
    };
    /** magic-byte validation: PDF %PDF-, JPEG FF D8 FF, PNG signature */
    function validateSsmPayload(dataUrl) {
        const m = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl);
        if (!m)
            return { ok: false, error: 'Document must be uploaded as a base64 data URL.' };
        const mime = m[1], base64 = m[2];
        if (!SSM_TYPES[mime])
            return { ok: false, error: 'Only PDF, JPG, JPEG or PNG documents are accepted.' };
        const size = Math.floor(base64.length * 0.75);
        if (size > SSM_MAX_BYTES)
            return { ok: false, error: 'Document exceeds the 10 MB limit.' };
        if (size < 100)
            return { ok: false, error: 'Document appears to be empty or corrupt.' };
        const head = Buffer.from(base64.slice(0, 24), 'base64');
        const isPdf = head.slice(0, 4).toString('latin1') === '%PDF';
        const isJpg = head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF;
        const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47;
        if (mime === 'application/pdf' && !isPdf)
            return { ok: false, error: 'File content is not a valid PDF.' };
        if (mime === 'image/jpeg' && !isJpg)
            return { ok: false, error: 'File content is not a valid JPEG image.' };
        if (mime === 'image/png' && !isPng)
            return { ok: false, error: 'File content is not a valid PNG image.' };
        return { ok: true, mime, base64, size };
    }
    /** Owner submits the SSM document (ownership enforced in store.submitSsm). */
    if (root === 'owner' && id === 'ssm' && action === undefined && method === 'POST') {
        const sess = requireRole(req, ['owner', 'admin']);
        if ('status' in sess)
            return sess;
        const sessUser = store.getUser(sess.email);
        if (sessUser && sessUser.accountType === 'public')
            return err(403, 'Public accounts cannot submit business SSM applications. Register your business first.');
        const b = req.body ?? {};
        const { operatorId, legalName, entityType, registrationNumber } = b;
        if (!operatorId || !legalName || !entityType || !registrationNumber) {
            return err(400, 'Legal name, entity type and registration number are required.');
        }
        if (!b.document)
            return err(400, 'An SSM document file is required.');
        const v = validateSsmPayload(String(b.document));
        if (!v.ok)
            return err(400, v.error);
        // the submission must reference an owned business
        const target = store.getOperator(String(operatorId));
        if (!target)
            return err(404, 'Listing not found.');
        if (target.ownerEmail !== sess.email && sess.role !== 'admin')
            return err(403, 'Not your listing.');
        const res = store.submitSsmApplication({
            operatorId: String(operatorId), ownerEmail: sess.email,
            ownerUserId: sessUser?.id,
            legalName: String(legalName), entityType: String(entityType), registrationNumber: String(registrationNumber),
            registrationDate: b.registrationDate ?? null, registrationExpiryDate: b.registrationExpiryDate ?? null,
            registeredAddress: b.registeredAddress ?? null, operatingAddress: b.operatingAddress ?? null,
            documentName: String(b.documentName ?? 'ssm-document'), documentType: v.mime,
            documentData: v.base64, documentSize: v.size,
        });
        if (!res.ok) {
            if (res.error === 'not_found')
                return err(404, 'Listing not found.');
            if (res.error === 'not_owner')
                return err(403, 'Not your listing.');
            return err(400, 'Submission failed.');
        }
        store.audit(sess.email, sess.role, 'ssm_submit', `SSM application ${res.application.id} submitted for ${target.name}`, res.application.id);
        return ok({ ok: true, application: res.application }, 201);
    }
    /** Secure document access: owner of the record, gov, or admin only. Never public. */
    if (root === 'owner' && id === 'ssm' && action === 'document' && method === 'GET') {
        const sess = requireRole(req, ['owner', 'gov', 'admin']);
        if ('status' in sess)
            return sess;
        const opId = String(req.query?.operatorId ?? '');
        const op = store.getOperator(opId);
        if (!op)
            return err(404, 'Listing not found.');
        const allowed = sess.role === 'gov' || sess.role === 'admin' || op.ownerEmail === sess.email;
        if (!allowed)
            return err(403, 'Access denied — this document is private.');
        // NEW: current document version from the application record
        const app = store.listSsmApplications().find(a => a.businessId === opId);
        if (app) {
            const docs = store.listSsmDocuments(app.id);
            const current = docs[docs.length - 1];
            if (current) {
                store.audit(sess.email, sess.role, 'ssm_document_access', `Viewed SSM document v${current.version} of ${op.name}`, op.id);
                return ok({
                    fileName: current.fileName, mimeType: current.mimeType, version: current.version,
                    versions: docs.map(d => ({ version: d.version, fileName: d.fileName, uploadedAt: d.uploadedAt, uploadedBy: d.uploadedBy })),
                    dataUrl: `data:${current.mimeType};base64,${current.dataBase64}`,
                    size: current.size, uploadedAt: current.uploadedAt,
                });
            }
        }
        if (!op.ssmDocumentData)
            return err(404, 'No SSM document on file.');
        store.audit(sess.email, sess.role, 'ssm_document_access', `Viewed SSM document of ${op.name}`, op.id);
        return ok({
            fileName: op.ssmDocumentName, mimeType: op.ssmDocumentType,
            dataUrl: `data:${op.ssmDocumentType};base64,${op.ssmDocumentData}`,
            size: op.ssmDocumentSize, uploadedAt: op.ssmSubmittedAt,
        });
    }
    /** Owner-scoped SSM history for their own businesses (also used by gov/admin queues via /ssm/queue). */
    if (root === 'owner' && id === 'ssm' && action === 'history' && method === 'GET') {
        const sess = requireRole(req, ['owner', 'admin']);
        if ('status' in sess)
            return sess;
        const mineBizIds = store.getOperators().filter(o => o.ownerEmail === sess.email).map(o => o.id);
        const myApplications = store.listSsmApplications().filter(a => mineBizIds.includes(a.businessId));
        const mineAppIds = myApplications.map(a => a.id);
        // NEW model: decisions live on the application records; fall back to legacy events
        const decisions = store.db_ssmDecisionsSafe().filter(d => mineAppIds.includes(d.applicationId));
        const legacy = store.getSsmEvents().filter(e => mineBizIds.includes(e.operatorId));
        const events = decisions.length ? decisions.map(d => ({
            id: d.id, operatorId: d.applicationId, actor: d.officerId, actorRole: d.officerRole,
            action: d.decision, fromSsm: d.previousStatus, toSsm: d.newStatus, note: d.notes, createdAt: d.decidedAt,
        })) : legacy;
        return ok({ events });
    }
    /** Temporary diagnostics for the durable store connection (admin only). */
    if (root === 'ssm' && id === 'blobtest' && method === 'POST') {
        const sess = requireRole(req, ['admin']);
        if ('status' in sess)
            return sess;
        const out = { configured: !!process.env.BLOB_STORE_ID, rw: !!process.env.BLOB_READ_WRITE_TOKEN };
        try {
            const blobMod = await import('@vercel/blob');
            const res = await blobMod.put('ssm-state/write-test.txt', 'test ' + new Date().toISOString(), {
                access: 'private', allowOverwrite: true, token: process.env.BLOB_READ_WRITE_TOKEN,
            });
            out.putUrl = res.url;
            out.putOk = true;
        }
        catch (e) {
            out.putOk = false;
            out.putError = String(e?.message ?? e).slice(0, 400);
        }
        try {
            const blobMod2 = await import('@vercel/blob');
            const listing = await blobMod2.list({ prefix: 'ssm-state/', token: process.env.BLOB_READ_WRITE_TOKEN });
            out.blobs = (listing.blobs ?? []).map((b) => ({ pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt }));
        }
        catch (e) {
            out.listError = String(e?.message ?? e).slice(0, 200);
        }
        return ok(out);
    }
    /** Temporary diagnostics for the durable store connection (admin only). */
    if (root === 'ssm' && id === 'diagnostics' && method === 'GET') {
        const sess = requireRole(req, ['admin']);
        if ('status' in sess)
            return sess;
        let blobResult = { configured: !!process.env.BLOB_STORE_ID, readWriteToken: !!process.env.BLOB_READ_WRITE_TOKEN, oidc: !!process.env.VERCEL_OIDC_TOKEN, storeId: process.env.BLOB_STORE_ID ?? null };
        if (blobResult.configured) {
            try {
                const blobMod = await import('@vercel/blob');
                const listing = await blobMod.list({ prefix: 'ssm-state/', token: process.env.BLOB_READ_WRITE_TOKEN });
                blobResult.tokenUsed = true;
                blobResult.blobs = (listing.blobs ?? []).map((b) => ({ pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt }));
            }
            catch (e) {
                blobResult.error = String(e?.message ?? e).slice(0, 300);
            }
        }
        return ok(blobResult);
    }
    /** Gov/Admin: SSM verification queue + full history. */
    if (root === 'ssm' && id === 'queue' && method === 'GET') {
        const sess = requireRole(req, ['gov', 'admin']);
        if ('status' in sess)
            return sess;
        // NEW model: applications carry everything; document bytes excluded (fetched via the document endpoint)
        const applications = store.listSsmApplications().map(a => ({ ...a, documents: undefined }));
        return ok({
            queue: applications,
            documents: store.listSsmApplications().map(a => ({ applicationId: a.id,
                versions: store.listSsmDocuments(a.id).map(d => ({ version: d.version, fileName: d.fileName, mimeType: d.mimeType, size: d.size, uploadedAt: d.uploadedAt, uploadedBy: d.uploadedBy })) })),
            events: store.getSsmEvents(),
        });
    }
    /** Gov/Admin: SSM review actions. Backend-enforced (owner/visitor get 403 from requireRole). */
    if (root === 'ssm' && id === 'review' && action && method === 'POST') {
        const sess = requireRole(req, ['gov', 'admin']);
        if ('status' in sess)
            return sess;
        const ref = String(req.body?.operatorId ?? req.body?.applicationId ?? '');
        const note = String(req.body?.note ?? '');
        const valid = ['review', 'approve', 'reject', 'resubmission', 'flag_expired', 'note'];
        if (!valid.includes(action))
            return err(400, 'Unknown review action.');
        // action -> decision mapping (the decision engine expects past-tense decisions)
        const decisionMap = {
            review: 'review_started', approve: 'approved', reject: 'rejected',
            resubmission: 'resubmission_requested', flag_expired: 'expired_flagged', note: 'note_added',
        };
        const decision = decisionMap[action];
        // resolve: application id first, then legacy business id
        let appId = ref;
        if (!store.getSsmApplication(ref)) {
            const byBiz = store.listSsmApplications().find(a => a.businessId === ref);
            if (byBiz)
                appId = byBiz.id;
        }
        const officer = { id: sess.email, role: sess.role, name: store.getUser(sess.email)?.name ?? sess.email };
        const res = store.decideSsmApplication(appId, decision, officer, note);
        if (!res.ok) {
            if (res.error === 'not_found')
                return err(404, 'Application not found.');
            if (res.error === 'invalid_transition')
                return err(400, 'That action is not valid for this application\'s current status.');
            if (res.error === 'reason_required')
                return err(400, 'A reason is required for rejection or resubmission requests.');
            return err(400, 'Review action failed.');
        }
        store.audit(sess.email, sess.role, `ssm_${action}`, `SSM ${action} on application ${appId}${note ? ': ' + note : ''}`, appId);
        return ok({ application: res.application });
    }
    /** Owner publishes after SSM approval — blocked with a clear message until eligible. */
    if (root === 'owner' && id === 'publish' && method === 'POST') {
        const sess = requireRole(req, ['owner', 'admin']);
        if ('status' in sess)
            return sess;
        const sessUser = store.getUser(sess.email);
        if (sessUser && sessUser.accountType === 'public')
            return err(403, 'Public accounts cannot publish businesses.');
        const operatorId = String(req.body?.operatorId ?? '');
        const res = store.publishOperator(operatorId, sess.email);
        if (!res.ok) {
            if (res.error === 'not_found')
                return err(404, 'Listing not found.');
            if (res.error === 'not_owner')
                return err(403, 'Not your listing.');
            if (res.error === 'ssm_not_approved')
                return err(403, 'Your business cannot be published yet. Please submit your SSM registration document and wait for verification approval.');
            if ((res.error ?? '').startsWith('incomplete_profile')) {
                return err(400, 'Your business profile is incomplete: missing ' + (res.error ?? '').split(':')[1] + '.');
            }
            return err(400, 'Publish failed.');
        }
        store.audit(sess.email, sess.role, 'publish_business', `Published ${res.operator.name} live`, operatorId);
        return ok({ operator: stripSsm(res.operator) });
    }
    /** Owner (or admin) unpublishes a live business. */
    if (root === 'owner' && id === 'unpublish' && method === 'POST') {
        const sess = requireRole(req, ['owner', 'admin']);
        if ('status' in sess)
            return sess;
        const operatorId = String(req.body?.operatorId ?? '');
        const res = store.unpublishOperator(operatorId, sess.email, sess.role);
        if (!res.ok) {
            if (res.error === 'not_found')
                return err(404, 'Listing not found.');
            if (res.error === 'not_owner')
                return err(403, 'Not your listing.');
            if (res.error === 'not_live')
                return err(400, 'This business is not currently live.');
            return err(400, 'Unpublish failed.');
        }
        store.audit(sess.email, sess.role, 'unpublish_business', `Unpublished ${res.operator.name}`, operatorId);
        return ok({ operator: stripSsm(res.operator) });
    }
    /* ---------- owner: my listings ---------- */
    if (root === 'owner' && id === 'listings' && method === 'GET') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const mine = store.getOperators().map(stripSsm).map((o) => ({ ...o, ssmSubmissionId: store.getSsmSubmissionId(o.id) })).filter((o) => o.ownerEmail === s.email);
        const bookings = mine.flatMap(op => store.getBookingsForOperator(op.id));
        return ok({ listings: mine, bookings, stats: { listings: mine.length, bookings: bookings.length } });
    }
    /** Account-type registration: business (creates linked business profile) or public. */
    if (root === 'auth' && id === 'register-account' && method === 'POST') {
        const b = req.body ?? {};
        const { email, name, password, accountType } = b;
        if (!email || !name || !password || !accountType)
            return err(400, 'Email, name, password and account type are required.');
        if (accountType !== 'business' && accountType !== 'public')
            return err(400, 'Account type must be business or public.');
        if (!/\S+@\S+\.\S+/.test(email))
            return err(400, 'Enter a valid email.');
        if (String(password).length < 6)
            return err(400, 'Password must be at least 6 characters.');
        if (accountType === 'business' && (!b.business?.name || !b.business?.category || !b.business?.district)) {
            return err(400, 'Business name, category and district are required for a Business Account.');
        }
        const res = store.registerAccount({
            email: String(email), name: String(name), phone: b.phone ? String(b.phone) : undefined,
            password: String(password), accountType,
            business: b.business ? {
                name: String(b.business.name), category: String(b.business.category),
                registrationType: b.business.registrationType ? String(b.business.registrationType) : undefined,
                registrationNumber: b.business.registrationNumber ? String(b.business.registrationNumber) : undefined,
                address: b.business.address ? String(b.business.address) : undefined,
                district: String(b.business.district), contactNumber: b.business.contactNumber ? String(b.business.contactNumber) : undefined,
                email: b.business.email ? String(b.business.email) : undefined,
                description: b.business.description ? String(b.business.description) : undefined,
            } : undefined,
        });
        if (!res.ok) {
            if (res.error === 'email_exists')
                return err(409, 'An account with this email already exists.');
            if (res.error === 'business_fields_required')
                return err(400, 'Business name, category and district are required.');
            return err(400, 'Registration failed.');
        }
        const token = store.createSession(res.user.email, res.user.role);
        store.touchLastLogin(res.user.email);
        store.audit(res.user.email, res.user.role, 'register_account', `${res.user.name} registered a ${accountType} account${res.business ? ' with business ' + res.business.name : ''}`, res.user.id);
        if (res.business)
            store.notifyRole('gov', 'ssm', 'New business registered', `${res.business.name} (${res.business.district}) registered and awaits SSM submission.`, res.business.id);
        return ok({
            token, user: { email: res.user.email, name: res.user.name, role: res.user.role, accountType },
            business: res.business ? { id: res.business.id, name: res.business.name, ssmVerificationStatus: res.business.ssmVerificationStatus, publicationStatus: res.business.publicationStatus } : null,
        }, 201);
    }
    /** Public user upgrades to a Business Owner (same credentials, new linked business). */
    if (root === 'auth' && id === 'upgrade-business' && method === 'POST') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        const b = req.body ?? {};
        if (!b.business?.name || !b.business?.category || !b.business?.district) {
            return err(400, 'Business name, category and district are required.');
        }
        const res = store.upgradeToBusiness(session.email, {
            name: String(b.business.name), category: String(b.business.category), district: String(b.business.district),
            registrationType: b.business.registrationType ? String(b.business.registrationType) : undefined,
            registrationNumber: b.business.registrationNumber ? String(b.business.registrationNumber) : undefined,
            address: b.business.address ? String(b.business.address) : undefined,
            contactNumber: b.business.contactNumber ? String(b.business.contactNumber) : undefined,
            email: b.business.email ? String(b.business.email) : undefined,
            description: b.business.description ? String(b.business.description) : undefined,
        });
        if (!res.ok) {
            if (res.error === 'already_business')
                return err(409, 'This account is already a Business Account with a linked business.');
            if (res.error === 'no_user')
                return err(404, 'Account not found.');
            return err(400, 'Upgrade failed.');
        }
        const user = store.getUser(session.email);
        store.audit(session.email, user.role, 'upgrade_business', `Registered business ${res.business.name}`, res.business.id);
        store.notifyRole('gov', 'ssm', 'New business registered', `${res.business.name} (${res.business.district}) registered and awaits SSM submission.`, res.business.id);
        return ok({
            user: { email: user.email, name: user.name, role: user.role, accountType: user.accountType },
            business: { id: res.business.id, name: res.business.name, ssmVerificationStatus: res.business.ssmVerificationStatus, publicationStatus: res.business.publicationStatus },
        });
    }
    /* owner resubmission must precede the generic create route (both POST /owner/listings/…) */
    if (root === 'owner' && id === 'listings' && action === 'resubmit' && method === 'POST') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const operatorId = String(req.body?.operatorId ?? '');
        const op = store.getOperator(operatorId);
        if (!op)
            return err(404, 'Listing not found.');
        if (op.ownerEmail !== s.email && s.role !== 'admin')
            return err(403, 'Not your listing.');
        // apply optional corrections alongside the resubmission
        if (req.body?.patch && typeof req.body.patch === 'object') {
            store.updateOperator(operatorId, req.body.patch, s.role);
        }
        const res = store.verificationAction(operatorId, 'resubmit', s.email, s.role, String(req.body?.note ?? ''));
        if (res.error)
            return err(400, 'This listing cannot be resubmitted in its current status.');
        store.audit(s.email, s.role, 'resubmit_listing', `Resubmitted ${op.name}`, operatorId);
        store.notifyRole('gov', 'verification', 'Application resubmitted', `${op.name} was corrected and awaits verification.`, operatorId);
        return ok({ operator: res.operator });
    }
    if (root === 'owner' && id === 'listings' && method === 'POST') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const b = req.body ?? {};
        const { name, description } = b;
        if (!name || !description)
            return err(400, 'Name and description are required.');
        const facilities = String(b.facilities ?? '').split(',').map((f) => f.trim()).filter(Boolean);
        const op = store.addOperator({
            name: String(name), category: (b.category ?? 'Food'),
            district: String(b.district ?? 'Kluang'), stationId: b.stationId ?? 'KLG',
            distanceKm: b.distanceKm != null ? Number(b.distanceKm) : null,
            location: String(b.location ?? b.address ?? b.district ?? ''),
            description: String(description),
            priceMin: Number(b.priceMin) || 0, priceMax: Number(b.priceMax) || Number(b.priceMin) || 0,
            ownerEmail: s.email, whatsapp: String(b.whatsapp ?? ''),
            phone: b.phone ? String(b.phone) : undefined,
            address: b.address ? String(b.address) : undefined,
            website: b.website ? String(b.website) : undefined,
            facebook: b.facebook ? String(b.facebook) : undefined,
            operatingDays: b.operatingDays ? String(b.operatingDays) : undefined,
            openHours: b.openHours ? String(b.openHours) : undefined,
            closeHours: b.closeHours ? String(b.closeHours) : undefined,
            facilities: facilities.length ? facilities : undefined,
            sourceUrl: b.sourceUrl ? String(b.sourceUrl) : undefined,
            dataSource: 'owner',
            dataNote: 'Owner-submitted information — pending council verification.',
            status: 'pending', ssmVerified: false, ssmNumber: null,
            verifiedBy: null, verifiedAt: null, rejectionReason: null,
        });
        store.audit(s.email, s.role, 'create_listing', `Created listing ${op.name}`, op.id);
        store.notifyRole('gov', 'verification', 'New listing submitted', `${op.name} (${op.district}) awaits council verification.`, op.id);
        return ok({ operator: op }, 201);
    }
    if (root === 'owner' && id === 'listings' && action && method === 'PATCH') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const op = store.getOperator(action);
        if (!op)
            return err(404, 'Operator not found.');
        if (op.ownerEmail !== s.email && s.role !== 'admin')
            return err(403, 'Not your listing.');
        const updated = store.updateOperator(action, req.body ?? {}, s.role);
        return ok({ operator: updated });
    }
    if (root === 'owner' && id === 'listings' && action && method === 'DELETE') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const op = store.getOperator(action);
        if (!op)
            return err(404, 'Not found.');
        if (op.ownerEmail !== s.email && s.role !== 'admin')
            return err(403, 'Not your listing.');
        return store.deleteOperator(action, s.role) ? ok({ ok: true }) : err(500, 'Delete failed.');
    }
    /* ---------- owner: reviews for my operators ---------- */
    if (root === 'owner' && id === 'reviews' && method === 'GET') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const mine = store.getOperators().filter(o => o.ownerEmail === s.email).map(o => o.id);
        return ok({ reviews: store.getReviews().filter(r => mine.includes(r.operatorId)) });
    }
    if (root === 'reviews' && id && action === 'reply' && method === 'POST') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const reply = String(req.body?.reply ?? '');
        if (!reply)
            return err(400, 'Reply text is required.');
        // verify the review belongs to an operator owned by this user
        const review = store.getReviews().find(r => r.id === id);
        if (!review)
            return err(404, 'Review not found.');
        const op = store.getOperator(review.operatorId);
        if (!op)
            return err(404, 'Operator not found.');
        if (s.role !== 'admin' && op.ownerEmail !== s.email)
            return err(403, 'Not your listing.');
        return ok({ review: store.replyReview(id, reply) });
    }
    if (root === 'auth' && id === 'password' && method === 'POST') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        const { currentPassword, newPassword } = req.body ?? {};
        if (!currentPassword || !newPassword)
            return err(400, 'Current and new password are required.');
        const res = store.changePassword(session.email, String(currentPassword), String(newPassword));
        if (res === 'wrong_current')
            return err(403, 'Current password is incorrect.');
        if (res === 'weak')
            return err(400, 'New password must be at least 6 characters.');
        store.audit(session.email, session.role, 'change_password', 'Password changed', null);
        return ok({ ok: true });
    }
    if (root === 'auth' && id === 'profile' && method === 'PATCH') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        const name = String(req.body?.name ?? '').trim();
        const u = store.updateUserName(session.email, name);
        if (!u)
            return err(400, 'A valid display name is required.');
        store.audit(session.email, session.role, 'update_profile', 'Updated display name', null);
        return ok({ user: { email: u.email, name: u.name, role: u.role } });
    }
    /* ---------- notifications (auth) ---------- */
    if (root === 'notifications' && method === 'GET') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        return ok({ notifications: store.getNotifications(session.email) });
    }
    if (root === 'notifications' && id === 'read-all' && method === 'POST') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        const count = store.markAllNotificationsRead(session.email, session.role);
        return ok({ ok: true, count });
    }
    if (root === 'notifications' && id && method === 'POST') {
        const session = auth(req);
        if (!session)
            return err(401, 'Login required.');
        store.markNotificationRead(id);
        return ok({ ok: true });
    }
    /* ---------- owner: booking status + revenue ---------- */
    if (root === 'owner' && id === 'bookings' && method === 'GET') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        return ok({ bookings: store.getBookingsForOwner(s.email) });
    }
    if (root === 'owner' && id === 'bookings' && action && method === 'POST') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        const status = action; // confirm | reject | complete
        const b = store.setBookingStatus(req.body?.bookingId ?? '', status === 'confirm' ? 'confirmed' : status === 'reject' ? 'cancelled' : 'completed', s.email, s.role);
        return b ? ok({ booking: b }) : err(404, 'Booking not found or not yours.');
    }
    if (root === 'owner' && id === 'revenue' && method === 'GET') {
        const s = requireRole(req, ['owner', 'admin']);
        if ('status' in s)
            return s;
        return ok({ revenue: store.getOwnerRevenue(s.email), transactions: store.getTransactions(s.email) });
    }
    /* ---------- gov: verification + intelligence ---------- */
    if (root === 'gov' && id === 'queue' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({ pending: store.getOperators({ status: 'pending' }) });
    }
    /* unified verification workflow: review | approve | reject | correction | note */
    /** Gov Verification page actions — routed through the NEW SSM decision engine so
     *  there is exactly ONE decision path (the old dual-write was the root cause of
     *  approval/status desynchronization between portals). */
    if (root === 'gov' && id === 'verify' && action && method === 'POST') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const operatorId = String(req.body?.operatorId ?? '');
        const note = String(req.body?.note ?? '');
        if ((action === 'reject' || action === 'correction') && !note.trim()) {
            return err(400, 'A reason is required for rejection or correction requests.');
        }
        // map legacy verification actions onto SSM decisions
        const map = {
            review: 'review_started', approve: 'approved', reject: 'rejected',
            correction: 'resubmission_requested', note: 'note_added',
        };
        const decision = map[action];
        if (!decision)
            return err(400, 'Unknown verification action.');
        // resolve the application: existing record for this business, else create on demand
        const existing = store.listSsmApplications().find(a => a.businessId === operatorId);
        let app = existing;
        if (!app) {
            const target = store.getOperator(operatorId);
            if (!target)
                return err(404, 'Listing not found.');
            const submit = store.submitSsmApplication({
                operatorId, ownerEmail: target.ownerEmail,
                ownerUserId: store.getUser(target.ownerEmail)?.id,
                legalName: target.ssmLegalName ?? target.name, entityType: target.ssmEntityType ?? 'Business Registration Certificate (ROB)',
                registrationNumber: target.ssmNumber ?? 'NOT-PROVIDED',
                registeredAddress: target.address ?? null, operatingAddress: target.address ?? null,
                documentName: 'migrated-record', documentType: 'application/pdf',
                documentData: '', documentSize: 0,
            });
            if (!submit.ok)
                return err(400, 'Could not create the application record for this business.');
            app = submit.application;
        }
        if (!app)
            return err(500, 'Could not resolve the SSM application for this business.');
        const officer = { id: s.email, role: s.role, name: store.getUser(s.email)?.name ?? s.email };
        const res = store.decideSsmApplication(app.id, decision, officer, note);
        if (!res.ok) {
            if (res.error === 'not_found')
                return err(404, 'Application not found.');
            if (res.error === 'invalid_transition')
                return err(400, 'That action is not valid for this application current status.');
            if (res.error === 'reason_required')
                return err(400, 'A reason is required for rejection or resubmission requests.');
            return err(400, 'Verification action failed.');
        }
        store.audit(s.email, s.role, `verify_${action}`, `${action} on ${res.application.businessName}${note ? ': ' + note : ''}`, operatorId);
        return ok({ operator: store.getOperator(operatorId), application: res.application });
    }
    if (root === 'gov' && id === 'history' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({ events: store.getVerificationEvents() });
    }
    if (root === 'gov' && id === 'programmes' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({ programmes: store.getProgrammes() });
    }
    if (root === 'gov' && id === 'programmes' && method === 'POST') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const b = req.body ?? {};
        if (!b.name)
            return err(400, 'Programme name is required.');
        const p = store.addProgramme({ ...b, createdBy: s.email });
        store.audit(s.email, s.role, 'create_programme', `Created programme ${p.name}`, p.id);
        return ok({ programme: p }, 201);
    }
    if (root === 'gov' && id === 'programmes' && action && method === 'PATCH') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const p = store.updateProgramme(action, req.body ?? {});
        if (!p)
            return err(404, 'Programme not found.');
        store.audit(s.email, s.role, 'update_programme', `Updated programme ${p.name}`, p.id);
        return ok({ programme: p });
    }
    if (root === 'gov' && id === 'programmes' && action && method === 'DELETE') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const okd = store.deleteProgramme(action);
        if (!okd)
            return err(404, 'Programme not found.');
        store.audit(s.email, s.role, 'delete_programme', `Deleted programme ${action}`, action);
        return ok({ ok: true });
    }
    if (root === 'gov' && id === 'datasets' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({ datasets: store.getDatasets() });
    }
    if (root === 'gov' && id === 'datasets' && action && method === 'PATCH') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const b = req.body ?? {};
        const d = store.updateDataset(action, {
            value: b.value != null ? String(b.value) : undefined,
            dataPeriod: b.dataPeriod ? String(b.dataPeriod) : undefined,
            status: b.status === 'official' ? 'official' : undefined,
            notes: b.notes ? String(b.notes) : undefined,
        });
        if (!d)
            return err(404, 'Dataset not found.');
        store.audit(s.email, s.role, 'update_dataset', `Updated dataset ${d.title}`, d.id);
        return ok({ dataset: d });
    }
    if (root === 'gov' && id === 'approve' && method === 'POST') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const opId = req.body?.operatorId;
        const op = opId ? store.setOperatorStatus(opId, 'live', s.email) : undefined;
        if (op) {
            store.audit(s.email, 'gov', 'approve_operator', `Approved ${op.name}`, op.id);
            store.notify(op.ownerEmail, 'verification', 'Listing approved ✅', `${op.name} is now live on the marketplace.`, op.id);
        }
        return op ? ok({ operator: op }) : err(404, 'Operator not found.');
    }
    if (root === 'gov' && id === 'reject' && method === 'POST') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const opId = req.body?.operatorId;
        const reason = String(req.body?.reason ?? 'Does not meet verification requirements.');
        const op = opId ? store.setOperatorStatus(opId, 'rejected', s.email, reason) : undefined;
        if (op) {
            store.audit(s.email, 'gov', 'reject_operator', `Rejected ${op.name}: ${reason}`, op.id);
            store.notify(op.ownerEmail, 'verification', 'Listing rejected ❌', `${op.name} was rejected. Reason: ${reason}`, op.id);
        }
        return op ? ok({ operator: op }) : err(404, 'Operator not found.');
    }
    if (root === 'gov' && id === 'ssm' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        const docs = store.getOperators().filter(o => o.ssmNumber).map(o => ({
            operatorId: o.id, business: o.name, ssmNumber: o.ssmNumber,
            verified: o.ssmVerified, district: o.district, owner: o.ownerEmail,
        }));
        return ok({ documents: docs });
    }
    if (root === 'gov' && id === 'businesses' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({ operators: store.getOperators().map(stripSsm) });
    }
    if (root === 'gov' && id === 'reports' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({
            generatedAt: new Date().toISOString(),
            label: 'Demo report from platform records',
            byDistrict: store.metricsByDistrict(),
            operators: store.getOperators().map(o => ({ id: o.id, name: o.name, district: o.district, category: o.category, status: o.status, ssmVerified: o.ssmVerified })),
        });
    }
    if (root === 'gov' && id === 'intel' && method === 'GET') {
        const s = requireRole(req, ['gov', 'admin']);
        if ('status' in s)
            return s;
        return ok({
            stats: store.stats(),
            byDistrict: store.metricsByDistrict(),
            label: 'Derived from demo platform records — not official tourism statistics.',
        });
    }
    /* ---------- admin: users + stats ---------- */
    if (root === 'admin' && id === 'users' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ users: store.getAllUsers().map(u => ({ ...u, passwordHash: undefined })) });
    }
    if (root === 'admin' && id === 'users' && action === undefined && method === 'POST') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const { email, name, role, password } = req.body ?? {};
        if (!email || !name || !password)
            return err(400, 'Email, name and password are required.');
        if (store.getUser(email))
            return err(409, 'Email already exists.');
        const user = store.addUser(String(email), String(name), (role ?? 'visitor'), String(password));
        store.audit(s.email, 'admin', 'create_user', `Created ${role} account for ${email}`, user.id);
        return ok({ user: { email: user.email, name: user.name, role: user.role } }, 201);
    }
    if (root === 'admin' && id === 'users' && action === 'role' && method === 'POST') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const { email, role } = req.body ?? {};
        if (!store.updateUserRole(email, role))
            return err(404, 'User not found.');
        store.audit(s.email, 'admin', 'assign_role', `${email} → ${role}`, email);
        return ok({ ok: true });
    }
    if (root === 'admin' && id === 'users' && action === 'status' && method === 'POST') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const { email, status } = req.body ?? {};
        if (!store.setUserStatus(email, status))
            return err(404, 'User not found.');
        store.audit(s.email, 'admin', status + '_account', `${email} ${status}`, email);
        return ok({ ok: true });
    }
    if (root === 'admin' && id === 'audit' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ logs: store.getAuditLogs() });
    }
    if (root === 'admin' && id === 'stats' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ stats: store.stats(), platform: store.getPlatformStats(), label: 'Demo dataset — seeded sample records.' });
    }
    /* destinations CMS */
    if (root === 'admin' && id === 'destinations' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ destinations: store.getDestinations() });
    }
    if (root === 'admin' && id === 'destinations' && method === 'POST') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const b = req.body ?? {};
        if (!b.name)
            return err(400, 'Destination name is required.');
        const d = store.addDestination(b);
        store.audit(s.email, s.role, 'create_destination', `Created destination ${d.name}`, d.id);
        return ok({ destination: d }, 201);
    }
    if (root === 'admin' && id === 'destinations' && action && method === 'PATCH') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const d = store.updateDestination(action, req.body ?? {});
        if (!d)
            return err(404, 'Destination not found.');
        store.audit(s.email, s.role, 'update_destination', `Updated destination ${d.name}`, d.id);
        return ok({ destination: d });
    }
    if (root === 'admin' && id === 'destinations' && action && method === 'DELETE') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const okd = store.deleteDestination(action);
        if (!okd)
            return err(404, 'Destination not found.');
        store.audit(s.email, s.role, 'delete_destination', `Deleted destination ${action}`, action);
        return ok({ ok: true });
    }
    /* announcements */
    if (root === 'admin' && id === 'announcements' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ announcements: store.getAnnouncements(), notifications: store.getNotifications(s.email) });
    }
    if (root === 'admin' && id === 'announcements' && method === 'POST') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const { title, message, audience } = req.body ?? {};
        if (!title || !message)
            return err(400, 'Title and message are required.');
        const a = store.addAnnouncement({ title: String(title), message: String(message), audience: (audience ?? 'all'), createdBy: s.email });
        store.audit(s.email, s.role, 'send_announcement', `Announcement "${a.title}" to ${a.audience}`, a.id);
        return ok({ announcement: a }, 201);
    }
    /* system settings */
    if (root === 'admin' && id === 'settings' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ settings: store.getSettings() });
    }
    if (root === 'admin' && id === 'settings' && method === 'PATCH') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const b = req.body ?? {};
        if (!b || typeof b !== 'object' || !Object.keys(b).length)
            return err(400, 'No settings supplied.');
        const settings = store.updateSettings(b);
        store.audit(s.email, s.role, 'update_settings', `Updated settings: ${Object.keys(b).join(', ')}`, null);
        return ok({ settings });
    }
    /* user detail: linked businesses + activity (admin) */
    if (root === 'admin' && id === 'user' && action && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const u = store.getAllUsers().find(x => x.email === action);
        if (!u)
            return err(404, 'User not found.');
        const businesses = store.getOperators().filter(o => o.ownerEmail === action)
            .map(o => ({ id: o.id, name: o.name, status: o.workflowStatus ?? o.status, district: o.district, category: o.category }));
        const activity = store.getAuditLogs().filter(l => l.userEmail === action).slice(-15).reverse();
        const bookings = store.getBookingsForOwner(action);
        return ok({ user: { ...u, passwordHash: undefined }, businesses, activity, bookings });
    }
    /* verification oversight: events + officer performance (read-only for admin) */
    if (root === 'admin' && id === 'verification' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        const events = store.getVerificationEvents();
        const byOfficer = {};
        for (const e of events)
            if (e.actorRole === 'gov' || e.actorRole === 'admin')
                byOfficer[e.actor] = (byOfficer[e.actor] ?? 0) + 1;
        return ok({ events, byOfficer, operators: store.getOperators().map(o => ({ id: o.id, name: o.name, status: o.workflowStatus ?? o.status, verifiedBy: o.verifiedBy, verifiedAt: o.verifiedAt, rejectionReason: o.rejectionReason, ownerEmail: o.ownerEmail, ssmVerificationStatus: o.ssmVerificationStatus ?? 'not_submitted', publicationStatus: o.publicationStatus ?? 'draft', ssmReviewedBy: o.ssmReviewedBy, ssmReviewedAt: o.ssmReviewedAt, ssmRejectionReason: o.ssmRejectionReason, publishedAt: o.publishedAt ?? null })) });
    }
    /* role definitions (read-only RBAC reference) */
    if (root === 'admin' && id === 'roles' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ roles: [
                { role: 'admin', access: 'All portals and modules; user, role, content, settings and audit management', enforced: 'Backend requireRole(admin) on every /api/admin route; cannot self-escalate beyond admin' },
                { role: 'gov', access: 'Government portal: verification workflow, directory, district/corridor intelligence, programmes, reports', enforced: 'Backend requireRole(gov, admin) on /api/gov routes' },
                { role: 'owner', access: 'Owner portal: own listings, bookings, revenue, reviews, profile only', enforced: 'Ownership checks on every listing/booking/revenue route (403 "Not your listing.")' },
                { role: 'visitor', access: 'Public website: browse, save, book, review', enforced: 'Public routes; booking/review require any session' },
            ] });
    }
    if (root === 'admin' && id === 'listings' && method === 'GET') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return ok({ operators: store.getOperators().map(stripSsm) });
    }
    if (root === 'admin' && id && method === 'DELETE') {
        const s = requireRole(req, ['admin']);
        if ('status' in s)
            return s;
        return store.deleteOperator(id, 'admin') ? ok({ ok: true }) : err(404, 'Not found.');
    }
    return null;
}
