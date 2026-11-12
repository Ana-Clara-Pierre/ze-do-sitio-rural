/* Único lugar que registra o service worker. Nunca registra na prévia do editor nem em desenvolvimento. */
const PROJECT_ID = "0589e904-8e6e-412c-b00c-9f14503ba707";
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

function recusado(): boolean {
  if (!import.meta.env.PROD) return true;
  try { if (window.self !== window.top) return true; } catch { return true; }
  const h = window.location.hostname.toLowerCase();
  const label = h.split(".")[0];
  if (LOVABLE_HOSTS.some((d) => h.endsWith(d)) && PREVIEW_LABEL.test(label)) return true;
  if (LOVABLE_HOSTS.some((d) => h === "project--" + PROJECT_ID + "-dev" + d)) return true;
  if (h === "lovableproject.com" || h.endsWith(".lovableproject.com")) return true;
  if (h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com")) return true;
  if (h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function desregistrar() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === "/sw.js")).map((r) => r.unregister()));
  } catch { /* */ }
}

export async function registrarApp() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (recusado()) { await desregistrar(); return; }
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    // Guarda a página inicial para abrir sem internet já depois da primeira visita.
    const c = await caches.open("paginas");
    await c.add(new Request("/", { credentials: "same-origin" }));
  } catch { /* segue sem modo offline */ }
}
