/** Districts of Johor + Smart Free-Time Explorer UI + Admin dashboard. */

import { JDB } from '../db.js';
import { el, toast } from './dom.js';
import { runExplorer, SCENARIOS, fmtEta, type ExplorerQuery } from './explorer.js';
import { getSession } from './auth.js';
import { renderGov } from './features.js';

/* ============================================================
   DISTRICTS
   ============================================================ */



// reuse the global reveal observer from premium
declare function observeReveal(scope?: HTMLElement): void;

/* ============================================================
   SMART FREE-TIME EXPLORER
   ============================================================ */

let explorerState: ExplorerQuery = {
  location: 'Johor Bahru', stationId: 'JBW', duration: '4 hours',
  budget: 60, pax: 2, interests: ['Food', 'Culture'], transport: 'any',
};

export function renderExplorer(): void {
  const mount = document.getElementById('explorer');
  if (!mount) return;
  const stations = JDB.getStations();
  const interests = ['Food', 'Nature', 'Culture', 'Family'] as const;

  mount.innerHTML = `
    <div class="xq-card jrv vis">
      <div class="xq-scenarios">
        ${SCENARIOS.map((sc: { id: string; icon: string; label: string; text: string }) => `
          <button class="xq-scenario" data-sc="${sc.id}" title="${sc.text}">
            <span class="xq-sc-ico">${sc.icon}</span>
            <span class="xq-sc-label">${sc.label}</span>
          </button>`).join('')}
      </div>
      <div class="xq-form">
        <div class="xq-row">
          <div class="xq-field">
            <label>Where are you?</label>
            <input type="text" id="xqLocation" placeholder="e.g. Hospital Sultanah Aminah, JB" value="${explorerState.location}">
          </div>
          <div class="xq-field">
            <label>Nearest ETS station</label>
            <select id="xqStation">
              ${stations.map(s => `<option value="${s.id}" ${s.id === explorerState.stationId ? 'selected' : ''}>${s.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="xq-row">
          <div class="xq-field">
            <label>Free time</label>
            <select id="xqDuration">
              ${Object.keys({ '2 hours': 1, '3 hours': 1, '4 hours': 1, '5 hours': 1, '6 hours': 1, 'Full day': 1 })
                .map(d => `<option ${d === explorerState.duration ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
          <div class="xq-field">
            <label>Budget (RM, optional)</label>
            <input type="number" id="xqBudget" min="0" placeholder="any" value="${explorerState.budget ?? ''}">
          </div>
          <div class="xq-field">
            <label>Visitors</label>
            <input type="number" id="xqPax" min="1" max="20" value="${explorerState.pax}">
          </div>
        </div>
        <div class="xq-field" style="margin-top:2px">
          <label>I'm interested in</label>
          <div class="xq-chiprow" id="xqInterests">
            ${interests.map(i => `<span class="xq-chip ${explorerState.interests.includes(i) ? 'on' : ''}" data-i="${i}">${i}</span>`).join('')}
            <span class="xq-chip ${explorerState.transport === 'walk' ? 'on' : ''}" data-i="walk" title="Prefer walkable places">🚶 Walkable only</span>
          </div>
        </div>
        <button class="jbtn jbtn-gold xq-go" id="xqGo">✨ Find experiences for my free time</button>
      </div>
    </div>
    <div id="xqResult"></div>`;

  // scenario shortcuts
  mount.querySelectorAll<HTMLElement>('[data-sc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sc = SCENARIOS.find(s => s.id === btn.dataset.sc)!;
      explorerState = { ...explorerState, ...sc.apply } as ExplorerQuery;
      renderExplorer();
      toast(`${sc.icon} ${sc.label}: preferences applied — adjust anything and explore.`);
    });
  });
  // chips
  mount.querySelectorAll<HTMLElement>('.xq-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const v = chip.dataset.i!;
      if (v === 'walk') explorerState.transport = explorerState.transport === 'walk' ? 'any' : 'walk';
      else {
        const i = explorerState.interests.indexOf(v as any);
        if (i >= 0) explorerState.interests.splice(i, 1);
        else explorerState.interests.push(v as any);
      }
      chip.classList.toggle('on');
    });
  });
  // inputs
  const bind = (id: string, fn: (v: string) => void): void => {
    const node = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    node?.addEventListener('change', () => fn(node.value));
  };
  bind('xqLocation', v => explorerState.location = v);
  bind('xqStation', v => explorerState.stationId = v);
  bind('xqDuration', v => explorerState.duration = v);
  bind('xqBudget', v => explorerState.budget = v ? Number(v) : null);
  bind('xqPax', v => explorerState.pax = Math.max(1, Number(v) || 1));
  document.getElementById('xqGo')?.addEventListener('click', runExplorerUI);
}

