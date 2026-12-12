/** Session state — token-backed auth against the REST API. */

import { api, getToken, setToken, clearToken, type SessionUser } from '../lib/api.js';

type Listener = (user: SessionUser | null) => void;
const listeners = new Set<Listener>();
let user: SessionUser | null = null;

export function getUser(): SessionUser | null { return user; }
export function subscribe(fn: Listener): void { listeners.add(fn); }
function emit(): void { listeners.forEach(fn => fn(user)); }

export async function initSession(): Promise<SessionUser | null> {
  if (!getToken()) { user = null; emit(); return null; }
  try {
    user = (await api.me()).user;
  } catch {
    clearToken(); user = null;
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

export async function logout(): Promise<void> {
  try { await api.logout(); } catch { /* token invalid */ }
  clearToken();
  user = null;
  emit();
}

export function hasRole(...roles: string[]): boolean {
  return !!user && roles.includes(user.role);
}
