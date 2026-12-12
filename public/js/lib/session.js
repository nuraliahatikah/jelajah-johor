/** Session state — token-backed auth against the REST API. */
import { api, getToken, setToken, clearToken } from '../lib/api.js';
const listeners = new Set();
let user = null;
export function getUser() { return user; }
export function subscribe(fn) { listeners.add(fn); }
function emit() { listeners.forEach(fn => fn(user)); }
export async function initSession() {
    if (!getToken()) {
        user = null;
        emit();
        return null;
    }
    try {
        user = (await api.me()).user;
    }
    catch {
        clearToken();
        user = null;
    }
    emit();
    return user;
}
export async function login(email, password) {
    const res = await api.login(email, password);
    setToken(res.token);
    user = res.user;
    emit();
    return res.user;
}
export async function register(email, name, password, role) {
    const res = await api.register(email, name, password, role);
    setToken(res.token);
    user = res.user;
    emit();
    return res.user;
}
export async function logout() {
    try {
        await api.logout();
    }
    catch { /* token invalid */ }
    clearToken();
    user = null;
    emit();
}
export function hasRole(...roles) {
    return !!user && roles.includes(user.role);
}
