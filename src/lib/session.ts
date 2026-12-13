/** Session state — token-backed auth against the REST API. */

import { api, getToken, setToken, clearToken, type SessionUser } from '../lib/api.js';

type Listener = (user: SessionUser | null) => void;
const listeners = new Set<Listener>();
let user: SessionUser | null = null;

export function getUser(): SessionUser | null { return user; }
export function subscribe(fn: Listener): void { listeners.add(fn); }
function emit(): void { listeners.forEach(fn => fn(user)); }

/** Restore state: validates the stored token against the server.
 *  Only a genuine 401 (invalid/expired) clears it — network errors keep the
 *  token so a transient outage never logs the user out. */
export async function initSession(): Promise<SessionUser | null> {
  if (!getToken()) { user = null; emit(); return null; }
  try {
    user = (await api.me()).user;
  } catch (e: any) {
    if (e?.status === 401) { clearToken(); user = null; }
    else { emit(); throw e; } // offline/5xx: keep token, caller decides
  }
  emit();
  return user;
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const res = await api.login(email, password);
  setToken(res.token);
  user = res.user;
  emit();
  return res.user;
}

export async function register(email: string, name: string, password: string, role: string): Promise<SessionUser> {
  const res = await api.register(email, name, password, role);
  setToken(res.token);
  user = res.user;
  emit();
  return res.user;
}

/** Server invalidates the token (revocation set) and local state is cleared. */
export async function logout(): Promise<void> {
  try { await api.logout(); } catch { /* token already invalid or offline — local clear still happens */ }
  clearToken();
  user = null;
  emit();
}

export function hasRole(...roles: string[]): boolean {
  return !!user && roles.includes(user.role);
}
