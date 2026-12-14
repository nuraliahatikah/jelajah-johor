/** Admin portal pages: roles, verification oversight, tourism content CMS,
 *  districts, ETS corridor, programmes, reports, notifications/announcements,
 *  persisted system settings, expanded overview. All data via the REST API. */

import { api } from '../lib/api.js';
import { esc, toast } from './dom.js';
declare const svgBarChart: (data: Array<{ label: string; value: number; color?: string }>, title: string) => string;
declare const svgDonut: (data: Array<{ label: string; value: number; color?: string }>, title: string) => string;
declare const countBy: (items: Array<Record<string, any>>, key: string) => Array<{ label: string; value: number }>;
const showDetails = (...args: unknown[]): void => (window as any).showDetails?.(...(args as []));
const statusBadge = (s: string): string => (window as any).statusBadge?.(s) ?? `<span class="badge warn">${esc(s)}</span>`;

const WF_LABEL: Record<string, string> = {
  live: 'approved', pending: 'pending verification', under_review: 'under review',
  rejected: 'rejected', correction_required: 'correction required', draft: 'draft',
};

/* ---------- admin overview (expanded stats) ---------- */
export async function renderAdmOverview(): Promise<void> {
  const ov = document.getElementById('admOverview');
  if (!ov) return;
  try {
    const { platform, label } = await (api as any).adminStats();
    const p: Record<string, number> = platform ?? {};
    const kpi = (v: any, cap: string): string =>
      `<div class="panel kpi"><div class="big" style="color:var(--j-blue)">${esc(String(v))}</div><div class="cap">${esc(cap)}</div></div>`;
    ov.innerHTML = `
    <div class="panel" style="border-left:3px solid var(--j-line);margin-bottom:14px">
      <b style="font-size:13px">Central platform administration</b>
      <p style="font-size:12.5px;color:var(--muted);margin:4px 0 0">All figures below are calculated from the live database. ${esc(label ?? '')} Platform registration counts represent businesses registered in Jelajah Johor only — not all tourism businesses operating in Johor.</p>
    </div>
    <h4 style="font-weight:800;font-size:13px;letter-spacing:1px;color:var(--j-navy)">USERS</h4>
    <div class="dash-grid cols-4" style="margin-bottom:14px">
      ${kpi(p.usersTotal ?? '—', 'Total registered users')}
      ${kpi(p.usersOwner ?? '—', 'Business owner accounts')}
      ${kpi(p.usersGov ?? '—', 'Government accounts')}
      ${kpi(p.usersVisitor ?? '—', 'Visitor accounts')}
    </div>
    <h4 style="font-weight:800;font-size:13px;letter-spacing:1px;color:var(--j-navy)">BUSINESSES</h4>
    <div class="dash-grid cols-4" style="margin-bottom:14px">
      ${kpi(p.businessesTotal ?? '—', 'Total listings')}
      ${kpi(p.businessesLive ?? '—', 'Approved / live')}
      ${kpi((p.businessesPending ?? 0) + (p.businessesUnderReview ?? 0), 'Pending + under review')}
      ${kpi((p.businessesRejected ?? 0) + (p.businessesCorrection ?? 0), 'Rejected + corrections')}
    </div>
    <h4 style="font-weight:800;font-size:13px;letter-spacing:1px;color:var(--j-navy)">TOURISM CONTENT & ACTIVITY</h4>
    <div class="dash-grid cols-4" style="margin-bottom:14px">
      ${kpi(p.destinationsTotal ?? '—', 'Tourism destinations')}
      ${kpi(p.stationsTotal ?? '—', 'ETS corridor stations')}
      ${kpi(p.programmesTotal ?? '—', 'Programme records')}
      ${kpi(p.bookingsTotal ?? '—', 'Bookings (demo)')}
    </div>
    <div class="panel"><h4>📊 Listings by district</h4><div id="admOvDistricts"></div></div>`;
    const { operators } = await (api as any).adminListings();
    const byDistrict = new Map<string, number>();
    for (const o of operators) byDistrict.set(o.district, (byDistrict.get(o.district) ?? 0) + 1);
    const rows = document.getElementById('admOvDistricts');
    const max = Math.max(...byDistrict.values(), 1);
    if (rows) rows.innerHTML = [...byDistrict.entries()].map(([d, c]) => `
      <div class="trow"><span class="dn">${esc(d)}</span>
      <span class="db"><i style="width:${Math.max(4, Math.round(c / max * 100))}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span>
      <span class="dv">${c}</span></div>`).join('');
  } catch (e: any) { ov.innerHTML = `<div class="panel">⚠ Could not load overview: ${esc(e.message)}</div>`; }
}

