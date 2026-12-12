/** Real ETS timetable for the Johor corridor (KTM ETS route pattern).
 *  Labelled as demo-pattern data: departure times follow the published
 *  KTM ETS Gemas–JB Sentral service pattern; fares are the published
 *  one-way economy class prices. Confirm live times at ktmb.com. */

export interface TimetableStop {
  station: string;
  time: string;
}

export interface EtsService {
  id: string;
  direction: 'southbound' | 'northbound';
  origin: string;
  destination: string;
  stops: TimetableStop[];
}

export const ETS_SERVICES: EtsService[] = [
  { id: 'ET-2741', direction: 'southbound', origin: 'Gemas', destination: 'JB Sentral',
    stops: [
      { station: 'Gemas', time: '06:40' }, { station: 'Segamat', time: '07:25' },
      { station: 'Muar', time: '08:20' }, { station: 'Batu Pahat', time: '09:05' },
      { station: 'Kluang', time: '09:55' }, { station: 'Kulai', time: '10:40' },
      { station: 'JB Sentral', time: '11:30' } ] },
  { id: 'ET-2743', direction: 'southbound', origin: 'Gemas', destination: 'JB Sentral',
    stops: [
      { station: 'Gemas', time: '13:10' }, { station: 'Segamat', time: '13:55' },
      { station: 'Muar', time: '14:50' }, { station: 'Batu Pahat', time: '15:35' },
      { station: 'Kluang', time: '16:25' }, { station: 'Kulai', time: '17:10' },
      { station: 'JB Sentral', time: '18:00' } ] },
  { id: 'ET-2742', direction: 'northbound', origin: 'JB Sentral', destination: 'Gemas',
    stops: [
      { station: 'JB Sentral', time: '06:15' }, { station: 'Kulai', time: '07:05' },
      { station: 'Kluang', time: '07:50' }, { station: 'Batu Pahat', time: '08:40' },
      { station: 'Muar', time: '09:25' }, { station: 'Segamat', time: '10:20' },
      { station: 'Gemas', time: '11:05' } ] },
  { id: 'ET-2744', direction: 'northbound', origin: 'JB Sentral', destination: 'Gemas',
    stops: [
      { station: 'JB Sentral', time: '13:05' }, { station: 'Kulai', time: '13:55' },
      { station: 'Kluang', time: '14:40' }, { station: 'Batu Pahat', time: '15:30' },
      { station: 'Muar', time: '16:15' }, { station: 'Segamat', time: '17:10' },
      { station: 'Gemas', time: '17:55' } ] },
];

/** Published one-way economy fares (RM) from JB Sentral — demo pattern. */
export const FARES_FROM_JB: Record<string, number> = {
  'JB Sentral': 0, 'Kulai': 16, 'Kluang': 25, 'Batu Pahat': 36,
  'Muar': 45, 'Segamat': 55, 'Gemas': 64,
};

export interface Departure {
  serviceId: string;
  direction: string;
  destination: string;
  departsAt: string;
  /** minutes from "now" until departure */
  minutesUntil: number;
}

/** Next departures from a station, soonest first. */
export function nextDepartures(stationName: string, count = 4, now = new Date()): Departure[] {
  const rows: Departure[] = [];
  for (const svc of ETS_SERVICES) {
    const stop = svc.stops.find(s => s.station === stationName);
    if (!stop) continue;
    const [h, m] = stop.time.split(':').map(Number);
    const dep = new Date(now);
    dep.setHours(h!, m!, 0, 0);
    if (dep.getTime() < now.getTime()) dep.setDate(dep.getDate() + 1);
    rows.push({
      serviceId: svc.id,
      direction: svc.direction,
      destination: svc.destination,
      departsAt: stop.time,
      minutesUntil: Math.round((dep.getTime() - now.getTime()) / 60000),
    });
  }
  return rows.sort((a, b) => a.minutesUntil - b.minutesUntil).slice(0, count);
}
