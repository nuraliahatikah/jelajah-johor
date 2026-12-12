/** Client-side wrapper for the explorer API call. */
import { api } from './api.js';
export function runExplorer(q) {
    return api.explorer(q);
}
