
// Minimal DOM shim
const elements = {};
global.document = {
  getElementById: (id) => elements[id] ||= { id, innerHTML: "", textContent: "", addEventListener(){}, querySelectorAll: ()=>[], querySelector: ()=>null, classList: {toggle(){},add(){},remove(){},contains(){return false}}, appendChild(){}, dataset: {}, style: {} },
  querySelectorAll: () => [],
  addEventListener(){},
  body: { appendChild(){}, classList: {toggle(){},remove(){},contains(){return false}} },
  createElement: () => ({ setAttribute(){}, style: {}, classList: {add(){},remove(){}} , appendChild(){}, remove(){}, textContent: "" }),
};
global.window = { addEventListener(){}, location: { hash: "" } };
global.localStorage = { getItem: () => "faketoken", setItem(){}, removeItem(){} };
global.fetch = async (url, opts) => {
  // proxy to the real API
  const path = url.replace("https://jelajah-johor-three.vercel.app", "");
  const res = await fetch("https://jelajah-johor-three.vercel.app" + (url.startsWith("/api") ? url : url), opts);
  return { ok: res.ok, status: res.status, json: async () => await res.json() };
};
const mod = await import("../public/js/ui/ssm.js");
try {
  await mod.renderSsmQueue("govSsm");
  console.log("RENDER OK — content:", elements["govSsm"].innerHTML.length, "chars");
  console.log("first 300:", elements["govSsm"].innerHTML.slice(0,300));
} catch (e) {
  console.log("THROWN:", e && e.message, "|", String(e).slice(0,300));
}
