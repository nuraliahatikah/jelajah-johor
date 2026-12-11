/** Feature handlers exposed globally (collections, plans, gov, biz). */

import { JDB } from '../db.js';
import { getSession } from './auth.js';
import { toast } from './dom.js';
import { renderOperators, updateSavedCount } from './app.js';
import { matchOperators, parseTripQuery, scheduleStops, railEtas, fmtDuration } from '../engine.js';

/* ---------- saved collections ---------- */

export function toggleSaved(): void {
  const session = getSession();
  if (!session || session.role !== 'public') { toast('Login as a public user to view saved places.'); return; }
  const p = document.getElementById('savedPanel');
  if (!p) return;
  p.classList.toggle('show');
  if (p.classList.contains('show')) renderSaved();
}

export function renderSaved(): void {
  const session = getSession();
  if (!session) return;
  const p = document.getElementById('savedPanel');
  if (!p) return;
  const cols = JDB.getCollections(session.email);
  if (!cols.length) {
    p.innerHTML = `<b>🔖 Saved Collections</b><div style="color:var(--muted); margin-top:6px">Collections you make for each trip or location. Tap 🤍 on any listing to save it.</div>
      <div class="newcol"><input type="text" id="newColName" placeholder="e.g. Kluang day trip">
      <button class="btn-line ok" onclick="JB.createCollection()">＋ New collection</button></div>`;
    return;
  }
  p.innerHTML = `<b>🔖 Saved Collections</b> — collections you made for each trip or location
    <div>${cols.map(c => {
      const ops = c.operator_ids.map(id => JDB.getOperator(id)).filter(Boolean);
      return `<div class="colcard">
        <div class="colhead"><b>${c.name}</b><span style="color:var(--muted); font-size:11.5px">${ops.length} place${ops.length !== 1 ? 's' : ''}</span></div>
        <div class="colops">${ops.map(o => `<span class="sp-item">${o!.name}<span class="sp-x" onclick="JB.unsaveOp('${c.id}','${o!.id}')">✕</span></span>`).join('') || '<span style="font-size:12px;color:var(--muted)">Empty — save places to fill it</span>'}</div>
        ${ops.length >= 2 ? `<button class="btn-line ok" style="margin-top:8px" onclick="JB.openPlanWizard('${c.id}')">🧭 Turn into itinerary</button>` : ''}
      </div>`;
    }).join('')}</div>
    <div class="newcol"><input type="text" id="newColName" placeholder="New collection name">
    <button class="btn-line ok" onclick="JB.createCollection()">＋ New collection</button></div>`;
}

export function createCollection(): void {
  const session = getSession();
  if (!session) return;
  const input = document.getElementById('newColName') as HTMLInputElement | null;
  const name = input?.value.trim();
  if (!name) { toast('Give the collection a name first.'); return; }
  JDB.createCollection(session.email, name);
  toast(`🔖 Collection "${name}" created.`);
  renderSaved();
}

export function unsaveOp(colId: string, opId: string): void {
  const session = getSession();
  if (!session) return;
  JDB.toggleCollectionItem(session.email, opId);
  renderSaved(); updateSavedCount(); renderOperators();
}

/* ---------- plan wizard ---------- */

let PW: {
  colId: string; colName: string; ops: Array<{ id: string; name: string; category: string; price_display: string; description: string; price_min: number | null }>;
  station: string; stationName: string; hours: string; interests: string[]; stops: Array<{ op: any; time: string; rm: number }>; total: number;
} | null = null;

export function openPlanWizard(colId: string): void {
  const session = getSession();
  if (!session) return;
  const col = JDB.getCollections(session.email).find(c => c.id === colId);
  if (!col) return;
  const ops = col.operator_ids.map(id => JDB.getOperator(id)).filter(Boolean)
    .map(o => ({ id: o!.id, name: o!.name, category: o!.category, price_display: o!.price_display, description: o!.description, price_min: o!.price_min }));
  PW = { colId, colName: col.name, ops, station: 'KLG', stationName: 'Kluang', hours: '3 hours', interests: [], stops: [], total: 0 };
  const stations = JDB.getStations();
  const modal = document.createElement('div');
  modal.className = 'ovl open';
  modal.id = 'pwOvl';
  modal.innerHTML = `<div class="opdetail" id="pwBody">
    <button class="authx" onclick="document.getElementById('pwOvl').remove()">✕</button>
    <div style="font-size:11.5px; letter-spacing:2px; color:var(--gold); font-weight:800; margin-bottom:4px">CHANGE PLAN</div>
    <h3 style="font-size:20px; font-weight:800">Your plan: ${col.name}</h3>
    <div class="pw-steps" style="margin-top:16px">
      <div><div style="font-size:12px; font-weight:800; letter-spacing:1px; color:var(--muted); margin-bottom:8px">1 · ARRIVING BY ETS AT</div>
        <div class="pw-chiprow">${stations.map(s => `<span class="pw-chip ${s.id === 'KLG' ? 'on' : ''}" onclick="JB.pwPick('station','${s.id}','${s.name}',this)">${s.name}</span>`).join('')}</div></div>
      <div><div style="font-size:12px; font-weight:800; letter-spacing:1px; color:var(--muted); margin-bottom:8px">2 · TIME YOU HAVE</div>
        <div class="pw-chiprow">${['2 hours', '3 hours', '6 hours', 'Full day'].map(h => `<span class="pw-chip ${h === '3 hours' ? 'on' : ''}" onclick="JB.pwPick('hours','${h}','${h}',this)">${h}</span>`).join('')}</div></div>
      <div><div style="font-size:12px; font-weight:800; letter-spacing:1px; color:var(--muted); margin-bottom:8px">3 · IN THE MOOD FOR</div>
        <div class="pw-chiprow">${['Crafts', 'Local food', 'Farms and nature', 'Heritage', 'Learning'].map(i => `<span class="pw-chip" onclick="JB.pwToggleInterest('${i}',this)">${i}</span>`).join('')}</div></div>
    </div>
    <button class="btn-primary" style="margin-top:18px" onclick="JB.pwBuild()">🧭 Plan my 3 hours</button>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

export function pwPick(field: 'station' | 'hours', val: string, label: string, el: HTMLElement): void {
  if (!PW) return;
  if (field === 'station') { PW.station = val; PW.stationName = label; }
  if (field === 'hours') PW.hours = val;
  el.parentElement?.querySelectorAll('.pw-chip').forEach(c => c.classList.remove('on'));
  el.classList.add('on');
  if (field === 'hours') {
    const btn = document.querySelector<HTMLElement>('#pwOvl .btn-primary');
    if (btn) btn.textContent = `🧭 Plan my ${val === 'Full day' ? 'full day' : val}`;
  }
}

export function pwToggleInterest(i: string, el: HTMLElement): void {
  if (!PW) return;
  const idx = PW.interests.indexOf(i);
  if (idx >= 0) { PW.interests.splice(idx, 1); el.classList.remove('on'); }
  else { PW.interests.push(i); el.classList.add('on'); }
}

export function pwBuild(): void {
  if (!PW) return;
  const gap = PW.hours === 'Full day' ? 170 : PW.hours === '6 hours' ? 110 : PW.hours === '3 hours' ? 95 : 70;
  const stops = scheduleStops(PW.ops, { interests: PW.interests as any, gapMinutes: gap });
  PW.stops = stops;
  PW.total = stops.reduce((s, x) => s + x.rm, 0);
  const end = 9 * 60 + 10 + stops.length * gap + 45;
  const endLabel = `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
  const body = document.getElementById('pwBody');
  if (!body) return;
  body.innerHTML = `
    <button class="authx" onclick="document.getElementById('pwOvl').remove()">✕</button>
    <div style="font-size:11.5px; letter-spacing:2px; color:var(--gold); font-weight:800; margin-bottom:4px">YOUR PLAN</div>
    <h3 style="font-size:20px; font-weight:800">Your ${PW.hours === 'Full day' ? 'full day' : PW.hours} from ${PW.stationName}</h3>
    <div style="font-size:12.5px; color:var(--muted); margin:6px 0 12px">Back at the station by ${endLabel} · planned around real ETS times</div>
    <div class="pw-confirm">
      ${stops.map(s => `<div class="pw-stop"><span class="pt">${s.time}</span>
        <span style="flex:1"><b>${s.op.name}</b><br><span style="font-size:11.5px; color:var(--muted)">${s.op.category} · ✔ verified by a local partner</span></span>
        <span style="font-weight:800">RM ${s.rm}</span></div>`).join('')}
      <div class="pw-total"><span>Activities total</span><span>RM ${PW.total}</span></div>
    </div>
    <div class="pw-badge">💡 Running late? WhatsApp each operator and move your start time — Jelajah reconfirms with the rest.</div>
    <button class="btn-primary" style="margin-top:14px" onclick="JB.pwBook()">✅ Book all ${stops.length}</button>
    <button class="btn-line" style="margin-top:8px; width:100%" onclick="JB.pwShare()">📤 Share plan with family</button>`;
}

