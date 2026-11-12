/* Estado e ações do app (porta fiel de meu-sisteminha.html). As telas leem S e ui; as ações estão em F. */
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { A, CH, CROPS, M, MOD_KEYS, act, cropOf, FIN } from "./catalog";
import { parse, type Parsed } from "./parse";
import { rules } from "./rules";
import { money } from "./rules";
import { DAY, fresh, now, uid, type Ev, type State } from "./state";
import * as sync from "./sync";
import { createDictation, hasMicrophone, initVoices, speak } from "./voice";

export const KEY = "meu-sisteminha-v1";
function load(): State | null { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch { /* */ } return null; }
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } }

export let S: State = fresh();
export type Sheet =
  | { type: "qty" } | { type: "crop"; m: string; k: string } | { type: "choice"; m: string; k: string }
  | { type: "fin"; tp: "in" | "out" } | { type: "money" } | { type: "destino" } | { type: "dprod"; k: string };
export type ZLog = { who: "eu" | "ze"; t: string; im?: string | null };
export const ui = {
  ready: false, s: "home", p: null as string | null, stack: [] as [string, string | null][], per: 7, zlog: [] as ZLog[], heard: "", partial: "", lis: false,
  pend: null as null | { acts: any[]; fin: any[]; text: string }, ctx: null as string | null, wipe: false, tecTab: "ind", say: "",
  sheet: null as Sheet | null, bolha: null as string | null, bolhaN: 0, festaN: 0, festaOn: false, busy: false, mic: false,
  login: null as null | "email" | "senha" | "link" | "confirme", loginMsg: "",
  pedidos: [] as sync.Pedido[],
  tec: { isTec: null as boolean | null, sitios: [] as sync.SitioTec[], sel: null as string | null, S: null as State | null, loading: false, msg: "" },
  dk: null as string | null,
};
export let ME: null | { id: string; name: string; avatarUrl: string; email: string } = null;
export let capsReady = false;
export type SyncSt = "local" | "pend" | "ok" | "err" | "off";
export let syncSt: SyncSt = "local";
export const SYNC: Record<SyncSt, string> = {
  local: "📱 Guardado só neste aparelho",
  pend: "⏳ Salvando na sua conta…",
  ok: "☁️ ✔ Salvo na sua conta",
  off: "📱 Sem internet. Guardado só neste aparelho; vai para a conta quando a internet voltar.",
  err: "✖ Não consegui salvar na conta agora. Está guardado no aparelho e tento de novo no próximo registro.",
};
export const isConta = () => !!(S && S.user && S.user.tp === "conta");

/* ---------- desenhar ---------- */
let version = 0; const listeners = new Set<() => void>();
export function render() { version++; listeners.forEach((l) => l()); }
export const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export const getVersion = () => version;
export const R = () => rules(S);

/* ---------- guardar ---------- */
let snap: sync.Snap | null = null;
let cloudT: ReturnType<typeof setTimeout> | null = null, cloudDirty = false, chain: Promise<unknown> = Promise.resolve();
const online = () => typeof navigator === "undefined" || navigator.onLine !== false;
function exclusive<T>(fn: () => Promise<T>): Promise<T> { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; }
function save() { S.ts = Date.now(); saveLocal(); cloudSave(); }
function cloudSave() {
  if (!isConta()) return;
  cloudDirty = true; syncSt = online() ? "pend" : "off";
  if (cloudT) clearTimeout(cloudT); cloudT = setTimeout(() => { void flush(); }, 1500);
}
function curSnap(): sync.Snap | null {
  if (!isConta()) return null;
  const id = (S.user as any).id;
  if (!snap || snap.uid !== id) snap = sync.loadSnap(id);
  return snap;
}
export function flush(): Promise<void> {
  return exclusive(async () => {
    const sn = curSnap(); if (!sn) return;
    if (!online()) { syncSt = "off"; render(); return; }
    cloudDirty = false;
    try { snap = await sync.pushChanges(S, sn); syncSt = sync.hasPending(S, snap) ? "pend" : "ok"; }
    catch { syncSt = "err"; }
    render();
    if (cloudDirty) { cloudDirty = false; void flush(); }
  });
}
export function pull(): Promise<void> {
  return exclusive(async () => {
    const sn = curSnap(); if (!sn || !online() || !ME || ME.id !== sn.uid) return;
    try {
      const Rm = await sync.pullRemote(sn.uid);
      const merged = sync.mergeRemote(S, Rm, sn);
      S = merged.S; snap = merged.snap; sync.saveSnap(snap); saveLocal();
      ui.pedidos = await sync.pedidosDoAgricultor(sn.uid).catch(() => ui.pedidos);
      syncSt = sync.hasPending(S, snap) ? "pend" : "ok";
    } catch { syncSt = "err"; }
    render();
    if (syncSt === "pend") void flush();
  });
}

