/** NEW SSM engine: applications, document versions, decisions, timeline.
 *  Auto-migrates the old per-operator SSM fields into first-class records on
 *  first run — preserving every existing ID, document, decision and timestamp. */

import type { SsmApplication, SsmDocumentVersion, SsmDecision } from './ssm-model.js';
import type { Operator } from './types.js';
import { SSM_STATUS_LABELS } from './ssm-model.js';

export interface SsmTables {
  applications: SsmApplication[];
  documents: SsmDocumentVersion[];
  decisions: SsmDecision[];
  migrated: boolean;
}

/** Build the new tables from the old model (operators + ssmEvents). Non-destructive:
 *  existing IDs (SSM-…), business IDs, owner user IDs, documents and timestamps
 *  are carried over verbatim. */
export function migrateLegacySsm(operators: Operator[], users: Array<{ id: string; email: string; name: string }>, legacyEvents: Array<any>): SsmTables {
  const applications: SsmApplication[] = [];
  const documents: SsmDocumentVersion[] = [];
  const decisions: SsmDecision[] = [];
  const userByName = new Map(users.map(u => [u.email, u]));

  for (const o of operators) {
    const hasAny = (o.ssmVerificationStatus ?? 'not_submitted') !== 'not_submitted'
      || o.ssmDocumentName || o.ssmSubmittedAt || o.ssmReviewedBy;
    if (!hasAny) continue; // genuinely nothing to migrate for this business

    const user = userByName.get(o.ownerEmail);
    const app: SsmApplication = {
      id: o.ssmSubmissionId ?? `SSM-${o.id}`,
      businessId: o.id,
      ownerUserId: o.ownerUserId ?? user?.id ?? o.ownerEmail,
      ownerEmail: o.ownerEmail,
      businessName: o.name,
      name: o.name,
      district: o.district,
      registrationNumber: o.ssmNumber ?? '',
      registrationType: o.ssmEntityType ?? 'Business Registration Certificate (ROB)',
      legalName: o.ssmLegalName ?? o.name,
      registrationDate: o.ssmRegistrationDate ?? null,
      registrationExpiryDate: o.ssmRegistrationExpiryDate ?? null,
      registeredAddress: o.ssmRegisteredAddress ?? null,
      operatingAddress: o.ssmOperatingAddress ?? null,
      verificationStatus: (o.ssmVerificationStatus ?? 'not_submitted') as SsmApplication['verificationStatus'],
      submittedAt: o.ssmSubmittedAt ?? null,
      updatedAt: o.ssmReviewedAt ?? o.ssmSubmittedAt ?? new Date().toISOString(),
      reviewedBy: o.ssmReviewedBy ?? null,
      reviewedByRole: o.ssmReviewedBy ? 'gov' : null,
      reviewedAt: o.ssmReviewedAt ?? null,
      decisionNotes: o.ssmApprovalNotes ?? o.ssmRejectionReason ?? null,
      currentDocumentVersion: o.ssmDocumentName ? 1 : null,
      publishedAt: o.publishedAt ?? null,
      createdAt: o.ssmSubmittedAt ?? o.createdAt ?? new Date().toISOString(),
    };
    applications.push(app);

    if (o.ssmDocumentName) {
      documents.push({
        id: `${app.id}-DOC1`, applicationId: app.id, fileName: o.ssmDocumentName,
        mimeType: o.ssmDocumentType ?? 'application/pdf', size: o.ssmDocumentSize ?? 0,
        dataBase64: o.ssmDocumentData ?? null, uploadedAt: o.ssmSubmittedAt ?? app.createdAt,
        uploadedBy: o.ownerEmail, version: 1,
      });
    }

    // rebuild decisions from the legacy timeline for this business
    for (const e of legacyEvents.filter(e => e.operatorId === o.id)) {
      decisions.push({
        id: e.id, applicationId: app.id,
        decision: e.action === 'submitted' || e.action === 'document_replaced' || e.action === 'resubmitted'
          ? 'review_started' : e.action,
        officerId: e.actor, officerRole: e.actorRole,
        officerName: userByName.get(e.actor)?.name ?? e.actor,
        previousStatus: e.fromSsm ?? 'not_submitted', newStatus: e.toSsm,
        notes: e.note ?? '', decidedAt: e.createdAt,
      });
    }
    // ensure at least a submission decision exists
    if (!decisions.some(d => d.applicationId === app.id)) {
      decisions.push({
        id: `${app.id}-SUB`, applicationId: app.id, decision: 'review_started',
        officerId: o.ownerEmail, officerRole: 'owner',
        officerName: user?.name ?? o.ownerEmail,
        previousStatus: 'not_submitted', newStatus: app.verificationStatus,
        notes: 'Migrated from legacy record.', decidedAt: app.submittedAt ?? app.createdAt,
      });
    }
  }
  return { applications, documents, decisions, migrated: applications.length > 0 };
}

export function statusLabel(s: string): string { return SSM_STATUS_LABELS[s as keyof typeof SSM_STATUS_LABELS] ?? s; }
