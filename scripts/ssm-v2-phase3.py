# -*- coding: utf-8 -*-
"""Phase 3: rewire the API layer onto the new SSM model.
- handleApi awaits store.ready (migration) before processing
- POST /owner/ssm -> submitSsmApplication (new records)
- POST /ssm/review/:action -> decideSsmApplication keyed by APPLICATION id
- GET /ssm/queue -> returns applications + documents + decisions (new model)
- GET /owner/ssm/document -> serves the CURRENT document version from new tables
"""
p = 'server/api.ts'
s = open(p, encoding='utf-8').read()

# 1. ready-await at the top of handleApi
old = """export async function handleApi(req: ApiRequest): Promise<ApiResponse | null> {
  // converge with the shared store (no-op unless DATA_SYNC_URL is configured) so all
  // instances serve the latest revision — eliminates cross-instance split-brain
  await store.ensureSynced();"""
new = """export async function handleApi(req: ApiRequest): Promise<ApiResponse | null> {
  // NEW SSM SYSTEM: ensure first-class application tables are migrated, and converge
  // with the shared store (no-op unless DATA_SYNC_URL is configured)
  await store.ready;
  await store.ensureSynced();"""
assert s.count(old) == 1, "handleApi head"
s = s.replace(old, new)

# 2. submit route -> new model
old_start = s.index("  if (root === 'owner' && id === 'ssm' && action === undefined && method === 'POST') {")
old_end = s.index("  /** Secure document access", old_start)
old_block = s[old_start:old_end]
new_block = '''  if (root === 'owner' && id === 'ssm' && action === undefined && method === 'POST') {
    const sess = requireRole(req, ['owner', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    const sessUser = store.getUser(sess.email);
    if (sessUser && sessUser.accountType === 'public') return err(403, 'Public accounts cannot submit business SSM applications. Register your business first.');
    const b = req.body ?? {};
    const { operatorId, legalName, entityType, registrationNumber } = b;
    if (!operatorId || !legalName || !entityType || !registrationNumber) {
      return err(400, 'Legal name, entity type and registration number are required.');
    }
    if (!b.document) return err(400, 'An SSM document file is required.');
    const v = validateSsmPayload(String(b.document));
    if (!v.ok) return err(400, v.error);
    // the submission must reference an owned business
    const target = store.getOperator(String(operatorId));
    if (!target) return err(404, 'Listing not found.');
    if (target.ownerEmail !== sess.email && sess.role !== 'admin') return err(403, 'Not your listing.');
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
      if (res.error === 'not_found') return err(404, 'Listing not found.');
      if (res.error === 'not_owner') return err(403, 'Not your listing.');
      return err(400, 'Submission failed.');
    }
    store.audit(sess.email, sess.role, 'ssm_submit', `SSM application ${res.application!.id} submitted for ${target.name}`, res.application!.id);
    return ok({ ok: true, application: res.application }, 201);
  }

'''
s = s[:old_start] + new_block + s[old_end:]

# 3. document route: serve CURRENT version from the new tables (fallback legacy)
old_start = s.index("  if (root === 'owner' && id === 'ssm' && action === 'document' && method === 'GET') {")
old_end = s.index("  /** Owner-scoped SSM history", old_start)
new_doc = '''  if (root === 'owner' && id === 'ssm' && action === 'document' && method === 'GET') {
    const sess = requireRole(req, ['owner', 'gov', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    const opId = String(req.query?.operatorId ?? '');
    const op = store.getOperator(opId);
    if (!op) return err(404, 'Listing not found.');
    const allowed = sess.role === 'gov' || sess.role === 'admin' || op.ownerEmail === sess.email;
    if (!allowed) return err(403, 'Access denied — this document is private.');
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
    if (!op.ssmDocumentData) return err(404, 'No SSM document on file.');
    store.audit(sess.email, sess.role, 'ssm_document_access', `Viewed SSM document of ${op.name}`, op.id);
    return ok({
      fileName: op.ssmDocumentName, mimeType: op.ssmDocumentType,
      dataUrl: `data:${op.ssmDocumentType};base64,${op.ssmDocumentData}`,
      size: op.ssmDocumentSize, uploadedAt: op.ssmSubmittedAt,
    });
  }

'''
s = s[:old_start] + new_doc + s[old_end:]

# 4. queue route: new model (applications + docs + decisions)
old_start = s.index("  if (root === 'ssm' && id === 'queue' && method === 'GET') {")
old_end = s.index("  /** Gov/Admin: SSM review actions.", old_start)
new_queue = '''  if (root === 'ssm' && id === 'queue' && method === 'GET') {
    const sess = requireRole(req, ['gov', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    // NEW model: applications carry everything; document bytes excluded (fetched via the document endpoint)
    const applications = store.listSsmApplications().map(a => ({ ...a, documents: undefined }));
    return ok({
      queue: applications,
      documents: store.listSsmApplications().map(a => ({ applicationId: a.id,
        versions: store.listSsmDocuments(a.id).map(d => ({ version: d.version, fileName: d.fileName, mimeType: d.mimeType, size: d.size, uploadedAt: d.uploadedAt, uploadedBy: d.uploadedBy })) })),
      events: store.getSsmEvents(),
    });
  }

'''
s = s[:old_start] + new_queue + s[old_end:]

# 5. review route: decide on the APPLICATION id (accept both application id and legacy business id)
old_start = s.index("  if (root === 'ssm' && id === 'review' && action && method === 'POST') {")
old_end = s.index("  /** Owner publishes after SSM approval", old_start)
new_review = '''  if (root === 'ssm' && id === 'review' && action && method === 'POST') {
    const sess = requireRole(req, ['gov', 'admin']);
    if ('status' in sess) return sess as ApiResponse;
    const ref = String(req.body?.operatorId ?? req.body?.applicationId ?? '');
    const note = String(req.body?.note ?? '');
    const valid = ['review', 'approve', 'reject', 'resubmission', 'flag_expired', 'note'];
    if (!valid.includes(action)) return err(400, 'Unknown review action.');
    // resolve: application id first, then legacy business id
    let appId = ref;
    if (!store.getSsmApplication(ref)) {
      const byBiz = store.listSsmApplications().find(a => a.businessId === ref);
      if (byBiz) appId = byBiz.id;
    }
    const officer = { id: sess.email, role: sess.role, name: store.getUser(sess.email)?.name ?? sess.email };
    const res = store.decideSsmApplication(appId, action as any, officer, note);
    if (!res.ok) {
      if (res.error === 'not_found') return err(404, 'Application not found.');
      if (res.error === 'invalid_transition') return err(400, 'That action is not valid for this application\\'s current status.');
      if (res.error === 'reason_required') return err(400, 'A reason is required for rejection or resubmission requests.');
      return err(400, 'Review action failed.');
    }
    store.audit(sess.email, sess.role, `ssm_${action}`, `SSM ${action} on application ${appId}${note ? ': ' + note : ''}`, appId);
    return ok({ application: res.application });
  }

'''
s = s[:old_start] + new_review + s[old_end:]

open(p, 'w', encoding='utf-8').write(s)
print('phase 3 applied: API on new model')