/* ---------- conta ---------- */
function setME(u: any) {
  ME = u ? { id: u.id, email: u.email || "", name: u.user_metadata?.full_name || u.user_metadata?.name || "", avatarUrl: u.user_metadata?.avatar_url || u.user_metadata?.picture || "" } : null;
}
let connecting = false;
async function conectarConta() {
  if (connecting || !ME) return; connecting = true;
  ui.busy = true; render(); let msg: string;
  const id = ME.id;
  try {
    const Rm = await sync.pullRemote(id);
    if (sync.remoteHasData(Rm)) {
      const base = fresh(); base.user = { tp: "conta", id };
      const merged = sync.mergeRemote(base, Rm, sync.emptySnap(id));
      S = merged.S; S.user = { tp: "conta", id }; S.ts = Number(Rm.perfil?.atualizado_em) || Date.now();
      snap = merged.snap; sync.saveSnap(snap); saveLocal(); syncSt = "ok";
      msg = "Bem-vindo de volta! Seus registros foram carregados.";
    } else {
      S.user = { tp: "conta", id }; snap = sync.emptySnap(id);
      sync.saveSnap(snap); save(); msg = "Conta conectada. Seus registros vão ficar salvos.";
    }
    ui.pedidos = await sync.pedidosDoAgricultor(id).catch(() => []);
  } catch {
    connecting = false; ui.busy = false; render(); say("Não consegui abrir seus registros agora. Tente de novo."); return;
  }
  connecting = false; ui.busy = false; ui.login = null; ui.stack = []; ui.s = "home"; render(); say(msg);
}
let started = false;
export async function start() {
  if (started) return; started = true;
  const st = load(); S = st && st.v === 1 ? st : fresh(); if (!st || st.v !== 1) saveLocal();
  if (S.mods.includes("peixes") && ui.s === "mod" && !ui.p) ui.s = "home";
  initVoices();
  ui.ready = true; render();
  hasMicrophone().then((ok) => { ui.mic = ok; render(); });
  window.addEventListener("online", () => { if (isConta()) { void pull(); } render(); });
  window.addEventListener("offline", () => { if (isConta()) syncSt = "off"; render(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && isConta()) void pull(); });
  setInterval(() => { if (isConta() && document.visibilityState === "visible") void pull(); }, 120000);
  supabase.auth.onAuthStateChange((event, session) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
    setME(session?.user);
    if (event === "SIGNED_IN" && !S.user && ME) void conectarConta();
    render();
  });
  try { const { data } = await supabase.auth.getSession(); setME(data.session?.user); } catch { /* sem internet */ }
  capsReady = true;
  if (!S.user && ME) { void conectarConta(); return; }
  if (isConta()) {
    const id = (S.user as any).id;
    if (ME && ME.id !== id) { S = fresh(); saveLocal(); snap = null; sync.saveSnap(null); }
    else if (ME) { syncSt = online() ? "pend" : "off"; void pull(); }
    else syncSt = online() ? "err" : "off";
  }
  render();
}