export function pwBook(): void {
  const session = getSession();
  if (!session || !PW) return;
  const plan = JDB.addPlan({
    user_email: session.email, collection_id: PW.colId, station_id: PW.station as any,
    window_label: PW.hours, interests: PW.interests, stops: PW.ops.map(o => o.id), total_rm: PW.total,
  });
  for (const s of PW.stops) {
    JDB.addBooking({ operator_id: s.op.id, visitor_id: 'V-001', time: s.time, pax: 2, amount: s.rm, channel: 'app' });
  }
  JDB.setPlanStatus(plan.id, 'booked');
  const body = document.getElementById('pwBody');
  if (!body) return;
  body.innerHTML = `
    <button class="authx" onclick="document.getElementById('pwOvl').remove()">✕</button>
    <div style="text-align:center; padding:12px 0">
      <div style="width:64px; height:64px; border-radius:50%; background:var(--card2); border:2px solid var(--green); display:flex; align-items:center; justify-content:center; font-size:28px; margin:6px auto 12px">✓</div>
      <h3 style="font-size:21px; font-weight:800">You're all set!</h3>
      <div style="font-size:13px; color:var(--muted); margin-top:6px">We sent each operator your arrival time. Confirmations arrive on WhatsApp.</div>
    </div>
    <div class="pw-confirm">
      ${PW.stops.map(s => `<div class="pw-stop"><span class="pt">${s.time}</span><span style="flex:1"><b>${s.op.name}</b></span><span style="font-weight:800">RM ${s.rm}</span></div>`).join('')}
      <div class="pw-total"><span>Pay at each place</span><span>RM ${PW.total}</span></div>
    </div>
    <div class="pw-badge">Plan ID <b>${plan.id}</b> saved to your account.</div>
    <button class="btn-primary" style="margin-top:14px" onclick="document.getElementById('pwOvl').remove(); JB.toggleSaved()">Done</button>`;
  toast(`✅ All ${PW.stops.length} booked — RM ${PW.total} routed to local operators!`);
}

export function pwShare(): void {
  if (!PW) return;
  const text = `My Jelajah Johor plan: ${PW.stops.map(s => s.op.name).join(' → ')} · RM ${PW.total} · #JelajahJohor`;
  navigator.clipboard?.writeText(text)
    .then(() => toast('🔗 Plan copied — share it with family!'))
    .catch(() => toast('Plan ready to share!'));
}

/* ---------- natural-language designer ---------- */

