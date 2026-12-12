/** Business-owner listing forms (add/edit/delete) — legacy handlers. */
import { JDB } from '../db.js';
import { getSession } from './auth.js';
import { toast } from './dom.js';
import { renderBiz } from './features.js';
export function bizNewForm() {
    document.getElementById('bizNewForm')?.classList.toggle('show');
}
export function bizSaveListing() {
    const g = (id) => document.getElementById(id)?.value.trim() ?? '';
    const name = g('bNfName'), desc = g('bNfDesc'), price = g('bNfPrice');
    const cat = document.getElementById('bNfCat')?.value ?? 'Food';
    const dist = document.getElementById('bNfDist')?.value ?? 'Kluang';
    if (!name || !desc || !price) {
        toast('Please fill in all fields.');
        return;
    }
    const session = getSession();
    JDB.addOperator({
        name, category: cat, district: dist, station_id: 'JBW',
        location: dist, description: desc, price_display: price, price_min: null, price_max: null,
        owner: 'Puan Halimah binti Pah', owner_email: 'biz@kluang.my',
        whatsapp: '', email: session?.email ?? '',
        status: 'live', verified_by: 'Owner published', verified_at: new Date().toISOString().slice(0, 10),
    });
    for (const id of ['bNfName', 'bNfDesc', 'bNfPrice']) {
        const node = document.getElementById(id);
        if (node)
            node.value = '';
    }
    document.getElementById('bizNewForm')?.classList.remove('show');
    toast('🏪 Listing published! It is now live in the marketplace.');
    renderBiz();
    window.JB?.renderOperators?.();
}