/* ---------- festa, som e fala ---------- */
let festaT: ReturnType<typeof setTimeout> | null = null;
function festa() { ui.festaN++; ui.festaOn = true; if (festaT) clearTimeout(festaT); festaT = setTimeout(() => { ui.festaOn = false; render(); }, 950); beep(); }
let AC: AudioContext | null = null;
function beep(bad?: boolean) {
  if (S && S.mute) return;
  try {
    AC = AC || new ((window as any).AudioContext || (window as any).webkitAudioContext)();
    const ac = AC!; const t = ac.currentTime;
    (bad ? [330, 220] : [660, 880]).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.15, t + i * 0.13); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.13 + 0.2); o.start(t + i * 0.13); o.stop(t + i * 0.13 + 0.22); });
  } catch { /* */ }
}
let bt: ReturnType<typeof setTimeout> | null = null;
export function say(txt: string) {
  ui.bolha = txt; ui.bolhaN++; if (bt) clearTimeout(bt); bt = setTimeout(() => { ui.bolha = null; render(); }, Math.min(12000, 3500 + txt.length * 60)); render();
  if (S && S.mute) return;
  speak(txt);
}

/* ---------- registro ---------- */
function record(m: string, k: string, o: any = {}) {
  const e: Ev = { id: uid(), t: o.t || now(), m, k, src: o.src || "toque" };
  if (o.q != null) e.q = o.q; if (o.x) e.x = o.x; if (o.c) e.c = o.c; if (o.note) e.note = o.note;
  S.ev.push(e);
  if (k === "plantar" && o.c) S.plant.push({ id: uid(), m, c: o.c, t: e.t, st: o.st || 0 });
  if (m === "compost") { if (k === "iniciar") S.pile = { t: e.t }; if (k === "mover") { S.pile = null; if (S.mods.includes("minhoca")) S.ev.push({ id: uid(), t: e.t + 1, m: "minhoca", k: "recebeu", src: "auto" }); } }
  if (m === "peixes" && k === "povoar") { S.cfg.fishN = o.q; S.cfg.fishT = e.t; }
  if (!o.quiet) { save(); festa(); }
  return e;
}

/* ---------- Zé ---------- */
function zlog(who: "eu" | "ze", t: string, im?: string | null) { ui.zlog.push({ who, t, im }); if (ui.zlog.length > 8) ui.zlog.shift(); }
const DIC = typeof window === "undefined" ? null : createDictation({
  onPartial: (t) => { ui.partial = t; render(); },
  onFinal: (t) => { ui.heard = (ui.heard + " " + t).trim(); ui.partial = ""; render(); },
  onState: (l) => { const was = ui.lis; ui.lis = l; if (was && !l) { const t = ui.heard; ui.heard = ""; ui.partial = ""; if (t) void handle(t); else render(); } else render(); },
  onError: (e) => {
    if (e === "not-allowed" || e === "service-not-allowed" || e === "audio-capture") say("Não consegui ligar o microfone. Use as figuras.");
    else if (e === "network") say("Sem internet não consigo ouvir. Use as figuras e as frases de exemplo.");
  },
});
export async function handle(text: string) {
  text = String(text || "").trim(); if (!text) return;
  if (ui.s !== "ze") { ui.stack.push([ui.s, ui.p]); ui.s = "ze"; }
  zlog("eu", text); const r: Parsed = parse(text, ui.ctx, (m) => S.mods.includes(m));
  const Rr = R();
  if (r.ans) { const a = Rr.answer(r.ans); zlog("ze", a.t, a.im); render(); say(a.t); return; }
  const ok = r.acts.filter((a) => M[a.m] && (act(a.m, a.k) || a.k === "obs")), no = ok.filter((a) => !Rr.has(a.m)), yes = ok.filter((a) => Rr.has(a.m));
  if (yes.length || r.fin.length) {
    ui.pend = { acts: yes, fin: r.fin, text };
    const t = "Entendi. Posso guardar?"; zlog("ze", t, null); render();
    say("Entendi: " + yes.map((a) => Rr.actLabel(a).t).concat(r.fin.map((f) => (f.tp === "in" ? "recebeu " : "gastou ") + money(f.val))).join("; ") + ". Posso guardar?"); return;
  }
  const t = no.length ? "Você não tem " + M[no[0].m].n.toLowerCase() + " cadastrado no sítio." : "Não entendi. Fale de novo ou toque nas figuras.";
  zlog("ze", t, "🤔"); render(); say(t);
}

