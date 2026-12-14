/** SSM verification UI: owner upload/publish page, gov queue, admin oversight. */
import { api } from '../lib/api.js';
import { esc, toast } from './dom.js';
const showDetails = (...args) => window.showDetails?.(...args);
const $id = (id) => document.getElementById(id);
const statusBadge = (s) => window.statusBadge?.(s) ?? `<span class="badge warn">${esc(s)}</span>`;
const SSM_LABELS = {
    not_submitted: 'Not Submitted', pending_review: 'Pending Review', under_review: 'Under Review',
    approved: 'Approved', rejected: 'Rejected', resubmission_required: 'Resubmission Required', expired: 'Expired',
};
const PUB_LABELS = {
    draft: 'Draft', pending_ssm: 'Pending SSM Verification', pending_publication: 'Pending Publication',
    live: 'Live', rejected: 'Rejected', suspended: 'Suspended', unpublished: 'Unpublished',
};
const ENTITY_TYPES = [
    'Business Registration Certificate (ROB)', 'Business Profile (ROB)', 'Company Profile (ROC)',
    'Certificate of Incorporation (ROC)', 'LLP Registration/Notification (SSM)',
];
function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error('Could not read the file.'));
        r.readAsDataURL(file);
    });
}
async function loadMyListingsSafe() {
    try {
        return (await api.myListings()).listings ?? [];
    }
    catch {
        return [];
    }
}
/* ---------- OWNER: SSM verification page ---------- */
export async function renderOwnSsm() {
    const el = document.getElementById('ownSsmBody') ?? document.getElementById('ownSsm');
    if (!el)
        return;
    const listings = await loadMyListingsSafe();
    if (!listings.length) {
        el.innerHTML = '<div class="panel">Create a business listing first — SSM verification is per business.</div>';
        return;
    }
    // explicit business selector — approving business A must never be confused with business B
    const savedId = localStorage.getItem('jj_ssm_business');
    let b = listings.find((x) => x.id === savedId) ?? listings[0];
    const ssm = b.ssmVerificationStatus ?? 'not_submitted';
    const pub = b.publicationStatus ?? 'draft';
    const ssmBadge = ssm === 'approved' ? '<span class="badge ok">APPROVED</span>'
        : ssm === 'rejected' || ssm === 'resubmission_required' ? '<span class="badge danger">' + SSM_LABELS[ssm].toUpperCase() + '</span>'
            : ssm === 'not_submitted' ? '<span class="badge warn">NOT SUBMITTED</span>'
                : '<span class="badge warn">' + SSM_LABELS[ssm].toUpperCase() + '</span>';
    const pubBadge = pub === 'live' ? '<span class="badge ok">LIVE</span>' : statusBadge(PUB_LABELS[pub] ?? pub);
    const canPublish = ssm === 'approved';
    const reason = b.ssmRejectionReason ? `<div class="panel" style="border-left:3px solid var(--j-maroon,#8a2b2b);margin-bottom:14px"><b>Reviewer feedback:</b> ${esc(b.ssmRejectionReason)}</div>` : ''
        + (b.ssmApprovalNotes && b.ssmVerificationStatus === 'approved' ? `<div class="panel" style="border-left:3px solid var(--j-sage-2);margin-bottom:14px"><b>Approval remarks:</b> ${esc(b.ssmApprovalNotes)}</div>` : '');
    el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">📄 Business Verification (SSM)</h4>
  ${listings.length > 1 ? `<div class="afield" style="max-width:420px;margin-bottom:10px"><label for="ssmBizPick">Business being verified</label>
    <select id="ssmBizPick">${listings.map((x) => `<option value="${esc(x.id)}" ${x.id === b.id ? 'selected' : ''}>${esc(x.name)} — ${esc(x.id)}</option>`).join('')}</select></div>` : ''}
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 14px">Your business can only go live after your SSM registration document is approved by a Government reviewer. Documents are private — only you and authorised reviewers can open them. Accepted: PDF, JPG, PNG up to 10 MB. Document types depend on your entity (ROB / ROC / LLP — see ssm.com.my).</p>
  ${reason}
  <div class="dash-grid cols-2" style="margin-bottom:14px">
    <div class="panel"><h4>SSM verification status — ${esc(b.name)} <small style="color:var(--muted);font-weight:600">(${esc(b.id)})</small></h4><div style="font-size:20px;margin:8px 0">${ssmBadge}</div>
      ${b.ssmSubmissionId ? `<div class="det-row"><b>Submission ID</b><span>${esc(b.ssmSubmissionId)}</span></div>` : ''}
      ${b.ssmReviewedBy ? `<div class="det-row"><b>Reviewed by</b><span>${esc(b.ssmReviewedBy)} · ${esc(String(b.ssmReviewedAt ?? '').slice(0, 10))}</span></div>
      ${b.ssmVerificationStatus === 'approved' ? `<div class="det-row"><b>Approval date</b><span>${esc(String(b.ssmReviewedAt ?? '').slice(0, 10))}</span></div>` : ''}` : ''}
      ${b.ssmSubmittedAt ? `<div class="det-row"><b>Submitted</b><span>${esc(String(b.ssmSubmittedAt).slice(0, 16).replace('T', ' '))}</span></div>` : ''}
    </div>
    <div class="panel"><h4>Publication status</h4><div style="font-size:20px;margin:8px 0">${pubBadge}</div>
      ${b.publishedAt ? `<div class="det-row"><b>Published</b><span>${esc(String(b.publishedAt).slice(0, 16).replace('T', ' '))}</span></div>` : ''}
      ${pub === 'live' ? `<button class="btn-mini danger" id="ssmUnpublish" style="margin-top:6px">Unpublish business</button>` : ''}
    </div>
  </div>
  <div class="panel" style="margin-bottom:14px"><h4>SSM submission details</h4>
    <form id="ssmForm">
      <div class="afield"><label for="ssmLegal">Business legal name (as registered)</label><input id="ssmLegal" required value="${esc(b.ssmLegalName ?? b.name)}"></div>
      <div class="two">
        <div class="afield"><label for="ssmRegNo">Registration number</label><input id="ssmRegNo" required value="${esc(b.ssmNumber ?? '')}"></div>
        <div class="afield"><label for="ssmEntity">Entity type / document type</label><select id="ssmEntity">${ENTITY_TYPES.map(t => `<option ${b.ssmEntityType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="two">
        <div class="afield"><label for="ssmRegDate">Registration date (if applicable)</label><input id="ssmRegDate" type="date" value="${esc(b.ssmRegistrationDate ?? '')}"></div>
        <div class="afield"><label for="ssmExpiry">Registration expiry date (if applicable)</label><input id="ssmExpiry" type="date" value="${esc(b.ssmRegistrationExpiryDate ?? '')}"></div>
      </div>
      <div class="afield"><label for="ssmRegAddr">Registered business address</label><input id="ssmRegAddr" value="${esc(b.ssmRegisteredAddress ?? b.address ?? '')}"></div>
      <div class="afield"><label for="ssmOpAddr">Business operating address</label><input id="ssmOpAddr" value="${esc(b.ssmOperatingAddress ?? b.address ?? '')}"></div>
      <div class="afield"><label for="ssmFile">SSM document (PDF/JPG/PNG, max 10 MB)</label>
        <input id="ssmFile" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required style="padding:8px;font-family:inherit">
        <div id="ssmFileInfo" style="font-size:12px;color:var(--muted);margin-top:4px">${b.ssmDocumentName ? esc(b.ssmDocumentName) + ' on file' : 'No document uploaded yet'}</div>
        <div id="ssmPreview" style="margin-top:8px"></div>
        <div id="ssmDocVersions"></div>
      </div>
      ${['approved'].includes(ssm) ? '<p style="font-size:12px;color:var(--muted);margin:6px 0">Your document is approved. Replacing it will unpublish the business until the replacement is re-reviewed.</p>' : ''}
      <button class="btn-primary" id="ssmSubmitBtn">${ssm === 'approved' ? 'Replace document (requires re-review)' : ssm === 'not_submitted' || ssm === 'rejected' || ssm === 'resubmission_required' || ssm === 'expired' ? 'Submit for verification' : 'Document submitted — update details'}</button>
    </form>
  </div>
  ${canPublish && pub !== 'live' ? `<div class="panel" style="border-left:3px solid var(--j-sage-2)"><h4>🎉 Ready to publish</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 8px">Your SSM document is approved and your profile is complete. Publish to appear on the public website.</p>
    <button class="btn-primary" id="ssmPublishBtn">🚀 Publish business</button></div>`
        : pub === 'live' ? '<div class="panel" style="border-left:3px solid var(--j-sage-2)">✅ Your business is <b>LIVE</b> on the public website.</div>'
            : `<div class="panel" style="border-left:3px solid var(--j-line)"><b style="font-size:13px">Publishing locked</b>
       <p style="font-size:12.5px;color:var(--muted);margin:4px 0 0">Your business cannot be published yet. Please submit your SSM registration document and wait for verification approval.</p></div>`}
  <div class="panel" style="margin-top:14px"><h4>Verification history</h4><div id="ssmHistory">Loading…</div></div>`;
    el.querySelector('#ssmBizPick')?.addEventListener('change', ev => {
        localStorage.setItem('jj_ssm_business', ev.target.value);
        void renderOwnSsm();
    });
    // history
    try {
        const { events } = await api.ssmHistory();
        const h = document.getElementById('ssmHistory');
        if (h)
            h.innerHTML = events.length ? events.slice().reverse().map((e) => `<div class="det-row"><b>${esc(String(e.createdAt).slice(0, 16).replace('T', ' '))}</b><span>${esc(e.actor)} (${esc(e.actorRole)}) — ${esc(e.action)}${e.note ? ' — ' + esc(e.note) : ''}</span></div>`).join('')
                : '<div style="color:var(--muted);font-size:13px">No events yet.</div>';
    }
    catch (e) {
        const h = document.getElementById('ssmHistory');
        if (h)
            h.innerHTML = '<div style="color:var(--muted);font-size:13px">History unavailable: ' + esc(e.message) + '</div>';
    }
    // submit handler
    const form = document.getElementById('ssmForm');
    form?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fileInput = document.getElementById('ssmFile');
        if (!fileInput.files?.length) {
            toast('Please attach your SSM document.');
            return;
        }
        const file = fileInput.files[0];
        if (file.size > 10 * 1024 * 1024) {
            toast('File exceeds the 10 MB limit.');
            return;
        }
        try {
            const dataUrl = await readFileAsDataUrl(file);
            await api.submitSsm({
                operatorId: b.id,
                legalName: document.getElementById('ssmLegal').value,
                entityType: document.getElementById('ssmEntity').value,
                registrationNumber: document.getElementById('ssmRegNo').value,
                registrationDate: document.getElementById('ssmRegDate').value || null,
                registrationExpiryDate: document.getElementById('ssmExpiry').value || null,
                registeredAddress: document.getElementById('ssmRegAddr').value || null,
                operatingAddress: document.getElementById('ssmOpAddr').value || null,
                document: dataUrl, documentName: file.name,
            });
            toast('📄 SSM document submitted — awaiting review.');
            await window.refreshOwnerSsmViews?.();
        }
        catch (e) {
            toast(e.message);
        }
    });
    // fetch document versions (new model) and show them
    fetch(`/api/owner/ssm/document?operatorId=${b.id}`, { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } })
        .then(r => r.json())
        .then(doc => {
        const box = document.getElementById('ssmDocVersions');
        if (box && doc.versions?.length) {
            box.innerHTML = `<div class="det-rows" style="margin:8px 0 0">${doc.versions.map((v) => `<div class="det-row"><b>Document v${v.version}</b><span>${esc(v.fileName)} · uploaded ${esc(String(v.uploadedAt).slice(0, 16).replace('T', ' '))} by ${esc(v.uploadedBy)}</span></div>`).join('')}</div>`;
        }
    }).catch(() => { });
    // client-side document preview before submission
    document.getElementById('ssmFile')?.addEventListener('change', (ev) => {
        const input = ev.target;
        const box = document.getElementById('ssmPreview');
        const info = document.getElementById('ssmFileInfo');
        if (!box || !input.files?.length) {
            if (box)
                box.innerHTML = '';
            return;
        }
        const file = input.files[0];
        if (file.size > 10 * 1024 * 1024) {
            box.innerHTML = '<div style="color:#8a2b2b;font-size:12.5px">⚠ File exceeds the 10 MB limit — choose a smaller file.</div>';
            input.value = '';
            return;
        }
        const url = URL.createObjectURL(file);
        if (file.type === 'application/pdf') {
            box.innerHTML = `<div style="font-size:12.5px;margin-bottom:6px"><b>${esc(file.name)}</b> · ${Math.round(file.size / 1024)} KB · PDF</div>
        <a href="${url}" target="_blank" rel="noopener" class="btn-mini">👁 Open PDF preview</a>`;
        }
        else {
            box.innerHTML = `<div style="font-size:12.5px;margin-bottom:6px"><b>${esc(file.name)}</b> · ${Math.round(file.size / 1024)} KB · image</div>
        <img src="${url}" alt="Selected SSM document preview" style="max-width:100%;max-height:180px;border-radius:8px;border:1px solid var(--j-line)">`;
        }
        if (info)
            info.textContent = `Selected: ${file.name}`;
    });
    document.getElementById('ssmPublishBtn')?.addEventListener('click', async () => {
        try {
            await api.publishBusiness(b.id);
            toast('🚀 Business published live!');
            await window.refreshOwnerSsmViews?.();
        }
        catch (e) {
            toast(e.message);
        }
    });
    document.getElementById('ssmUnpublish')?.addEventListener('click', async () => {
        if (!confirm('Unpublish this business? It will no longer appear publicly.'))
            return;
        try {
            await api.unpublishBusiness(b.id);
            toast('Business unpublished.');
            await window.refreshOwnerSsmViews?.();
        }
        catch (e) {
            toast(e.message);
        }
    });
}
/* ---------- shared queue renderer (gov + admin) ---------- */
export async function renderSsmQueue(elId) {
    const el = document.getElementById(elId);
    if (!el)
        return;
    const qid = (id) => `${id}_${elId}`; // unique element ids per portal instance
    let queue = [], events = [];
    try {
        ({ queue, events } = await api.ssmQueue());
    }
    catch (e) {
        el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`;
        return;
    }
    const pendingCount = queue.filter((o) => ['pending_review', 'under_review'].includes(o.verificationStatus ?? '')).length;
    el.innerHTML = `
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px"><b>${pendingCount} submission${pendingCount === 1 ? '' : 's'} awaiting decision.</b> Documents are private — only authorised reviewers can open them. Decisions are audited and owners are notified.</p>
  <div class="searchbar" style="margin-bottom:12px;flex-wrap:wrap">
    <input id="${qid('ssmQSearch')}" placeholder="🔍 Search business, ID, owner or reg. no." aria-label="Search submissions" style="min-width:200px">
    <select id="${qid('ssmQStatus')}" aria-label="Filter by SSM status">
      <option value="">All statuses</option>
      ${[...new Set(queue.map((o) => o.verificationStatus ?? 'not_submitted'))].map((st) => `<option value="${st}">${SSM_LABELS[st] ?? st}</option>`).join('')}
    </select>
    <select id="${qid('ssmQDistrict')}" aria-label="Filter by district">
      <option value="">All districts</option>
      ${[...new Set(queue.map((o) => o.district ?? o.businessDistrict ?? ''))].filter(Boolean).sort().map(d => `<option>${esc(String(d))}</option>`).join('')}
    </select>
    <select id="${qid('ssmQRegType')}" aria-label="Filter by registration type">
      <option value="">All registration types</option>
      ${[...new Set(queue.map((o) => o.ssmEntityType ?? ''))].filter(Boolean).map(t => `<option>${esc(t)}</option>`).join('')}
    </select>
    <input id="${qid('ssmQDateFrom')}" type="date" aria-label="Submitted from date" title="Submitted from">
    <input id="${qid('ssmQDateTo')}" type="date" aria-label="Submitted to date" title="Submitted to">
    <select id="${qid('ssmQSort')}" aria-label="Sort submissions">
      <option value="date-desc">Newest first</option>
      <option value="date-asc">Oldest first</option>
      <option value="name">Business name (A–Z)</option>
      <option value="status">Status</option>
    </select>
    <button class="btn-mini" id="${qid('ssmQReset')}">↺ Reset</button>
  </div>
  <div id="${qid('ssmQList')}"></div>
  <div class="panel" style="margin-top:14px"><h4>SSM verification history</h4>
    <div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>When</th><th>Business</th><th>Actor</th><th>Action</th><th>Note</th></tr></thead>
      <tbody>${events.slice().reverse().slice(0, 30).map((e) => `
        <tr><td>${esc(String(e.createdAt).slice(0, 16).replace('T', ' '))}</td><td>${esc(e.operatorId)}</td>
        <td>${esc(e.actor)} (${esc(e.actorRole)})</td><td>${esc(e.action)}</td><td>${esc(e.note || '—')}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    const paint = () => {
        const q = ($id(qid('ssmQSearch'))?.value ?? '').toLowerCase();
        const stF = $id(qid('ssmQStatus'))?.value ?? '';
        const dF = $id(qid('ssmQDistrict'))?.value ?? '';
        const rF = $id(qid('ssmQRegType'))?.value ?? '';
        const from = $id(qid('ssmQDateFrom'))?.value ?? '';
        const to = $id(qid('ssmQDateTo'))?.value ?? '';
        const sort = $id(qid('ssmQSort'))?.value ?? 'date-desc';
        let list = queue.filter((o) => (!q || [o.name, o.id, o.ownerEmail, o.ssmNumber].some((f) => String(f ?? '').toLowerCase().includes(q))) &&
            (!stF || (o.verificationStatus ?? 'not_submitted') === stF) &&
            (!dF || (o.district ?? '') === dF) &&
            (!rF || (o.ssmEntityType ?? '') === rF) &&
            (!from || (o.ssmSubmittedAt ?? '') >= from) &&
            (!to || (o.ssmSubmittedAt ?? '').slice(0, 10) <= to));
        list = list.sort((x, y) => {
            if (sort === 'name')
                return String(x.name).localeCompare(String(y.name));
            if (sort === 'status')
                return String(x.verificationStatus ?? x.ssmVerificationStatus ?? '').localeCompare(String(y.verificationStatus ?? y.ssmVerificationStatus ?? ''));
            const dx = Date.parse(x.ssmSubmittedAt ?? 0) || 0, dy = Date.parse(y.ssmSubmittedAt ?? 0) || 0;
            return sort === 'date-asc' ? dx - dy : dy - dx;
        });
        const listBox = document.getElementById(qid('ssmQList'));
        if (!listBox)
            return;
        listBox.innerHTML = list.length ? list.map((o) => {
            const st = o.verificationStatus ?? 'not_submitted';
            const decidable = ['pending_review', 'under_review', 'resubmission_required'].includes(st);
            return `
      <div class="panel" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start">
          <div>
            <b style="font-size:15px">${esc(o.name)}</b>
            <div style="font-size:12px;color:var(--muted)">Application ${esc(o.id)} · Business ID ${esc(o.businessId)} · Owner: ${esc(o.ownerEmail)}</div>
          </div>
          <div style="text-align:right">
            ${statusBadge(SSM_LABELS[st] ?? st)}
            ${statusBadge(PUB_LABELS[o.publicationStatus ?? 'draft'] ?? '')}
          </div>
        </div>
        <div class="dash-grid cols-2" style="margin-top:10px">
          <div class="det-rows" style="margin:0">
            <div class="det-row"><b>Registration no.</b><span>${esc(o.registrationNumber ?? o.ssmNumber ?? '—')}</span></div>
            <div class="det-row"><b>Entity / document type</b><span>${esc(o.registrationType ?? o.ssmEntityType ?? '—')}</span></div>
          </div>
          <div class="det-rows" style="margin:0">
            <div class="det-row"><b>Submitted</b><span>${(o.submittedAt ?? o.ssmSubmittedAt) ? esc(String(o.submittedAt ?? o.ssmSubmittedAt).slice(0, 16).replace('T', ' ')) : '—'}</span></div>
            <div class="det-row"><b>Reviewer</b><span>${esc(o.reviewedBy ?? '—')}${o.ssmReviewedAt ? ' · ' + esc(String(o.ssmReviewedAt).slice(0, 10)) : ''}</span></div>
          </div>
        </div>
        ${(o.decisionNotes ?? o.ssmRejectionReason) ? `<div class="det-row" style="border:none"><b>Remarks</b><span>${esc(o.decisionNotes ?? o.ssmRejectionReason)}</span></div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn-mini ok" data-ssmdoc="${o.id}">📄 View Document</button>
          ${['pending_review'].includes(st) ? `<button class="btn-mini" data-ssmact="review" data-op="${o.id}" data-reason="0">🔍 Start review</button>` : ''}
          ${decidable ? `<button class="btn-mini ok" data-ssmact="approve" data-op="${o.id}" data-reason="0">✔ Approve</button>
          <button class="btn-mini danger" data-ssmact="reject" data-op="${o.id}" data-reason="1">✖ Reject</button>
          <button class="btn-mini" data-ssmact="resubmission" data-op="${o.id}" data-reason="1">↩ Request resubmission</button>` : ''}
          ${st === 'approved' ? `<button class="btn-mini danger" data-ssmact="flag_expired" data-op="${o.id}" data-reason="0">⚠ Flag expired</button>` : ''}
          ${st === 'approved' && o.publishedAt ? `<span style="font-size:11px;color:var(--muted);align-self:center">Published ${esc(String(o.publishedAt).slice(0, 10))}</span>` : ''}
          <button class="btn-mini" data-ssmact="note" data-op="${o.id}" data-reason="0">📝 Internal note</button>
        </div>
      </div>`;
        }).join('') : '<div class="panel">🎉 No SSM submissions match.</div>';
        bind();
    };
    const bind = () => {
        const listBox = document.getElementById(qid('ssmQList'));
        if (!listBox)
            return;
        listBox.querySelectorAll('[data-ssmdoc]').forEach(b => b.addEventListener('click', async () => {
            try {
                const doc = await api.ssmDocument(b.dataset.ssmdoc);
                const isImg = String(doc.mimeType).startsWith('image/');
                showDetails('SSM Document', [
                    ['Business', b.dataset.ssmdoc ?? ''], ['File name', esc(String(doc.fileName))],
                    ['Type', esc(String(doc.mimeType))], ['Size', Math.round(Number(doc.size ?? 0) / 1024) + ' KB'],
                    ['Uploaded', esc(String(doc.uploadedAt ?? '').slice(0, 16).replace('T', ' '))],
                    ['Access', 'Private — access logged'],
                ], isImg
                    ? `<img src="${doc.dataUrl}" alt="SSM document preview" style="max-width:100%;border-radius:8px;margin-top:10px">`
                    : `<a href="${doc.dataUrl}" download="${esc(String(doc.fileName))}" class="btn-primary" style="display:inline-block;margin-top:10px">⬇ Download document</a>`);
            }
            catch (e) {
                toast(e.message);
            }
        }));
        listBox.querySelectorAll('[data-ssmact]').forEach(b => b.addEventListener('click', async () => {
            const action = b.dataset.ssmact;
            const operatorId = b.dataset.op;
            let note = '';
            if (b.dataset.reason === '1') {
                note = prompt(action === 'reject' ? 'Rejection reason (required):' : 'What corrections are required? (required):', '') ?? '';
                if (!note.trim()) {
                    toast('A reason is required.');
                    return;
                }
            }
            else if (!confirm(`Confirm: ${action.replace('_', ' ')} this SSM submission? Your decision is recorded and audited.`))
                return;
            try {
                await api.ssmReview(operatorId, action, note);
                toast('✅ ' + action.replace('_', ' ') + ' recorded — owner notified.');
                void renderSsmQueue(elId);
            }
            catch (e) {
                toast(e.message);
            }
        }));
    };
    $id(qid('ssmQSearch'))?.addEventListener('input', paint);
    $id(qid('ssmQStatus'))?.addEventListener('change', paint);
    $id(qid('ssmQDistrict'))?.addEventListener('change', paint);
    $id(qid('ssmQRegType'))?.addEventListener('change', paint);
    $id(qid('ssmQDateFrom'))?.addEventListener('change', paint);
    $id(qid('ssmQDateTo'))?.addEventListener('change', paint);
    $id(qid('ssmQSort'))?.addEventListener('change', paint);
    $id(qid('ssmQReset'))?.addEventListener('click', () => {
        const setv = (id, v) => { const el = $id(id); if (el)
            el.value = v; };
        setv('ssmQSearch', '');
        setv('ssmQStatus', '');
        setv('ssmQDistrict', '');
        setv('ssmQRegType', '');
        setv('ssmQDateFrom', '');
        setv('ssmQDateTo', '');
        setv('ssmQSort', 'date-desc');
        paint();
    });
    paint();
}