/* ---------- roles & permissions ---------- */
export async function renderAdmRoles(): Promise<void> {
  const el = document.getElementById('admRoles');
  if (!el) return;
  try {
    const { roles } = await (api as any).adminRoles();
    const { users } = await (api as any).adminUsers();
    el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🛡 Roles & Permissions</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Role-based access control is enforced by the backend (<code>requireRole</code> on every protected route) — changing frontend navigation cannot bypass it. Permissions are fixed by design; role assignment is audited.</p>
    <div class="dash-grid cols-2" style="margin-bottom:14px">
      ${roles.map((r: any) => `
      <div class="panel"><h4>${esc(r.role.toUpperCase())}</h4>
        <div class="det-rows" style="margin:0">
          <div class="det-row"><b>Access</b><span>${esc(r.access)}</span></div>
          <div class="det-row"><b>Backend enforcement</b><span>${esc(r.enforced)}</span></div>
          <div class="det-row"><b>Accounts</b><span>${users.filter((u: any) => u.role === r.role).length}</span></div>
        </div></div>`).join('')}
    </div>
    <div class="panel"><h4>Assign roles (audited)</h4>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Assign new role</th></tr></thead>
        <tbody>${users.map((u: any) => `
          <tr><td>${esc(u.name)}<br><small style="color:var(--muted)">${esc(u.email)}</small></td>
          <td>${esc(u.role)}</td><td>${statusBadge(u.status)}</td>
          <td><select data-rolefor="${esc(u.email)}" style="padding:7px;border-radius:8px;border:1px solid var(--j-line);font-family:inherit">
            ${['visitor', 'owner', 'gov', 'admin'].map(r => `<option ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select> <button class="btn-mini" data-roleapply="${esc(u.email)}">Apply</button></td></tr>`).join('')}
        </tbody></table></div>
    </div>`;
    el.querySelectorAll<HTMLElement>('[data-roleapply]').forEach(b => b.addEventListener('click', async () => {
      const email = b.dataset.roleapply!;
      const sel = el.querySelector(`[data-rolefor="${email}"]`) as HTMLSelectElement;
      if (!confirm(`Assign role "${sel.value}" to ${email}? This is recorded in the audit log.`)) return;
      try { await (api as any).adminRole(email, sel.value); toast('✅ Role assigned (audited).'); void renderAdmRoles(); }
      catch (e: any) { toast(e.message); }
    }));
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; }
}

/* ---------- verification oversight ---------- */
export async function renderAdmVerification(): Promise<void> {
  const el = document.getElementById('admVerification');
  if (!el) return;
  try {
    const { events, byOfficer, operators } = await (api as any).adminVerification();
    el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🔍 Verification Oversight</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Administrative view of the government verification workflow — read-only. Administrators monitor decisions but do not silently override them; any intervention would be recorded with reason and administrator identity via the gov verification actions (which admin may also use).</p>
    <div class="dash-grid cols-2" style="margin-bottom:14px">
      <div class="panel"><h4>Workflow status counts</h4>
        <div class="det-rows" style="margin:0">
          ${Object.entries(WF_LABEL).map(([k, lab]) => `<div class="det-row"><b>${esc(lab)}</b><span>${operators.filter((o: any) => o.status === k).length}</span></div>`).join('')}
        </div></div>
      <div class="panel"><h4>Actions by officer</h4>
        ${Object.keys(byOfficer).length ? Object.entries(byOfficer).map(([o, c]) => `<div class="det-row"><b>${esc(o)}</b><span>${c} workflow actions</span></div>`).join('') : '<div style="color:var(--muted);font-size:13px">No officer actions recorded yet.</div>'}
      </div>
    </div>
    <div class="panel"><h4>Recent verification events</h4>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>When</th><th>Listing</th><th>Actor</th><th>Action</th><th>Transition</th></tr></thead>
        <tbody>${events.slice(-20).reverse().map((e: any) => `
          <tr><td>${esc(String(e.createdAt).slice(0, 16).replace('T', ' '))}</td><td>${esc(e.operatorId)}</td>
          <td>${esc(e.actor)} (${esc(e.actorRole)})</td><td>${esc(e.action)}</td>
          <td>${e.fromStatus ?? '—'} → ${e.toStatus ?? '—'}</td></tr>`).join('')}
        </tbody></table></div></div>
    <div class="panel" style="margin-top:14px"><h4>Processing status per listing (listing workflow + SSM verification)</h4>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>Listing</th><th>Owner</th><th>Listing status</th><th>SSM status</th><th>SSM reviewer</th><th>SSM reviewed</th><th>Publication</th></tr></thead>
        <tbody>${operators.map((o: any) => `
          <tr><td>${esc(o.name)}</td><td>${esc(o.ownerEmail)}</td><td>${statusBadge(WF_LABEL[o.status] ?? o.status)}</td>
          <td>${statusBadge((o.ssmVerificationStatus ?? 'not_submitted').replace('_', ' '))}</td>
          <td>${esc(o.ssmReviewedBy ?? '—')}</td><td>${o.ssmReviewedAt ? esc(String(o.ssmReviewedAt).slice(0, 10)) : '—'}</td>
          <td>${statusBadge((o.publicationStatus ?? 'draft').replace('_', ' '))}</td></tr>`).join('')}
        </tbody></table></div></div>`;
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; }
}

/* ---------- tourism content CMS (destinations) ---------- */
export async function renderAdmContent(): Promise<void> {
  const el = document.getElementById('admContent');
  if (!el) return;
  let destinations: any[] = [];
  try { destinations = (await (api as any).adminDestinations()).destinations; }
  catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; return; }
  el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🏝 Tourism Content Management</h4>
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Destinations shown on the public Explore Johor page. Published content appears immediately to visitors. Entries derived from public sources keep their source attribution; verify facts before editing.</p>
  <div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap">
    <button class="btn-primary" id="admDestAdd">➕ Add Destination</button>
    <input id="admDestSearch" placeholder="🔍 Search destinations…" style="flex:1;min-width:180px;padding:10px 14px;border-radius:999px;border:1.5px solid var(--j-line);font-family:inherit">
  </div>
  <div class="data-table-wrap"><table class="data-table" id="admDestTable">
    <thead><tr><th>Name</th><th>District</th><th>Category</th><th>Entry</th><th>Actions</th></tr></thead>
    <tbody id="admDestRows"></tbody></table></div>
  <div class="newopform" id="admDestForm">
    <form id="admDestReal">
      <div class="afield"><label>Name</label><input name="name" required></div>
      <div class="two">
        <div class="afield"><label>District</label><input name="district" value="Johor Bahru"></div>
        <div class="afield"><label>Category</label><select name="category"><option>Nature</option><option>Culture</option><option>Food</option><option>Family</option><option>Beach</option><option>Urban</option></select></div>
      </div>
      <div class="afield"><label>Description</label><input name="desc" required></div>
      <div class="two">
        <div class="afield"><label>Entry / admission</label><input name="entry" placeholder="e.g. Free · From RM 10"></div>
        <div class="afield"><label>Hours</label><input name="hours" placeholder="Daily 09:00–17:00"></div>
      </div>
      <div class="afield"><label>Access / how to get there</label><input name="access"></div>
      <div class="afield"><label>History / heritage note</label><input name="history"></div>
      <div class="afield"><label>Highlights (comma-separated)</label><input name="highlights"></div>
      <button class="btn-primary">Publish destination</button>
    </form>
  </div>`;
  const row = (d: any): string => `
    <tr><td>${esc(d.name)}</td><td>${esc(d.district)}</td><td>${esc(String(d.category))}</td>
    <td>${esc(d.entry ?? '—')}</td>
    <td><button class="btn-mini ok" data-dview="${d.id}">View</button>
    <button class="btn-mini" data-dedit="${d.id}">Edit</button>
    <button class="btn-mini danger" data-ddel="${d.id}">Delete</button></td></tr>`;
  const paint = (): void => {
    const q = ($id('admDestSearch') as HTMLInputElement)?.value.toLowerCase() ?? '';
    const tb = document.getElementById('admDestRows');
    if (tb) tb.innerHTML = destinations.filter(d => !q || d.name.toLowerCase().includes(q)).map(row).join('') || '<tr><td colspan="5" style="color:var(--muted)">No destinations match.</td></tr>';
    bind();
  };
  const bind = (): void => {
    const tb = document.getElementById('admDestRows');
    if (!tb) return;
    tb.querySelectorAll<HTMLElement>('[data-dview]').forEach(b => b.addEventListener('click', () => {
      const d = destinations.find(x => x.id === b.dataset.dview);
      if (d) showDetails('Destination: ' + d.name, [
        ['Name', d.name], ['District', d.district], ['Category', String(d.category)],
        ['Description', d.desc ?? '—'], ['Entry', d.entry ?? '—'], ['Hours', d.hours ?? '—'],
        ['Access', d.access ?? '—'], ['History', d.history ?? '—'],
        ['Highlights', (d.highlights ?? []).join(', ') || '—'], ['Nearest station', d.stationId ?? 'Onward transport'],
      ]);
    }));
    tb.querySelectorAll<HTMLElement>('[data-dedit]').forEach(b => b.addEventListener('click', async () => {
      const d = destinations.find(x => x.id === b.dataset.dedit);
      if (!d) return;
      const desc = prompt('Description:', d.desc); if (desc === null) return;
      const entry = prompt('Entry / admission:', d.entry ?? ''); if (entry === null) return;
      const hours = prompt('Hours:', d.hours ?? ''); if (hours === null) return;
      try { await (api as any).adminUpdateDestination(d.id, { desc, entry, hours }); toast('✅ Destination updated — live for visitors.'); void renderAdmContent(); }
      catch (e: any) { toast(e.message); }
    }));
    tb.querySelectorAll<HTMLElement>('[data-ddel]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Delete this destination permanently? It will disappear from the public website.')) return;
      try { await (api as any).adminDeleteDestination(b.dataset.ddel!); toast('🗑 Deleted.'); void renderAdmContent(); }
      catch (e: any) { toast(e.message); }
    }));
  };
  el.querySelector('#admDestAdd')?.addEventListener('click', () => document.getElementById('admDestForm')?.classList.toggle('show'));
  const form = el.querySelector('#admDestReal') as HTMLFormElement;
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const data: Record<string, unknown> = { ...fd, highlights: String(fd.highlights ?? '').split(',').map(x => x.trim()).filter(Boolean) };
    try { await (api as any).adminAddDestination(data); toast('✅ Destination published to the public site.'); void renderAdmContent(); }
    catch (e: any) { toast(e.message); }
  });
  $id('admDestSearch')?.addEventListener('input', paint);
  paint();
}

