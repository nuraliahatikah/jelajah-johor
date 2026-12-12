/** Station detail modal: ETS fares, live departure countdowns, operators. */
import { api } from '../lib/api.js';
import { esc, toast } from './dom.js';
import { getUser } from '../lib/session.js';
let countdownTimer = null;
export async function openStationModal(stationId) {
    if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
    }
    try {
        const { station, departures, fareFromJb, label } = await api.timetable(stationId);
        const ops = (await api.search('', undefined, station.district)).operators;
        const modal = document.createElement('div');
        modal.className = 'ovl open';
        modal.id = 'stModal';
        modal.innerHTML = `
    <div class="opdetail" style="width:520px">
      <button class="authx" id="stClose">✕</button>
      <div class="odhead"><div class="odthumb">🚉</div>
        <div><h3 style="font-family:var(--j-display);font-size:26px;color:var(--j-navy)">${esc(station.name)} Station</h3>
        <div class="odloc">📍 ${esc(station.district)} · ${esc(station.gems)}</div></div></div>

      <div style="background:var(--j-gold-soft);border:1px solid rgba(198,161,91,.4);border-radius:14px;padding:14px 16px;margin:14px 0">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:var(--j-gold);margin-bottom:8px">🎟 ETS TICKET PRICE FROM JB SENTRAL (ONE-WAY)</div>
        <div style="display:flex;align-items:baseline;gap:10px">
          <b style="font-family:var(--j-display);font-size:34px;color:var(--j-navy)">RM ${fareFromJb ?? '—'}</b>
          <span style="font-size:12px;color:var(--muted)">economy class · demo pattern fare</span>
        </div>
      </div>

      <div style="margin:14px 0">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:var(--j-blue);margin-bottom:8px">🕐 NEXT DEPARTURES — LIVE</div>
        <div id="depRows">
          ${departures.map((dep) => `
          <div class="deprow" data-mins="${dep.minutesUntil}">
            <span class="svc">${esc(dep.serviceId)}</span>
            <span class="dt">${esc(dep.departsAt)}</span>
            <span class="dest">→ ${esc(dep.destination)}</span>
            <span class="cd ${dep.minutesUntil <= 20 ? 'soon' : ''}" data-cd="${dep.minutesUntil}">in ${dep.minutesUntil >= 60 ? Math.floor(dep.minutesUntil / 60) + 'h ' + (dep.minutesUntil % 60) + 'm' : dep.minutesUntil + ' min'}</span>
          </div>`).join('')}
        </div>
      </div>

      <div style="margin:16px 0 10px">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:var(--muted);margin-bottom:8px">VERIFIED LOCAL OPERATORS HERE (${ops.length})</div>
        ${ops.length ? ops.slice(0, 4).map((o) => `
          <div class="pw-stop"><span class="pt" style="min-width:auto;padding-right:10px">${esc(o.category)}</span>
          <span style="flex:1"><b>${esc(o.name)}</b><br><span style="font-size:11.5px;color:var(--muted)">RM ${o.priceMin}–${o.priceMax} · ${o.rating ? o.rating + '★' : 'new'}</span></span>
          <button class="btn-mini ok" data-op="${o.id}">Details</button></div>`).join('')
            : '<div style="font-size:12.5px;color:var(--muted);padding:6px 0">No verified operators here yet — awaiting onboarding.</div>'}
      </div>

      <div style="font-size:11px;color:var(--muted);background:var(--card2);border-radius:10px;padding:9px 13px;line-height:1.5">${esc(label)}</div>
    </div>`;
        document.body.appendChild(modal);
        modal.querySelector('#stClose')?.addEventListener('click', () => {
            if (countdownTimer) {
                clearInterval(countdownTimer);
                countdownTimer = null;
            }
            modal.remove();
        });
        modal.addEventListener('click', e => {
            if (e.target === modal) {
                if (countdownTimer) {
                    clearInterval(countdownTimer);
                    countdownTimer = null;
                }
                modal.remove();
            }
        });
        // operators → detail modals
        modal.querySelectorAll('[data-op]').forEach(b => b.addEventListener('click', () => {
            const target = document.getElementById('opOvl');
            if (target)
                target.remove();
            window.openOperatorModal?.(b.dataset.op);
        }));
        // book CTA if signed in
        if (getUser()) {
            const bookBar = document.createElement('div');
            bookBar.innerHTML = '<button class="btn-primary" style="margin-top:14px;width:100%" id="stBook">💬 Book a visit here</button>';
            modal.querySelector('.opdetail')?.appendChild(bookBar);
            bookBar.querySelector('#stBook')?.addEventListener('click', () => {
                modal.remove();
                document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' });
                toast('Pick an operator below to book a slot.');
            });
        }
        // live countdown — ticks every 30s
        const tick = () => {
            modal.querySelectorAll('[data-cd]').forEach(el => {
                let mins = Number(el.dataset.cd) - 0.5;
                if (mins < 0)
                    mins = 0;
                el.dataset.cd = String(mins);
                const m = Math.round(mins);
                el.textContent = 'in ' + (m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min');
                if (m <= 20)
                    el.classList.add('soon');
            });
        };
        countdownTimer = setInterval(tick, 30000);
    }
    catch (e) {
        toast(e.message ?? 'Could not load timetable.');
    }
}
window.openStationModal = openStationModal;
