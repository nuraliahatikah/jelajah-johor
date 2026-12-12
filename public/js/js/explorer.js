/** Smart Free-Time Explorer — the platform's signature innovation.
 *  Structured inputs + scenario shortcuts → explainable itinerary.
 *  All durations/spend are labelled estimates; no fabricated live data. */
import { JDB } from '../db.js';
import { fmtDuration } from '../engine.js';
const DURATION_MINUTES = {
    '2 hours': 120, '3 hours': 180, '4 hours': 240,
    '5 hours': 300, '6 hours': 360, 'Full day': 480,
};
const SCENARIOS = [
    { id: 'medical', icon: '🩺', label: 'Medical Visitor', text: 'Accompanying a family member at a hospital in Johor Bahru — 4 free hours, RM60, local food & culture.',
        apply: { stationId: 'JBW', duration: '4 hours', budget: 60, interests: ['Food', 'Culture'] } },
    { id: 'business', icon: '💼', label: 'Business Traveller', text: 'Meeting in Kluang done — 3 hours afterwards, local food and interesting places.',
        apply: { stationId: 'KLG', duration: '3 hours', budget: null, interests: ['Food', 'Culture'] } },
    { id: 'transit', icon: '🚆', label: 'ETS Traveller', text: 'Arriving at an ETS station with 5 hours before the next train — what is nearby?',
        apply: { stationId: 'KLG', duration: '5 hours', budget: null, interests: ['Food', 'Nature'] } },
    { id: 'leisure', icon: '🌤️', label: 'Leisure Traveller', text: 'A free day in Johor — nature, food and hidden gems.',
        apply: { stationId: 'KUI', duration: 'Full day', budget: null, interests: ['Nature', 'Food'] } },
    { id: 'education', icon: '🎓', label: 'Educational Visitor', text: 'Exploring heritage and educational attractions with family.',
        apply: { stationId: 'SGM', duration: 'Full day', budget: null, interests: ['Culture', 'Family'] } },
];
/** Suggested activity duration per operator (clearly an estimate). */
function estimateDuration(category) {
    return { Food: 60, Nature: 120, Culture: 90, Family: 90 }[category] ?? 75;
}
/** Score operators for the query; produce explainable reasons. */
export function runExplorer(q) {
    const budgetMins = DURATION_MINUTES[q.duration] ?? 240;
    const stations = JDB.getStations();
    const anchor = stations.find(s => s.id === q.stationId);
    const etas = anchor
        ? (() => {
            // ETS minutes from JB Sentral per station (northbound pattern)
            const services = JDB.getServices();
            const svc = services.find(s => s.direction === 'northbound') ?? services[0];
            const first = svc.stops[0];
            const base = new Date();
            base.setHours(...first.time.split(':').map(Number));
            return svc.stops.map(stop => {
                const st = stations.find(x => x.name === stop.station);
                const [h, m] = stop.time.split(':').map(Number);
                return { id: st?.id ?? '', mins: (h * 60 + m) - (base.getHours() * 60 + base.getMinutes()) };
            });
        })()
        : [];
    const live = JDB.getOperators({ status: 'live' });
    const scored = live.map(op => {
        const eta = etas.find(e => e.id === op.station_id);
        const reasons = [];
        let score = 0;
        // interest match (strongest signal)
        if (q.interests.includes(op.category)) {
            score += 50;
            reasons.push(`matches your interest in ${op.category.toLowerCase()} experiences`);
        }
        // proximity to anchor station
        if (op.station_id === q.stationId) {
            score += 40;
            const km = op.distance_km;
            reasons.push(km != null && km <= 3
                ? `within short distance of your location (${km} km)`
                : 'in the same district as your anchor station');
        }
        else if (anchor && op.station_id !== anchor.id) {
            score += 10;
        }
        // budget fit
        const price = op.price_min ?? 20;
        if (q.budget != null) {
            if (price <= q.budget) {
                score += 25;
                reasons.push(`fits your RM ${q.budget} budget`);
            }
            else
                score -= 20;
        }
        // gentle duration logic
        const dur = estimateDuration(op.category);
        if (dur <= budgetMins - 45) {
            score += 15;
            reasons.push(`activity length (~${dur} min) fits your ${q.duration} of free time`);
        }
        // transport preference
        if (q.transport === 'walk' && (op.distance_km != null && op.distance_km <= 1.5)) {
            score += 20;
            reasons.push('walkable from the station');
        }
        // verified + loved
        if (op.rating && op.rating >= 4.8) {
            score += 10;
            reasons.push(`highly rated by visitors (${op.rating}★)`);
        }
        if (op.ssm_verified)
            reasons.push('SSM-registered business');
        return {
            opId: op.id, name: op.name, category: op.category,
            location: op.location || op.district, desc: op.description,
            price, priceDisplay: op.price_display, distanceKm: op.distance_km,
            etaMins: eta?.mins ?? null,
            durationMins: dur, reasons: reasons.length ? reasons : ['a verified local experience on the corridor'],
            rating: op.rating, score,
        };
    });
    // plan: sort by score, take stops that fit the window (travel buffer 45 min)
    scored.sort((a, b) => b.score - a.score);
    const usable = budgetMins - 45;
    const stops = [];
    let used = 0, spend = 0;
    for (const s of scored) {
        if (stops.length >= 3)
            break;
        if (used + s.durationMins > usable)
            continue;
        if (q.budget != null && spend + s.price > q.budget)
            continue;
        stops.push(s);
        used += s.durationMins;
        spend += s.price;
    }
    if (!stops.length && scored.length)
        stops.push(scored[0]); // always show something
    return {
        stops: stops.map(({ score: _s, ...rest }) => rest),
        totalTimeMins: stops.reduce((sum, s) => sum + s.durationMins, 0),
        totalSpend: spend,
        withinBudget: q.budget == null || spend <= q.budget,
        note: 'Durations, travel times and spending are estimates for planning. Operating hours and booking availability are not live — confirm with the operator via WhatsApp.',
    };
}
export { SCENARIOS, DURATION_MINUTES };
export function fmtEta(mins) { return fmtDuration(mins); }
