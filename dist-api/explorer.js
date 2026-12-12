/** Smart Free-Time Explorer engine (server-side, explainable). */
import { store } from './store.js';
const DURATION_MINUTES = {
    '2 hours': 120, '3 hours': 180, '4 hours': 240,
    '5 hours': 300, '6 hours': 360, 'Full day': 480,
};
const EST_MINUTES = { Food: 60, Nature: 120, Culture: 90, Family: 90 };
/** ETS minutes from JB Sentral per station (pattern-derived; labelled as demo). */
function etasByStation() {
    // Simplified pattern based on the seeded timetable (JBW 0 → GMS 290 min)
    const map = new Map([
        ['JBW', 0], ['KUI', 50], ['KLG', 95], ['BPS', 145], ['MUR', 190], ['SGM', 245], ['GMS', 290],
    ]);
    return map;
}
export function runExplorer(q) {
    const budgetMins = DURATION_MINUTES[q.duration] ?? 240;
    const etas = etasByStation();
    const operators = store.getOperators({ status: 'live' });
    const scored = operators.map(op => {
        const reasons = [];
        let score = 0;
        if (q.interests.includes(op.category)) {
            score += 50;
            reasons.push(`matches your interest in ${op.category.toLowerCase()}`);
        }
        if (op.stationId === q.stationId) {
            score += 40;
            reasons.push(op.distanceKm != null && op.distanceKm <= 3
                ? `only ${op.distanceKm} km from your location`
                : 'in the same district as your location');
        }
        if (q.budget != null) {
            if (op.priceMin <= q.budget) {
                score += 25;
                reasons.push(`fits your RM ${q.budget} budget`);
            }
            else
                score -= 20;
        }
        const est = EST_MINUTES[op.category] ?? 75;
        if (est <= budgetMins - 45) {
            score += 15;
            reasons.push(`an activity of about ${est} minutes fits your ${q.duration} window`);
        }
        if (q.walkableOnly && (op.distanceKm != null && op.distanceKm <= 1.5)) {
            score += 20;
            reasons.push('walkable from the station');
        }
        if (op.rating && op.rating >= 4.8) {
            score += 10;
            reasons.push(`rated ${op.rating}★ by visitors`);
        }
        if (op.ssmVerified)
            reasons.push('SSM-registered business');
        if (!reasons.length)
            reasons.push('a verified local operator on the corridor');
        return {
            operator: op,
            reasons,
            estMinutes: est,
            score,
        };
    });
    scored.sort((a, b) => b.score - a.score);
    const usable = budgetMins - 45; // travel buffer
    const stops = [];
    let totalMinutes = 0, totalSpend = 0;
    for (const s of scored) {
        if (stops.length >= 3)
            break;
        if (totalMinutes + s.estMinutes > usable)
            continue;
        if (q.budget != null && totalSpend + s.operator.priceMin > q.budget)
            continue;
        stops.push(s);
        totalMinutes += s.estMinutes;
        totalSpend += s.operator.priceMin;
    }
    if (!stops.length && scored.length) {
        const top = scored[0];
        stops.push(top);
        totalMinutes = top.estMinutes;
        totalSpend = top.operator.priceMin;
    }
    const clean = stops.map(({ operator, reasons, estMinutes }) => ({
        operator, reasons, estMinutes,
    }));
    return {
        stops: clean,
        totalMinutes,
        totalSpend,
        withinBudget: q.budget == null || totalSpend <= q.budget,
        note: 'Durations, travel times and spending are planning estimates (demo data). Operating hours and availability are not live — confirm with operators via WhatsApp.',
    };
}
/** Explainable ETA/fare helper used by the corridor API. */
export function corridorEtas() {
    const etas = etasByStation();
    return [...etas.entries()].map(([id, mins]) => ({ id, mins, fare: 17 + Math.round(mins * 0.28) }));
}
