/** Client-side wrapper for the explorer API call. */

import { api } from './api.js';

export interface ExplorerQuery {
  location: string;
  stationId: string;
  duration: string;
  budget: number | null;
  pax: number;
  interests: string[];
  walkableOnly: boolean;
}

export interface ScoredStop {
  operator: {
    id: string; name: string; category: string; location: string;
    description: string; priceMin: number; priceMax: number;
    distanceKm: number | null; rating: number | null;
  };
  reasons: string[];
  estMinutes: number;
}

export interface ExplorerResult {
  stops: ScoredStop[];
  totalMinutes: number;
  totalSpend: number;
  withinBudget: boolean;
  note: string;
}

export function runExplorer(q: ExplorerQuery): Promise<ExplorerResult> {
  return api.explorer(q);
}
