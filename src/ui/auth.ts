import type { Session, Role } from '../types.js';
import { JDB } from '../db.js';
import { t } from './state.js';

type AuthListener = (session: Session | null) => void;
const listeners = new Set<AuthListener>();

let session: Session | null = null;

export function getSession(): Session | null { return session; }
export function isLoggedIn(): boolean { return session !== null; }
export function hasRole(role: Role): boolean { return session?.role === role; }

export function subscribeAuth(fn: AuthListener): void { listeners.add(fn); }
function emit(): void { listeners.forEach(fn => fn(session)); }

export function login(email: string, password: string): { ok: boolean; error?: string } {
  const em = email.trim().toLowerCase();
  if (!em || !password) return { ok: false, error: t('errFill', 'Please fill in all fields.') };
  const user = JDB.getUser(em);
  if (!user || user.password !== password) {
    return { ok: false, error: t('errCred', 'Wrong email or password.') };
  }
  session = { role: user.role, email: user.email };
  setLoginButton(true);
  emit();
  return { ok: true };
}

export function loginAs(user: { role: Role; email: string }): void {
  session = { role: user.role, email: user.email };
  setLoginButton(true);
  emit();
}

export function logout(): void {
  session = null;
  setLoginButton(false);
  emit();
}

function setLoginButton(loggedIn: boolean): void {
  const btn = document.getElementById('userBtn');
  if (btn) btn.textContent = loggedIn ? t('navLogout', 'Logout') : t('navLogin', 'Login');
}

/** Gate a role-protected view; returns true when access is allowed. */
export function requireRole(role: Role): boolean {
  if (hasRole(role)) return true;
  const err = document.getElementById('authErr');
  if (err) {
    err.textContent = 'Please login to access this dashboard.';
    err.style.display = 'block';
  }
  return false;
}