/* ---------- folhas ---------- */
export let Q: any = null;
export let MV: { tp: "in" | "out"; cat: string; val: number } | null = null;
function sheet(s: Sheet) { ui.sheet = s; render(); }
function closeSheet() { ui.sheet = null; }

/* ---------- técnico ---------- */
const tecS = () => (ui.tec.sel && ui.tec.S ? ui.tec.S : S);
export const tecState = tecS;
async function loadTec() {
  if (!isConta() || !ME) return;
  ui.tec.loading = true; render();
  try {
    ui.tec.isTec = await sync.souTecnico(ME.id);
    if (ui.tec.isTec) ui.tec.sitios = await sync.sitiosDoTecnico(ME.id);
  } catch { ui.tec.msg = "Sem internet. Não consegui ver os sítios agora."; }
  ui.tec.loading = false; render();
}
async function abrirSitio(id: string) {
  ui.tec.sel = id; ui.tec.S = null; ui.tec.loading = true; ui.tec.msg = ""; render();
  try { ui.tec.S = await sync.carregarSitio(id); }
  catch { ui.tec.sel = null; ui.tec.msg = "Não consegui abrir este sítio. O agricultor pode ter tirado a autorização."; }
  ui.tec.loading = false; render();
}

/* ===================== AÇÕES ===================== */
function go(s: string, p?: string) { ui.stack.push([ui.s, ui.p]); ui.s = s; ui.p = p || null; render(); if (s === "tec") void loadTec(); }
const num = (id: string) => parseFloat((document.getElementById(id) as HTMLInputElement | null)?.value ?? "");
const val = (id: string) => ((document.getElementById(id) as HTMLInputElement | null)?.value ?? "").trim();

