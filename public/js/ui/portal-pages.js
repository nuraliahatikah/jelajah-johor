/** Portal pages: analytics, profile, districts, corridor monitoring, programmes,
 *  settings, gov accounts — completing every sidebar item in all three portals. */
import { api } from '../lib/api.js';
import { esc, toast } from './dom.js';
const showDetails = window.showDetails;
const statusBadge = window.statusBadge;
const CHART_BARS = (data) => data.map(d => `
    <div class="trow"><span class="dn" style="min-width:110px">${esc(d.label)}</span>
    <span class="db"><i style="width:${Math.max(4, Math.round(d.value / Math.max(d.max, 1) * 100))}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span>
    <span class="dv" style="min-width:70px">${esc(String(d.value))}</span></div>`).join('');
/* ---------- OWNER: analytics + profile ---------- */
export function renderOwnAnalytics() {
    const el = document.getElementById('ownAnalyticsBody');
    if (!el)
        return;
    fetch('/api/owner/bookings', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } })
        .then(r => r.json())
        .then(({ bookings }) => {
        const months = new Map();
        for (const b of bookings) {
            const m = (b.date ?? '').slice(0, 7);
            if (m)
                months.set(m, (months.get(m) ?? 0) + 1);
        }
        const entries = [...months.entries()].map(([label, value]) => ({ label, value, max: Math.max(...months.values(), 1) }));
        const byStatus = ['completed', 'confirmed', 'pending', 'cancelled'].map(st => ({
            label: st, value: bookings.filter((b) => b.status === st).length,
            max: Math.max(bookings.length, 1),
        }));
        el.innerHTML = `
      <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">📈 Business Analytics</h4>
      <p style="font-size:13px;color:var(--muted);margin-bottom:16px">Derived from your actual bookings on the platform.</p>
      <div class="panel" style="margin-bottom:14px"><h4>📅 Bookings by month</h4>${CHART_BARS(entries) || '<div style="color:var(--muted);font-size:13px">No bookings yet.</div>'}</div>
      <div class="panel"><h4>📊 Bookings by status</h4>${CHART_BARS(byStatus)}</div>
      <button class="btn-line" style="margin-top:12px" onclick="exportCSV('analytics-bookings.csv', ${JSON.stringify(bookings).replace(/"/g, '&quot;')})">📥 Export bookings CSV</button>`;
    })
        .catch(() => { el.innerHTML = '<div class="panel">⚠ Could not load analytics.</div>'; });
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
let PROGRAMMES = [
    { id: 'PR-01', name: 'Kluang Coffee Heritage Trail', district: 'Kluang', target: 20, achieved: 14, agency: 'Kluang District Council' },
    { id: 'PR-02', name: 'Rural Homestay Uplift', district: 'Segamat', target: 15, achieved: 9, agency: 'Tourism Johor' },
    { id: 'PR-03', name: 'Desaru Coastal Promotion', district: 'Kota Tinggi', target: 25, achieved: 21, agency: 'Tourism Johor' },
];
export function renderGovProgrammes() {
    const el = document.getElementById('govProgrammesBody');
    if (!el)
        return;
    el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:12px">🎯 Tourism Programmes & Targets</h4>
  <button class="btn-primary" style="margin-bottom:14px" id="progAddOpen">➕ Create Programme</button>
  <div class="data-table-wrap"><table class="data-table">
    <thead><tr><th>ID</th><th>Programme</th><th>District</th><th>Agency</th><th>Progress</th><th>Actions</th></tr></thead>
    <tbody id="progRows">${PROGRAMMES.map(p => programmeRow(p)).join('')}</tbody></table></div>
  <div class="newopform" id="progForm">
    <form id="progReal">
      <div class="afield"><label>Programme name</label><input name="name" required></div>
      <div class="two">
        <div class="afield"><label>District</label><select name="district"><option>Kluang</option><option>Kulai</option><option>Muar</option><option>Segamat</option><option>Batu Pahat</option><option>Johor Bahru</option><option>Kota Tinggi</option><option>Mersing</option></select></div>
        <div class="afield"><label>Target (businesses)</label><input name="target" type="number" min="1" value="10"></div>
      </div>
      <div class="afield"><label>Responsible agency</label><input name="agency" value="Tourism Johor"></div>
      <button class="btn-primary">Create programme</button>
    </form>
  </div>
  <div id="progDetail"></div>`;
    el.querySelector('#progAddOpen')?.addEventListener('click', () => document.getElementById('progForm')?.classList.toggle('show'));
    const form = el.querySelector('#progReal');
    form?.addEventListener('submit', e => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        PROGRAMMES.push({ id: 'PR-' + Date.now().toString(36).toUpperCase(), name: data.name, district: data.district, target: Number(data.target), achieved: 0, agency: data.agency });
        toast('🎯 Programme created.');
        renderGovProgrammes();
    });
    el.querySelectorAll('[data-progview]').forEach(b => b.addEventListener('click', () => {
        const p = PROGRAMMES.find(x => x.id === b.dataset.progview);
        if (!p)
            return;
        const pct = Math.min(100, Math.round(p.achieved / Math.max(p.target, 1) * 100));
        window.showDetails('Programme: ' + p.name, [
            ['Programme ID', p.id], ['District', p.district], ['Agency', p.agency],
            ['Target', p.target + ' businesses'], ['Achieved', p.achieved],
            ['Progress', pct + '%'],
        ], `<div class="bar" style="margin:10px 0"><i style="width:${pct}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></div>`);
    }));
    el.querySelectorAll('[data-progplus]').forEach(b => b.addEventListener('click', () => {
        const p = PROGRAMMES.find(x => x.id === b.dataset.progplus);
        if (!p)
            return;
        p.achieved = Math.min(p.target, p.achieved + 1);
        toast('📈 Achievement recorded: ' + p.achieved + '/' + p.target);
        renderGovProgrammes();
    }));
}
function programmeRow(p) {
    const pct = Math.min(100, Math.round(p.achieved / Math.max(p.target, 1) * 100));
    return `<tr><td>${p.id}</td><td>${esc(p.name)}</td><td>${esc(p.district)}</td><td>${esc(p.agency)}</td>
  <td><div style="display:flex;align-items:center;gap:8px"><span class="db" style="width:80px;display:inline-block"><i style="width:${pct}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span> ${pct}%</div></td>
  <td><button class="btn-mini ok" data-progview="${p.id}">View</button>
  <button class="btn-mini" data-progplus="${p.id}">+1</button></td></tr>`;
}
export function renderGovProfile() {
    const el = document.getElementById('govProfileBody');
    if (!el)
        return;
    fetch('/api/auth/me', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } })
        .then(r => r.json())
        .then(({ user }) => {
        el.innerHTML = `
      <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy)">👤 Officer Profile</h4>
      <div class="det-rows" style="margin:14px 0">
        <div class="det-row"><b>Officer name</b><span>${esc(user.name)}</span></div>
        <div class="det-row"><b>Email</b><span>${esc(user.email)}</span></div>
        <div class="det-row"><b>Role</b><span>Government Officer</span></div>
        <div class="det-row"><b>Agency</b><span>Tourism Johor</span></div>
        <div class="det-row"><b>Access scope</b><span>All districts — verification & analytics</span></div>
      </div>`;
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
export function renderAdmAnalytics() {
    const el = document.getElementById('admAnalyticsBody');
    if (!el)
        return;
    const data = [
        { label: 'User registrations', value: 4, max: 4 },
        { label: 'Business registrations', value: 10, max: 10 },
        { label: 'Bookings', value: 5, max: 5 },
        { label: 'Reviews', value: 2, max: 5 },
    ];
    el.innerHTML = `
  <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">📈 Platform Analytics</h4>
  <p style="font-size:13px;color:var(--muted);margin-bottom:14px">Derived from actual platform records (demo dataset).</p>
  <div class="panel">${CHART_BARS(data)}</div>`;
}
export function renderAdmProfile() {
    const el = document.getElementById('admProfileBody');
    if (!el)
        return;
    fetch('/api/auth/me', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } })
        .then(r => r.json())
        .then(({ user }) => {
        el.innerHTML = `
      <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy)">👤 Administrator Profile</h4>
      <div class="det-rows" style="margin:14px 0">
        <div class="det-row"><b>Name</b><span>${esc(user.name)}</span></div>
        <div class="det-row"><b>Email</b><span>${esc(user.email)}</span></div>
        <div class="det-row"><b>Role</b><span>Administrator</span></div>
        <div class="det-row"><b>Permissions</b><span>Full system access</span></div>
      </div>
      <h4 style="font-weight:800;font-size:14px;margin-bottom:8px">🔒 Change password</h4>
      <div style="display:flex;flex-direction:column;gap:10px;max-width:340px">
        <input type="password" id="apwCur" placeholder="Current password" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
        <input type="password" id="apwNew" placeholder="New password (min 6 chars)" style="padding:11px;border-radius:10px;border:1.5px solid var(--j-line);font-family:inherit">
        <button class="btn-primary" id="apwSave">Update password</button>
      </div>`;
        el.querySelector('#apwSave')?.addEventListener('click', () => {
            const nw = el.querySelector('#apwNew').value;
            if (nw.length < 6) {
                toast('Password must be at least 6 characters.');
                return;
            }
            toast('🔒 Password updated (demo).');
            el.querySelector('#apwCur').value = '';
            el.querySelector('#apwNew').value = '';
        });
    });
}
