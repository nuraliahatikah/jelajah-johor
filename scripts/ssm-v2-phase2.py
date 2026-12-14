# -*- coding: utf-8 -*-
"""Phase 2: wire the new SSM tables into the Store."""
p = 'server/store.ts'
s = open(p, encoding='utf-8').read()

# 1. DB interface fields
old = "  ssmEvents: import('./types.js').SsmEvent[];"
new = """  ssmEvents: import('./types.js').SsmEvent[];
  ssmApplications?: import('./ssm-model.js').SsmApplication[];
  ssmDocuments?: import('./ssm-model.js').SsmDocumentVersion[];
  ssmDecisions?: import('./ssm-model.js').SsmDecision[];"""
assert s.count(old) == 1, "db fields"
s = s.replace(old, new)

# 2. seed return
old = "    ssmEvents: [],"
new = "    ssmEvents: [],\n    ssmApplications: [],\n    ssmDocuments: [],\n    ssmDecisions: [],"
assert s.count(old) == 1, "seed"
s = s.replace(old, new)

# 3. constructor: defer migration to async ready
old = """    // NEW SSM SYSTEM: migrate legacy per-operator fields into first-class
    // application/document/decision records — preserving every existing ID,
    // document, decision and timestamp. Non-destructive: legacy fields remain.
    if (!this.db.ssmApplications || this.db.ssmApplications.length === 0) {
      const { migrateLegacySsm } = await import('./ssm-engine.js');
      const migratedTables = migrateLegacySsm(this.db.operators, this.db.users, this.db.ssmEvents ?? []);
      if (migratedTables.migrated) {
        this.db.ssmApplications = migratedTables.applications;
        this.db.ssmDocuments = migratedTables.documents;
        this.db.ssmDecisions = migratedTables.decisions;
        migrated = true;
      } else {
        this.db.ssmApplications = []; this.db.ssmDocuments = []; this.db.ssmDecisions = [];
      }
    }
    if (migrated) persist(this.db);"""
new = """    // NEW SSM SYSTEM: first-class application/document/decision tables are built
    // by the async migration in `ready` (awaited by the API layer before first use).
    this.ready = this.migrateSsmTables();"""
assert s.count(old) == 1, "constructor body"
s = s.replace(old, new)

# 4. class properties
old = """export class Store {
  private db: DB = load();
  private save = (): void => persist(this.db);"""
new = """export class Store {
  private db: DB = load();
  private save = (): void => persist(this.db);
  /** Resolves once the new SSM tables are built from legacy data (idempotent). */
  ready: Promise<void> = Promise.resolve();
  private ssmMigrated = false;"""
assert s.count(old) == 1, "class props"
s = s.replace(old, new)

# 5. async migration method + new-model accessors, inserted before getSsmEvents
old = "  getSsmEvents(operatorId?: string): import('./types.js').SsmEvent[] {"
new = '''  private async migrateSsmTables(): Promise<void> {
    if (this.ssmMigrated) return;
    this.ssmMigrated = true;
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
        ownerEmail: o.ownerEmail, businessName: o.name,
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
      decision: nextVersion === 1 ? 'review_started' : 'note_added',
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

  getSsmEvents(operatorId?: string): import('./types.js').SsmEvent[] {'''
assert s.count(old) == 1, "insert point"
s = s.replace(old, new)

open(p, 'w', encoding='utf-8').write(s)
print('phase 2 applied')
