/** Government add-business form — legacy handler. */
import { JDB } from '../db.js';
import { toast } from './dom.js';
import { renderGov } from './features.js';
export function govAddBiz() {
    document.getElementById('govNewBiz')?.classList.toggle('show');
}
export function govSaveBiz() {
    const g = (id) => document.getElementById(id)?.value.trim() ?? '';
    const name = g('gBizName'), price = g('gBizPrice');
    const cat = document.getElementById('gBizCat')?.value ?? 'Food';
    const dist = document.getElementById('gBizDist')?.value ?? 'Kluang';
    if (!name || !price) {
        toast('Please fill in all fields.');
        return;
    }
    JDB.addOperator({
        name, category: cat, district: dist, station_id: 'JBW',
        location: dist, description: 'Published by Tourism Johor officer.', price_display: price,
        price_min: null, price_max: null, owner: 'Tourism Johor', whatsapp: '', email: '',
        status: 'live', verified_by: 'Tourism Johor', verified_at: new Date().toISOString().slice(0, 10),
        ssm_verified: true,
    });
    document.getElementById('govNewBiz')?.classList.remove('show');
    toast('🏢 Business created & published.');
    renderGov();
    window.JB?.renderOperators?.();
}
