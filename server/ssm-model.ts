/** NEW SSM SYSTEM — first-class application records with document versions,
 *  verification decisions, and an append-only timeline. Replaces the old
 *  fields-scattered-on-operator model (which is auto-migrated). */

import type { SsmStatus, PublicationStatus } from './types.js';

export interface SsmDocumentVersion {
  id: string;                 // document version id
  applicationId: string;
  fileName: string;
  mimeType: string;
  size: number;
  dataBase64: string | null;  // private
  uploadedAt: string;
  uploadedBy: string;
  version: number;            // 1, 2, 3 … per application
}

export interface SsmDecision {
  id: string;
  applicationId: string;
  decision: 'submitted' | 'review_started' | 'approved' | 'rejected' | 'resubmission_requested'
    | 'note_added' | 'expired_flagged';
  officerId: string;
  officerRole: string;
  officerName: string;
  previousStatus: SsmStatus;
  newStatus: SsmStatus | null;
  notes: string;
  decidedAt: string;
}

export interface SsmApplication {
  /** unique submission id — stable across the application's whole life */
  id: string;                        // SSM-…
  businessId: string;                // Operator.id
  ownerUserId: string;               // UserRecord.id
  ownerEmail: string;
  businessName: string;
  /** display name (mirrors businessName) */
  name?: string;
  district?: string;
  registrationNumber: string;
  registrationType: string;
  legalName: string;
  registrationDate?: string | null;
  registrationExpiryDate?: string | null;
  registeredAddress?: string | null;
  operatingAddress?: string | null;
  verificationStatus: SsmStatus;
  submittedAt: string | null;
  updatedAt: string;
  reviewedBy: string | null;
  reviewedByRole: string | null;
  reviewedAt: string | null;
  decisionNotes: string | null;      // latest decision notes (reject/resubmission/approve)
  currentDocumentVersion: number | null;
  publishedAt: string | null;
  /** business publication status (separate from SSM verification) */
  publicationStatus?: PublicationStatus;
  createdAt: string;
}

export const SSM_STATUS_LABELS: Record<SsmStatus, string> = {
  not_submitted: 'Not Submitted', pending_review: 'Pending Review', under_review: 'Under Review',
  approved: 'Approved', rejected: 'Rejected', resubmission_required: 'Resubmission Required', expired: 'Expired',
};

export const PUB_STATUS_LABELS: Record<PublicationStatus, string> = {
  draft: 'Draft', pending_ssm: 'Pending SSM Verification', pending_publication: 'Pending Publication',
  live: 'Live', rejected: 'Rejected', suspended: 'Suspended', unpublished: 'Unpublished',
};
