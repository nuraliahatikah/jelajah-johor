import type { Category, Station, EtsService, TripQuery } from './types.js';
import { JDB } from './db.js';

const INTEREST_KEYWORDS: ReadonlyArray<readonly [string[], Category]> = [
  [['food', 'eat', 'durian', 'coffee', 'kuih'], 'Food'],
  [['nature', 'waterfall', 'farm', 'park', 'river'], 'Nature'],
  [['heritage', 'culture', 'batik', 'walk', 'museum'], 'Culture'],
  [['family', 'kid', 'firefl'], 'Family'],
];

const BUDGET_RE = /rm\s*(\d+)/i;
const HOURS_RE = /(\d+(?:\.\d+)?)\s*(hour|hr|h\b)/i;
const DAYS_RE = /(\d+)\s*day/i;
const HALF_DAY_RE = /half\s*day/i;

/** Parse a free-text trip request into a structured query (vibe-coding the concierge). */
export function parseTripQuery(raw: string): TripQuery | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;

  let hours = 5;
  let hoursLabel = '5 hours';
  const dayM = t.match(DAYS_RE);
  const hourM = t.match(HOURS_RE);
  if (HALF_DAY_RE.test(t)) { hours = 5; hoursLabel = 'half day'; }
  else if (dayM) {
    const d = parseInt(dayM[1]!, 10);
    hours = d * 10;
    hoursLabel = `${d} day${d > 1 ? 's' : ''}`;
  } else if (hourM) {
    hours = parseFloat(hourM[1]!);
    hoursLabel = `${hours} hours`;
  }

  const stations = JDB.getStations();
  const station: Station =
    stations.find(s => t.includes(s.name.toLowerCase().split(' ')[0]!)) ??
    stations.find(s => s.id === 'KLG')!;

  const interests: Category[] = [];
  for (const [keys, cat] of INTEREST_KEYWORDS) {
    if (keys.some(k => t.includes(k)) && !interests.includes(cat)) interests.push(cat);
  }
  if (!interests.length) interests.push('Food', 'Nature');

  const budgetM = t.match(BUDGET_RE);
  const budget = budgetM ? parseInt(budgetM[1]!, 10) : null;

  return { raw: raw.trim(), hours, hoursLabel, station, interests, budget };
}

/** Match live operators to a parsed trip, sorted by relevance to the station. */
export function matchOperators(q: TripQuery) {
  return JDB.getOperators({ status: 'live' })
    .filter(o => q.interests.includes(o.category) || o.station_id === q.station.id)
    .sort((a, b) => rank(a) - rank(b));

  function rank(o: { station_id: string; distance_km: number | null }): number {
    return o.station_id === q.station.id ? (o.distance_km ?? 50) : 99;
  }
}

export interface ScheduledStop {
  op: { id: string; name: string; category: string; price_display: string; description: string };
  time: string;
  rm: number;
}

/** Build a time-scheduled plan from stops (dwell-time engine core). */
export function scheduleStops(
  ops: Array<{ id: string; name: string; category: string; price_display: string; description: string; price_min: number | null }>,
  opts: { interests: string[]; startHour?: number; startMin?: number; gapMinutes?: number },
): ScheduledStop[] {
  const start = (opts.startHour ?? 9) * 60 + (opts.startMin ?? 10);
  const gap = opts.gapMinutes ?? 95;
  const sorted = [...ops].sort((a, b) =>
    (opts.interests.includes(a.category) ? 0 : 1) - (opts.interests.includes(b.category) ? 0 : 1));
  return sorted.map((o, i) => {
    const t = start + i * gap;
    const hh = String(Math.floor(t / 60)).padStart(2, '0');
    const mm = String(t % 60).padStart(2, '0');
    return { op: o, time: `${hh}:${mm}`, rm: o.price_min ?? 20 };
  });
}

/** Next N departures from a station, soonest first. */
export function nextDepartures(stationId: string, count = 3): Array<{ svc: string; dest: string; time: string; mins: number }> {
  const station = JDB.getStations().find(s => s.id === stationId);
  if (!station) return [];
  const now = new Date();
  const rows: Array<{ svc: string; dest: string; time: string; mins: number }> = [];
  for (const svc of JDB.getServices()) {
    const stop = svc.stops.find(x => x.station === station.name);
    if (!stop) continue;
    const [h, m] = stop.time.split(':').map(Number);
    const dep = new Date(now);
    dep.setHours(h!, m!, 0, 0);
    if (dep < now) dep.setDate(dep.getDate() + 1);
    rows.push({ svc: svc.id, dest: svc.destination, time: stop.time, mins: Math.round((dep.getTime() - now.getTime()) / 60000) });
  }
  return rows.sort((a, b) => a.mins - b.mins).slice(0, count);
}

/** Cumulative travel time (min) from JB Sentral + indicative fare per station. */
export function railEtas(): Array<{ id: string; time: string; mins: number; fare: number }> {
  const services = JDB.getServices();
  const svc = services.find(s => s.direction === 'northbound') ?? services[0]!;
  const first = svc.stops[0]!;
  const base = new Date();
  base.setHours(...first.time.split(':').map(Number) as [number, number, number, number]);
  return svc.stops.map(stop => {
    const st = JDB.getStations().find(s => s.name === stop.station);
    const [h, m] = stop.time.split(':').map(Number);
    const mins = (h! * 60 + m!) - (base.getHours() * 60 + base.getMinutes());
    return { id: st?.id ?? '', time: stop.time, mins, fare: 17 + Math.round(mins * 0.28) };
  });
}

export function fmtDuration(mins: number): string {
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60 ? (mins % 60) + 'm' : ''}`.trim();
}
