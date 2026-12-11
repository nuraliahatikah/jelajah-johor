/** Animated top rail map: station tiles, dot/track alignment, live train. */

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
      const next = nextDepartures(s.id, 1)[0];
      toast(`✨ ${s.name} — ${s.gems}` +
        (eta && eta.mins > 0 ? ` · ${fmtDuration(eta.mins)} from JB` : '') +
        (next ? ` · next train ${next.svc} at ${next.time}` : '') +
        (here.length ? ` · ${here.length} operator${here.length > 1 ? 's' : ''} waiting` : ''));
    });
    rail.appendChild(tile);
  }

  // place the train at JB Sentral initially
  const train = document.getElementById('train');
  if (train) train.style.left = TRAIN_LEFT_LOW;
}

export function startTrainIdle(): void {
  const train = document.getElementById('train');
  if (!train) return;
  setInterval(() => {
    const cur = parseFloat(train.style.left) || 6;
    train.style.left = cur > 50 ? TRAIN_LEFT_LOW : TRAIN_LEFT_HIGH;
  }, 3400);
}
