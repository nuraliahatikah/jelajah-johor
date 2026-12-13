# -*- coding: utf-8 -*-
"""Rewrites renderSsmQueue as a card layout with search/filter/sort."""
import io

p = 'src/ui/ssm.ts'
s = open(p, encoding='utf-8').read()
start = s.index("export async function renderSsmQueue(elId: string): Promise<void> {")
nxt = s.find("\nexport ", start + 10)
if nxt == -1:
    nxt = len(s)
else:
    nxt += 1  # keep the newline before the next export

NEW = '''export async function renderSsmQueue(elId: string): Promise<void> {
  const el = document.getElementById(elId);
  if (!el) return;
  let queue: any[] = [], events: any[] = [];
  try { ({ queue, events } = await (api as any).ssmQueue()); }
  catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; return; }

  const pendingCount = queue.filter((o: any) => ['pending_review', 'under_review'].includes(o.ssmVerificationStatus ?? '')).length;
  el.innerHTML = `
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px"><b>${pendingCount} submission${pendingCount === 1 ? '' : 's'} awaiting decision.</b> Documents are private — only authorised reviewers can open them. Decisions are audited and owners are notified.</p>
  <div class="searchbar" style="margin-bottom:12px">
    <input id="ssmQSearch" placeholder="🔍 Search business, owner or reg. no." aria-label="Search submissions">
    <select id="ssmQStatus" aria-label="Filter by SSM status">
      <option value="">All statuses</option>
      ${[...new Set(queue.map((o: any) => o.ssmVerificationStatus ?? 'not_submitted'))].map((st: any) => `<option value="${st}">${SSM_LABELS[st] ?? st}</option>`).join('')}
    </select>
    <select id="ssmQSort" aria-label="Sort submissions">
      <option value="date-desc">Newest first</option>
      <option value="date-asc">Oldest first</option>
      <option value="name">Business name (A–Z)</option>
    </select>
  </div>
  <div id="ssmQList"></div>
  <div class="panel" style="margin-top:14px"><h4>SSM verification history</h4>
    <div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>When</th><th>Business</th><th>Actor</th><th>Action</th><th>Note</th></tr></thead>
      <tbody>${events.slice().reverse().slice(0, 30).map((e: any) => `
        <tr><td>${esc(String(e.createdAt).slice(0, 16).replace('T', ' '))}</td><td>${esc(e.operatorId)}</td>
        <td>${esc(e.actor)} (${esc(e.actorRole)})</td><td>${esc(e.action)}</td><td>${esc(e.note || '—')}</td></tr>`).join('')}
      </tbody></table></div></div>`;

  const paint = (): void => {
    const q = (($id('ssmQSearch') as HTMLInputElement)?.value ?? '').toLowerCase();
    const stF = ($id('ssmQStatus') as HTMLSelectElement)?.value ?? '';
    const sort = ($id('ssmQSort') as HTMLSelectElement)?.value ?? 'date-desc';
    let list = queue.filter((o: any) =>
      (!q || [o.name, o.ownerEmail, o.ssmNumber].some((f: any) => String(f ?? '').toLowerCase().includes(q))) &&
      (!stF || (o.ssmVerificationStatus ?? 'not_submitted') === stF));
    list = list.sort((x: any, y: any) => {
      if (sort === 'name') return String(x.name).localeCompare(String(y.name));
      const dx = Date.parse(x.ssmSubmittedAt ?? 0) || 0, dy = Date.parse(y.ssmSubmittedAt ?? 0) || 0;
      return sort === 'date-asc' ? dx - dy : dy - dx;
    });
    const listBox = document.getElementById('ssmQList');
    if (!listBox) return;
    listBox.innerHTML = list.length ? list.map((o: any) => {
      const st = o.ssmVerificationStatus ?? 'not_submitted';
      const decidable = ['pending_review', 'under_review', 'resubmission_required'].includes(st);
      return `
      <div class="panel" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start">
          <div>
            <b style="font-size:15px">${esc(o.name)}</b>
            <div style="font-size:12px;color:var(--muted)">Business ID ${esc(o.id)} · Owner: ${esc(o.ownerEmail)}</div>
          </div>
          <div style="text-align:right">
            ${statusBadge(SSM_LABELS[st] ?? st)}
            ${statusBadge(PUB_LABELS[o.publicationStatus ?? 'draft'] ?? '')}
          </div>
        </div>
        <div class="dash-grid cols-2" style="margin-top:10px">
          <div class="det-rows" style="margin:0">
            <div class="det-row"><b>Registration no.</b><span>${esc(o.ssmNumber ?? '—')}</span></div>
            <div class="det-row"><b>Entity / document type</b><span>${esc(o.ssmEntityType ?? '—')}</span></div>
          </div>
          <div class="det-rows" style="margin:0">
            <div class="det-row"><b>Submitted</b><span>${o.ssmSubmittedAt ? esc(String(o.ssmSubmittedAt).slice(0, 16).replace('T', ' ')) : '—'}</span></div>
            <div class="det-row"><b>Reviewer</b><span>${esc(o.ssmReviewedBy ?? '—')}${o.ssmReviewedAt ? ' · ' + esc(String(o.ssmReviewedAt).slice(0, 10)) : ''}</span></div>
          </div>
        </div>
        ${o.ssmRejectionReason ? `<div class="det-row" style="border:none"><b>Remarks</b><span>${esc(o.ssmRejectionReason)}</span></div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn-mini ok" data-ssmdoc="${o.id}">📄 View Document</button>
          ${['pending_review'].includes(st) ? `<button class="btn-mini" data-ssmact="review" data-op="${o.id}" data-reason="0">🔍 Start review</button>` : ''}
          ${decidable ? `<button class="btn-mini ok" data-ssmact="approve" data-op="${o.id}" data-reason="0">✔ Approve</button>
          <button class="btn-mini danger" data-ssmact="reject" data-op="${o.id}" data-reason="1">✖ Reject</button>
          <button class="btn-mini" data-ssmact="resubmission" data-op="${o.id}" data-reason="1">↩ Request resubmission</button>` : ''}
          ${st === 'approved' ? `<button class="btn-mini danger" data-ssmact="flag_expired" data-op="${o.id}" data-reason="0">⚠ Flag expired</button>` : ''}
        </div>
      </div>`;
    }).join('') : '<div class="panel">🎉 No SSM submissions match.</div>';
    bind();
  };

  const bind = (): void => {
    const listBox = document.getElementById('ssmQList');
    if (!listBox) return;
    listBox.querySelectorAll<HTMLElement>('[data-ssmdoc]').forEach(b => b.addEventListener('click', async () => {
      try {
        const doc = await (api as any).ssmDocument(b.dataset.ssmdoc!);
        const isImg = String(doc.mimeType).startsWith('image/');
        showDetails('SSM Document', [
          ['Business', b.dataset.ssmdoc ?? ''], ['File name', esc(String(doc.fileName))],
          ['Type', esc(String(doc.mimeType))], ['Size', Math.round(Number(doc.size ?? 0) / 1024) + ' KB'],
          ['Uploaded', esc(String(doc.uploadedAt ?? '').slice(0, 16).replace('T', ' '))],
          ['Access', 'Private — access logged'],
        ], isImg
          ? `<img src="${doc.dataUrl}" alt="SSM document preview" style="max-width:100%;border-radius:8px;margin-top:10px">`
          : `<a href="${doc.dataUrl}" download="${esc(String(doc.fileName))}" class="btn-primary" style="display:inline-block;margin-top:10px">⬇ Download document</a>`);
      } catch (e: any) { toast(e.message); }
    }));
    listBox.querySelectorAll<HTMLElement>('[data-ssmact]').forEach(b => b.addEventListener('click', async () => {
      const action = b.dataset.ssmact!;
      const operatorId = b.dataset.op!;
      let note = '';
      if (b.dataset.reason === '1') {
        note = prompt(action === 'reject' ? 'Rejection reason (required):' : 'What corrections are required? (required):', '') ?? '';
        if (!note.trim()) { toast('A reason is required.'); return; }
      } else if (!confirm(`Confirm: ${action.replace('_', ' ')} this SSM submission? Your decision is recorded and audited.`)) return;
      try {
        await (api as any).ssmReview(operatorId, action, note);
        toast('✅ ' + action.replace('_', ' ') + ' recorded — owner notified.');
        void renderSsmQueue(elId);
      } catch (e: any) { toast(e.message); }
    }));
  };

  $id('ssmQSearch')?.addEventListener('input', paint);
  $id('ssmQStatus')?.addEventListener('change', paint);
  $id('ssmQSort')?.addEventListener('change', paint);
  paint();
}
'''

s = s[:start] + NEW + s[nxt:]
open(p, 'w', encoding='utf-8').write(s)
print('queue rewritten: card layout with search/filter/sort,', len(NEW.splitlines()), 'lines')
