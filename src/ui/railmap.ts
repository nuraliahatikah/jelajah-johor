/** Animated top rail map: station tiles, dot/track alignment, live train. */

import type { Station, Operator } from '../types.js';
import { JDB } from '../db.js';
import { railEtas, fmtDuration, nextDepartures } from '../engine.js';
import { toast } from './dom.js';

const TRAIN_LEFT_LOW = 'calc(6% - 16px)';
const TRAIN_LEFT_HIGH = 'calc(84% - 16px)';

export function buildRailMap(): void {
  const rail = document.getElementById('railline');
  if (!rail) return;
  rail.querySelectorAll('.stn').forEach(node => node.remove());

  const stations = JDB.getStations();
  const ops = JDB.getOperators({ status: 'live' });
  const etas = railEtas();

  for (const s of stations) {
    const tile = document.createElement('div');
    tile.className = 'stn';
    tile.style.left = `${s.x}%`;
    const eta = etas.find(e => e.id === s.id);
    const here = ops.filter(o => o.station_id === s.id);
    const cats = [...new Set(here.map(o => o.category))];
    tile.innerHTML = `
      <div class="dot"></div>
      <div class="nm">${s.name}</div>
      <div class="op">${s.note}</div>
      ${eta && eta.mins > 0
        ? `<div class="raileta">🚆 ${fmtDuration(eta.mins)} from JB · RM ${eta.fare}</div>`
        : `<div class="raileta">origin station</div>`}
      ${cats.length ? `<div class="railcats">${cats.join(' · ')}</div>` : ''}`;
    tile.addEventListener('click', () => {
      document.querySelectorAll('.stn').forEach(el => el.classList.remove('hot'));
      tile.classList.add('hot');
      moveTrainTo(s.x);
      showStationPopup(s, eta, here);
    });
    rail.appendChild(tile);
  }

  // place the train at JB Sentral initially
  const train = document.getElementById('train');
  if (train) train.style.left = TRAIN_LEFT_LOW;
}

export function moveTrainTo(xPct: number): void {
  const train = document.getElementById('train');
  if (!train) return;
  train.style.left = `calc(${xPct}% - 16px)`;
}

let idleTimer: ReturnType<typeof setInterval> | null = null;

export function startTrainIdle(): void {
  if (idleTimer) return;
  const train = document.getElementById('train');
  if (!train) return;
  train.style.left = TRAIN_LEFT_LOW;
  idleTimer = setInterval(() => {
    if (document.querySelector('.stn.hot') || document.getElementById('stPop')) return; // paused when user engaged
    const cur = parseFloat(train.style.left) || 6;
    train.style.left = cur > 50 ? TRAIN_LEFT_LOW : TRAIN_LEFT_HIGH;
  }, 3400);
}

/** Compact station popup: simple info + "More details" button. */
function showStationPopup(
  s: Station,
  eta: { mins: number; fare: number } | undefined,
  here: Operator[],
): void {
  document.getElementById('stPop')?.remove();
  const pop = document.createElement('div');
  pop.id = 'stPop';
  const next = nextDepartures(s.id, 1)[0];
  pop.innerHTML = `
    <button class="authx" title="Close">✕</button>
    <div class="stp-name">${s.name}</div>
    <div class="stp-eta">${eta && eta.mins > 0 ? `🚆 ${fmtDuration(eta.mins)} from JB · from RM ${eta.fare}` : '🚆 origin station'}${next ? ` · next train ${next.svc} at ${next.time}` : ''}</div>
    <div class="stp-gems">✨ ${s.gems}</div>
    <div class="stp-ops">${here.length
      ? `${here.length} verified operator${here.length > 1 ? 's' : ''} — ${here.slice(0, 2).map(o => o.name).join(', ')}${here.length > 2 ? ` +${here.length - 2} more` : ''}`
      : 'No verified operators here yet'}</div>
    <button class="btn-primary stp-more">More details</button>`;
  document.querySelector('.rail')?.appendChild(pop);
  pop.querySelector('.authx')?.addEventListener('click', () => pop.remove());
  pop.querySelector('.stp-more')?.addEventListener('click', () => {
    pop.remove();
    openStationDetails(s.id);
  });
}

/** Full detail page (modal) for a station's places. */
function openStationDetails(stationId: string): void {
  const s = JDB.getStations().find(x => x.id === stationId);
  if (!s) return;
  const ops = JDB.getOperators({ status: 'live' }).filter(o => o.station_id === stationId);
  const etas2 = railEtas();
  const eta = etas2.find(e => e.id === stationId);
  const modal = document.createElement('div');
  modal.className = 'ovl open';
  modal.id = 'stDetailOvl';
  modal.innerHTML = `<div class="opdetail">
    <button class="authx" onclick="document.getElementById('stDetailOvl').remove()">✕</button>
    <div class="odhead">
      <div class="odthumb">🚉</div>
      <div><h3>${s.name} Station</h3>
      <div class="odloc">${s.district} · ${eta && eta.mins > 0 ? `${fmtDuration(eta.mins)} from JB Sentral · from RM ${eta.fare}` : 'origin'}</div></div>
    </div>
    <p style="font-size:13.5px; color:var(--muted); line-height:1.6">✨ Hidden gems: ${s.gems}</p>
    <div style="font-size:12px; font-weight:800; letter-spacing:1px; color:var(--muted); margin:14px 0 8px">PLACES TO VISIT (${ops.length})</div>
    ${ops.length ? ops.map(o => `
      <div class="pw-stop" style="cursor:pointer" onclick="JB.openOpDetail('${o.id}')">
        <span class="pt" style="min-width:auto; padding-right:10px">${o.category}</span>
        <span style="flex:1"><b>${o.name}</b><br><span style="font-size:11.5px; color:var(--muted)">${o.description.slice(0, 90)}…</span></span>
        <span style="font-weight:800; white-space:nowrap">${o.price_display}<br><span style="font-size:10.5px; color:var(--gold)">${o.rating ? o.rating + '★' : 'new'}</span></span>
      </div>`).join('')
      : '<div style="font-size:13px; color:var(--muted); padding:8px 0">No operators yet — first-mover opportunity. Onboarding teams focus here next.</div>'}
    <button class="btn-primary" style="margin-top:16px" onclick="document.getElementById('stDetailOvl').remove()">Close</button>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}
