/** Portal pages: analytics, profile, districts, corridor monitoring, programmes,
 *  settings, gov accounts — completing every sidebar item in all three portals. */
import { api } from '../lib/api.js';
import { esc, toast } from './ui/dom.js';
const showDetails = (...args) => window.showDetails?.(...args);
const statusBadge = (s) => window.statusBadge?.(s) ?? `<span class="badge warn">${esc(s)}</span>`;
const $id = (id) => document.getElementById(id);
const CHART_BARS = (data) => data.map(d => `
    <div class="trow"><span class="dn" style="min-width:110px">${esc(d.label)}</span>
    <span class="db"><i style="width:${Math.max(4, Math.round(d.value / Math.max(d.max, 1) * 100))}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span>
    <span class="dv" style="min-width:70px">${esc(String(d.value))}</span></div>`).join('');
const PALETTE = ['var(--j-blue)', 'var(--j-gold)', 'var(--j-sage-2)', '#8a6a2b', '#7a5205', '#3d5a80'];
/** Horizontal bar chart (SVG, responsive via viewBox, text alternative via aria-label). */
export function svgBarChart(data, title) {
    if (!data.length)
        return '<div style="color:var(--muted);font-size:13px">No data available yet.</div>';
    const max = Math.max(...data.map(d => d.value), 1);
    const rowH = 30, w = 560, left = 150;
    const h = data.length * rowH + 10;
    const rows = data.map((d, i) => {
        const bw = Math.max(4, Math.round(d.value / max * (w - left - 70)));
        const y = 8 + i * rowH;
        const color = d.color ?? PALETTE[i % PALETTE.length];
        return `<text x="${left - 8}" y="${y + 15}" text-anchor="end" font-size="12" fill="currentColor">${esc(d.label)}</text>
      <rect x="${left}" y="${y}" width="${bw}" height="18" rx="5" fill="${color}"><title>${esc(d.label)}: ${d.value}</title></rect>
      <text x="${left + bw + 6}" y="${y + 14}" font-size="12" font-weight="700" fill="currentColor">${d.value}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(title)}: ${data.map(d => `${d.label} ${d.value}`).join(', ')}" style="color:var(--ink)">${rows}</svg>`;
}
/** Donut chart with legend. */
export function svgDonut(data, title) {
    const total = data.reduce((t, d) => t + d.value, 0);
    if (!total)
        return '<div style="color:var(--muted);font-size:13px">No data available yet.</div>';
    const R = 60, C = 2 * Math.PI * R;
    let offset = 0;
    const segs = data.map((d, i) => {
        const frac = d.value / total;
        const seg = `<circle r="${R}" cx="80" cy="80" fill="transparent" stroke="${d.color ?? PALETTE[i % PALETTE.length]}"
      stroke-width="26" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-offset * C).toFixed(1)}"
      transform="rotate(-90 80 80)"><title>${esc(d.label)}: ${d.value} (${Math.round(frac * 100)}%)</title></circle>`;
        offset += frac;
        return seg;
    }).join('');
    const legend = data.map((d, i) => `<div style="display:flex;align-items:center;gap:6px;font-size:12.5px">
    <span style="width:12px;height:12px;border-radius:3px;background:${d.color ?? PALETTE[i % PALETTE.length]};display:inline-block"></span>
    ${esc(d.label)}: <b>${d.value}</b> (${Math.round(d.value / total * 100)}%)</div>`).join('');
    return `<div style="display:flex;gap:22px;align-items:center;flex-wrap:wrap">
    <svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label="${esc(title)}: ${data.map(d => `${d.label} ${d.value}`).join(', ')}">${segs}
    <text x="80" y="85" text-anchor="middle" font-size="20" font-weight="800" fill="currentColor">${total}</text></svg>
    <div style="display:flex;flex-direction:column;gap:5px">${legend}</div></div>`;
}
export function countBy(items, key) {
    const m = new Map();
    for (const it of items) {
        const k = String(it[key] ?? '—');
        m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].map(([label, value]) => ({ label, value }));
}
/* ---------- OWNER: analytics + profile ---------- */
/* ---------- OWNER: analytics + profile ---------- */
export function renderOwnAnalytics() {
    const el = document.getElementById('ownAnalyticsBody');
    if (!el)
        return;
    el.innerHTML = '<div class="panel">Loading analytics from live records…</div>';
    Promise.all([
        fetch('/api/owner/bookings', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } }).then(r => r.json()),
        fetch('/api/owner/reviews', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } }).then(r => r.json()),
    ]).then(([{ bookings }, { reviews }]) => {
        const months = new Map();
        for (const b of bookings) {
            const m = (b.date ?? '').slice(0, 7);
            if (m)
                months.set(m, (months.get(m) ?? 0) + 1);
        }
        const byMonth = [...months.entries()].sort().map(([label, value]) => ({ label, value }));
        const byStatus = countBy(bookings, 'status');
        const byRating = countBy(reviews, 'rating').map((d) => ({ label: d.label + '★', value: d.value }));
        const replied = reviews.filter((r) => r.reply).length;
        el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">📈 Business Analytics</h4>
    <p style="font-size:13px;color:var(--muted);margin-bottom:14px">Rendered from your actual bookings and reviews stored in the platform database${bookings.length || reviews.length ? '' : ' — no records yet, charts will fill as activity happens'}.</p>
    <div class="dash-grid cols-2">
      <div class="panel"><h4>📅 Bookings by month</h4>${svgBarChart(byMonth, 'Bookings by month')}</div>
      <div class="panel"><h4>📊 Bookings by status</h4>${svgDonut(byStatus, 'Bookings by status')}</div>
      <div class="panel"><h4>⭐ Reviews by rating</h4>${svgBarChart(byRating, 'Reviews by rating')}</div>
      <div class="panel"><h4>💬 Review engagement</h4>
        <div class="det-rows" style="margin:0">
          <div class="det-row"><b>Total reviews</b><span>${reviews.length}</span></div>
          <div class="det-row"><b>Replied by you</b><span>${replied}</span></div>
          <div class="det-row"><b>Awaiting reply</b><span>${reviews.length - replied}</span></div>
          <div class="det-row"><b>Average rating</b><span>${reviews.length ? (reviews.reduce((t, r) => t + (r.rating ?? 0), 0) / reviews.length).toFixed(1) + '★' : '—'}</span></div>
        </div></div>
    </div>
    <button class="btn-line" style="margin-top:12px" onclick="exportCSV('analytics-bookings.csv', ${JSON.stringify(bookings).replace(/"/g, '&quot;')})">📥 Export bookings CSV</button>`;
    }).catch((e) => { el.innerHTML = `<div class="panel">⚠ Could not load analytics: ${esc(e.message)}</div>`; });
}
export function renderOwnProfile() {
    const el = document.getElementById('ownProfileBody');
    if (!el)
        return;
    const hdr = { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? ''), 'Content-Type': 'application/json' };
    Promise.all([
        fetch('/api/auth/me', { headers: hdr }).then(r => r.json()),
        fetch('/api/owner/listings', { headers: hdr }).then(r => r.json()),
    ])
        .then(([{ user }, { listings }]) => {
        const biz = listings[0];
        el.innerHTML = `
      <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy)">👤 Account Settings</h4>
      <p style="font-size:12.5px;color:var(--muted);margin:4px 0 14px">Demonstration owner account — not an authorised representative of any real business.</p>
      <div class="panel" style="margin-bottom:14px"><h4>Owner information</h4>
        <div style="display:flex;gap:10px;max-width:420px;align-items:end">
          <div class="afield" style="flex:1"><label>Display name</label><input id="ownName" value="${esc(user.name)}"></div>
          <button class="btn-mini ok" id="ownNameSave">Save</button>
        </div>
        <div class="det-rows" style="margin:12px 0 0">
          <div class="det-row"><b>Email</b><span>${esc(user.email)}</span></div>
          <div class="det-row"><b>Role</b><span>${esc(user.role)}</span></div>
        </div>
      </div>
      ${biz ? `
      <div class="panel" style="margin-bottom:14px"><h4>🏪 Business profile — ${esc(biz.name)}</h4>
        <p style="font-size:12px;color:var(--muted);margin:0 0 10px">Linked business (demo account). Changes are saved to the database${biz.dataSource === 'public' ? '; publicly sourced fields remain marked as such' : ''}.</p>
        <form id="bizForm">
          <div class="afield"><label>Introduction</label><input name="intro" value="${esc(biz.intro ?? '')}"></div>
          <div class="afield"><label>Description</label><input name="description" value="${esc(biz.description ?? '')}"></div>
          <div class="two">
            <div class="afield"><label>Public phone</label><input name="phone" value="${esc(biz.phone ?? '')}"></div>
            <div class="afield"><label>WhatsApp</label><input name="whatsapp" value="${esc(biz.whatsapp ?? '')}"></div>
          </div>
          <div class="afield"><label>Address</label><input name="address" value="${esc(biz.address ?? '')}"></div>
          <div class="two">
            <div class="afield"><label>Website</label><input name="website" value="${esc(biz.website ?? '')}"></div>
            <div class="afield"><label>Facebook</label><input name="facebook" value="${esc(biz.facebook ?? '')}"></div>
          </div>
          <div class="two">
            <div class="afield"><label>Opening time</label><input name="openHours" value="${esc(biz.openHours ?? '')}"></div>
            <div class="afield"><label>Closing time</label><input name="closeHours" value="${esc(biz.closeHours ?? '')}"></div>
          </div>
          <div class="afield"><label>Operating days / holiday note</label><input name="operatingDays" value="${esc(biz.operatingDays ?? '')}"></div>
          <div class="afield"><label>Facilities (comma-separated)</label><input name="facilities" value="${esc((biz.facilities ?? []).join(', '))}"></div>
          <button class="btn-primary">Save business profile</button>
        </form>
      </div>` : ''}
      <div class="panel"><h4>🔒 Change password</h4>
        <div style="display:flex;flex-direction:column;gap:10px;max-width:340px">
          <input type="password" id="pwCurrent" placeholder="Current password" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
          <input type="password" id="pwNew" placeholder="New password (min 6 chars)" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
          <button class="btn-primary" id="pwSave">Update password</button>
        </div>
      </div>`;
        el.querySelector('#ownNameSave')?.addEventListener('click', async () => {
            const name = el.querySelector('#ownName').value;
            const r = await fetch('/api/auth/profile', { method: 'PATCH', headers: hdr, body: JSON.stringify({ name }) });
            const j = await r.json();
            toast(r.ok ? '✅ Name updated.' : j.error ?? 'Update failed.');
        });
        const bizForm = el.querySelector('#bizForm');
        bizForm?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = Object.fromEntries(new FormData(bizForm).entries());
            const patch = { ...fd };
            patch.facilities = String(fd.facilities ?? '').split(',').map(x => x.trim()).filter(Boolean);
            try {
                await api.updateListing(biz.id, patch);
                toast('✅ Business profile saved.');
            }
            catch (e) {
                toast(e.message);
            }
        });
        el.querySelector('#pwSave')?.addEventListener('click', async () => {
            const cur = el.querySelector('#pwCurrent').value;
            const nw = el.querySelector('#pwNew').value;
            if (nw.length < 6) {
                toast('New password must be at least 6 characters.');
                return;
            }
            const r = await fetch('/api/auth/password', { method: 'POST', headers: hdr, body: JSON.stringify({ currentPassword: cur, newPassword: nw }) });
            const j = await r.json().catch(() => ({}));
            if (r.ok) {
                toast('🔒 Password updated.');
                el.querySelector('#pwCurrent').value = '';
                el.querySelector('#pwNew').value = '';
            }
            else
                toast(j.error ?? 'Update failed.');
        });
    });
}
/* ---------- GOV: districts, corridor, programmes, profile ---------- */
export async function renderGovDistricts() {
    const el = document.getElementById('govDistrictsBody');
    if (!el)
        return;
    try {
        const { operators } = await api.govBusinesses();
        const { byDistrict } = await api.govIntel();
        const districts = [...new Set(operators.map((o) => o.district))];
        el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:12px">🗺 District Management</h4>
    <div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>District</th><th>Operators</th><th>Live</th><th>Details</th></tr></thead>
      <tbody>${byDistrict.map((m) => `
        <tr><td>${esc(m.district)}</td><td>${m.count}</td><td>${m.live}</td>
        <td><button class="btn-mini ok" data-d="${esc(m.district)}">View details</button></td></tr>`).join('')}
      </tbody></table></div>
      <div id="districtDetail"></div>`;
        el.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
            const d = b.dataset.d;
            const ops = operators.filter((o) => o.district === d);
            window.showDetails('District: ' + d, [
                ['Registered operators', ops.length],
                ['Live listings', ops.filter((o) => o.status === 'live').length],
                ['Categories', [...new Set(ops.map((o) => o.category))].join(', ') || '—'],
                ['Note', 'Booking statistics per district are demo data.'],
            ], `<div style="margin-top:10px"><b style="font-size:12px">Operators:</b><br>${ops.map((o) => '• ' + esc(o.name)).join('<br>') || 'None'}</div>`);
        }));
    }
    catch (e) {
        toast(e.message);
    }
}
export async function renderGovCorridor() {
    const el = document.getElementById('govCorridorBody');
    if (!el)
        return;
    try {
        const { stations, etas, operatorsByStation } = await api.corridor();
        const rows = stations.map((s) => {
            const eta = etas.find((e) => e.id === s.id);
            const ops = operatorsByStation[s.id] ?? [];
            return `<tr><td>${esc(s.name)}</td><td>${eta && eta.mins > 0 ? eta.mins + ' min' : 'origin'}</td>
      <td>RM ${eta?.fare ?? '—'}</td><td>${ops.length}</td>
      <td><button class="btn-mini ok" data-cst="${s.id}">View</button></td></tr>`;
        }).join('');
        el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:10px">🚆 ETS Corridor Monitoring</h4>
    <div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>Station</th><th>Travel from JB</th><th>Fare</th><th>Operators</th><th>Details</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div style="font-size:11.5px;color:var(--muted);margin-top:8px">Demo timetable following the published KTM ETS pattern.</div>
    <div id="corridorDetail"></div>`;
        el.querySelectorAll('[data-cst]').forEach(b => b.addEventListener('click', () => {
            const ops = operatorsByStation[b.dataset.cst] ?? [];
            const st = stations.find((s) => s.id === b.dataset.cst);
            window.showDetails('Station: ' + st.name, [
                ['Station', st.name], ['District', st.district],
                ['Hidden gems', st.gems],
                ['Verified operators', ops.length],
                ['Operators', ops.map((o) => o.name).join(', ') || 'None yet'],
            ]);
        }));
    }
    catch (e) {
        toast(e.message);
    }
}
/* ---------- GOV: programmes (database-backed CRUD) ---------- */
export async function renderGovProgrammes() {
    const el = document.getElementById('govProgrammesBody');
    if (!el)
        return;
    el.innerHTML = '<div class="panel">Loading programmes…</div>';
    let programmes = [];
    try {
        programmes = (await api.programmes()).programmes;
    }
    catch {
        el.innerHTML = '<div class="panel">⚠ Could not load programmes — API unavailable.</div>';
        return;
    }
    const districts = ['Johor Bahru', 'Iskandar Puteri', 'Kulai', 'Kota Tinggi', 'Mersing', 'Batu Pahat', 'Muar', 'Kluang', 'Pontian', 'Segamat', 'Tangkak'];
    el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🎯 Tourism Programmes</h4>
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Programme records are stored in the platform database. Seeded examples are clearly labelled as demonstration programmes — no official government programmes are fabricated. Create records only for programmes your office actually runs.</p>
  <div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap">
    <button class="btn-primary" id="progAddOpen">➕ Create Programme</button>
    <input id="progSearch" placeholder="🔍 Search programmes…" style="flex:1;min-width:180px;padding:10px 14px;border-radius:999px;border:1.5px solid var(--j-line);font-family:inherit">
    <select id="progStatus" style="padding:10px;border-radius:999px;border:1.5px solid var(--j-line);font-family:inherit">
      <option value="">All statuses</option><option>planned</option><option>active</option><option>completed</option><option>archived</option>
    </select>
    <button class="btn-line" onclick="exportCSV('programmes.csv', ${JSON.stringify(programmes).replace(/"/g, '&quot;')})">📥 CSV</button>
  </div>
  <div class="data-table-wrap"><table class="data-table" id="progTable">
    <thead><tr><th>ID</th><th>Programme</th><th>District</th><th>Agency</th><th>Period</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody id="progRows"></tbody></table></div>
  <div class="newopform" id="progForm">
    <form id="progReal">
      <div class="afield"><label>Programme name</label><input name="name" required></div>
      <div class="two">
        <div class="afield"><label>Category</label><select name="category"><option>Heritage</option><option>Nature</option><option>Food</option><option>Community</option><option>MICE</option><option>Other</option></select></div>
        <div class="afield"><label>District</label><select name="district">${districts.map(d => `<option>${d}</option>`).join('')}</select></div>
      </div>
      <div class="afield"><label>Organising agency (as recorded in your office)</label><input name="agency" value="Jelajah Johor (demonstration programme)"></div>
      <div class="two">
        <div class="afield"><label>Start date</label><input name="startDate" type="date"></div>
        <div class="afield"><label>End date</label><input name="endDate" type="date"></div>
      </div>
      <div class="afield"><label>Venue</label><input name="venue"></div>
      <div class="afield"><label>Target audience</label><input name="targetAudience" placeholder="e.g. ETS day-trippers"></div>
      <div class="afield"><label>Description</label><input name="description"></div>
      <div class="afield"><label>Objectives</label><input name="objectives"></div>
      <div class="afield"><label>Expected outcomes</label><input name="expectedOutcomes"></div>
      <div class="afield"><label>Performance indicators</label><input name="indicators" placeholder="e.g. participation count"></div>
      <button class="btn-primary">Create programme (stored as demonstration data)</button>
    </form>
  </div>`;
    const row = (p) => `
    <tr><td>${esc(p.id)}</td><td>${esc(p.name)}${p.dataSource === 'demo' ? ' <span class="badge warn">DEMO</span>' : ''}</td>
    <td>${esc(p.district)}</td><td>${esc(p.agency)}</td>
    <td>${esc(p.startDate || '—')} → ${esc(p.endDate || '—')}</td><td>${statusBadge(p.status)}</td>
    <td><button class="btn-mini ok" data-progview="${p.id}">View</button>
    <button class="btn-mini" data-progstatus="${p.id}">Status</button>
    <button class="btn-mini danger" data-progdel="${p.id}">Delete</button></td></tr>`;
    const paint = () => {
        const s = $id('progSearch')?.value.toLowerCase() ?? '';
        const st = $id('progStatus')?.value ?? '';
        const tb = document.getElementById('progRows');
        if (tb)
            tb.innerHTML = programmes.filter(p => (!s || p.name.toLowerCase().includes(s) || p.district.toLowerCase().includes(s)) && (!st || p.status === st)).map(row).join('') || '<tr><td colspan="7" style="color:var(--muted)">No programmes match.</td></tr>';
        bind();
    };
    const bind = () => {
        const body = document.getElementById('progRows');
        if (!body)
            return;
        body.querySelectorAll('[data-progview]').forEach(b => b.addEventListener('click', () => {
            const p = programmes.find(x => x.id === b.dataset.progview);
            if (p)
                showDetails('Programme: ' + p.name, [
                    ['Programme ID', p.id], ['Category', p.category], ['District', p.district], ['Agency', p.agency],
                    ['Period', `${p.startDate || '—'} → ${p.endDate || '—'}`], ['Venue', p.venue || '—'],
                    ['Target audience', p.targetAudience || '—'], ['Description', p.description || '—'],
                    ['Objectives', p.objectives || '—'], ['Expected outcomes', p.expectedOutcomes || '—'],
                    ['Indicators', p.indicators || '—'], ['Status', p.status],
                    ['Data label', p.dataSource === 'demo' ? 'Demonstration programme' : 'Official record'],
                    ['Created by', p.createdBy], ['Created at', p.createdAt],
                ]);
        }));
        body.querySelectorAll('[data-progstatus]').forEach(b => b.addEventListener('click', async () => {
            const p = programmes.find(x => x.id === b.dataset.progstatus);
            if (!p)
                return;
            const next = prompt('Status (planned / active / completed / archived):', p.status);
            if (!next || !['planned', 'active', 'completed', 'archived'].includes(next))
                return;
            try {
                await api.updateProgramme(p.id, { status: next });
                toast('Status updated.');
                void renderGovProgrammes();
            }
            catch (e) {
                toast(e.message);
            }
        }));
        body.querySelectorAll('[data-progdel]').forEach(b => b.addEventListener('click', async () => {
            if (!confirm('Delete this programme record?'))
                return;
            try {
                await api.deleteProgramme(b.dataset.progdel);
                toast('🗑 Deleted.');
                void renderGovProgrammes();
            }
            catch (e) {
                toast(e.message);
            }
        }));
    };
    el.querySelector('#progAddOpen')?.addEventListener('click', () => document.getElementById('progForm')?.classList.toggle('show'));
    const form = el.querySelector('#progReal');
    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        try {
            await api.addProgramme(data);
            toast('🎯 Programme created (demonstration record).');
            void renderGovProgrammes();
        }
        catch (e) {
            toast(e.message);
        }
    });
    $id('progSearch')?.addEventListener('input', paint);
    $id('progStatus')?.addEventListener('change', paint);
    paint();
}
/* ---------- GOV: tourism intelligence (official datasets) ---------- */
export async function renderGovIntel() {
    const el = document.getElementById('govIntelBody');
    if (!el)
        return;
    let datasets = [];
    let byDistrict = [];
    try {
        [{ datasets }, { byDistrict }] = await Promise.all([
            api.datasets(), api.govIntel(),
        ]);
    }
    catch {
        el.innerHTML = '<div class="panel">⚠ Could not load tourism intelligence.</div>';
        return;
    }
    el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🧭 Tourism Intelligence</h4>
  <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Official indicators below are shown <b>only</b> when a figure has been transcribed from a published source (with URL and period). Empty indicators read “Official data not yet available” — the platform never invents statistics. Platform-generated indicators are calculated from the live database and labelled as such.</p>
  <div class="dash-grid cols-2" style="margin-bottom:14px">
    ${datasets.map(d => `
    <div class="panel" style="border-left:3px solid ${d.status === 'official' ? 'var(--j-sage-2)' : d.status === 'platform-generated' ? 'var(--j-blue)' : 'var(--j-line)'}">
      <h4 style="margin-bottom:4px">${esc(d.title)}</h4>
      <p style="font-size:12px;color:var(--muted);margin:0">${esc(d.organisation)} · coverage: ${esc(d.coverage)} · period: ${esc(d.dataPeriod)}</p>
      ${d.value ? `<div style="font-size:26px;font-family:var(--j-display);color:var(--j-blue);margin:8px 0">${esc(d.value)}</div>` : '<div style="font-size:14px;color:var(--muted);margin:8px 0;font-style:italic">Official data not yet available — no figure is displayed rather than guessing.</div>'}
      <p style="font-size:11.5px;color:var(--muted);margin:0 0 8px">${esc(d.notes)}</p>
      ${d.sourceUrl ? `<a href="${esc(d.sourceUrl)}" target="_blank" rel="noopener" style="font-size:12px;color:var(--j-blue)">Source ↗</a> · ` : ''}
      <span style="font-size:11.5px;color:var(--muted)">checked ${esc(d.referenceDate)}</span>
      <div style="margin-top:8px"><button class="btn-mini" data-dsedit="${d.id}">Record / update figure</button></div>
    </div>`).join('')}
  </div>
  <div class="panel"><h4>📊 Platform business registrations by district <span class="rr">platform-generated — not official statistics</span></h4>
  <div id="intelDistRows"></div></div>`;
    const rows = document.getElementById('intelDistRows');
    if (rows)
        rows.innerHTML = byDistrict.map((m) => `
    <div class="trow"><span class="dn">${esc(m.district)}</span>
    <span class="db"><i style="width:${Math.min(100, m.count * 12)}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span>
    <span class="dv">${m.count} (${m.live} live)</span></div>`).join('');
    el.querySelectorAll('[data-dsedit]').forEach(b => b.addEventListener('click', async () => {
        const d = datasets.find(x => x.id === b.dataset.dsedit);
        if (!d)
            return;
        const value = prompt(`Record the official figure for:\n${d.title}\n(transcribe exactly from the source — leave empty to keep unavailable):`, d.value ?? '');
        if (value === null)
            return;
        const period = prompt('Data period (e.g. "2024", "Jan–Jun 2025"):', d.dataPeriod === '—' ? '' : d.dataPeriod) ?? d.dataPeriod;
        const url = prompt('Source URL (required when recording a figure):', d.sourceUrl ?? '') ?? d.sourceUrl;
        if (value.trim() && !url.trim()) {
            toast('A source URL is required to record an official figure.');
            return;
        }
        try {
            await api.updateDataset(d.id, {
                value: value.trim(), dataPeriod: period,
                status: value.trim() ? 'official' : d.status,
                sourceUrl: url.trim() || d.sourceUrl,
                notes: value.trim() ? `Figure transcribed from published source by gov@demo.johor (demonstration account).` : d.notes,
            });
            toast(value.trim() ? '✅ Figure recorded with source.' : 'Cleared.');
            void renderGovIntel();
        }
        catch (e) {
            toast(e.message);
        }
    }));
}
export function renderGovProfile() {
    const el = document.getElementById('govProfileBody');
    if (!el)
        return;
    const hdr = { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? ''), 'Content-Type': 'application/json' };
    fetch('/api/auth/me', { headers: hdr })
        .then(r => r.json())
        .then(({ user }) => {
        el.innerHTML = `
      <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy)">👤 Officer Profile</h4>
      <p style="font-size:12.5px;color:var(--muted);margin:4px 0 14px">Demonstration government account — not a real government officer and not an authorised representative of any agency. The platform is not officially endorsed by the Johor government.</p>
      <div class="panel" style="margin-bottom:14px"><h4>Officer information</h4>
        <div style="display:flex;gap:10px;max-width:420px;align-items:end">
          <div class="afield" style="flex:1"><label>Display name</label><input id="govName" value="${esc(user.name)}"></div>
          <button class="btn-mini ok" id="govNameSave">Save</button>
        </div>
        <div class="det-rows" style="margin:12px 0 0">
          <div class="det-row"><b>Email</b><span>${esc(user.email)}</span></div>
          <div class="det-row"><b>Role</b><span>Government Officer (demonstration)</span></div>
          <div class="det-row"><b>Agency</b><span>Not assigned — demonstration account</span></div>
          <div class="det-row"><b>Access scope</b><span>Verification, directory, analytics, programmes (demo)</span></div>
        </div>
      </div>
      <div class="panel"><h4>🔒 Change password</h4>
        <div style="display:flex;flex-direction:column;gap:10px;max-width:340px">
          <input type="password" id="govPwCurrent" placeholder="Current password" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
          <input type="password" id="govPwNew" placeholder="New password (min 6 chars)" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
          <button class="btn-primary" id="govPwSave">Update password</button>
        </div>
      </div>`;
        el.querySelector('#govNameSave')?.addEventListener('click', async () => {
            const name = el.querySelector('#govName').value;
            const r = await fetch('/api/auth/profile', { method: 'PATCH', headers: hdr, body: JSON.stringify({ name }) });
            const j = await r.json().catch(() => ({}));
            toast(r.ok ? '✅ Name updated.' : j.error ?? 'Update failed.');
        });
        el.querySelector('#govPwSave')?.addEventListener('click', async () => {
            const cur = el.querySelector('#govPwCurrent').value;
            const nw = el.querySelector('#govPwNew').value;
            if (nw.length < 6) {
                toast('New password must be at least 6 characters.');
                return;
            }
            const r = await fetch('/api/auth/password', { method: 'POST', headers: hdr, body: JSON.stringify({ currentPassword: cur, newPassword: nw }) });
            const j = await r.json().catch(() => ({}));
            if (r.ok) {
                toast('🔒 Password updated.');
                el.querySelector('#govPwCurrent').value = '';
                el.querySelector('#govPwNew').value = '';
            }
            else
                toast(j.error ?? 'Update failed.');
        });
    });
}
/* ---------- ADMIN: gov accounts, settings, analytics, profile ---------- */
export async function renderAdmGovAccounts() {
    const el = document.getElementById('admGovBody');
    if (!el)
        return;
    try {
        const { users } = await api.adminUsers();
        const govUsers = users.filter((u) => u.role === 'gov');
        el.innerHTML = `
    <h4 style="font-weight:800;font-size:14px;margin-bottom:10px">🏛 Government Accounts (${govUsers.length})</h4>
    <div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${govUsers.map((u) => `
        <tr><td>${esc(u.email)}</td><td>${esc(u.name)}</td><td>${window.statusBadge(u.status)}</td>
        <td>${u.status === 'active' ? `<button class="btn-mini danger" data-susp2="${esc(u.email)}">Suspend</button>` : `<button class="btn-mini ok" data-susp2="${esc(u.email)}">Activate</button>`}</td></tr>`).join('')}
      </tbody></table></div>
    <div style="font-size:11.5px;color:var(--muted);margin-top:8px">Create additional gov accounts from the Users page (role: Government Officer).</div>`;
        el.querySelectorAll('[data-susp2]').forEach(b => b.addEventListener('click', async () => {
            const newStatus = b.textContent?.includes('Suspend') ? 'suspended' : 'active';
            if (!confirm((newStatus === 'suspended' ? 'Suspend ' : 'Activate ') + b.dataset.susp2 + '?'))
                return;
            try {
                await api.adminStatus(b.dataset.susp2, newStatus);
                toast('Account ' + newStatus + '.');
                void renderAdmGovAccounts();
            }
            catch (e) {
                toast(e.message);
            }
        }));
    }
    catch (e) {
        toast(e.message);
    }
}
export function renderAdmSettings() {
    const el = document.getElementById('admSettingsBody');
    if (!el)
        return;
    const cats = ['Food', 'Nature', 'Culture', 'Family'];
    const districts = ['Johor Bahru', 'Kulai', 'Kluang', 'Batu Pahat', 'Muar', 'Segamat'];
    el.innerHTML = `
  <div class="dash-grid cols-2">
    <div class="panel"><h4>📁 Tourism Categories</h4>
      <div id="setCats">${cats.map(c => `<span class="sp-item">${c}</span>`).join('')}</div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <input id="newCat" placeholder="New category" style="flex:1;padding:9px;border-radius:8px;border:1px solid var(--j-line);font-family:inherit">
        <button class="btn-mini ok" id="addCat">Add</button></div></div>
    <div class="panel"><h4>🗺 Districts</h4>
      <div id="setDistricts">${districts.map(d => `<span class="sp-item">${d}</span>`).join('')}</div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <input id="newDistrict" placeholder="New district" style="flex:1;padding:9px;border-radius:8px;border:1px solid var(--j-line);font-family:inherit">
        <button class="btn-mini ok" id="addDistrict">Add</button></div></div>
  </div>
  <div class="panel" style="margin-top:14px"><h4>📢 Platform Announcement</h4>
    <textarea id="announcement" rows="3" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--j-line);font-family:inherit;font-size:13px" placeholder="Announcement shown on the homepage…"></textarea>
    <button class="btn-primary" style="margin-top:10px" id="saveAnn">Save announcement</button></div>`;
    el.querySelector('#addCat')?.addEventListener('click', () => {
        const v = el.querySelector('#newCat').value.trim();
        if (!v)
            return toast('Enter a category name.');
        const wrap = el.querySelector('#setCats');
        wrap.insertAdjacentHTML('beforeend', `<span class="sp-item">${esc(v)}</span>`);
        el.querySelector('#newCat').value = '';
        toast('📁 Category added (demo — persists for this session).');
    });
    el.querySelector('#addDistrict')?.addEventListener('click', () => {
        const v = el.querySelector('#newDistrict').value.trim();
        if (!v)
            return toast('Enter a district name.');
        const wrap = el.querySelector('#setDistricts');
        wrap.insertAdjacentHTML('beforeend', `<span class="sp-item">${esc(v)}</span>`);
        el.querySelector('#newDistrict').value = '';
        toast('🗺 District added (demo).');
    });
    el.querySelector('#saveAnn')?.addEventListener('click', () => {
        toast('📢 Announcement saved (demo).');
    });
}
export async function renderAdmAnalytics() {
    const el = document.getElementById('admAnalyticsBody');
    if (!el)
        return;
    el.innerHTML = '<div class="panel">Loading platform analytics…</div>';
    try {
        const [{ platform }, { operators }, { users }] = await Promise.all([
            api.adminStats(), api.adminListings(), api.adminUsers(),
        ]);
        const p = platform ?? {};
        const byRole = countBy(users, 'role');
        const byStatus = countBy(operators.map((o) => ({ status: o.workflowStatus ?? o.status })), 'status');
        const bySsm = countBy(operators.map((o) => ({ ssm: (o.ssmVerificationStatus ?? 'not_submitted').replace(/_/g, ' ') })), 'ssm');
        const byDistrict = countBy(operators, 'district');
        const byCategory = countBy(operators, 'category');
        el.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">📈 Platform Analytics</h4>
    <p style="font-size:13px;color:var(--muted);margin-bottom:14px">All charts rendered from live platform database records — no invented statistics.</p>
    <div class="dash-grid cols-2">
      <div class="panel"><h4>👥 Users by role</h4>${svgDonut(byRole, 'Users by role')}</div>
      <div class="panel"><h4>🛡 Listing verification status</h4>${svgDonut(byStatus, 'Listing verification status')}</div>
      <div class="panel"><h4>📄 SSM verification pipeline</h4>${svgBarChart(bySsm, 'SSM verification pipeline')}</div>
      <div class="panel"><h4>🗺 Listings by district</h4>${svgBarChart(byDistrict, 'Listings by district')}</div>
      <div class="panel"><h4>📂 Listings by category</h4>${svgDonut(byCategory, 'Listings by category')}</div>
      <div class="panel"><h4>📋 Platform totals</h4>
        <div class="det-rows" style="margin:0">
          <div class="det-row"><b>Destinations</b><span>${p.destinationsTotal ?? '—'}</span></div>
          <div class="det-row"><b>Corridor stations</b><span>${p.stationsTotal ?? '—'}</span></div>
          <div class="det-row"><b>Programmes</b><span>${p.programmesTotal ?? '—'}</span></div>
          <div class="det-row"><b>Bookings (demo)</b><span>${p.bookingsTotal ?? '—'}</span></div>
          <div class="det-row"><b>Reviews</b><span>${p.reviewsTotal ?? '—'}</span></div>
          <div class="det-row"><b>Audit log entries</b><span>${p.auditTotal ?? '—'}</span></div>
        </div></div>
    </div>`;
    }
    catch (e) {
        el.innerHTML = `<div class="panel">⚠ ${esc(e.message)}</div>`;
    }
}
export function renderAdmProfile() {
    const el = document.getElementById('admProfileBody');
    if (!el)
        return;
    const hdr = { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? ''), 'Content-Type': 'application/json' };
    fetch('/api/auth/me', { headers: hdr })
        .then(r => r.json())
        .then(({ user }) => fetch('/api/admin/user/' + encodeURIComponent(user.email), { headers: hdr }).then(r => r.json()))
        .then(({ user, activity }) => {
        el.innerHTML = `
      <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy)">👤 Administrator Profile</h4>
      <p style="font-size:12.5px;color:var(--muted);margin:4px 0 14px">Demonstration administrator account — not an actual government administrator identity. Password hashes, tokens and credentials are never displayed.</p>
      <div class="panel" style="margin-bottom:14px"><h4>Account</h4>
        <div style="display:flex;gap:10px;max-width:420px;align-items:end">
          <div class="afield" style="flex:1"><label>Display name</label><input id="admName" value="${esc(user.name)}"></div>
          <button class="btn-mini ok" id="admNameSave">Save</button>
        </div>
        <div class="det-rows" style="margin:12px 0 0">
          <div class="det-row"><b>Email</b><span>${esc(user.email)}</span></div>
          <div class="det-row"><b>Role</b><span>Administrator (demonstration)</span></div>
          <div class="det-row"><b>Status</b><span>Active</span></div>
        </div>
      </div>
      <div class="panel"><h4>🔒 Change password (verified against current password)</h4>
        <div style="display:flex;flex-direction:column;gap:10px;max-width:340px">
          <input type="password" id="apwCur" placeholder="Current password" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
          <input type="password" id="apwNew" placeholder="New password (min 6 chars)" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
          <button class="btn-primary" id="apwSave">Update password</button>
        </div>
      </div>
      <div class="panel" style="margin-top:14px"><h4>Recent account activity</h4>
        ${activity?.length ? activity.map((a) => `<div class="det-row"><b>${esc(String(a.createdAt).slice(0, 16).replace('T', ' '))}</b><span>${esc(a.action)} — ${esc(a.description)}</span></div>`).join('') : '<div style="color:var(--muted);font-size:13px">No recorded activity yet.</div>'}
      </div>`;
        el.querySelector('#admNameSave')?.addEventListener('click', async () => {
            const name = el.querySelector('#admName').value;
            const r = await fetch('/api/auth/profile', { method: 'PATCH', headers: hdr, body: JSON.stringify({ name }) });
            const j = await r.json().catch(() => ({}));
            toast(r.ok ? '✅ Name updated.' : j.error ?? 'Update failed.');
        });
        el.querySelector('#apwSave')?.addEventListener('click', async () => {
            const cur = el.querySelector('#apwCur').value;
            const nw = el.querySelector('#apwNew').value;
            if (nw.length < 6) {
                toast('Password must be at least 6 characters.');
                return;
            }
            const r = await fetch('/api/auth/password', { method: 'POST', headers: hdr, body: JSON.stringify({ currentPassword: cur, newPassword: nw }) });
            const j = await r.json().catch(() => ({}));
            if (r.ok) {
                toast('🔒 Password updated.');
                el.querySelector('#apwCur').value = '';
                el.querySelector('#apwNew').value = '';
            }
            else
                toast(j.error ?? 'Update failed.');
        });
    });
}