export function nlGo(): void {
  const input = document.getElementById('nlInput') as HTMLInputElement | null;
  const raw = input?.value.trim() ?? '';
  if (!raw) return;
  const q = parseTripQuery(raw);
  if (!q) return;
  const matched = matchOperators(q);
  const chosen = matched.slice(0, Math.min(3, Math.max(2, Math.floor(q.hours / 2))));
  const stops = scheduleStops(
    chosen.map(o => ({ id: o.id, name: o.name, category: o.category, price_display: o.price_display, description: o.description, price_min: o.price_min })),
    { interests: q.interests },
  );
  const total = stops.reduce((s, x) => s + x.rm, 0);
  const itin = document.getElementById('itin');
  if (!itin) return;
  document.getElementById('itTitle')!.textContent = `✦ Your ${q.hoursLabel} ${q.station.name} journey`;
  document.getElementById('itChips')!.innerHTML =
    `<span class="mchip b">${chosen.length} verified operators</span>
     <span class="mchip g">${q.interests.join(' · ')}</span>
     <span class="mchip p">${q.budget ? `Budget ≤ RM ${q.budget}` : 'From live data'}</span>`;
  document.getElementById('legs')!.innerHTML = stops.map(s => `
    <div class="leg">
      <div class="top"><span class="time">${s.time}</span><span class="ttl">${s.op.name}<span class="vtag">✔ Verified</span></span></div>
      <div class="dsc">${s.op.description}</div>
      <div class="foot"><span class="mtag">${s.op.category} · RM ${s.rm}</span></div>
    </div>`).join('') + `<div class="pw-total" style="margin-left:30px"><span>Activities total</span><span>RM ${total}</span></div>`;
  itin.classList.add('show');
  itin.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function nlFill(text: string): void {
  const input = document.getElementById('nlInput') as HTMLInputElement | null;
  if (input) { input.value = text; nlGo(); }
}

/* ---------- departures board ---------- */

export function renderDeps(): void {
  const sel = document.getElementById('depStation') as HTMLSelectElement | null;
  const list = document.getElementById('depList');
  if (!sel || !list) return;
  const { nextDepartures } = { nextDepartures: nextDeparturesImpl };
  const rows = nextDepartures(sel.value);
  list.innerHTML = rows.map(r => {
    const cd = r.mins === 0 ? 'Now' : r.mins < 60 ? `${r.mins} min` : `${Math.floor(r.mins / 60)}h ${r.mins % 60}m`;
    return `<div class="deprow">
      <span class="svc">${r.svc}</span>
      <span class="dt">${r.time}</span>
      <span class="dest">→ ${r.dest}</span>
      <span class="cd ${r.mins <= 20 ? 'soon' : ''}">in ${cd}</span>
    </div>`;
  }).join('');
}

import { nextDepartures as nextDeparturesImpl } from '../engine.js';

export function initDeps(): void {
  const sel = document.getElementById('depStation') as HTMLSelectElement | null;
  if (!sel) return;
  sel.innerHTML = JDB.getStations().map(s => `<option value="${s.id}" ${s.id === 'JBW' ? 'selected' : ''}>${s.name}</option>`).join('');
  sel.addEventListener('change', renderDeps);
  renderDeps();
  setInterval(renderDeps, 30000);
}

/* ---------- corridor map ---------- */

export function buildCorridor(): void {
  const svg = document.getElementById('corridorSvg');
  if (!svg) return;
  const W = 900, Y = 95, X0 = 60, X1 = 850;
  const stations = JDB.getStations();
  const ops = JDB.getOperators({ status: 'live' });
  const etas = railEtas();
  const byStation = new Map<string, typeof ops>();
  for (const o of ops) {
    const arr = byStation.get(o.station_id) ?? [];
    arr.push(o);
    byStation.set(o.station_id, arr);
  }
  let html = `<defs><linearGradient id="railg" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#8a2b2b"/><stop offset=".5" stop-color="#c9971f"/><stop offset="1" stop-color="#8a2b2b"/></linearGradient></defs>`;
  html += `<line x1="${X0}" y1="${Y}" x2="${X1}" y2="${Y}" stroke="url(#railg)" stroke-width="4" stroke-linecap="round" opacity=".85"/>`;
  for (const s of stations) {
    const x = X0 + ((s.x - 6) / 89) * (X1 - X0);
    const here = byStation.get(s.id) ?? [];
    const n = here.length;
    const cats = [...new Set(here.map(o => o.category))];
    const rating = n ? (here.reduce((a, o) => a + (o.rating ?? 0), 0) / n).toFixed(1) : null;
    const eta = etas.find(e => e.id === s.id);
    html += `<line x1="${x}" y1="${Y - 16}" x2="${x}" y2="${Y + 16}" stroke="rgba(124,110,82,.3)" stroke-width="1"/>`;
    html += `<g class="cpin" onmouseenter="JB.corTip(event,'${s.id}')" onmouseleave="JB.corTip(null)" onclick="JB.corClick('${s.id}')">
      <circle class="pinbg" cx="${x}" cy="${Y}" r="${n ? 9 : 7}" fill="#fffdf6" stroke="${n ? 'var(--gold)' : 'var(--maroon)'}" stroke-width="3" opacity="${n ? 1 : 0.55}"/>
      ${n ? `<circle cx="${x + 13}" cy="${Y - 13}" r="9" fill="var(--maroon)"/><text x="${x + 13}" y="${Y - 9.5}" text-anchor="middle" fill="#fffdf6" font-size="9.5" font-weight="800">${n}</text>` : ''}
      <text x="${x}" y="${Y - 28}" text-anchor="middle" font-weight="800" font-size="12.5">${s.name}</text>
      ${eta && eta.mins > 0 ? `<text class="sub" x="${x}" y="${Y - 16}" text-anchor="middle">${fmtDuration(eta.mins)} · RM ${eta.fare}</text>` : `<text class="sub" x="${x}" y="${Y - 16}" text-anchor="middle">origin</text>`}
      <text class="sub" x="${x}" y="${Y + 30}" text-anchor="middle">${n ? cats.join(' · ') : '—'}</text>
      <text class="sub" x="${x}" y="${Y + 43}" text-anchor="middle" opacity=".8">${n ? `${n} operator${n !== 1 ? 's' : ''}${rating ? ` · ${rating}★ avg` : ''}` : 'no operators yet'}</text>
    </g>`;
  }
  html += `<g font-size="10.5">
    <rect x="${X0}" y="${Y + 72}" width="560" height="34" rx="9" fill="rgba(138,43,43,.05)" stroke="var(--line)"/>
    <circle cx="${X0 + 20}" cy="${Y + 89}" r="6" fill="none" stroke="var(--gold)" stroke-width="3"/>
    <text x="${X0 + 34}" y="${Y + 93}" class="sub">has operators</text>
    <circle cx="${X0 + 150}" cy="${Y + 89}" r="6" fill="none" stroke="var(--maroon)" stroke-width="3" opacity=".55"/>
    <text x="${X0 + 164}" y="${Y + 93}" class="sub">awaiting onboarding</text>
    <text x="${X0 + 310}" y="${Y + 93}" class="sub" opacity=".85">🚆 = ETS time &amp; fare from JB Sentral</text>
  </g>`;
  svg.innerHTML = html;
}

export function corTip(ev: MouseEvent | null, stId?: string): void {
  const tip = document.getElementById('cTip');
  if (!tip) return;
  if (!ev || !stId) { tip.classList.remove('show'); return; }
  const s = JDB.getStations().find(x => x.id === stId);
  if (!s) return;
  const ops = JDB.getOperators({ status: 'live' }).filter(o => o.station_id === stId);
  const eta = railEtas().find(e => e.id === stId);
  const head = eta && eta.mins > 0
    ? `<div class="ttd" style="color:var(--maroon); font-weight:700">🚆 ${fmtDuration(eta.mins)} from JB · from RM ${eta.fare}</div>` : '';
  tip.innerHTML = `<b>${s.name}</b>${head}
    <div class="ttd">${ops.length
      ? ops.slice(0, 3).map(o => `• <b>${o.name}</b> — ${o.category}${o.rating ? ` ${o.rating}★` : ''}, ${o.price_display}`).join('<br>') + (ops.length > 3 ? `<br>+${ops.length - 3} more — click to open` : '')
      : 'No operators yet — first-mover opportunity'}</div>
    <div class="ttd" style="opacity:.8">✨ ${s.gems}</div>`;
  const cr = document.getElementById('corridorSvg')!.getBoundingClientRect();
  tip.style.left = Math.min(ev.clientX - cr.left + 14, cr.width - 240) + 'px';
  tip.style.top = (ev.clientY - cr.top - 10) + 'px';
  tip.classList.add('show');
}

export function corClick(stId: string): void {
  const ops = JDB.getOperators({ status: 'live' }).filter(o => o.station_id === stId);
  if (ops.length) {
    (window as any).openOpDetail?.(ops[0]!.id);
  } else {
    toast('No verified operators here yet — this is where onboarding teams focus next.');
  }
}

/* ---------- operator detail modal ---------- */

export function openOpDetail(opId: string): void {
  const o = JDB.getOperator(opId);
  if (!o) return;
  const revs = JDB.getReviews(opId);
  const visitors = JDB.getVisitors();
  const modal = document.createElement('div');
  modal.className = 'ovl open';
  modal.id = 'opDetailOvl';
  modal.innerHTML = `<div class="opdetail">
    <button class="authx" onclick="document.getElementById('opDetailOvl').remove()">✕</button>
    <div class="odhead">
      <div class="odthumb" style="color:${o.color}">🍽️</div>
      <div><h3>${o.name}</h3>
      <div class="odloc">📍 ${o.location || o.district}${o.distance_km != null ? ` · ${o.distance_km} km from station` : ''}</div></div>
    </div>
    <div class="odstats">
      <div class="odstat"><b style="color:var(--gold)">${o.rating ?? '—'}</b><span>RATING</span></div>
      <div class="odstat"><b style="color:var(--acc2)">${o.review_count}</b><span>REVIEWS</span></div>
      <div class="odstat"><b style="color:var(--green)">${o.price_display}</b><span>PRICE</span></div>
      <div class="odstat"><b style="color:var(--pink)">${o.verified_by ? '✔' : '⏳'}</b><span>${o.verified_by ? 'VERIFIED' : 'PENDING'}</span></div>
    </div>
    <p style="font-size:13.5px; color:var(--muted); line-height:1.6">${o.description}</p>
    <div style="margin-top:14px">
      <div style="font-size:12px; font-weight:800; letter-spacing:1px; color:var(--muted); margin-bottom:6px">VISITOR REVIEWS</div>
      ${revs.length ? revs.map(r => `
        <div class="rvrow"><span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        <div class="rvt">"${r.text}"</div>
        <div class="rvwho">${visitors.find(v => v.id === r.visitor_id)?.name ?? 'Visitor'} · ${r.date}</div></div>`).join('')
      : '<div style="font-size:12.5px; color:var(--muted); padding:6px 0">No reviews yet — be the first after your visit.</div>'}
    </div>
    <button class="btn-primary" style="margin-top:16px" onclick="document.getElementById('opDetailOvl').remove(); JB.bookOp('${opId}')">💬 Book via WhatsApp</button>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

/* ---------- passport ---------- */

const PASS_KEY = 'jelajah_passport';
interface Passport { stamps: string[] }
function loadPassport(): Passport {
  try { return JSON.parse(localStorage.getItem(PASS_KEY) ?? '{"stamps":[]}') as Passport; }
  catch { return { stamps: [] }; }
}

export function renderPassport(): void {
  const pass = loadPassport();
  const total = JDB.getStations().length;
  const ring = document.getElementById('passRing');
  const count = document.getElementById('passCount');
  const row = document.getElementById('stampRow');
  const msg = document.getElementById('passMsg');
  if (ring) ring.style.setProperty('--p', String(Math.round(pass.stamps.length / total * 100)));
  if (count) count.textContent = `${pass.stamps.length}/${total}`;
  if (row) {
    row.innerHTML = JDB.getStations().map(s =>
      `<span class="stamp ${pass.stamps.includes(s.id) ? 'got' : ''}">${pass.stamps.includes(s.id) ? '✔' : '·'} ${s.name}</span>`).join('');
  }
  if (msg) {
    const got = pass.stamps.length;
    if (got >= total) msg.innerHTML = '🏆 <b style="color:var(--gold)">Jelajah Legend!</b> You have explored the entire line.';
    else if (got >= 5) msg.innerHTML = '🎉 <b style="color:var(--gold)">Discount unlocked!</b> 10% off at participating rural operators.';
    else msg.textContent = 'Collect a stamp at every station you explore — unlock rural operator discounts at 5 stamps.';
  }
}

export function simStamp(): void {
  const pass = loadPassport();
  const stations = JDB.getStations();
  const remaining = stations.map(s => s.id).filter(id => !pass.stamps.includes(id));
  if (!remaining.length) { toast('🏆 Passport complete!'); return; }
  const pick = remaining[Math.floor(Math.random() * remaining.length)]!;
  const st = stations.find(s => s.id === pick)!;
  pass.stamps.push(pick);
  localStorage.setItem(PASS_KEY, JSON.stringify(pass));
  renderPassport();
  toast(`🛂 Stamp collected: ${st.name}! ${pass.stamps.length}/${stations.length}`);
}

/* ---------- impact simulator ---------- */

export function simImpact(): void {
  const range = document.getElementById('simRange') as HTMLInputElement | null;
  if (!range) return;
  const ad = Number(range.value);
  const val = document.getElementById('simVal');
  const spend = document.getElementById('simSpend');
  const jobs = document.getElementById('simOps');
  const towns = document.getElementById('simTowns');
  if (val) val.textContent = `${ad}%`;
  const spendM = (ad / 30) * 2.4;
  if (spend) spend.textContent = `RM ${spendM.toFixed(1)}M`;
  if (jobs) jobs.textContent = Math.round(spendM * 1000 / 8.5).toLocaleString();
  if (towns) towns.textContent = String(Math.min(20, Math.round(6 + (ad / 100) * 14)));
}

/* ---------- gov dashboards ---------- */

export function renderGov(): void {
  // district spend
  const distEl = document.getElementById('govDist');
  if (distEl) {
    distEl.innerHTML = JDB.getGovMetrics().map(m => {
      const tier = m.share_pct >= 15 ? 'hi' : 'lo';
      return `<div class="trow">
        <span class="dn">${m.district}</span>
        <span class="db"><i style="width:${m.share_pct * 2.6}%; background:${tier === 'hi' ? 'linear-gradient(90deg,#8a2b2b,var(--gold))' : 'linear-gradient(90deg,#d97706,var(--gold))'}"></i></span>
        <span class="dv">RM ${(m.rural_spend / 1000).toFixed(0)}K</span>
        <span class="dl ${tier}">${tier === 'hi' ? 'strong' : 'grow'}</span>
      </div>`;
    }).join('');
  }
  // monthly bars
  const barsEl = document.getElementById('govBars');
  if (barsEl) {
    const months = JDB.getMonthlySpend();
    barsEl.innerHTML = months.map(m => `
      <div class="b ${m.rm_thousand >= 350 ? 'gd' : ''}" style="height:${Math.round(m.rm_thousand / 420 * 100)}%">
        <span class="v">${m.rm_thousand}</span><span class="lb">${m.month}</span>
      </div>`).join('');
  }
  // verification queue
  const queueEl = document.getElementById('govQueue');
  if (queueEl) {
    const regRows = JDB.getRegistrations('pending').map(r => `
      <div class="vrow" data-regrow="reg:${r.id}">
        <div class="vi"><div class="vn">${r.name}<span class="pillpend" style="margin-left:8px">NEW REGISTRATION</span></div>
        <div class="vl">${r.loc} · ${r.cat} · ${r.price} · Owner: ${r.owner} · 📞 ${r.wa}</div>
        <div class="vl">"${r.desc}" · 📷 AI pre-check passed · duplicate scan clean</div></div>
        <button class="btn-ok" onclick="JB.approveReg('${r.id}')">Approve</button>
        <button class="btn-no" onclick="JB.rejectReg('${r.id}')">✕</button>
      </div>`).join('');
    const seeded = JDB.getOperators({ status: 'pending' }).map(o => `
      <div class="vrow" data-seedpend="${o.id}">
        <div class="vi"><div class="vn">${o.name}<span class="pillpend" style="margin-left:8px">AWAITING COUNCIL</span></div>
        <div class="vl">${o.location} · ${o.category} · ${o.price_display} · Owner: ${o.owner}</div>
        <div class="vl">"${o.description}" · 📷 ${o.photos} photos · AI pre-check passed</div></div>
        <button class="btn-ok" onclick="JB.approveSeed('${o.id}')">Approve</button>
        <button class="btn-no" onclick="this.closest('.vrow').remove()">✕</button>
      </div>`).join('');
    queueEl.innerHTML = regRows + seeded ||
      '<div style="font-size:13px;color:var(--green);padding:8px 0">🎉 Queue cleared — all listings verified.</div>';
  }
  // KPIs
  const kpiEl = document.getElementById('govKpi');
  if (kpiEl) {
    const kpis: Array<[string, number, number, string]> = [
      ['Rural tourism spending share', 12, 25, '%'],
      ['Districts with active operators', JDB.getGovMetrics().filter(m => m.operator_count > 0).length, 8, ''],
      ['Visitors taking ≥1 rural itinerary', 62, 75, '%'],
      ['Small operators digitally listed', JDB.getOperators().length + 112, 500, '+'],
    ];
    kpiEl.innerHTML = kpis.map(([label, v, target, unit]) => {
      const pct = Math.min(100, Math.round(v / target * 100));
      return `<div class="trow" style="gap:14px">
        <span class="dn" style="min-width:190px; font-weight:600">${label}</span>
        <span class="db"><i style="width:${pct}%; background:linear-gradient(90deg,var(--maroon),var(--gold))"></i></span>
        <span class="dv" style="min-width:92px">${v}${unit} / ${target}${unit}</span>
        <span class="dl ${pct >= 60 ? 'hi' : 'lo'}">${pct}%</span>
      </div>`;
    }).join('');
  }
  // manage businesses
  const bizListEl = document.getElementById('govBizList');
  if (bizListEl) {
    bizListEl.innerHTML = JDB.getOperators().map(o => `
      <div class="lr-row">
        <div class="lr-i"><div class="lr-n">${o.name} ${o.status !== 'live' ? `<span class="pillpend">${o.status}</span>` : ''}</div>
        <div class="lr-s">${o.district} · ${o.category} · ${o.price_display} · ${o.owner}</div></div>
        <button class="btn-mini ok" onclick="JB.govEditBiz('${o.id}')">Edit</button>
        <button class="btn-mini danger" onclick="JB.govDeleteBiz('${o.id}')">Delete</button>
      </div>`).join('');
  }
  // SSM
  const ssmEl = document.getElementById('govSsmList');
  if (ssmEl) {
    const docs = JDB.getSsmDocs();
    ssmEl.innerHTML = docs.map(d => `
      <div class="ssm-row">
        <div style="flex:1"><div class="lr-n">${d.business_name}</div>
        <div class="lr-s">SSM ${d.ssm_number} · ${d.file_name} · uploaded ${d.uploaded_at}</div></div>
        ${d.status === 'pending'
          ? `<button class="btn-ok" onclick="JB.govVerifySsm('${d.id}')">Verify SSM</button>`
          : `<span class="vb">✔ Verified ${d.verified_by}</span>`}
      </div>`).join('') || '<div style="font-size:12.5px; color:var(--muted); padding:8px 0">No SSM submissions yet.</div>';
  }
  // test emails
  const emailsEl = document.getElementById('govEmails');
  if (emailsEl) {
    emailsEl.innerHTML = JDB.getTestEmails().map(t =>
      `<div class="emrow"><span class="em">${t.email}</span>
      <span style="color:var(--muted); font-size:11.5px">${t.purpose} · ${t.created_at}</span></div>`).join('');
  }
  // visitor insights
  const insStations = document.getElementById('insStations');
  if (insStations) {
    const stMap: Record<string, string> = { JBW: 'Johor Bahru', KUI: 'Kulai', KLG: 'Kluang', BPS: 'Batu Pahat', MUR: 'Muar', SGM: 'Segamat', GMS: 'Gemas' };
    const stats = JDB.getPlanStats();
    const max = Math.max(...stats.map(s => s.plans), 1);
    insStations.innerHTML = stats.map(s => `
      <div class="trow">
        <span class="dn" style="min-width:110px">${stMap[s.station_id] ?? s.station_id}</span>
        <span class="db"><i style="width:${Math.round(s.plans / max * 100)}%; background:linear-gradient(90deg,var(--maroon),var(--gold))"></i></span>
        <span class="dv" style="min-width:52px">${s.plans}</span>
      </div>`).join('');
  }
  const insInterests = document.getElementById('insInterests');
  if (insInterests) {
    insInterests.innerHTML = JDB.getInterestStats().map(i => `
      <div class="trow">
        <span class="dn" style="min-width:140px; font-weight:600">${i.name}</span>
        <span class="dv" style="min-width:52px">${i.pct}%</span>
      </div>`).join('');
  }
}

export function govVerifySsm(ssmId: string): void {
  const d = JDB.setSsmStatus(ssmId, 'verified', 'Tourism Johor Officer');
  if (d) {
    const op = JDB.getOperator(d.operator_id);
    if (op) JDB.updateOperator(op.id, { ssm_verified: true });
  }
  toast('✅ SSM verified — business now shows the SSM badge.');
  renderGov(); renderOperators();
}

export function govCreateEmail(): void {
  const session = getSession();
  const input = document.getElementById('teEmail') as HTMLInputElement | null;
  const roleSel = document.getElementById('teRole') as HTMLSelectElement | null;
  const em = input?.value.trim() ?? '';
  const role = (roleSel?.value ?? 'biz') as any;
  if (!em || !em.includes('@')) { toast('Enter a valid email.'); return; }
  if (JDB.getUser(em)) { toast('That email already has an account.'); return; }
  JDB.addUser({ email: em, role, name: 'Test account', password: 'demo123' });
  JDB.addTestEmail(em, `${String(role).toUpperCase()} test account`, session?.email ?? 'gov@johor.gov.my');
  if (input) input.value = '';
  toast(`📧 Test ${role} account created — can log in now.`);
  renderGov();
}

export function govEditBiz(opId: string): void {
  const o = JDB.getOperator(opId);
  if (!o) return;
  const nn = prompt('Edit business name:', o.name);
  if (nn === null) return;
  const np = prompt('Edit price:', o.price_display);
  if (np === null) return;
  JDB.updateOperator(opId, { name: nn, price_display: np });
  toast('✏️ Business updated.');
  renderGov(); renderOperators();
}

export function govDeleteBiz(opId: string): void {
  const o = JDB.getOperator(opId);
  if (!o) return;
  if (!confirm(`GOV: permanently delete "${o.name}"?`)) return;
  JDB.deleteOperator(opId);
  toast('🗑️ Business deleted.');
  renderGov(); renderOperators(); buildCorridor();
}

export function approveReg(regId: string): void {
  const op = JDB.setRegistrationStatus(regId, 'approved', 'District Council (demo)');
  document.querySelectorAll(`[data-regrow="reg:${regId}"]`).forEach(el => el.remove());
  if (op) toast(`✅ "${op.name}" is now LIVE on the public marketplace!`);
}

export function rejectReg(regId: string): void {
  JDB.setRegistrationStatus(regId, 'rejected');
  document.querySelectorAll(`[data-regrow="reg:${regId}"]`).forEach(el => el.remove());
  toast('Listing rejected and owner notified via WhatsApp.');
}

export function approveSeed(opId: string): void {
  const op = JDB.getOperator(opId);
  if (op) {
    JDB.updateOperator(opId, { status: 'live', verified_by: 'District Council (demo)', verified_at: new Date().toISOString().slice(0, 10) });
    toast(`✅ "${op.name}" is now LIVE on the public marketplace!`);
  }
  document.querySelectorAll(`[data-seedpend="${opId}"]`).forEach(el => el.remove());
}

/* ---------- business owner ---------- */

const BIZ_OP = 'OP-002';

export function renderBiz(): void {
  const vis: Record<string, string> = {
    'V-001': 'Aisyah — visitor from JB (medical stay)', 'V-002': 'Daniel — Singapore stopover',
    'V-003': 'Tan family — ETS day-trip', 'V-004': 'Nurul & friends (weekend)', 'V-005': 'Mr Ng (education tour)',
  };
  const bksEl = document.getElementById('bizBookings');
  if (bksEl) {
    const bks = JDB.getBookings({ operator_id: BIZ_OP }).slice(-6).reverse();
    bksEl.innerHTML = bks.map(b => {
      const when = `${b.date} · ${b.time || ''} · ${b.pax} pax · ${b.status}`;
      return `<div class="bk">
        <div><div class="who">${vis[b.visitor_id] ?? b.visitor_id}</div><div class="when">${when}</div></div>
        <span class="amt">+RM ${b.amount}</span>
      </div>`;
    }).join('');
  }
  const payEl = document.getElementById('bizPayouts');
  if (payEl) {
    const pays = JDB.getPayouts(BIZ_OP);
    const total = pays.reduce((s, p) => s + p.amount, 0);
    payEl.innerHTML = pays.map(p => `
      <div class="bk"><div><div class="who">${p.week} payout</div><div class="when">${p.date} · ${p.bank}</div></div>
      <span class="amt">+RM ${p.amount.toLocaleString()}</span></div>`).join('') +
      `<div class="bk"><div><div class="who" style="color:var(--gold)">Total this month</div><div class="when">Zero commission deducted</div></div><span class="amt">+RM ${total.toLocaleString()}</span></div>`;
  }
  const barsEl = document.getElementById('bizBars');
  if (barsEl) {
    const days: Array<[string, number]> = [['Mon', 0], ['Tue', 0], ['Wed', 0], ['Thu', 0], ['Fri', 0], ['Sat', 0], ['Sun', 0]];
    for (const b of JDB.getBookings({ operator_id: BIZ_OP })) {
      const d = new Date(`${b.date}T12:00`).getDay();
      days[(d + 6) % 7]![1]! += b.pax;
    }
    const mx = Math.max(20, ...days.map(d => d[1]!)) + 5;
    barsEl.innerHTML = days.map(([lb, v]) => `
      <div class="b ${v >= 18 ? 'gd' : ''}" style="height:${Math.max(6, Math.round(v / mx * 100))}%">
        <span class="v">${v}</span><span class="lb">${lb}</span>
      </div>`).join('');
  }
  // my listings
  const listEl = document.getElementById('bizListings');
  if (listEl) {
    const mine = JDB.getOperators().filter(o => o.owner_email === BIZ_OP || o.id === BIZ_OP || o.owner.includes('Halimah'));
    listEl.innerHTML = mine.map(o => `
      <div class="lr-row">
        <div class="lr-i"><div class="lr-n">${o.name} ${o.status === 'live' ? '<span class="vb">Live</span>' : `<span class="pillpend">${o.status}</span>`}</div>
        <div class="lr-s">${o.district} · ${o.price_display} · ${o.rating ? `${o.rating}★` : 'new'}</div></div>
        <button class="btn-mini ok" onclick="JB.bizEditListing('${o.id}')">Edit</button>
        <button class="btn-mini danger" onclick="JB.bizDeleteListing('${o.id}')">Delete</button>
      </div>`).join('');
  }
  // SSM
  const ssmEl = document.getElementById('bizSsmList');
  if (ssmEl) {
    const mySsm = JDB.getSsmDocs().filter(d => d.owner_email === BIZ_OP);
    ssmEl.innerHTML = mySsm.map(d => `
      <div class="ssm-row">
        <div style="flex:1"><div class="lr-n">SSM ${d.ssm_number}</div>
        <div class="lr-s">${d.file_name} · uploaded ${d.uploaded_at}</div></div>
        ${d.status === 'pending' ? '<span class="pillpend">Pending verification</span>' : '<span class="vb">✔ SSM Verified</span>'}
      </div>`).join('') || '<div style="font-size:12.5px; color:var(--muted); padding:6px 0">No SSM certificate uploaded yet.</div>';
  }
}

export function bizEditListing(opId: string): void {
  const o = JDB.getOperator(opId);
  if (!o) return;
  const nn = prompt('Edit business name:', o.name);
  if (nn === null) return;
  const np = prompt('Edit price:', o.price_display);
  if (np === null) return;
  const nd = prompt('Edit description:', o.description);
  if (nd === null) return;
  JDB.updateOperator(opId, { name: nn, price_display: np, description: nd });
  toast('✏️ Listing updated.');
  renderBiz(); renderOperators(); buildCorridor();
}

export function bizDeleteListing(opId: string): void {
  const o = JDB.getOperator(opId);
  if (!o) return;
  if (!confirm(`Delete "${o.name}" from the marketplace?`)) return;
  JDB.deleteOperator(opId);
  toast('🗑️ Listing deleted.');
  renderBiz(); renderOperators(); buildCorridor();
}

export function bizUploadSsm(input: HTMLInputElement): void {
  if (!input.files?.length) return;
  const f = input.files[0]!;
  const ssm = prompt('Enter your SSM business registration number (e.g. SA0123456-K):');
  if (!ssm) return;
  const session = getSession();
  JDB.addSsmDoc({
    operator_id: 'OP-002', owner_email: session?.email ?? 'biz@kluang.my',
    ssm_number: ssm, business_name: 'Warung Kak Pah — Lakam', file_name: f.name,
  });
  toast('📄 SSM document submitted — Tourism Johor will verify it shortly.');
  renderBiz();
}

/* ---------- live feed ---------- */

export function feedPush(): void {
  const feed = document.getElementById('liveFeed');
  if (!feed) return;
  const ops = JDB.getOperators({ status: 'live' });
  const op = ops[Math.floor(Math.random() * ops.length)];
  if (!op) return;
  const vis = ['Aisyah (KL)', 'Daniel (SG)', 'Tan family', 'Nurul & friends', 'Mr Ng (SG)', 'Chong (Pasir Gudang)'];
  const stations = JDB.getStations().map(s => s.name);
  const v = {
    op: op.name,
    v: vis[Math.floor(Math.random() * vis.length)]!,
    st: stations[Math.floor(Math.random() * stations.length)]!,
    amt: `RM ${Math.floor(Math.random() * 90) + 8}`,
    h: ['5-hour', 'half-day', '2-day'][Math.floor(Math.random() * 3)]!,
  };
  interface FeedEvt { v: string; op: string; st: string; amt: string; h: string }
  const tpl: Array<(v: FeedEvt) => string> = [
    v => `<b>${v.v}</b> booked <b>${v.op}</b> · ${v.amt}`,
    v => `New 5★ review for <b>${v.op}</b>`,
    v => `<b>${v.v}</b> stamped their passport at <b>${v.st}</b>`,
    v => `<b>${v.op}</b> confirmed a WhatsApp booking`,
    v => `Visitor from <b>${v.v}</b> generated a ${v.h} itinerary`,
  ];
  const icons = ['🔔', '⭐', '🛂', '💬', '✦'];
  const el2 = document.createElement('div');
  el2.className = 'feeditem';
  const mins = Math.floor(Math.random() * 9) + 1;
  const chosen = tpl[Math.floor(Math.random() * tpl.length)]!;
  el2.innerHTML = `<div class="fi">${icons[Math.floor(Math.random() * icons.length)]}</div><div class="ftx">${chosen(v)}</div><div class="ftm">${mins} min ago</div>`;
  feed.prepend(el2);
  while (feed.children.length > 5) feed.lastChild?.remove();
}

export function initFeed(): void {
  for (let i = 0; i < 4; i++) feedPush();
  setInterval(feedPush, 7000);
}

/* ---------- AI concierge boot ---------- */

export function bootConcierge(): void {
  const chat = document.getElementById('chatbody');
  const qrow = document.getElementById('quickrow');
  if (!chat || !qrow) return;
  const add = (txt: string, delay: number): void => {
    setTimeout(() => {
      const b = document.createElement('div');
      b.className = 'bubble bot';
      b.textContent = txt;
      chat.appendChild(b);
    }, delay);
  };
  add(`Hi! I'm Jelajah ✦ — I design journeys around the one thing every other travel app ignores: how much time you actually have.`, 400);
  add(`Tell me about your visit — or type below. Who am I planning for today?`, 1800);
  setTimeout(() => {
    qrow.innerHTML = [
      ['medical', '🩺 Medical visitor in JB, 5 hours free'],
      ['leisure', '🌆 Leisure stopover, 5 hours free'],
      ['nature', '🌿 Nature lover at Kulai, 5 hours free'],
      ['deep', '🌙 Weekend explorer, 2 days free'],
    ].map(([k, label]) => `<button class="qbtn" onclick="JB.pickPersona('${k}', this)">${label}</button>`).join('');
  }, 2200);
}

interface PersonaItin { title: string; chips: Array<[string, string]>; legs: Array<{ t: string; ttl: string; d: string; m: string[]; v?: boolean }> }

const PERSONAS: Record<string, PersonaItin> = {
  medical: {
    title: '🩺 Your 5-hour Kluang food escape',
    chips: [['b', 'Fits return ETS + 45 min buffer'], ['g', 'RM routed: 100% rural'], ['p', 'Medical-visitor friendly']],
    legs: [
      { t: '12:30', ttl: 'Pickup near Hospital Sultanah Aminah', d: 'Ride to JB Sentral synced with your return ETS — Jelajah tracks train delays live.', m: ['🚗 25 min · RM 30 shared'] },
      { t: '13:10', ttl: 'ETS JB Sentral → Kluang', d: 'Booked in-app around your free hours.', m: ['🚆 1h 05m · RM 17'] },
      { t: '14:20', ttl: 'Kluang Rail Coffee (Original)', d: 'The floor-seating ritual, since 1938.', m: ['☕ 1h · RM 8–15'], v: true },
      { t: '15:30', ttl: 'Warung Kak Pah — Lakam', d: "The signature dish the big apps never list.", m: ['🍽️ 1h · RM 12–25'], v: true },
      { t: '16:50', ttl: 'ETS back to JB', d: 'Arrive 17:55 with buffer before evening medication time.', m: ['🚆 1h 05m · RM 17'] },
    ],
  },
  leisure: {
    title: '🌤️ Your 5-hour Muar heritage & food loop',
    chips: [['b', 'Offline-ready itinerary'], ['g', 'BM / English audio'], ['p', 'Heritage + food']],
    legs: [
      { t: '09:00', ttl: 'JB Sentral → KTM shuttle to Muar', d: 'Transit planned in-app; route cached offline.', m: ['🚆 1h 40m · RM 9'] },
      { t: '10:45', ttl: 'Bandar Maharani Heritage Walk', d: 'Pre-war shophouses with self-guided audio.', m: ['🚶 1h 30m · Free'], v: true },
      { t: '12:30', ttl: 'Riverside otak-otak family stall', d: 'A verified micro-operator serving Muar for 30 years.', m: ['🍢 1h · RM 10–18'], v: true },
      { t: '14:40', ttl: 'KTM shuttle back', d: 'Arrive ~16:30 with buffer.', m: ['🚆 1h 40m · RM 9'] },
    ],
  },
  nature: {
    title: '🌿 Your 5-hour Gunung Pulai nature morning',
    chips: [['b', '100% spending → rural operators'], ['g', 'Family friendly'], ['p', 'BM & English guide']],
    legs: [
      { t: '08:30', ttl: 'Kulai station pickup by guide Ahmad', d: 'Local guide verified with the Kulai community office.', m: ['🚗 12 min · Included'] },
      { t: '09:00', ttl: 'Gunung Pulai orchard & waterfall loop', d: 'Gentle 4 km trail with seasonal fruit tasting.', m: ['🥾 3h · RM 25'], v: true },
      { t: '12:15', ttl: 'Farm lunch under the shed', d: "A kampung spread cooked by Ahmad's family.", m: ['🍛 1h · RM 15'], v: true },
      { t: '13:30', ttl: 'Drop back at Kulai station', d: 'Time for your onward ETS.', m: ['🚗 12 min · Included'] },
    ],
  },
  deep: {
    title: '🌙 Your 2-day Segamat deep dive',
    chips: [['b', 'RM 135 of RM 190 goes to hosts (71%)'], ['g', '3 operators, 1 trip'], ['p', 'Homestay verified']],
    legs: [
      { t: 'Day 1 · 10:00', ttl: 'Arrive Segamat by ETS', d: 'Check into Ulu Endau Homestay. Host Ibu Ros meets you at the station.', m: ['🛏️ RM 90/night'], v: true },
      { t: 'Day 1 · 14:00', ttl: 'Batik canting workshop', d: 'Hands-on wax painting with kampung lunch included.', m: ['🎨 3h · RM 45'], v: true },
      { t: 'Day 2 · 09:00', ttl: 'Segamat Durian Orchard Trail', d: "Farmer En. Zul's orchard; in-season tasting Nov–Feb.", m: ['🍈 2h · RM 30'], v: true },
      { t: 'Day 2 · 14:30', ttl: 'ETS Segamat → JB Sentral', d: 'Feedback sent to the district council automatically.', m: ['🚆 · RM 24'] },
    ],
  },
};

export function pickPersona(key: string, btn?: HTMLElement): void {
  const it = PERSONAS[key];
  if (!it) return;
  document.querySelectorAll('.qbtn').forEach(b => b.classList.remove('on'));
  btn?.classList.add('on');
  document.getElementById('itTitle')!.textContent = it.title;
  document.getElementById('itChips')!.innerHTML = it.chips.map(c => `<span class="mchip ${c[0]}">${c[1]}</span>`).join('');
  document.getElementById('legs')!.innerHTML = it.legs.map(l => `
    <div class="leg">
      <div class="top"><span class="time">${l.t}</span><span class="ttl">${l.ttl}${l.v ? '<span class="vtag">✔ Verified operator</span>' : ''}</span></div>
      <div class="dsc">${l.d}</div>
      <div class="foot">${l.m.map(m => `<span class="mtag">${m}</span>`).join('')}</div>
    </div>`).join('');
  document.getElementById('itin')?.classList.add('show');
  document.getElementById('itin')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