/* ---------- districts ---------- */
export async function renderAdmDistricts(): Promise<void> {
  const el = document.getElementById('admDistricts');
  if (!el) return;
  try {
    const { operators } = await (api as any).adminListings();
    const { destinations } = await (api as any).adminDestinations();
    const districts = [...new Set([...operators.map((o: any) => o.district), ...destinations.map((d: any) => d.district)])].sort();
    el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🗺 District Management</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Platform-registered business counts per district. These are NOT official counts of all tourism businesses operating in a district — official district-level visitor statistics are not published (see Tourism Intelligence in the Government Portal).</p>
    <div class="dash-grid cols-2">
      ${districts.map(d => {
        const biz = operators.filter((o: any) => o.district === d);
        const dests = destinations.filter((x: any) => x.district === d);
        const cats = [...new Set(biz.map((o: any) => o.category))];
        return `<div class="panel"><h4>${esc(d)}</h4>
        <div class="det-rows" style="margin:0">
          <div class="det-row"><b>Registered businesses</b><span>${biz.length} (${biz.filter((o: any) => (o.workflowStatus ?? o.status) === 'live').length} live)</span></div>
          <div class="det-row"><b>Categories</b><span>${cats.map((c: any) => esc(String(c))).join(', ') || '—'}</span></div>
          <div class="det-row"><b>Destinations on site</b><span>${dests.length}</span></div>
          <div class="det-row"><b>Businesses</b><span>${biz.map((o: any) => esc(o.name)).join(' · ') || 'None registered yet'}</span></div>
        </div></div>`;
      }).join('')}
    </div>`;
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; }
}

/* ---------- ETS corridor ---------- */
export async function renderAdmCorridor(): Promise<void> {
  const el = document.getElementById('admCorridor');
  if (!el) return;
  try {
    const [{ stations }, { operators }] = await Promise.all([
      (api as any).stations(), (api as any).adminListings(),
    ]);
    el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🚆 ETS Corridor Management</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Station names and the official timetable reference are from KTM (ktmb.com.my, ETS timetable effective 1 Jun 2026 — 7 daily northbound departures from JB Sentral). Platform ETA/ticket panels elsewhere are demo data. Business-to-station association reflects geographic proximity, not an official corridor partnership.</p>
    <div class="dash-grid cols-2">
      <div class="panel"><h4>Stations & coverage</h4>
        <div class="det-rows" style="margin:0">
          ${stations.map((st: any) => {
            const near = operators.filter((o: any) => o.stationId === st.id);
            return `<div class="det-row"><b>${esc(st.name)} (${esc(st.id)})</b><span>${near.length} registered businesses · ${esc(st.district)}</span></div>`;
          }).join('')}
        </div></div>
      <div class="panel"><h4>Businesses by station</h4>
        ${stations.map((st: any) => {
          const near = operators.filter((o: any) => o.stationId === st.id);
          return near.length ? `<h4 style="font-size:13px;margin:10px 0 4px">${esc(st.name)}</h4>` +
            near.map((o: any) => `<div class="det-row" style="padding:5px 0"><b>${esc(o.name)}</b><span>${esc(o.category)} · ${o.distanceKm != null ? o.distanceKm + ' km (est.)' : 'distance not calculated'}</span></div>`).join('')
            : '';
        }).join('') || '<div style="color:var(--muted);font-size:13px">No associations.</div>'}
      </div>
    </div>`;
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; }
}