function readExplorerInputs(): void {
  const g = (id: string): string => (document.getElementById(id) as HTMLInputElement)?.value ?? '';
  explorerState.location = g('xqLocation') || explorerState.location;
  explorerState.stationId = g('xqStation') || explorerState.stationId;
  explorerState.duration = g('xqDuration') || explorerState.duration;
  explorerState.budget = g('xqBudget') ? Number(g('xqBudget')) : null;
  explorerState.pax = Math.max(1, Number(g('xqPax')) || 1);
}

export function runExplorerUI(): void {
  readExplorerInputs();
  const result = runExplorer(explorerState);
  const station = JDB.getStations().find(s => s.id === explorerState.stationId);
  const out = document.getElementById('xqResult');
  if (!out) return;

  out.innerHTML = `
    <div class="xq-result jrv vis">
      <div class="xqr-head">
        <div>
          <div class="xqr-kicker">YOUR FREE-TIME PLAN · DEMO ESTIMATES</div>
          <h3 class="xqr-title">${result.stops.length} experience${result.stops.length !== 1 ? 's' : ''} near ${station?.name ?? 'your location'} for your ${explorerState.duration}</h3>
        </div>
        <div class="xqr-totals">
          <div class="xqr-total"><b>${Math.floor(result.totalTimeMins / 60)}h ${result.totalTimeMins % 60}m</b><span>est. activity time</span></div>
          <div class="xqr-total"><b>RM ${result.totalSpend}</b><span>est. spend${explorerState.budget ? ` / budget RM ${explorerState.budget}` : ''}</span></div>
          <div class="xqr-total ${result.withinBudget ? 'ok' : 'over'}"><b>${result.withinBudget ? '✓' : '⚠'}</b><span>${result.withinBudget ? 'within budget' : 'over budget'}</span></div>
        </div>
      </div>
      ${result.stops.map((s, i) => `
        <div class="xqr-stop">
          <div class="xqr-idx">${i + 1}</div>
          <div class="xqr-body">
            <div class="xqr-name">${s.name}<span class="vb">✔ Verified</span></div>
            <div class="xqr-meta">📍 ${s.location} · ${s.category} · ${s.priceDisplay}${s.etaMins != null && s.etaMins > 0 ? ` · 🚆 ${fmtEta(s.etaMins)} from JB` : ''}${s.distanceKm != null ? ` · ${s.distanceKm} km from station` : ''}</div>
            <div class="xqr-desc">${s.desc}</div>
            <div class="xqr-why">✦ <b>Recommended because</b> ${s.reasons.join(', ')}.</div>
            <div class="xqr-why xqr-est">⏱ Suggested activity: ~${s.durationMins} minutes (estimate)</div>
          </div>
          <div class="xqr-actions">
            <button class="btn-mini ok" onclick="JB.openOpDetail('${s.opId}')">Details</button>
            <button class="btn-mini" onclick="JB.bookOp('${s.opId}')">💬 Book</button>
          </div>
        </div>`).join('')}
      <div class="xqr-note">ℹ️ ${result.note}</div>
      <button class="btn-line" style="margin-top:12px" onclick="JB.runExplorerUI()">↺ Regenerate recommendations</button>
    </div>`;
  out.querySelector('.xq-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ============================================================
   ADMIN DASHBOARD
   ============================================================ */

export function renderAdmin(): void {
  const session = getSession();
  if (!session || session.role !== 'admin') return;
  const mount = document.getElementById('dash-admin');
  if (!mount) return;

  const users = JDB.getOperators().length;
  const pending = JDB.getOperators({ status: 'pending' }).length;
  const regs = JDB.getRegistrations('pending').length;
  const ssm = JDB.getSsmDocs('pending').length;
  const reviews = JDB.getReviews().length;
  const bookings = JDB.getBookings().length;

  mount.innerHTML = `
    <div class="dash-head">
      <div class="ic" style="background:rgba(110,20,35,.1); border:1px solid rgba(110,20,35,.4)">🛡️</div>
      <div>
        <h3>Platform Administration</h3>
        <div class="ds">Users, listings, moderation and platform configuration</div>
      </div>
    </div>
    <div class="dash-grid cols-4">
      <div class="panel kpi"><div class="big" style="color:var(--acc)">${users + 112}</div><div class="cap">Total listings on platform</div></div>
      <div class="panel kpi"><div class="big" style="color:var(--gold)">${pending + regs}</div><div class="cap">Awaiting approval</div></div>
      <div class="panel kpi"><div class="big" style="color:var(--green)">${bookings}</div><div class="cap">Bookings processed</div></div>
      <div class="panel kpi"><div class="big" style="color:var(--pink)">${reviews}</div><div class="cap">Reviews (moderated)</div></div>
    </div>
    <div class="dash-grid cols-2">
      <div class="panel">
        <h4>👥 User & Role Management <span class="rr">role-based access control</span></h4>
        <div id="adminUsers"></div>
        <div style="font-size:12px;color:var(--muted);margin-top:8px">Demo accounts (password demo123): gov@johor.gov.my (Gov) · biz@kluang.my (Owner) · aisyah@gmail.com (Public) · admin@johor.my (Admin)</div>
      </div>
      <div class="panel">
        <h4>🧹 Content Moderation <span class="rr">recent activity</span></h4>
        <div id="adminMod"></div>
      </div>
    </div>`;

  // users list
  const usersEl = document.getElementById('adminUsers');
  if (usersEl) {
    const accounts = [
      ['gov@johor.gov.my', 'Government'], ['biz@kluang.my', 'Business Owner'],
      ['aisyah@gmail.com', 'Public Visitor'], ['admin@johor.my', 'Administrator'],
    ];
    usersEl.innerHTML = accounts.map(([em, role]) => `
      <div class="lr-row">
        <div class="lr-i"><div class="lr-n">${em}</div><div class="lr-s">${role}</div></div>
        <span class="vb">✔ Active</span>
        <button class="btn-mini" onclick="toast('Demo: role editing is available in the production admin console.')">Role</button>
      </div>`).join('');
  }
  // moderation feed
  const modEl = document.getElementById('adminMod');
  if (modEl) {
    const recent = JDB.getReviews().slice(-4);
    modEl.innerHTML = recent.map(r => `
      <div class="lr-row">
        <div class="lr-i"><div class="lr-n">${'★'.repeat(r.rating)} review</div>
        <div class="lr-s">"${r.text.slice(0, 60)}…" · ${r.date}</div></div>
        <button class="btn-mini ok" onclick="toast('Review approved (demo).')">Approve</button>
        <button class="btn-mini danger" onclick="toast('Review flagged for moderation (demo).')">Flag</button>
      </div>`).join('') || '<div style="font-size:12.5px;color:var(--muted)">No reviews to moderate.</div>';
    if (ssm) {
      modEl.innerHTML += `<div class="lr-row"><div class="lr-i"><div class="lr-n">${ssm} SSM document${ssm > 1 ? 's' : ''} pending verification</div><div class="lr-s">Route to the Government workspace → SSM Verification</div></div></div>`;
    }
  }
  void regs;
}

/* ---------- wire admin login ---------- */

export function initAdminUser(): void {
  // seed the admin demo account if missing
  if (!JDB.getUser('admin@johor.my')) {
    JDB.addUser({ email: 'admin@johor.my', role: 'admin' as any, name: 'Platform Administrator', password: 'demo123' });
  }
}
