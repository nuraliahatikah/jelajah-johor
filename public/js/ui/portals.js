/** Portal system: sidebar shell, tables, universal details modal, CSV export,
 *  notifications centre, owner/gov/admin dashboards with full management. */
import { api } from '../lib/api.js';
import { hasRole, getUser } from '../lib/session.js';
import { esc, toast } from './dom.js';
import { renderOwnAnalytics, renderOwnProfile, renderGovDistricts, renderGovCorridor, renderGovProgrammes, renderGovProfile, renderAdmGovAccounts, renderAdmAnalytics, renderAdmProfile, renderGovIntel } from './portal-pages.js';
import { renderOwnSsm, renderSsmQueue } from './ssm.js';
import { svgBarChart, svgDonut, countBy } from './portal-pages.js';
import { renderAdmOverview, renderAdmRoles, renderAdmVerification, renderAdmContent, renderAdmDistricts, renderAdmCorridor, renderAdmProgrammes, renderAdmReports, renderAdmNotifications, renderAdmSettings, } from './admin-pages.js';
const $ = (id) => {
    const n = document.getElementById(id);
    if (!n)
        throw new Error('#' + id + ' missing');
    return n;
};
/* ---------- universal details modal ---------- */
export function showDetails(title, rows, html, actions) {
    document.getElementById('detailsOvl')?.remove();
    const modal = document.createElement('div');
    modal.className = 'ovl open';
    modal.id = 'detailsOvl';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', title);
    modal.innerHTML = `<div class="opdetail">
    <button class="authx" aria-label="Close dialog" onclick="document.getElementById('detailsOvl').remove()">✕</button>
    <h3 style="font-family:var(--j-display);font-size:26px;color:var(--j-navy);margin:0 0 16px">${esc(title)}</h3>
    <div class="det-rows">
      ${rows.map(([k, v]) => `<div class="det-row"><b>${esc(k)}</b><span>${v}</span></div>`).join('')}
    </div>
    ${html ?? ''}
    <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
      ${actions ?? ''}
      <button class="btn-line" onclick="history.back()">← Back</button>
    </div>
  </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal)
        modal.remove(); });
    const escHandler = (ev) => { if (ev.key === 'Escape') {
        modal.remove();
        document.removeEventListener('keydown', escHandler);
    } };
    document.addEventListener('keydown', escHandler);
}
window.showDetails = showDetails;
/* ---------- CSV export ---------- */
export function exportCSV(filename, rows) {
    if (!rows.length) {
        toast('No data to export.');
        return;
    }
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    toast('📥 ' + filename + ' downloaded.');
}
window.exportCSV = exportCSV;
/* ---------- notifications centre ---------- */
export async function loadNotifications() {
    const u = getUser();
    if (!u)
        return;
    try {
        const { notifications } = await api.getNotifications();
        const list = [...document.querySelectorAll('#notifList')].find(el => el.closest('.dash-view')?.classList.contains('open'))
            ?? [...document.querySelectorAll('.portal-view.open')].map(el => el.querySelector('#notifList')).find(Boolean)
            ?? document.getElementById('notifList');
        if (!list)
            return;
        const unread = notifications.filter((n) => !n.read).length;
        list.innerHTML = `
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
      <select id="notifFilter" style="padding:8px 12px;border-radius:999px;border:1.5px solid var(--j-line);font-family:inherit;font-size:12.5px">
        <option value="">All types</option><option value="booking">Bookings</option><option value="verification">Verification</option><option value="review">Reviews</option><option value="system">System</option>
      </select>
      <button class="btn-mini" id="notifReadAll">✓ Mark all read (${unread} unread)</button>
    </div>
    <div id="notifItems">${notifications.length ? notifications.map((n) => `
      <div class="notif ${n.read ? 'read' : 'unread'}" data-id="${n.id}" data-type="${n.type}">
        <b>${esc(n.title)}</b><div>${esc(n.message)}</div>
        <small>${n.createdAt}</small>
      </div>`).join('') : '<div style="color:var(--muted);font-size:13px">No notifications.</div>'}</div>`;
        const paint = () => {
            const f = list.querySelector('#notifFilter')?.value ?? '';
            list.querySelectorAll('.notif').forEach(el => {
                el.style.display = (!f || el.dataset.type === f) ? '' : 'none';
            });
        };
        list.querySelector('#notifFilter')?.addEventListener('change', paint);
        list.querySelector('#notifReadAll')?.addEventListener('click', async () => {
            await fetch('/api/notifications/read-all', { method: 'POST', headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } });
            toast('✓ All notifications marked read.');
            void loadNotifications();
        });
        list.querySelectorAll('.notif').forEach(el => {
            el.addEventListener('click', async () => {
                const id = el.dataset.id;
                if (id && el.classList.contains('unread')) {
                    await api.markNotificationRead(id);
                    el.classList.remove('unread');
                }
                const type = el.dataset.type;
                if (type === 'booking')
                    window.JB?.setRole?.('owner');
                else if (type === 'verification')
                    window.JB?.setRole?.('gov');
                else if (type === 'system')
                    window.JB?.setRole?.('admin');
                document.querySelector('.jj-chat-panel')?.classList.remove('open');
                document.getElementById('authOvl')?.classList.remove('open');
            });
        });
    }
    catch { /* offline */ }
}
window.loadNotifications = loadNotifications;
/* ---------- portal shell: sidebar ---------- */
export function buildPortalShell(role) {
    const host = document.getElementById(role + 'Dash');
    if (!host)
        return;
    // never rebuild — the shell is created once at boot; rebuilding wipes populated views
    if (document.getElementById(role + 'Sidebar'))
        return;
    const titles = {
        owner: { title: 'Business Owner Portal', sub: 'Manage your business, bookings and revenue' },
        gov: { title: 'Government Command Centre', sub: 'Tourism monitoring, verification and insights' },
        admin: { title: 'Administrator Portal', sub: 'Users, permissions, audit and system management' },
    };
    const navs = {
        owner: [
            ['ownOverview', '📊 Overview', 'Business stats and recent activity'],
            ['ownSsm', '📄 SSM Verification', 'Upload SSM document and publish'],
            ['ownListings', '🏪 My Listings', 'View, edit, add and delete listings'],
            ['ownBookings', '📅 Bookings', 'Confirm, reject and manage bookings'],
            ['ownRevenue', '💵 Revenue', 'Transactions and payout reports'],
            ['ownReviews', '⭐ Reviews', 'Customer feedback'],
            ['ownAnalytics', '📈 Analytics', 'Bookings, revenue and rating trends'],
            ['ownProfile', '👤 Profile', 'Account settings and password'],
            ['ownNotif', '🔔 Notifications', 'Alerts about bookings and verification'],
        ],
        gov: [
            ['govOverview', '📊 Overview', 'Platform-wide statistics'],
            ['govVerify', '🛡 Verification', 'Approve, reject or request corrections'],
            ['govHistory', '🕓 Verification History', 'Full audit trail of every application'],
            ['govSsm', '📄 SSM Queue', 'Verify SSM registration documents'],
            ['govBusinesses', '🏢 Businesses', 'All registered businesses with filters'],
            ['govIntel', '🧭 Tourism Intelligence', 'Official indicators with sources'],
            ['govDistricts', '🗺 Districts', 'District management and performance'],
            ['govAnalytics', '📈 Analytics', 'District spending and category insights'],
            ['govCorridor', '🚆 ETS Monitoring', 'Corridor map and activity'],
            ['govProgrammes', '🎯 Programmes', 'Programme records and status tracking'],
            ['govReports', '📄 Reports', 'Downloadable CSV reports'],
            ['govProfile', '👤 Profile', 'Officer and agency information'],
            ['govNotif', '🔔 Notifications', 'Applications requiring attention'],
        ],
        admin: [
            ['admOverview', '📊 Overview', 'Platform-wide statistics'],
            ['admUsers', '👥 User Management', 'Create, suspend, assign roles'],
            ['admRoles', '🛡 Roles & Permissions', 'RBAC reference and role assignment'],
            ['admGovAccounts', '🏛 Gov Accounts', 'Government account management'],
            ['admListings', '🏢 Business Management', 'Manage all business records'],
            ['admVerification', '🔍 Verification Oversight', 'Monitor the verification workflow'],
            ['admSsmOversight', '📄 SSM Oversight', 'Approve/reject SSM submissions'],
            ['admContent', '🏝 Tourism Content', 'Destinations CMS'],
            ['admDistricts', '🗺 District Management', 'District profiles and distribution'],
            ['admCorridor', '🚆 ETS Corridor', 'Stations and corridor coverage'],
            ['admProgrammes', '🎯 Programmes', 'Tourism programme records'],
            ['admReports', '📄 Reports & Analytics', 'Platform reports and exports'],
            ['admSettings', '⚙ System Settings', 'Configuration, persisted'],
            ['admAnalytics', '📈 Analytics', 'Platform usage and trends'],
            ['admAudit', '📜 Audit Log', 'Immutable activity records'],
            ['admNotif', '🔔 Notifications', 'Announcements and alerts'],
            ['admProfile', '👤 Profile', 'Administrator account settings'],
        ],
    };
    const t = titles[role];
    const nav = navs[role];
    // sidebar built once — page sections are siblings shown/hidden by showPage
    if (!document.getElementById(role + 'Sidebar')) {
        const sidebar = document.createElement('aside');
        sidebar.className = 'portal-sidebar';
        sidebar.setAttribute('role', 'navigation');
        sidebar.setAttribute('aria-label', t.title + ' navigation');
        sidebar.id = role + 'Sidebar';
        sidebar.innerHTML = `
      <div class="portal-brand"><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></div>
      ${nav.map(([id, label, desc]) => `<button class="portal-nav-btn" data-view="${id}" title="${esc(desc)}" aria-current="${nav[0][0] === id ? 'page' : 'false'}">${label}</button>`).join('')}
      <button class="portal-nav-btn" data-act="back">← Back to site</button>
      <button class="portal-nav-btn" data-act="logout">Sign out</button>`;
        // dashboard grid: sidebar is the left column, all portal views live in one main column
        const main = document.createElement('div');
        main.className = 'portal-main';
        main.id = role + 'Main';
        Array.from(host.querySelectorAll('.portal-view')).forEach(v => main.appendChild(v));
        const crumb = document.createElement('div');
        crumb.className = 'portal-crumb';
        crumb.id = role + 'Crumb';
        crumb.textContent = 'Overview';
        main.insertBefore(crumb, main.firstChild);
        host.appendChild(sidebar);
        host.appendChild(main);
        sidebar.querySelectorAll('.portal-nav-btn').forEach(b => {
            b.addEventListener('click', () => {
                const view = b.dataset.view;
                const act = b.dataset.act;
                if (act === 'back') {
                    window.exitAppMode?.();
                    return;
                }
                if (act === 'logout') {
                    window.performLogout?.();
                    return;
                }
                if (!view)
                    return;
                document.querySelectorAll('.portal-view').forEach(v => v.classList.toggle('open', v.id === view));
                document.querySelectorAll('.portal-nav-btn').forEach(b2 => {
                    b2.classList.toggle('active', b2.dataset.view === view);
                    b2.setAttribute('aria-current', b2.dataset.view === view ? 'page' : 'false');
                });
                const crumb = document.getElementById(role + 'Crumb');
                if (crumb)
                    crumb.textContent = nav.find(n => n[0] === view)?.[1] ?? '';
                if (view === 'ownNotif' || view === 'govNotif' || view === 'admNotif')
                    window.loadNotifications?.();
                // pages rendered on demand from live API data
                const renders = {
                    ownAnalytics: renderOwnAnalytics, ownProfile: renderOwnProfile,
                    govDistricts: renderGovDistricts, govCorridor: renderGovCorridor,
                    govProgrammes: () => { void renderGovProgrammes(); }, govProfile: renderGovProfile,
                    govIntel: () => { void renderGovIntel(); },
                    govHistory: () => { void renderGovHistory(); },
                    ownSsm: () => { void renderOwnSsm(); },
                    govSsm: () => { void renderSsmQueue('govSsm'); },
                    admSsmOversight: () => { void renderSsmQueue('admSsmOversight'); },
                    admGovAccounts: renderAdmGovAccounts, admAnalytics: renderAdmAnalytics, admProfile: renderAdmProfile,
                    admOverview: () => { void renderAdmOverview(); },
                    admRoles: () => { void renderAdmRoles(); },
                    admVerification: () => { void renderAdmVerification(); },
                    admContent: () => { void renderAdmContent(); },
                    admDistricts: () => { void renderAdmDistricts(); },
                    admCorridor: () => { void renderAdmCorridor(); },
                    admProgrammes: () => { void renderAdmProgrammes(); },
                    admReports: () => { void renderAdmReports(); },
                    admSettings: () => { void renderAdmSettings(); },
                    admNotif: () => { void renderAdmNotifications(); },
                };
                renders[view]?.();
                host.classList.remove('sidebar-open');
                scrim.classList.remove('show');
            });
        });
        // mobile drawer: toggle + scrim
        const toggle = document.createElement('button');
        toggle.className = 'portal-drawer-toggle';
        toggle.textContent = '☰ Menu';
        toggle.setAttribute('aria-label', 'Open navigation menu');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', role + 'Sidebar');
        toggle.addEventListener('click', () => {
            const open = host.classList.toggle('sidebar-open');
            scrim.classList.toggle('show', open);
            toggle.setAttribute('aria-expanded', String(open));
        });
        const scrim = document.createElement('div');
        scrim.className = 'portal-scrim';
        scrim.id = 'portalScrim';
        scrim.addEventListener('click', () => {
            host.classList.remove('sidebar-open');
            scrim.classList.remove('show');
        });
        const mainEl = document.getElementById(role + 'Main');
        mainEl?.insertBefore(toggle, mainEl.firstChild);
        host.appendChild(scrim);
    }
}
/* ---------- OWNER PORTAL VIEWS ---------- */
export async function loadOwnerPortal() {
    if (!hasRole('owner', 'admin'))
        return;
    try {
        const [{ listings, bookings, stats }, { revenue, transactions }] = await Promise.all([
            api.myListings(), api.ownerRevenue(),
        ]);
        const reviews = listings.flatMap((l) => []);
        // Overview
        const ov = document.getElementById('ownOverview');
        if (ov) {
            const selId = localStorage.getItem('jj_ssm_business');
            const selBiz = listings.find((x) => x.id === selId) ?? listings[0];
            const ssmStatus = selBiz?.ssmVerificationStatus ?? 'not_submitted';
            const pubStatus = selBiz?.publicationStatus ?? 'draft';
            // aggregate: does the owner have ANY pending/under-review submission? (multi-business owners)
            const pendingBiz = listings.find((x) => ['pending_review', 'under_review'].includes(x.ssmVerificationStatus ?? ''));
            const ssmLabel = { not_submitted: 'NOT SUBMITTED — upload your SSM document', pending_review: 'PENDING REVIEW — your document is awaiting review', under_review: 'UNDER REVIEW — your document is being reviewed', approved: 'APPROVED — your SSM document has been approved', rejected: 'REJECTED — view the rejection reason and resubmit', resubmission_required: 'RESUBMISSION REQUIRED — correct and resubmit', expired: 'EXPIRED — renew your registration document' };
            const pubLabel = { draft: 'Draft', pending_ssm: 'Pending SSM verification', pending_publication: 'Pending publication', live: 'LIVE — publicly visible', rejected: 'Rejected', suspended: 'Suspended', unpublished: 'Unpublished' };
            ov.innerHTML = `
      <div class="panel" style="border-left:3px solid ${ssmStatus === 'approved' ? 'var(--j-sage-2)' : 'var(--j-gold)'};margin-bottom:14px;cursor:pointer" onclick="(window as any).gotoSsmPage?.()">
        <b style="font-size:13px">📄 SSM Verification (${esc(selBiz?.name ?? '')}): ${ssmLabel[ssmStatus] ?? ssmStatus}</b>
        <p style="font-size:12.5px;color:var(--muted);margin:4px 0 0">Publication status: ${pubLabel[pubStatus] ?? pubStatus}${pubStatus !== 'live' && ssmStatus !== 'approved' ? ' — publishing is locked until SSM approval' : ''}${pendingBiz && pendingBiz.id !== selBiz?.id ? ` · note: "${esc(pendingBiz.name)}" has a submission awaiting review` : ''} · open SSM Verification →</p>
      </div>
      <div class="panel" style="border-left:3px solid var(--j-gold);margin-bottom:14px">
        <b style="font-size:13px">🧪 Demonstration owner account</b>
        <p style="font-size:12.5px;color:var(--muted);margin:4px 0 0">Business profiles are compiled from publicly available sources (source URL and check date shown on each listing). These accounts are for testing only and are not authorised representatives of the real businesses. Bookings, reviews and revenue shown are demonstration records.</p>
      </div>
      <div class="dash-grid cols-4">
        ${kpiCard(stats.listings, 'My listings', 'ownListings')}
        ${kpiCard(bookings.length, 'Bookings received', 'ownBookings')}
        ${kpiCard('RM ' + revenue.total, 'Total revenue', 'ownRevenue')}
        ${kpiCard(revenue.completed, 'Completed transactions', 'ownRevenue')}
      </div>
      <div class="panel" style="margin-top:16px"><h4>📅 Recent Bookings</h4>
        <div id="ownRecentBookings"></div></div>`;
            const rb = document.getElementById('ownRecentBookings');
            if (rb)
                rb.innerHTML = bookingsTable(bookings.slice(0, 5), false);
        }
        // Listings table
        const lt = document.getElementById('ownListings');
        if (lt) {
            lt.innerHTML = `
      <button class="btn-primary" style="margin-bottom:12px" id="ownAddOpen">➕ Add New Listing</button>
      <div class="data-table-wrap"><table class="data-table" id="ownLtTable">
        <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>District</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${listings.map((o) => `
          <tr><td>${o.id}</td><td>${esc(o.name)}</td><td>${esc(o.category)}</td><td>${esc(o.district)}</td>
          <td>RM ${o.priceMin}–${o.priceMax}</td><td>${statusBadge(o.status)}</td>
          <td><button class="btn-mini ok" data-view="${o.id}">View</button>
          <button class="btn-mini" data-edit="${o.id}">Edit</button>
          <button class="btn-mini danger" data-del="${o.id}">Delete</button></td></tr>`).join('')}
        </tbody></table></div>
      <div class="newopform" id="ownAddForm">
        <form id="ownAddReal">
          <div class="afield"><label>Business name</label><input name="name" required></div>
          <div class="afield"><label>Description</label><input name="description" required></div>
          <div class="two">
            <div class="afield"><label>Category</label><select name="category"><option>Food</option><option>Nature</option><option>Culture</option><option>Family</option></select></div>
            <div class="afield"><label>District</label><select name="district"><option>Johor Bahru</option><option>Iskandar Puteri</option><option>Kulai</option><option>Kota Tinggi</option><option>Mersing</option><option>Batu Pahat</option><option>Muar</option><option>Kluang</option><option>Pontian</option><option>Segamat</option><option>Tangkak</option></select></div>
          </div>
          <div class="two">
            <div class="afield"><label>Price min (RM, 0 = on request)</label><input name="priceMin" type="number" value="0"></div>
            <div class="afield"><label>Price max (RM)</label><input name="priceMax" type="number" value="0"></div>
          </div>
          <div class="two">
            <div class="afield"><label>Public phone (only if you publish it)</label><input name="phone" placeholder="e.g. +607-xxx xxxx"></div>
            <div class="afield"><label>WhatsApp</label><input name="whatsapp" placeholder="+60 12-345 6789"></div>
          </div>
          <div class="afield"><label>Full address</label><input name="address" placeholder="Street, postcode, town"></div>
          <div class="two">
            <div class="afield"><label>Official website</label><input name="website" placeholder="https://…"></div>
            <div class="afield"><label>Facebook / Instagram URL</label><input name="facebook" placeholder="https://facebook.com/…"></div>
          </div>
          <div class="two">
            <div class="afield"><label>Opening time</label><input name="openHours" placeholder="09:00"></div>
            <div class="afield"><label>Closing time</label><input name="closeHours" placeholder="17:00"></div>
          </div>
          <div class="afield"><label>Operating days / holiday note</label><input name="operatingDays" placeholder="e.g. Daily; closed Mondays"></div>
          <div class="afield"><label>Facilities (comma-separated)</label><input name="facilities" placeholder="Parking, Halal, Wheelchair access"></div>
          <div class="afield"><label>Source URL (public page this info came from)</label><input name="sourceUrl" placeholder="https://…"></div>
          <button class="btn-primary">Submit for verification</button>
        </form>
      </div>`;
            lt.querySelector('#ownAddOpen')?.addEventListener('click', () => document.getElementById('ownAddForm')?.classList.toggle('show'));
            const form = lt.querySelector('#ownAddReal');
            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                try {
                    await api.addListing(Object.fromEntries(new FormData(form).entries()));
                    toast('🏪 Submitted — pending verification.');
                    form.reset();
                    document.getElementById('ownAddForm')?.classList.remove('show');
                    void loadOwnerPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            });
            lt.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
                const o = listings.find((x) => x.id === b.dataset.view);
                if (o)
                    showDetails('Business: ' + o.name, [
                        ['Business ID', o.id], ['Name', o.name], ['Category', o.category],
                        ['District', o.district], ['Address', o.address ?? 'Not available'],
                        ['Phone (public)', o.phone || 'Not available'], ['WhatsApp', o.whatsapp || 'Not available'],
                        ['Website', o.website ? `<a href="${esc(o.website)}" target="_blank" rel="noopener">${esc(o.website)}</a>` : 'Not available'],
                        ['Description', o.description ?? '—'],
                        ['Operating days', o.operatingDays ?? 'Not available'],
                        ['Hours', o.openHours ? `${o.openHours}–${o.closeHours ?? '?'}` : 'Not available'],
                        ['Facilities', (o.facilities ?? []).join(', ') || 'Not available'],
                        ['Price range', o.priceMin || o.priceMax ? `RM ${o.priceMin}–${o.priceMax}` : 'On request'],
                        ['Established', o.established ?? 'Not available'],
                        ['Nearby attractions', o.nearbyAttractions ?? 'Not available'],
                        ['Nearby transport', o.nearbyTransport ?? 'Not available'],
                        ['Verification', o.councilVerified ? `✔ Council verified (${o.verifiedBy ?? ''})` : '⏳ Pending — publicly sourced info, not owner-confirmed'],
                        ['Source URL', o.sourceUrl ? `<a href="${esc(o.sourceUrl)}" target="_blank" rel="noopener">${esc(o.sourceUrl)}</a> (checked ${o.sourceCheckedAt ?? '—'})` : 'Not available'],
                        ['Data provenance', o.dataSource === 'public' ? 'Publicly sourced' : o.dataSource === 'owner' ? 'Owner-submitted' : 'Demonstration'],
                        ['Status', o.status],
                    ], '', `<button class="btn-mini" data-edit="${o.id}">Edit</button><button class="btn-mini danger" data-del="${o.id}">Delete</button>`);
            }));
            lt.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => editListingFlow(b.dataset.edit)));
            lt.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Delete this listing permanently?'))
                    return;
                try {
                    await api.deleteListing(b.dataset.del);
                    toast('🗑 Deleted.');
                    void loadOwnerPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            }));
        }
        // Bookings management
        const bk = document.getElementById('ownBookings');
        if (bk) {
            const all = (await api.ownerBookings()).bookings;
            bk.innerHTML = `
      <button class="btn-line" style="margin-bottom:10px" onclick="exportCSV('bookings.csv', ${JSON.stringify(all).replace(/"/g, '&quot;')})">📥 Export CSV</button>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>Ref</th><th>Customer</th><th>Date</th><th>Pax</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${all.map((b) => `
          <tr><td>${b.id}</td><td>${esc(b.userEmail)}</td><td>${b.date} ${b.time}</td><td>${b.pax}</td>
          <td>RM ${b.amount}</td><td>${statusBadge(b.status)}</td>
          <td>${b.status === 'pending' ? `<button class="btn-mini ok" data-bk="${b.id}" data-act="confirm">Confirm</button>
          <button class="btn-mini danger" data-bk="${b.id}" data-act="reject">Reject</button>` : `<button class="btn-mini" data-viewbk="${b.id}">Details</button>`}</td></tr>`).join('')}
        </tbody></table></div>`;
            bk.querySelectorAll('[data-bk]').forEach(b => b.addEventListener('click', async () => {
                try {
                    await api.setBookingStatus(b.dataset.bk, b.dataset.act);
                    toast('Booking updated.');
                    void loadOwnerPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            }));
            bk.querySelectorAll('[data-viewbk]').forEach(b => b.addEventListener('click', () => {
                const bk2 = all.find((x) => x.id === b.dataset.viewbk);
                if (bk2)
                    showDetails('Booking ' + bk2.id, [
                        ['Reference', bk2.id], ['Customer', bk2.userEmail], ['Date', bk2.date],
                        ['Time', bk2.time], ['Visitors', bk2.pax], ['Amount', 'RM ' + bk2.amount],
                        ['Status', bk2.status],
                    ]);
            }));
        }
        // Revenue
        const rv = document.getElementById('ownRevenue');
        if (rv) {
            rv.innerHTML = `
      <div class="dash-grid cols-4">
        <div class="panel kpi"><div class="big" style="color:var(--j-blue)">RM ${revenue.total}</div><div class="cap">Total revenue</div></div>
        <div class="panel kpi"><div class="big" style="color:var(--j-gold)">RM ${revenue.pending}</div><div class="cap">Pending payments</div></div>
        <div class="panel kpi"><div class="big" style="color:var(--j-sage-2)">${revenue.completed}</div><div class="cap">Completed transactions</div></div>
        <div class="panel kpi"><div class="big" style="color:var(--j-maroon)">0%</div><div class="cap">Commission charged</div></div>
      </div>
      <button class="btn-line" style="margin:12px 0" onclick="exportCSV('revenue.csv', ${JSON.stringify(transactions).replace(/"/g, '&quot;')})">📥 Export transactions CSV</button>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>Transaction</th><th>Booking</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>${transactions.map((t) => `
          <tr><td>${t.id}</td><td>${t.bookingId}</td><td>${t.createdAt}</td><td>${t.method}</td>
          <td>RM ${t.amount}</td><td>${statusBadge(t.status)}</td></tr>`).join('')}
        </tbody></table></div>`;
        }
        // Reviews — fetched from API for all my operators
        const rvw = document.getElementById('ownReviews');
        if (rvw) {
            const { operators: allOps } = await api.operators();
            const mine = allOps.filter((o) => o.ownerEmail === 'owner@demo.johor' || o.id === 'OP-002');
            const reviewRows = [];
            for (const o of mine) {
                const { reviews } = await api.operator(o.id);
                for (const r of reviews)
                    reviewRows.push({ ...r, opName: o.name });
            }
            rvw.innerHTML = `
      <button class="btn-line" style="margin-bottom:10px" onclick="exportCSV('reviews.csv', ${JSON.stringify([]).replace(/"/g, '&quot;')}0)">📥 Export reviews CSV</button>
      <div id="ownReviewList">
      ${reviewRows.length ? reviewRows.map(r => `
        <div class="rvrow"><span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        <div class="rvt">"${esc(r.text)}"</div>
        <div class="rvwho">${esc(r.userEmail)} · ${r.date} · on ${esc(r.opName)}</div>
        ${r.reply ? `<div style="background:var(--card2);border-radius:10px;padding:8px 12px;margin-top:8px;font-size:12.5px"><b>↩ Your reply:</b> ${esc(r.reply)}</div>`
                : `<div style="display:flex;gap:8px;margin-top:8px">
            <input class="rv-reply-input" data-rv="${r.id}" placeholder="Write a reply…" style="flex:1;padding:8px;border-radius:8px;border:1px solid var(--j-line);font-family:inherit;font-size:12.5px">
            <button class="btn-mini ok" data-reply="${r.id}">Reply</button></div>`}
        </div>`).join('')
                : '<div style="color:var(--muted);font-size:13px">No reviews yet.</div>'}
      </div>`;
            rvw.querySelectorAll('[data-reply]').forEach(b => b.addEventListener('click', async () => {
                const inputEl = rvw.querySelector(`.rv-reply-input[data-rv="${b.dataset.reply}"]`);
                const reply = inputEl?.value.trim();
                if (!reply) {
                    toast('Write a reply first.');
                    return;
                }
                try {
                    await api.replyReview(b.dataset.reply, reply);
                    toast('↩ Reply posted.');
                    void loadOwnerPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            }));
            void reviewRows;
        }
    }
    catch (e) {
        toast(e.message);
    }
}
window.gotoSsmPage = () => {
    document.querySelectorAll('.portal-view').forEach(v => v.classList.toggle('open', v.id === 'ownSsm'));
    document.querySelectorAll('.portal-nav-btn').forEach(b2 => b2.classList.toggle('active', b2.dataset.view === 'ownSsm'));
    void import('./ssm.js').then(m => m.renderOwnSsm());
};
/** Single refresh path: re-fetch server truth, then repaint the overview card AND the SSM page. */
window.refreshOwnerSsmViews = async () => {
    try {
        await loadOwnerPortal();
    }
    catch { /* loader surfaces errors */ }
    void import('./ssm.js').then(m => m.renderOwnSsm());
    // re-render the open overview card without a full portal reload
    const ov = document.getElementById('ownOverview');
    if (ov?.classList.contains('open'))
        void loadOwnerPortal();
};
function kpiCard(value, cap, detailTarget) {
    return `<div class="panel kpi" style="cursor:pointer" onclick="document.getElementById('${detailTarget === 'ownListings' ? 'ownLtTable' : detailTarget}')?.scrollIntoView({behavior:'smooth'})">
    <div class="big" style="color:var(--j-blue)">${value}</div><div class="cap">${cap} <u>Details →</u></div></div>`;
}
function statusBadge(status) {
    const colors = {
        live: 'ok', confirmed: 'ok', completed: 'ok', active: 'ok', approved: 'ok',
        under_review: 'warn', correction_required: 'warn', resubmitted: 'warn', planned: 'warn',
        pending: 'warn', rejected: 'danger', cancelled: 'danger', suspended: 'danger', archived: 'warn',
    };
    const cls = colors[status] ?? 'warn';
    const label = status === 'correction_required' ? 'correction required'
        : status === 'under_review' ? 'under review' : status;
    return `<span class="badge ${cls}">${esc(label)}</span>`;
}
window.statusBadge = statusBadge;
function bookingsTable(list, withActions) {
    return `<div class="data-table-wrap"><table class="data-table">
    <thead><tr><th>Ref</th><th>Customer</th><th>Date</th><th>Pax</th><th>Amount</th><th>Status</th></tr></thead>
    <tbody>${list.length ? list.map((b) => `
      <tr><td>${b.id}</td><td>${esc(b.userEmail)}</td><td>${b.date} ${b.time}</td><td>${b.pax}</td>
      <td>RM ${b.amount}</td><td>${statusBadge(b.status)}</td></tr>`).join('') : '<tr><td colspan="6">No bookings yet.</td></tr>'}
    </tbody></table></div>`;
}
async function editListingFlow(opId) {
    // remove any previous edit modal
    document.getElementById('editListingOvl')?.remove();
    const { operator: o } = await api.operator(opId);
    const modal = document.createElement('div');
    modal.className = 'ovl open';
    modal.id = 'editListingOvl';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Edit listing: ' + (o.name ?? ''));
    const f = (v) => esc(String(v ?? ''));
    modal.innerHTML = `
  <div class="opdetail" style="width:560px; max-width:calc(100vw - 32px)">
    <button class="authx" aria-label="Close dialog" onclick="document.getElementById('editListingOvl').remove()">✕</button>
    <h3 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy)">✏️ Edit Listing</h3>
    <div class="autherr" id="editListingErr" style="display:none"></div>
    <form id="editListingForm">
      <div class="afield"><label for="edName">Business name</label><input id="edName" required value="${f(o.name)}"></div>
      <div class="afield"><label for="edDesc">Description</label><input id="edDesc" required value="${f(o.description)}"></div>
      <div class="two">
        <div class="afield"><label for="edPriceMin">Price min (RM)</label><input id="edPriceMin" type="number" min="0" value="${f(o.priceMin)}"></div>
        <div class="afield"><label for="edPriceMax">Price max (RM)</label><input id="edPriceMax" type="number" min="0" value="${f(o.priceMax)}"></div>
      </div>
      <div class="two">
        <div class="afield"><label for="edPhone">Public phone</label><input id="edPhone" value="${f(o.phone)}"></div>
        <div class="afield"><label for="edWebsite">Official website / Facebook</label><input id="edWebsite" value="${f(o.website)}"></div>
      </div>
      <div class="afield"><label for="edAddress">Address</label><input id="edAddress" value="${f(o.address)}"></div>
      <div class="two">
        <div class="afield"><label for="edOpen">Opening time</label><input id="edOpen" placeholder="09:00" value="${f(o.openHours)}"></div>
        <div class="afield"><label for="edClose">Closing time</label><input id="edClose" placeholder="17:00" value="${f(o.closeHours)}"></div>
      </div>
      <div class="afield"><label for="edOperatingDays">Operating days / holiday note</label><input id="edOperatingDays" value="${f(o.operatingDays)}"></div>
      <div class="afield"><label for="edFacilities">Facilities (comma-separated)</label><input id="edFacilities" value="${f((o.facilities ?? []).join(', '))}"></div>
      <div style="display:flex;gap:8px;margin-top:6px">
        <button type="submit" class="btn-primary" id="edSave">💾 Save changes</button>
        <button type="button" class="btn-line" id="edCancel">Cancel</button>
      </div>
    </form>
  </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal)
        modal.remove(); });
    const close = () => { document.removeEventListener('keydown', escH); modal.remove(); };
    const escH = (ev) => { if (ev.key === 'Escape')
        close(); };
    document.addEventListener('keydown', escH);
    modal.querySelector('#edCancel')?.addEventListener('click', close);
    const form = modal.querySelector('#editListingForm');
    let saving = false; // prevent duplicate submissions from repeated clicks
    form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (saving)
            return;
        saving = true;
        const errBox = modal.querySelector('#editListingErr');
        const err = (m) => { errBox.textContent = m; errBox.style.display = 'block'; saving = false; };
        const val = (id) => modal.querySelector('#' + id).value.trim();
        if (!val('edName') || !val('edDesc')) {
            err('Business name and description are required.');
            return;
        }
        const btn = modal.querySelector('#edSave');
        btn.disabled = true;
        btn.textContent = 'Saving…';
        try {
            await api.patchListing(opId, {
                name: val('edName'), description: val('edDesc'),
                phone: val('edPhone'), address: val('edAddress'), website: val('edWebsite'),
                openHours: val('edOpen'), closeHours: val('edClose'),
                operatingDays: val('edOperatingDays'),
                priceMin: Number(val('edPriceMin')) || 0,
                priceMax: Number(val('edPriceMax')) || 0,
                facilities: val('edFacilities').split(',').map(x => x.trim()).filter(Boolean),
            });
            close();
            toast('✏️ Listing updated.');
            await loadOwnerPortal(); // re-fetch from the database and re-render every section
        }
        catch (e) {
            btn.disabled = false;
            btn.textContent = '💾 Save changes';
            err(e.message ?? 'Save failed.');
        }
    });
}
/* ---------- GOV PORTAL VIEWS ---------- */
export async function loadGovPortal() {
    if (!hasRole('gov', 'admin'))
        return;
    try {
        const [{ pending }, intel, { operators }] = await Promise.all([
            api.queue(), api.govIntel(), api.govBusinesses(),
        ]);
        const { stats, byDistrict, label } = intel;
        const ov = document.getElementById('govOverview');
        if (ov) {
            ov.innerHTML = `
      <div class="dash-grid cols-4">
        ${kpiCard(operators.length, 'Total registered businesses', 'govBusinesses')}
        ${kpiCard(stats.live, 'Live listings', 'govBusinesses')}
        ${kpiCard(stats.pending, 'Pending applications', 'govVerify')}
        ${kpiCard(stats.bookings, 'Total bookings', 'govAnalytics')}
      </div>
      <div class="panel" style="margin-top:16px"><h4>📊 Operators by District <span class="rr">${esc(label)}</span></h4>
        <div id="govDistRows"></div></div>`;
            const dr = document.getElementById('govDistRows');
            if (dr)
                dr.innerHTML = byDistrict.map((m) => `
        <div class="trow"><span class="dn">${esc(m.district)}</span>
        <span class="db"><i style="width:${Math.min(100, m.count * 12)}%;background:linear-gradient(90deg,var(--j-blue),var(--j-gold))"></i></span>
        <span class="dv">${m.count} (${m.live} live)</span>
        <button class="btn-mini ok" data-district="${esc(m.district)}">Details</button></div>`).join('');
            dr?.querySelectorAll('[data-district]').forEach(b => b.addEventListener('click', () => districtDetails(b.dataset.district)));
        }
        // verification queue with full workflow
        const q = document.getElementById('govVerify');
        if (q) {
            const wfs = (o) => o.workflowStatus ?? o.status;
            q.innerHTML = `
      <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px">Workflow: Draft → Pending → Under Review → Approved / Rejected / Requires Correction. Rejections and correction requests require a reason (recorded in history).</p>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>App ID</th><th>Business</th><th>Owner</th><th>District</th><th>Submitted</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${pending.map((o) => `
          <tr><td>${o.id}</td><td>${esc(o.name)}</td><td>${esc(o.ownerEmail)}</td><td>${esc(o.district)}</td>
          <td>${esc(o.sourceCheckedAt ?? '—')}</td><td>${statusBadge(wfs(o))}</td>
          <td><button class="btn-mini ok" data-view="${o.id}">View</button>
          ${wfs(o) === 'pending' ? `<button class="btn-mini" data-review="${o.id}">Start review</button>` : ''}
          ${['pending', 'under_review'].includes(wfs(o)) ? `<button class="btn-mini ok" data-ok="${o.id}">Approve</button>
          <button class="btn-mini danger" data-no="${o.id}">Reject</button>
          <button class="btn-mini" data-correction="${o.id}">Request correction</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div>
        ${pending.length ? '' : '<div style="color:var(--j-sage-2);font-size:13px;padding:8px 0">🎉 Queue cleared.</div>'}`;
            const wfAction = async (id, action) => {
                let note = '';
                if (action === 'reject' || action === 'correction') {
                    note = prompt(action === 'reject' ? 'Reason for rejection (required):' : 'What corrections are required? (required):', '') ?? '';
                    if (!note.trim()) {
                        toast('A reason is required.');
                        return;
                    }
                }
                try {
                    await api.verify(id, action, note);
                    toast('✅ ' + action + ' recorded — owner notified.');
                    void loadGovPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            };
            q.querySelectorAll('[data-review]').forEach(b => b.addEventListener('click', () => wfAction(b.dataset.review, 'review')));
            q.querySelectorAll('[data-ok]').forEach(b => b.addEventListener('click', () => wfAction(b.dataset.ok, 'approve')));
            q.querySelectorAll('[data-no]').forEach(b => b.addEventListener('click', () => wfAction(b.dataset.no, 'reject')));
            q.querySelectorAll('[data-correction]').forEach(b => b.addEventListener('click', () => wfAction(b.dataset.correction, 'correction')));
            q.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', async () => {
                const o = pending.find((x) => x.id === b.dataset.view);
                if (!o)
                    return;
                const { events } = await api.verificationHistory();
                const hist = events.filter((e) => e.operatorId === o.id);
                showDetails('Application: ' + o.name, [
                    ['Application ID', o.id], ['Business', o.name], ['Owner account', o.ownerEmail],
                    ['Category', o.category], ['District', o.district], ['Address', o.address ?? 'Not available'],
                    ['Phone (public)', o.phone || 'Not available'], ['Website', o.website ?? 'Not available'],
                    ['Description', o.description ?? '—'],
                    ['Operating days', o.operatingDays ?? 'Not available'],
                    ['Hours', o.openHours ? `${o.openHours}–${o.closeHours ?? '?'}` : 'Not available'],
                    ['Price range', o.priceMin || o.priceMax ? `RM ${o.priceMin}–${o.priceMax}` : 'On request'],
                    ['Info provenance', o.dataSource === 'public' ? 'Publicly sourced (not owner-confirmed)' : o.dataSource === 'owner' ? 'Owner-submitted' : 'Demonstration'],
                    ['Source URL', o.sourceUrl ? `<a href="${esc(o.sourceUrl)}" target="_blank" rel="noopener">${esc(o.sourceUrl)}</a>` : 'Not available'],
                    ['Missing info', [!o.phone && 'phone', !o.website && 'website', !o.ssmNumber && 'SSM number', !o.address && 'address'].filter(Boolean).join(', ') || 'None — profile complete'],
                ], `<div style="margin-top:14px"><b style="font-size:13px">Verification history</b>${hist.length ? hist.map((e) => `<div class="det-row"><b>${esc(e.createdAt.slice(0, 16).replace('T', ' '))}</b><span>${esc(e.actor)} (${esc(e.actorRole)}) — ${esc(e.action)}${e.note ? ' — ' + esc(e.note) : ''}</span></div>`).join('') : '<div style="color:var(--muted);font-size:12.5px;padding:6px 0">No events recorded.</div>'}</div>`, `<button class="btn-mini ok" data-ok="${o.id}">Approve</button><button class="btn-mini danger" data-no="${o.id}">Reject</button><button class="btn-mini" data-correction="${o.id}">Request correction</button>`);
                // rebind inside modal
                const m = document.getElementById('detailsOvl');
                m?.querySelectorAll('[data-ok]').forEach(x => x.addEventListener('click', () => { m.remove(); void wfAction(o.id, 'approve'); }));
                m?.querySelectorAll('[data-no]').forEach(x => x.addEventListener('click', () => { m.remove(); void wfAction(o.id, 'reject'); }));
                m?.querySelectorAll('[data-correction]').forEach(x => x.addEventListener('click', () => { m.remove(); void wfAction(o.id, 'correction'); }));
            }));
        }
        // verification history data cache for the standalone renderer
        try {
            const { events } = await api.verificationHistory();
            window.__govHistoryEvents = events;
        }
        catch { /* history loads on demand */ }
        // businesses table with search/filter
        const bzs = document.getElementById('govBusinesses');
        if (bzs) {
            bzs.innerHTML = `
      <div class="searchbar">
        <input type="text" id="govBizSearch" placeholder="🔍 Search businesses…">
        <select id="govBizDistrict"><option value="">All districts</option>${[...new Set(operators.map((o) => o.district))].map(d => `<option>${esc(d)}</option>`).join('')}</select>
        <select id="govBizStatus"><option value="">All statuses</option><option>live</option><option>pending</option><option>rejected</option></select>
        <button class="btn-line" onclick="exportCSV('businesses.csv', ${JSON.stringify(operators).replace(/"/g, '&quot;')})">📥 CSV</button>
      </div>
      <div class="data-table-wrap"><table class="data-table" id="govBizTable">
        <thead><tr><th>ID</th><th>Name</th><th>District</th><th>Category</th><th>SSM</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${govBizRows(operators)}</tbody></table></div>`;
            const applyFilter = () => {
                const q = $('govBizSearch')?.value.toLowerCase() ?? '';
                const d = $('govBizDistrict')?.value ?? '';
                const st = $('govBizStatus')?.value ?? '';
                const filtered = operators.filter((o) => (!q || o.name.toLowerCase().includes(q)) &&
                    (!d || o.district === d) && (!st || o.status === st));
                const tb = document.getElementById('govBizTable')?.querySelector('tbody');
                if (tb)
                    tb.innerHTML = govBizRows(filtered);
                bindGovBizActions(filtered);
            };
            $('govBizSearch').addEventListener('input', applyFilter);
            $('govBizDistrict').addEventListener('change', applyFilter);
            $('govBizStatus').addEventListener('change', applyFilter);
            bindGovBizActions(operators);
        }
        // analytics
        const an = document.getElementById('govAnalytics');
        if (an) {
            const byCat = countBy(operators, 'category');
            const byStatus = countBy(operators.map((o) => ({ status: o.workflowStatus ?? o.status })), 'status');
            an.innerHTML = `
      <div class="dash-grid cols-2">
        <div class="panel"><h4>🗺 Businesses by district</h4>${svgBarChart(byDistrict.map((m) => ({ label: m.district, value: m.count })), 'Businesses by district')}</div>
        <div class="panel"><h4>📂 Businesses by category</h4>${svgDonut(byCat, 'Businesses by category')}</div>
        <div class="panel"><h4>🛡 Verification status</h4>${svgDonut(byStatus, 'Verification status')}</div>
        <div class="panel"><h4>📄 SSM verification pipeline</h4>${svgBarChart(countBy(operators.map((o) => ({ ssm: (o.ssmVerificationStatus ?? 'not_submitted').replace(/_/g, ' ') })), 'ssm'), 'SSM verification pipeline')}</div>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin-top:10px">Charts are rendered from the live platform database — platform registration counts only, not official statistics.</p>`;
        }
        // reports — generated from live database records
        const rp = document.getElementById('govReports');
        if (rp) {
            const reportRows = operators.map((o) => ({
                id: o.id, name: o.name, district: o.district, category: o.category,
                status: o.workflowStatus ?? o.status, council_verified: o.councilVerified ? 'yes' : 'no',
                data_source: o.dataSource ?? 'demo', price_min: o.priceMin, price_max: o.priceMax,
                source_url: o.sourceUrl ?? '', checked_at: o.sourceCheckedAt ?? '',
            }));
            const catRows = Object.entries(operators.reduce((m, o) => { m[o.category] = (m[o.category] ?? 0) + 1; return m; }, {}))
                .map(([category, count]) => ({ category, count }));
            const gen = new Date().toISOString().slice(0, 16).replace('T', ' ');
            const card = (title, desc, data, file) => `
        <div class="panel"><h4>${title}</h4><p style="font-size:12.5px;color:var(--muted)">${desc}</p>
        <p style="font-size:11px;color:var(--muted);margin:0 0 8px">Generated ${gen} · from live platform records</p>
        <button class="btn-primary" onclick="exportCSV('${file}', ${JSON.stringify(data).replace(/"/g, '&quot;')})">📥 CSV</button>
        <button class="btn-mini" style="margin-left:6px" onclick="window.print()">🖨 Print</button></div>`;
            rp.innerHTML = `
      <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Reports are generated from the live platform database at generation time. Official statistics (arrivals, revenue) are not fabricated — they appear in Tourism Intelligence only when transcribed from published sources.</p>
      <div class="dash-grid cols-2">
        ${card('1 · Business Registration Report', `All ${operators.length} platform-registered businesses with verification state.`, reportRows, 'business-registration-report.csv')}
        ${card('2 · Business Verification Report', 'Pending / under review / approved / rejected counts with provenance.', reportRows.filter((r) => r.status !== 'live'), 'verification-report.csv')}
        ${card('3 · Distribution by District', 'Operators per district with live/pending breakdown.', byDistrict, 'district-distribution-report.csv')}
        ${card('4 · Distribution by Category', 'Operators per category.', catRows, 'category-distribution-report.csv')}
        ${card('5 · Data Quality & Completeness', 'Listings missing phone, website, address or SSM — data quality tracking.', operators.map((o) => ({ id: o.id, name: o.name, missing_phone: !o.phone, missing_website: !o.website, missing_address: !o.address, missing_ssm: !o.ssmNumber, has_source_url: !!o.sourceUrl })), 'data-quality-report.csv')}
        ${card('6 · Tourism Attractions Directory', 'All live listings as a visitor-facing directory export.', operators.filter((o) => (o.workflowStatus ?? o.status) === 'live'), 'attractions-directory.csv')}
      </div>`;
        }
    }
    catch (e) {
        toast(e.message);
    }
    // notifications
    void loadNotifications();
}
/** Verification history page — full workflow audit trail. */
export async function renderGovHistory() {
    const vh = document.getElementById('govHistory');
    if (!vh)
        return;
    vh.innerHTML = '<div class="panel">Loading history…</div>';
    try {
        const { events } = await api.verificationHistory();
        vh.innerHTML = `
    <h4 style="font-family:var(--j-display);font-size:22px;color:var(--j-navy);margin-bottom:6px">🕓 Verification History</h4>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px">Immutable audit trail of every verification workflow event — who acted, when, and the status transition. Records are appended, never edited.</p>
    <button class="btn-line" style="margin-bottom:10px" onclick="exportCSV('verification-history.csv', ${JSON.stringify(events).replace(/"/g, '&quot;')})">📥 Export CSV</button>
    <div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>When</th><th>Application</th><th>Actor</th><th>Role</th><th>Action</th><th>Transition</th><th>Note</th></tr></thead>
      <tbody>${events.slice().reverse().map((e) => `
        <tr><td>${esc(String(e.createdAt).slice(0, 16).replace('T', ' '))}</td><td>${esc(e.operatorId)}</td>
        <td>${esc(e.actor)}</td><td>${esc(e.actorRole)}</td><td>${esc(e.action)}</td>
        <td>${e.fromStatus ?? '—'} → ${e.toStatus ?? '—'}</td><td>${esc(e.note || '—')}</td></tr>`).join('')}
      </tbody></table></div>`;
    }
    catch {
        vh.innerHTML = '<div class="panel">⚠ History unavailable — API error.</div>';
    }
}
function govBizRows(operators) {
    return operators.map((o) => `
    <tr><td>${o.id}</td><td>${esc(o.name)}</td><td>${esc(o.district)}</td><td>${esc(o.category)}</td>
    <td>${o.ssmVerified ? '✔' : '—'}</td><td>${statusBadge(o.status)}</td>
    <td><button class="btn-mini ok" data-govview="${o.id}">View</button>
    ${o.status === 'live' ? '<button class="btn-mini danger" data-govsuspend="' + o.id + '">Suspend</button>' : o.status === 'pending' ? '<button class="btn-mini ok" data-govapprove="' + o.id + '">Approve</button>' : ''}</td></tr>`).join('');
}
function bindGovBizActions(operators) {
    document.querySelectorAll('[data-govview]').forEach(b => b.addEventListener('click', () => {
        const o = operators.find((x) => x.id === b.dataset.govview);
        if (o)
            showDetails('Business: ' + o.name, [
                ['ID', o.id], ['Name', o.name], ['Category', o.category], ['District', o.district],
                ['Location', o.location ?? '—'], ['Description', o.description ?? '—'],
                ['Price range', `RM ${o.priceMin}–${o.priceMax}`], ['Owner', o.ownerEmail ?? '—'],
                ['SSM', o.ssmVerified ? '✔ Verified' : '⏳ Not submitted'],
                ['Council verified', o.councilVerified ? '✔ Yes' : '⏳ Pending'], ['Status', o.status],
            ]);
    }));
    document.querySelectorAll('[data-govsuspend]').forEach(b => b.addEventListener('click', async () => {
        if (!confirm('Suspend this listing?'))
            return;
        try {
            await api.patchListing(b.dataset.govsuspend, { status: 'rejected' });
            toast('Suspended.');
        }
        catch (e) {
            toast(e.message);
        }
    }));
    document.querySelectorAll('[data-govapprove]').forEach(b => b.addEventListener('click', async () => {
        try {
            await api.approve(b.dataset.govapprove);
            toast('✅ Approved — now live.');
        }
        catch (e) {
            toast(e.message);
        }
    }));
}
function districtDetails(district) {
    const { operators, bookings } = window.__govData ?? {};
    void operators;
    void bookings;
    // Use API data via gov intel
    fetch('/api/gov/intel', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('jj_token') ?? '') } })
        .then(r => r.json())
        .then(async ({ stats, byDistrict, label }) => {
        const { operators: allOps } = await api.adminListings();
        void allOps;
        const m = byDistrict.find((x) => x.district === district);
        const ops = (await api.adminListings()).operators.filter((o) => o.district === district);
        showDetails('District: ' + district, [
            ['Registered operators', ops.length],
            ['Live listings', ops.filter((o) => o.status === 'live').length],
            ['Bookings (all)', ops.length],
            ['Total spend (demo)', m ? 'see reports' : '—'],
            ['Note', label],
        ], `<div style="margin-top:12px"><b style="font-size:12px">Operators:</b><br>${ops.map((o) => '• ' + esc(o.name)).join('<br>') || 'None'}</div>`);
    })
        .catch(() => toast('Could not load district details.'));
}
function bindApprove(container, pending) {
    container.querySelectorAll('[data-ok]').forEach(b => b.addEventListener('click', async () => {
        try {
            await api.approve(b.dataset.ok);
            toast('✅ Approved — badge granted.');
        }
        catch (e) {
            toast(e.message);
        }
    }));
    container.querySelectorAll('[data-no]').forEach(b => b.addEventListener('click', async () => {
        const reason = prompt('Rejection reason (sent to the owner):') ?? '';
        if (!reason) {
            toast('A rejection reason is required.');
            return;
        }
        try {
            await api.reject(b.dataset.no, reason);
            toast('Rejected. Owner notified with reason.');
        }
        catch (e) {
            toast(e.message);
        }
    }));
}
/* ---------- ADMIN PORTAL VIEWS ---------- */
export async function loadAdminPortal() {
    if (!hasRole('admin'))
        return;
    try {
        const { users } = await api.adminUsers();
        const { stats, label } = await api.adminStats();
        const { logs } = await api.adminAudit();
        const { operators } = await api.adminListings();
        const ov = document.getElementById('admOverview');
        if (ov) {
            void renderAdmOverview();
        }
        const us = document.getElementById('admUsers');
        if (us) {
            us.innerHTML = `
      <button class="btn-primary" style="margin-bottom:12px" id="admCreateOpen">➕ Create User</button>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${users.map((u) => `
          <tr><td>${esc(u.email)}</td><td>${esc(u.name)}</td><td>${esc(u.role)}</td>
          <td>${statusBadge(u.status)}</td>
          <td><button class="btn-mini" data-viewu="${esc(u.email)}">View</button>
          <button class="btn-mini" data-roleu="${esc(u.email)}">Role</button>
          <button class="btn-mini danger" data-susp="${esc(u.email)}">Suspend</button></td></tr>`).join('')}
        </tbody></table></div>
      <div class="newopform" id="admCreateForm">
        <form id="admCreateReal">
          <div class="afield"><label>Email</label><input name="email" type="email" required></div>
          <div class="afield"><label>Name</label><input name="name" required></div>
          <div class="afield"><label>Password</label><input name="password" type="password" required minlength="6"></div>
          <div class="afield"><label>Role</label><select name="role"><option value="visitor">Public User</option><option value="owner">Business Owner</option><option value="gov">Government Officer</option><option value="admin">Administrator</option></select></div>
          <button class="btn-primary">Create user</button>
        </form>
      </div>`;
            us.querySelector('#admCreateOpen')?.addEventListener('click', () => document.getElementById('admCreateForm')?.classList.toggle('show'));
            const form = us.querySelector('#admCreateReal');
            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(form).entries());
                try {
                    await api.adminCreate(data);
                    toast('✓ User created.');
                    form.reset();
                    document.getElementById('admCreateForm')?.classList.remove('show');
                    void loadAdminPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            });
            us.querySelectorAll('[data-roleu]').forEach(b => b.addEventListener('click', async () => {
                const role = prompt('Assign role (visitor/owner/gov/admin):', 'visitor');
                if (!role)
                    return;
                try {
                    await api.adminRole(b.dataset.roleu, role);
                    toast('Role assigned.');
                    void loadAdminPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            }));
            us.querySelectorAll('[data-susp]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Suspend this account?'))
                    return;
                try {
                    await api.adminStatus(b.dataset.susp, 'suspended');
                    toast('Account suspended.');
                    void loadAdminPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            }));
            us.querySelectorAll('[data-viewu]').forEach(b => b.addEventListener('click', async () => {
                const u = users.find((x) => x.email === b.dataset.viewu);
                if (!u)
                    return;
                try {
                    const det = await api.adminUserDetail(u.email);
                    const bizRows = (det.businesses ?? []).map((x) => `${esc(x.name)} (${esc(x.status)}, ${esc(x.district)})`).join(' · ') || 'None';
                    const actRows = (det.activity ?? []).map((a) => `${esc(String(a.createdAt).slice(0, 16).replace('T', ' '))} — ${esc(a.action)}: ${esc(a.description)}`).join(' · ') || 'No recorded activity';
                    showDetails('User: ' + u.name, [
                        ['Email', u.email], ['Name', u.name], ['Role', u.role],
                        ['Status', u.status], ['Registered', u.createdAt ?? '—'],
                        ['Last login', u.lastLogin ? String(u.lastLogin).slice(0, 16).replace('T', ' ') : 'not tracked'],
                        ['Linked businesses', bizRows],
                        ['Bookings on their listings', String((det.bookings ?? []).length)],
                        ['Recent activity', actRows],
                    ], '', det.user.role === 'owner' || det.user.role === 'gov' ? '' : '');
                }
                catch (e) {
                    showDetails('User: ' + u.name, [
                        ['Email', u.email], ['Name', u.name], ['Role', u.role],
                        ['Status', u.status], ['Registered', u.createdAt ?? '—'],
                    ]);
                }
            }));
        }
        const lst = document.getElementById('admListings');
        if (lst) {
            lst.innerHTML = `
      <div class="searchbar"><input type="text" id="admSearch" placeholder="🔍 Search…"></div>
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>ID</th><th>Name</th><th>Owner</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${operators.map((o) => `
          <tr><td>${o.id}</td><td>${esc(o.name)}</td><td>${esc(o.ownerEmail ?? '—')}</td><td>${statusBadge(o.status)}</td>
          <td><button class="btn-mini danger" data-del="${o.id}">Delete</button></td></tr>`).join('')}
        </tbody></table></div>`;
            lst.querySelector('#admSearch')?.addEventListener('input', e => {
                const q = e.target.value.toLowerCase();
                lst.querySelectorAll('tbody tr').forEach(tr => {
                    tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
                });
            });
            lst.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Admin: permanently delete?'))
                    return;
                try {
                    await api.adminDelete(b.dataset.del);
                    toast('Deleted.');
                    void loadAdminPortal();
                }
                catch (e) {
                    toast(e.message);
                }
            }));
        }
        const au = document.getElementById('admAudit');
        if (au) {
            au.innerHTML = `
      <div class="data-table-wrap"><table class="data-table">
        <thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Description</th></tr></thead>
        <tbody>${logs.map((l) => `
          <tr><td>${esc(l.createdAt.slice(0, 19).replace('T', ' '))}</td><td>${esc(l.userEmail)}</td>
          <td>${esc(l.userRole)}</td><td>${esc(l.action)}</td><td>${esc(l.description)}</td></tr>`).join('') || '<tr><td colspan="5">No audit records yet — actions will be recorded here.</td></tr>'}
        </tbody></table></div>
        <button class="btn-line" style="margin-top:10px" onclick="exportCSV('audit-log.csv', ${JSON.stringify(logs).replace(/"/g, '&quot;')})">📥 Export audit CSV</button>`;
        }
    }
    catch (e) {
        toast(e.message);
    }
    void loadNotifications;
}