/* ---------- programmes (admin, reuses gov renderer) ---------- */
export async function renderAdmProgrammes(): Promise<void> {
  const el = document.getElementById('admProgrammes');
  if (!el) return;
  try {
    const { programmes } = await (api as any).programmes();
    el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🎯 Tourism Programmes</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Programme records created in the Government Portal (shared database). Seeded records are labelled demonstration programmes — no official government programmes are fabricated. Full create/edit is available to government officers from the Gov Portal.</p>
    <button class="btn-line" onclick="exportCSV('admin-programmes.csv', ${JSON.stringify(programmes).replace(/"/g, '&quot;')})">📥 Export CSV</button>
    <div class="data-table-wrap" style="margin-top:10px"><table class="data-table">
      <thead><tr><th>ID</th><th>Programme</th><th>District</th><th>Agency</th><th>Period</th><th>Status</th><th>Label</th></tr></thead>
      <tbody>${programmes.map((p: any) => `
        <tr><td>${esc(p.id)}</td><td>${esc(p.name)}</td><td>${esc(p.district)}</td><td>${esc(p.agency)}</td>
        <td>${esc(p.startDate || '—')} → ${esc(p.endDate || '—')}</td><td>${statusBadge(p.status)}</td>
        <td>${p.dataSource === 'demo' ? '<span class="badge warn">DEMO</span>' : '<span class="badge ok">OFFICIAL</span>'}</td></tr>`).join('')}
      </tbody></table></div>`;
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; }
}

/* ---------- reports ---------- */
export async function renderAdmReports(): Promise<void> {
  const el = document.getElementById('admReports');
  if (!el) return;
  try {
    const [{ users }, { operators }, { destinations }, { platform }, { events }] = await Promise.all([
      (api as any).adminUsers(), (api as any).adminListings(), (api as any).adminDestinations(),
      (api as any).adminStats(), (api as any).adminVerification(),
    ]);
    const gen = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const card = (n: number, title: string, desc: string, data: unknown, file: string): string => `
      <div class="panel"><h4>${n} · ${title}</h4><p style="font-size:12.5px;color:var(--muted)">${desc}</p>
      <p style="font-size:11px;color:var(--muted);margin:0 0 8px">Generated ${gen} · live platform records</p>
      <button class="btn-primary" onclick="exportCSV('${file}', ${JSON.stringify(data).replace(/"/g, '&quot;')})">📥 CSV</button>
      <button class="btn-mini" style="margin-left:6px" onclick="window.print()">🖨 Print</button></div>`;
    const byRole = Object.entries(users.reduce((m: Record<string, number>, u: any) => { m[u.role] = (m[u.role] ?? 0) + 1; return m; }, {})).map(([role, count]) => ({ role, count }));
    const byDistrict = Object.entries(operators.reduce((m: Record<string, number>, o: any) => { m[o.district] = (m[o.district] ?? 0) + 1; return m; }, {})).map(([district, count]) => ({ district, count }));
    const byCategory = Object.entries(operators.reduce((m: Record<string, number>, o: any) => { m[o.category] = (m[o.category] ?? 0) + 1; return m; }, {})).map(([category, count]) => ({ category, count }));
    el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">📄 Reports & Analytics</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Reports are generated from live database records at generation time. PDF export uses the browser print dialog; CSV files open in Excel.</p>
    <div class="dash-grid cols-2">
      ${card(1, 'User Registration Report', `All ${users.length} accounts with role and status.`, users.map((u: any) => ({ email: u.email, name: u.name, role: u.role, status: u.status, created: u.createdAt, last_login: u.lastLogin ?? 'not tracked' })), 'user-registration-report.csv')}
      ${card(2, 'User Distribution by Role', 'Accounts per role.', byRole, 'user-roles-report.csv')}
      ${card(3, 'Business Registration Report', `All ${operators.length} listings with provenance and verification.`, operators, 'business-registration-report.csv')}
      ${card(4, 'Business Verification Report', 'Listings by workflow status with verifying officer.', operators.map((o: any) => ({ id: o.id, name: o.name, status: o.workflowStatus ?? o.status, verified_by: o.verifiedBy, verified_at: o.verifiedAt })), 'verification-report.csv')}
      ${card(5, 'Distribution by District', 'Listings per district (platform registrations only).', byDistrict, 'district-report.csv')}
      ${card(6, 'Distribution by Category', 'Listings per category.', byCategory, 'category-report.csv')}
      ${card(7, 'Tourism Destination Report', `All ${destinations.length} published destinations.`, destinations, 'destinations-report.csv')}
      ${card(8, 'Verification Workflow Events', `All ${events.length} workflow events with actors.`, events, 'workflow-events-report.csv')}
      ${card(9, 'Account Status Report', 'Suspended / active accounts for security review.', users.map((u: any) => ({ email: u.email, status: u.status, role: u.role })), 'account-status-report.csv')}
      ${card(10, 'Data Quality Report', 'Listings missing key public information.', operators.map((o: any) => ({ id: o.id, name: o.name, missing_phone: !o.phone, missing_website: !o.website, missing_address: !o.address, missing_ssm: !o.ssmNumber, has_source_url: !!o.sourceUrl })), 'data-quality-report.csv')}
    </div>
    <div class="panel" style="margin-top:14px"><h4>Platform totals</h4>
      <div class="det-rows" style="margin:0">
        ${Object.entries(platform ?? {}).map(([k, v]) => `<div class="det-row"><b>${esc(k)}</b><span>${esc(String(v))}</span></div>`).join('')}
      </div></div>`;
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; }
}

