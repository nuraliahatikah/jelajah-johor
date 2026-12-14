// Harness: run the DEPLOYED renderSsmQueue with real prod API + DOM shim to catch the throw.
const BASE = 'https://jelajah-johor-three.vercel.app';
const elements = {};
globalThis.document = {
  getElementById: (id) => elements[id] ||= { id, innerHTML: '', textContent: '', value: '', addEventListener(){}, querySelectorAll: () => [], querySelector: () => null, classList: { toggle(){}, add(){}, remove(){}, contains(){ return false; } }, appendChild(){}, dataset: {}, style: {}, closest: () => null },
  querySelectorAll: () => [],
  addEventListener(){},
  body: { appendChild(){}, classList: { toggle(){}, remove(){}, contains(){ return false; } } },
  createElement: () => ({ setAttribute(){}, style: {}, classList: { add(){}, remove(){}, contains(){ return false; } }, appendChild(){}, remove(){}, textContent: '', dataset: {} }),
};
globalThis.window = { addEventListener(){}, location: { hash: '' }, statusBadge: (s) => `<span class="badge">${s}</span>` };
globalThis.localStorage = { getItem: (k) => (k === 'jj_token' ? 'tok' : null), setItem(){}, removeItem(){} };
globalThis.__realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  const u = String(url).startsWith('http') ? url : BASE + url;
  const res = await globalThis.__realFetch(u, opts);
  return { ok: res.ok, status: res.status, json: async () => await res.json(), text: async () => await res.text() };
};
globalThis.confirm = () => true;
globalThis.prompt = () => 'test';

const { renderSsmQueue } = await import('./ui/ssm.js');
// login first to get a real token into localStorage flow
const loginRes = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'gov@demo.johor', password: 'demo123' }) });
const loginJson = await loginRes.json();
globalThis.localStorage.getItem = (k) => (k === 'jj_token' ? loginJson.token : null);
try {
  await renderSsmQueue('govSsm');
  console.log('RENDER OK — chars:', elements['govSsm'].innerHTML.length);
  console.log('sample:', elements['govSsm'].innerHTML.slice(0, 200));
} catch (e) {
  console.log('THROWN:', String(e).slice(0, 400));
  console.log('stack:', e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : '');
}