export const F: Record<string, (...a: string[]) => unknown> = {
  /* entrada */
  async google() {
    ui.loginMsg = ""; render();
    const r: any = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r?.error) { ui.loginMsg = "Não consegui entrar com o Google agora. Tente de novo."; render(); say(ui.loginMsg); return; }
    if (r?.redirected) return;
  },
  email() { ui.login = "email"; ui.loginMsg = ""; render(); say("Escreva o seu e-mail. Depois escolha receber um link ou usar senha."); },
  loginback() { ui.login = ui.login === "senha" ? "email" : null; ui.loginMsg = ""; render(); },
  async link() {
    const email = val("lemail"); if (!/.+@.+\..+/.test(email)) { ui.loginMsg = "Escreva um e-mail válido."; render(); return say(ui.loginMsg); }
    ui.busy = true; render();
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    ui.busy = false;
    if (error) { ui.loginMsg = "Não consegui mandar o link agora. Tente de novo."; render(); return say(ui.loginMsg); }
    ui.login = "link"; ui.loginMsg = email; render(); say("Pronto! Abra o seu e-mail e toque no link para entrar.");
  },
  senha() { const email = val("lemail"); if (!/.+@.+\..+/.test(email)) { ui.loginMsg = "Escreva um e-mail válido."; render(); return say(ui.loginMsg); } ui.loginMsg = email; ui.login = "senha"; render(); },
  async entrar() {
    const email = ui.loginMsg.includes("@") ? ui.loginMsg : val("lemail"), password = val("lsenha");
    if (password.length < 6) { say("A senha precisa ter pelo menos 6 letras ou números."); return; }
    ui.busy = true; render();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    ui.busy = false; render();
    if (error) say(/confirm/i.test(error.message) ? "Falta confirmar a conta. Abra o e-mail e toque no link." : "E-mail ou senha errados. Se ainda não tem conta, toque em criar conta.");
  },
  async criar() {
    const email = ui.loginMsg.includes("@") ? ui.loginMsg : val("lemail"), password = val("lsenha");
    if (password.length < 6) { say("A senha precisa ter pelo menos 6 letras ou números."); return; }
    ui.busy = true; render();
    const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    ui.busy = false;
    if (error) { render(); return say((error as any).code === "weak_password" || /weak|pwned/i.test(error.message) ? "Essa senha é fácil de adivinhar. Escolha outra senha, mais comprida." : "Não consegui criar a conta. Talvez este e-mail já tenha conta: toque em entrar."); }
    if (!data.session) { ui.login = "confirme"; render(); say("Enviamos um e-mail. Toque no link do e-mail para confirmar a conta."); }
    else render();
  },
  login(_tp: string, name: string, av: string) { S.user = { tp: "local", name, av }; save(); ui.stack = []; ui.s = "home"; render(); say("Bem-vindo!"); },
  async sair() {
    if (isConta()) {
      if (snap && sync.hasPending(S, curSnap()!) && !online()) return say("Ainda tem registros que não foram para a conta. Ligue a internet antes de sair.");
      if (cloudT) clearTimeout(cloudT); cloudDirty = true; await flush();
      try { await supabase.auth.signOut(); } catch { /* */ }
      snap = null; sync.saveSnap(null); ME = null;
    }
    S = fresh(); saveLocal(); syncSt = "local"; ui.stack = []; ui.s = "home"; ui.zlog = []; ui.pedidos = []; ui.login = null;
    ui.tec = { isTec: null, sitios: [], sel: null, S: null, loading: false, msg: "" }; render();
  },
  go: (s, p) => go(s, p),
  back() { const x = ui.stack.pop() || ["home", null]; ui.s = x[0]; ui.p = x[1]; if (ui.s !== "tec") { ui.tec.sel = null; ui.tec.S = null; } render(); },
  tab(s) { ui.stack = []; ui.s = s; ui.p = null; if (s === "ze") ui.ctx = null; ui.tec.sel = null; ui.tec.S = null; render(); },
  ouvir() { say(ui.say || ""); }, falar(t) { say(t); },
  close() { closeSheet(); render(); },
  act(m, k) {
    const a = act(m, k); if (!a) return;
    if (a.crop) return sheet({ type: "crop", m, k });
    if (a.ch) return sheet({ type: "choice", m, k });
    if (a.q) { Q = { m, k, a, q: 0, u: a.q.u, title: M[m].e + " " + a.n }; return sheet({ type: "qty" }); }
    record(m, k); render(); after(m, k);
  },
  pick(m, k, x) { closeSheet(); record(m, k, { x }); render(); after(m, k, x); },
  crop(m, k, c) {
    const a = act(m, k)!, cr = cropOf(c)!;
    if (a.q) { Q = { m, k, a, c, q: 0, u: cr.u, title: cr.e + " " + a.n + " " + cr.n.toLowerCase() }; return sheet({ type: "qty" }); }
    closeSheet(); record(m, k, { c }); render(); say("Anotado: plantou " + cr.n.toLowerCase() + ".");
  },
  qadd(v) { const n = +v; Q.q = n === 0 ? 0 : Math.max(0, Q.q + n); render(); },
  qok() {
    if (Q.a.q.req && !Q.q) return say("Toque nos números para dizer quanto.");
    closeSheet(); record(Q.m, Q.k, { q: Q.q || null, c: Q.c, x: Q.x }); render();
    if (Q.x === "vend") say("Anotado. Se recebeu dinheiro, anote em Dinheiro."); else after(Q.m, Q.k);
  },
  qskip() { closeSheet(); record(Q.m, Q.k, { c: Q.c }); render(); after(Q.m, Q.k); },
  task(id) {
    const t = R().tasks().find((x) => x.id === id); if (!t) return; if (t.done) return say("Essa já está feita.");
    const a = act(t.m, t.k)!; if (a.ch || (a.q && a.q.req)) return F.act(t.m, t.k);
    record(t.m, t.k); render(); const p = R().tasks().filter((x) => !x.done).length;
    return say(p ? "Muito bem! " + (p > 1 ? "Faltam " : "Falta ") + p + "." : "Parabéns! Tudo feito hoje!");
  },
  cresceu(id) { const p = S.plant.find((x) => x.id === id); if (!p) return; p.st = Math.min(3, R().stg(p) + 1); save(); festa(); render(); if (p.st === 3) say("Está pronto para colher!"); },
  colherp(id) { const p = S.plant.find((x) => x.id === id); if (p) F.crop(p.m, "colher", p.c); },
  fimplant(id) { S.plant = S.plant.filter((x) => x.id !== id); save(); render(); say("Plantio encerrado."); },
  fix(id) {
    const n = now();
    if (id === "p.bomba") record("peixes", "bomba", { x: "ok" }); else if (id === "a.bomba") record("agua", "bomba", { x: "ok" }); else if (id === "p.sed") record("peixes", "sed"); else if (id === "c.rev") record("compost", "revolver"); else if (id === "c.pronto") record("compost", "mover");
    else if (id === "a.nivel") return F.act("agua", "nivel"); else if (id.slice(0, 2) === "f.") return go("comida"); else { S.ack[id] = n; save(); festa(); }
    render(); return say("Marcado como resolvido.");
  },
  per(n) { ui.per = +n; render(); },
  fin(tp) { sheet({ type: "fin", tp: tp as "in" | "out" }); },
  fcat(tp, cat) { MV = { tp: tp as "in" | "out", cat, val: 0 }; sheet({ type: "money" }); },
  madd(v) { const n = +v; MV!.val = n === 0 ? 0 : MV!.val + n; render(); },
  mok() {
    if (!MV!.val) return say("Toque nas notas para dizer o valor.");
    closeSheet(); S.fin.push({ id: uid(), t: now(), tp: MV!.tp, cat: MV!.cat, val: MV!.val, src: "toque" }); save(); festa(); render();
    say("Anotado: " + (MV!.tp === "in" ? "recebeu " : "gastou ") + money(MV!.val) + ".");
  },
  destino() { const L = R().prod(now() - 30 * DAY, now() + 1); if (!L.length) return say("Ainda não tem produção registrada."); sheet({ type: "destino" }); },
  dprod(k) { ui.dk = k; sheet({ type: "dprod", k }); },
  ddest(x) { const p = R().prod(0, now() + 1).find((y) => y.k === ui.dk)!; Q = { m: "prod", k: "dest", a: { q: { st: [1, 5, 10], req: 1 } }, q: 0, u: p.u, c: ui.dk, title: p.e + " Quanto?", x }; sheet({ type: "qty" }); Q.dest = x; },
  mic() {
    if (!DIC || !ui.mic) return; if (ui.lis) { DIC.stop(); return; }
    ui.heard = ""; ui.partial = "";
    try { DIC.start(); } catch { ui.lis = false; say("Não consegui ligar o microfone. Use as figuras."); render(); }
  },
  contar() { ui.ctx = "peixes"; ui.stack.push([ui.s, ui.p]); ui.s = "ze"; render(); if (DIC && ui.mic) F.mic(); else say("Conte como estão os peixes. Toque numa frase de exemplo."); },
  perg(k) {
    const a = R().answer(k);
    zlog("eu", ({ hoje: "O que preciso fazer hoje?", peixes: "Como estão meus peixes?", horta: "Já molhei a horta?", ovos: "Quantos ovos peguei esta semana?", atencao: "O que está precisando de atenção?", dinheiro: "Como está o dinheiro?" } as Record<string, string>)[k]);
    zlog("ze", a.t, a.im); render(); say(a.t);
  },
  frase(t) { void handle(t); },
  zetxt() { const v = val("zetxt"); if (v) void handle(v); },
  pend(ok) {
    const P = ui.pend; ui.pend = null;
    if (+ok && P) {
      P.acts.forEach((a) => record(a.m, a.k, { q: a.q, x: a.x, c: a.c, note: a.note, src: "voz", quiet: 1 }));
      P.fin.forEach((f) => S.fin.push({ id: uid(), t: now(), tp: f.tp, cat: f.cat, val: f.val, src: "voz" }));
      S.ev.push({ id: uid(), t: now(), m: "voz", k: "relato", note: P.text, src: "voz" }); save(); festa();
      const bad = P.acts.some((a) => (a.k === "obs" && a.x === "at") || a.k === "morte");
      const t = bad ? "Guardei. Isso pode ser sinal de problema. Eu não sei dizer a causa. Procure o técnico." : "Pronto, guardei!";
      zlog("ze", t, bad ? "⚠️" : "✅"); render(); say(t);
    } else { zlog("ze", "Tudo bem, não guardei.", "👌"); render(); }
  },
  modo(e) { S.easy = !!+e; save(); render(); say(S.easy ? "Modo fácil ligado." : "Modo técnico ligado. Aparecem mais números e textos."); },
  tmod(m) { const i = S.mods.indexOf(m); if (i >= 0) S.mods.splice(i, 1); else { S.mods.push(m); S.mods.sort((a, b) => MOD_KEYS.indexOf(a) - MOD_KEYS.indexOf(b)); } save(); render(); },
  mute() { S.mute = !S.mute; save(); render(); if (!S.mute) say("Som ligado."); else { try { window.speechSynthesis.cancel(); } catch { /* */ } } },
  share() { S.share = !S.share; save(); render(); say(S.share ? "O técnico agora pode ver os dados deste sítio." : "O técnico não vê mais os seus dados."); },
  async pedido(id, ok) {
    if (!online()) return say("Sem internet agora. Tente de novo quando tiver internet.");
    try {
      await sync.decidirPedido(id, +ok ? "autorizado" : "recusado");
      const p = ui.pedidos.find((x) => x.id === id); if (p) p.status = +ok ? "autorizado" : "recusado";
      if (+ok && !S.share) { S.share = true; save(); }
      if (+ok) festa(); render();
      say(+ok ? "Pronto. O técnico agora pode ver os dados deste sítio." : "Tudo bem. Esse técnico não vê os seus dados.");
    } catch { say("Não consegui guardar agora. Tente de novo."); }
  },
  wipe(c) {
    if (c === undefined) { ui.wipe = true; return render(); }
    ui.wipe = false;
    if (+c) { const u = S.user; S = fresh(); S.user = u; save(); ui.stack = []; ui.s = "home"; ui.zlog = []; }
    render();
  },
  recok(id) { const r = S.recs.find((x) => x.id === id); if (r) r.ok = true; save(); festa(); render(); },
  tectab(t) { ui.tecTab = t; render(); },
  /* técnico */
  async soutec() {
    if (!ME) return; if (!online()) return say("Sem internet agora. Tente de novo quando tiver internet.");
    try { await sync.ativarTecnico(ME.id); festa(); await loadTec(); } catch { say("Não consegui ativar agora. Tente de novo."); }
  },
  async pediracesso() {
    const email = val("tecemail"); if (!/.+@.+\..+/.test(email)) return say("Escreva o e-mail do agricultor.");
    if (!online()) return say("Sem internet agora. Tente de novo quando tiver internet.");
    try { await sync.pedirAcesso(email); ui.tec.msg = "Pedido enviado. Se esse e-mail tiver conta, o agricultor vai ver o pedido no aplicativo."; const i = document.getElementById("tecemail") as HTMLInputElement | null; if (i) i.value = ""; await loadTec(); }
    catch { ui.tec.msg = "Não consegui enviar o pedido agora."; render(); }
  },
  sitio(id) { if (id === "eu") { ui.tec.sel = null; ui.tec.S = null; ui.tec.msg = ""; render(); } else void abrirSitio(id); },
  async visita() {
    const t = val("vtxt"); if (!t) return;
    if (ui.tec.sel) { try { await sync.tecVisita(ui.tec.sel, ME!.id, t); festa(); await abrirSitio(ui.tec.sel); } catch { say("Não consegui guardar a visita. Confira a internet."); } return; }
    S.visits.push({ id: uid(), t: now(), txt: t, autor: isConta() ? (S.user as any).id : null }); save(); festa(); render();
  },
  async recom() {
    const t = val("rtxt"), m = val("rmod"); if (!t || !m) return;
    if (ui.tec.sel) { try { await sync.tecRecomenda(ui.tec.sel, ME!.id, m, t); festa(); await abrirSitio(ui.tec.sel); } catch { say("Não consegui enviar. Confira a internet."); } return; }
    S.recs.push({ id: uid(), t: now(), m, txt: t, ok: false, autor: isConta() ? (S.user as any).id : null }); save(); festa(); render();
  },
  async salvapar() {
    const T = tecS(), cfg = JSON.parse(JSON.stringify(T.cfg));
    ["sedDias", "aguaMax", "mort", "compDias", "compRev"].forEach((k) => { const v = num("c_" + k); if (v > 0) cfg[k] = v; });
    const fn = num("c_fishN"); if (fn >= 0) { cfg.fishN = fn; cfg.fishT = cfg.fishT || now(); }
    Object.values(CROPS).flat().forEach((c) => { const v = num("y_" + c[0]); if (v > 0) cfg.ciclo[c[0]] = v; else delete cfg.ciclo[c[0]]; });
    if (ui.tec.sel) { try { await sync.tecParametros(ui.tec.sel, cfg); festa(); await abrirSitio(ui.tec.sel); } catch { say("Não consegui guardar. Confira a internet."); } return; }
    S.cfg = cfg; save(); festa(); render();
  },
  copiar() {
    const T = tecS();
    const t = JSON.stringify({ perfil: T.prof, modulos: T.mods, registros: T.ev, financeiro: T.fin, plantios: T.plant, parametros: T.cfg, visitas: T.visits, recomendacoes: T.recs });
    try { navigator.clipboard.writeText(t).then(() => say("Registros copiados."), () => say("Não foi possível copiar aqui.")); } catch { say("Não foi possível copiar aqui."); }
  },
  /* cadastro */
  onb(k, v) { S.prof[k] = v; save(); render(); }, onbn(n) { S.prof.people = +n; save(); render(); },
  onbback() { S.onb--; render(); },
  onbnext() {
    if (S.onb < 5) { S.onb++; if (S.onb === 3 && !S.mods.length) { S.mods = S.prof.water === "n" ? ["galinhas", "horta", "compost"] : ["peixes", "galinhas", "horta", "compost", "minhoca", "agua"]; } save(); render(); say(ui.say); return; }
    S.onb = 9; S.t0 = now(); save(); ui.s = "home"; ui.stack = []; render(); say("Pronto! Este é o seu sítio. Toque nas figuras para registrar o que você fizer.");
  },
};
function after(m: string, k: string, x?: string) {
  if (m === "peixes" && k === "racao") return say("Anotado. Olhe daqui a dez minutos. Se sobrou ração, foi demais.");
  if (m === "peixes" && k === "morte") { beep(true); return say("Anotado. Se morrerem mais peixes, procure o técnico. O aplicativo não sabe dizer a causa."); }
  if (k === "bomba" && x === "ruim") { beep(true); return say("Atenção! Veja a bomba agora."); }
  if (k === "aguaq" && x !== "ok") { beep(true); return say("Anotado. Confira a bomba e o sedimentador. Se a água continuar assim, procure o técnico."); }
  if (k === "praga") { beep(true); return say("Anotado. Mostre ao técnico antes de usar qualquer produto."); }
  if (k === "sed") return say("Muito bem. O resíduo vai para a compostagem ou para as minhocas.");
  if (k === "mover") return say("Composto levado para o minhocário. Pode começar outra pilha.");
  if (k === "nivel" && (x === "pouco" || x === "vazio")) { beep(true); return say("Atenção! Reponha a água."); }
  say("Anotado!");
}

/** Toque em qualquer botão com data-f, como no arquivo original. */
export function dispatchClick(target: EventTarget | null) {
  const b = (target as HTMLElement | null)?.closest?.("[data-f]") as HTMLElement | null; if (!b) return;
  const a = (b.dataset.f || "").split("|"); const f = F[a[0]]; if (f) void f(...a.slice(1));
}
export { A, CH, FIN };
