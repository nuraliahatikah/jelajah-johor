import { JDB } from '../db.js';
import { t } from './state.js';
const listeners = new Set();
let session = null;
export function getSession() { return session; }
export function isLoggedIn() { return session !== null; }
export function hasRole(role) { return session?.role === role; }
export function subscribeAuth(fn) { listeners.add(fn); }
function emit() { listeners.forEach(fn => fn(session)); }
export function login(email, password) {
    const em = email.trim().toLowerCase();
    if (!em || !password)
        return { ok: false, error: t('errFill', 'Please fill in all fields.') };
    const user = JDB.getUser(em);
    if (!user || user.password !== password) {
        return { ok: false, error: t('errCred', 'Wrong email or password.') };
    }
    session = { role: user.role, email: user.email };
    setLoginButton(true);
    emit();
    return { ok: true };
}
export function loginAs(user) {
    session = { role: user.role, email: user.email };
    setLoginButton(true);
    emit();
}
export function logout() {
    session = null;
    setLoginButton(false);
    emit();
}
function setLoginButton(loggedIn) {
    const btn = document.getElementById('userBtn');
    if (btn)
        btn.textContent = loggedIn ? t('navLogout', 'Logout') : t('navLogin', 'Login');
}
/** Gate a role-protected view; returns true when access is allowed. */
export function requireRole(role) {
    if (hasRole(role))
        return true;
    const err = document.getElementById('authErr');
    if (err) {
        err.textContent = 'Please login to access this dashboard.';
        err.style.display = 'block';
    }
    return false;
}
