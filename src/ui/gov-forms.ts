/** Government add-business form — legacy handler. */

import { JDB } from '../db.js';
import { toast } from './dom.js';
import { renderGov } from './features.js';

export function govAddBiz(): void {
  document.getElementById('govNewBiz')?.classList.toggle('show');
}

export function govSaveBiz(): void {
  const g = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? '';
  const name = g('gBizName'), price = g('gBizPrice');
  const cat = (document.getElementById('gBizCat') as HTMLSelectElement | null)?.value ?? 'Food';
  const dist = (document.getElementById('gBizDist') as HTMLSelectElement | null)?.value ?? 'Kluang';
  if (!name || !price) { toast('Please fill in all fields.'); return; }
  JDB.addOperator({
    name, category: cat as any, district: dist, station_id: 'JBW',
    location: dist, description: 'Published by Tourism Johor officer.', price_display: price,
    price_min: null, price_max: null, owner: 'Tourism Johor', whatsapp: '', email: '',
    status: 'live', verified_by: 'Tourism Johor', verified_at: new Date().toISOString().slice(0, 10),
    ssm_verified: true,
  });
  document.getElementById('govNewBiz')?.classList.remove('show');
  toast('🏢 Business created & published.');
  renderGov();
  (window as any).JB?.renderOperators?.();
}
