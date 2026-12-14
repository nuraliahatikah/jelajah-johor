/** NEW SSM SYSTEM — first-class application records with document versions,
 *  verification decisions, and an append-only timeline. Replaces the old
 *  fields-scattered-on-operator model (which is auto-migrated). */
export const SSM_STATUS_LABELS = {
    not_submitted: 'Not Submitted', pending_review: 'Pending Review', under_review: 'Under Review',
    approved: 'Approved', rejected: 'Rejected', resubmission_required: 'Resubmission Required', expired: 'Expired',
};
export const PUB_STATUS_LABELS = {
    draft: 'Draft', pending_ssm: 'Pending SSM Verification', pending_publication: 'Pending Publication',
    live: 'Live', rejected: 'Rejected', suspended: 'Suspended', unpublished: 'Unpublished',
};