/* ---------- notifications + announcements ---------- */
export async function renderAdmNotifications(): Promise<void> {
  const el = document.getElementById('admNotif');
  if (!el) return;
  let notifications: any[] = [];
  let announcements: any[] = [];
  try {
    const j = await (api as any).adminAnnouncements();
    notifications = j.notifications ?? [];
    announcements = j.announcements ?? [];
  } catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; return; }
  el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🔔 Notification Management</h4>
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Announcements are delivered as in-platform notifications (stored in the database and visible in each user's Notifications page). No email/SMS/WhatsApp delivery is integrated — the platform does not claim channels it does not operate.</p>
  <div class="panel" style="margin-bottom:14px"><h4>📢 Send platform announcement</h4>
    <form id="admAnnForm">
      <div class="afield"><label>Title</label><input name="title" required></div>
      <div class="afield"><label>Message</label><input name="message" required></div>
      <div class="afield"><label>Audience</label><select name="audience"><option value="all">All users</option><option value="owners">Business owners</option><option value="gov">Government officers</option><option value="visitors">Visitors</option></select></div>
      <button class="btn-primary">Send announcement</button>
    </form>
  </div>
  ${announcements.length ? `<div class="panel" style="margin-bottom:14px"><h4>Past announcements</h4>
    ${announcements.slice().reverse().map(a => `<div class="notif read"><b>${esc(a.title)}</b><div>${esc(a.message)}</div><small>${esc(a.audience)} · by ${esc(a.createdBy)} · ${esc(String(a.createdAt))}</small></div>`).join('')}</div>` : ''}
  <div class="panel"><h4>My notifications (admin inbox)</h4><div id="notifList"></div></div>`;
  const form = el.querySelector('#admAnnForm') as HTMLFormElement;
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form).entries());
    try { await (api as any).adminSendAnnouncement(fd as any); toast('📢 Announcement delivered to ' + (fd.audience ?? 'all') + '.'); void renderAdmNotifications(); }
    catch (e: any) { toast(e.message); }
  });
  (window as any).loadNotifications?.();
}

/* ---------- persisted system settings ---------- */
export async function renderAdmSettings(): Promise<void> {
  const el = document.getElementById('admSettings');
  if (!el) return;
  let settings: Record<string, any> = {};
  try { settings = (await (api as any).adminSettings()).settings; }
  catch (e: any) { el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`; return; }
  const fields: Array<[string, string, string]> = [
    ['platform_name', 'Platform name', 'text'],
    ['platform_tagline', 'Tagline', 'text'],
    ['contact_email', 'Contact email', 'text'],
    ['registration_open', 'Public registration open', 'checkbox'],
    ['min_password_length', 'Minimum password length', 'number'],
    ['session_days', 'Session duration (days)', 'number'],
    ['require_ssm_for_approval', 'Require SSM before approval', 'checkbox'],
  ];
  el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">⚙ System Settings</h4>
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Settings persist in the platform database. Every change is recorded in the audit log. Destructive operations (database reset) are intentionally not exposed — data management is export-only in this build.</p>
  <div class="panel"><h4>Configuration</h4>
    <form id="admSettingsForm">
      ${fields.map(([key, label, type]) => `
      <div class="afield"><label>${esc(label)}${type === 'checkbox' ? '' : ''}</label>
      ${type === 'checkbox'
        ? `<input type="checkbox" name="${key}" ${settings[key] ? 'checked' : ''} style="width:18px;height:18px">`
        : `<input type="${type}" name="${key}" value="${esc(String(settings[key] ?? ''))}">`}
      </div>`).join('')}
      <button class="btn-primary">Save settings (audited)</button>
    </form></div>
  <div class="panel" style="margin-top:14px"><h4>Data management</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 8px">Full data export via Reports (CSV). No destructive reset/delete-all functions are provided through the portal.</p>
    <button class="btn-line" onclick="exportCSV('platform-export.csv', ${JSON.stringify([settings]).replace(/"/g, '&quot;')})">📥 Export settings</button>
  </div>`;
  const form = el.querySelector('#admSettingsForm') as HTMLFormElement;
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const patch: Record<string, unknown> = {};
    for (const [key, , type] of fields) {
      const input = form.querySelector(`[name="${key}"]`) as HTMLInputElement;
      patch[key] = type === 'checkbox' ? input.checked : type === 'number' ? Number(input.value) : input.value;
    }
    try { await (api as any).adminUpdateSettings(patch); toast('✅ Settings saved (audited).'); }
    catch (e: any) { toast(e.message); }
  });
}

const $id = (id: string): HTMLElement | null => document.getElementById(id);
