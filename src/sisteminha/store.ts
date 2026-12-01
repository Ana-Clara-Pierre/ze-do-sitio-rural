/* Estado e ações do app (porta fiel de meu-sisteminha.html). As telas leem S e ui; as ações estão em F. */
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { A, CH, CROPS, M, MOD_KEYS, act, cropOf, FIN } from "./catalog";
import { parse, type Parsed } from "./parse";
import { rules } from "./rules";
import { money } from "./rules";
import { DAY, defaultCfg, fresh, now, uid, type Ev, type State } from "./state";
import * as sync from "./sync";
import { createDictation, hasMicrophone, initVoices, speak } from "./voice";
import { convertMeasure, linkedEvents } from "./field";
import { listReports, syncReports } from "./reports";

export const KEY = "safras-v1";
export const GUIDE_KEY = "safras-v1-guia";
function load(): State | null { try { const r = localStorage.getItem(KEY) || localStorage.getItem("meu-sisteminha-v1"); if (r) return JSON.parse(r); } catch { /* */ } return null; }
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { ui.storageError = true; speak("Este celular está sem espaço para guardar. Não saia do aplicativo. Peça ajuda para liberar espaço."); } }

export let S: State = fresh();
export type Sheet =
  | { type: "confirm" } | { type: "calibrate" } | { type: "qty" } | { type: "crop"; m: string; k: string } | { type: "choice"; m: string; k: string }
  | { type: "fin"; tp: "in" | "out" } | { type: "money" } | { type: "destino" } | { type: "dprod"; k: string };
export type ZLog = { who: "eu" | "ze"; t: string; im?: string | null };
export const ui = {
  storageError: false, guide: null as boolean | null, visited: [] as string[], confirm: null as null | {text:string; action:string[]; record?:{m:string;k:string;o:any}},
  cal: {measure:"lata",value:0}, date: 0, week: 0, actionPage: 0, reportModule:null as string|null, portal:false, phone:"", familyCode:"", familyMembers:[] as any[], reports:[] as any[], reportPending:0,
  undo: null as null | {ev:Ev[];plant:State["plant"];pile:State["pile"];cfg:State["cfg"];fin:State["fin"]},
  ready: false, s: "home", p: null as string | null, stack: [] as [string, string | null][], per: 7, zlog: [] as ZLog[], heard: "", partial: "", lis: false,
  pend: null as null | { acts: any[]; fin: any[]; text: string }, ctx: null as string | null, wipe: false, tecTab: "ind", say: "",
  sheet: null as Sheet | null, bolha: null as string | null, bolhaN: 0, festaN: 0, festaOn: false, busy: false, mic: false,
  login: null as null | "email" | "link" | "confirme" | "phone" | "sms" | "family", loginMsg: "",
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
    try { snap = await sync.pushChanges(structuredClone(S), sn); await syncReports(sn.uid); syncSt = sync.hasPending(S, snap) ? "pend" : "ok"; }
    catch { syncSt = "err"; }
    render();
    if (cloudDirty) { cloudDirty = false; void flush(); }
  });
}
export function pull(): Promise<void> {
  return exclusive(async () => {
    const sn = curSnap(); if (!sn || !online() || !ME) return;
    try {
      const Rm = await sync.pullRemote(sn.uid);
      const merged = sync.mergeRemote(S, Rm, sn);
      S = merged.S; snap = merged.snap; sync.saveSnap(snap); saveLocal();
      ui.pedidos = await sync.pedidosDoAgricultor(sn.uid).catch(() => ui.pedidos);
      ui.familyMembers = await sync.familyMembers(sn.uid).catch(() => ui.familyMembers);
      ui.reportPending = (await listReports(sn.uid).catch(()=>[])).filter(r=>!r.sent).length;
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
  const id = await sync.familyOwner(ME.id).catch(()=>ME?.id || "");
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
  connecting = false; ui.busy = false; ui.login = null; ui.stack = []; ui.s = ui.portal ? "tec" : "home"; if(ui.portal) void loadTec(); render(); say(msg);
}
let started = false;
export async function start() {
  if (started) return; started = true;
  const st = load(); S = st && st.v === 1 ? st : fresh();
  S.cfg = Object.assign(defaultCfg(),S.cfg); S.financeShare = !!S.financeShare; S.share=true;S.easy=true;
  ui.date=now();ui.week=now();
  try { const g=localStorage.getItem(GUIDE_KEY);ui.guide=g===null?null:g==='1'; ui.visited=JSON.parse(localStorage.getItem('safras-v1-vistas') || '[]'); } catch {ui.guide=null;}
  saveLocal();
  try { const old=localStorage.getItem('meu-sisteminha-conta-v1');if(old && !localStorage.getItem('safras-v1-conta')) localStorage.setItem('safras-v1-conta',old); } catch { /* keep originals until migration is verified */ }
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
    if (ME && await sync.familyOwner(ME.id) !== id) { syncSt="err"; say("Este celular tem registros de outra família. Saia com segurança antes de trocar de família."); }
    else if (ME) { syncSt = online() ? "pend" : "off"; void pull(); }
    else syncSt = online() ? "err" : "off";
  }
  render();
}

/* ---------- festa, som e fala ---------- */
let festaT: ReturnType<typeof setTimeout> | null = null;
function festa() { ui.festaN++; ui.festaOn = true; if (festaT) clearTimeout(festaT); festaT = setTimeout(() => { ui.festaOn = false; render(); }, 450); beep(); }
let AC: AudioContext | null = null;
function beep(bad?: boolean) {
  if (S && S.mute) return;
  try {
    AC = AC || new ((window as any).AudioContext || (window as any).webkitAudioContext)();
    const ac = AC; if(!ac) return; const t = ac.currentTime;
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
function snapshotUndo() { ui.undo = {ev:structuredClone(S.ev),plant:structuredClone(S.plant),pile:structuredClone(S.pile),cfg:structuredClone(S.cfg),fin:structuredClone(S.fin)}; }
function requestRecord(m:string,k:string,o:any={}) {
  const label = R().actLabel({m,k,...o}).t;
  ui.confirm={text:"Vou guardar: "+label+". Está certo?",action:[],record:{m,k,o}};
  sheet({type:"confirm"});say(ui.confirm.text);
}
function record(m: string, k: string, o: any = {}) {
  const e: Ev = { id: uid(), t: o.t || now(), m, k:k==='estoque_cal'?'estoque':k, src: o.src || "toque" };
  if (o.q != null) e.q = o.q; if (o.x) e.x = o.x; if (o.c) e.c = o.c; if (o.note) e.note = o.note;
  if(k==='estoque_cal') e.x='cal'; if(k==='estoque') e.x='racao';
  if(o.measure) e.measure=o.measure; if(o.householdQ!=null) e.householdQ=o.householdQ;
  S.ev.push(e); S.ev.push(...linkedEvents(e,uid));
  if (k === "plantar" && o.c) S.plant.push({ id: uid(), m, c: o.c, t: e.t, st: o.st || 0 });
  if (m === "compost") { if (k === "iniciar") S.pile = { t: e.t }; if (k === "mover") S.pile = null; }
  if (m === "peixes" && k === "povoar") { S.cfg.fishN = o.q; S.cfg.fishT = e.t; }
  if(k==='animais' && o.q) S.cfg.animais[m]=o.q;
  if (!o.quiet) { save(); festa(); }
  return e;
}
export function confirmAction(text:string,action:string[]) { ui.confirm={text,action};sheet({type:'confirm'});say(text); }
export function setGuide(enabled:boolean) { ui.guide=enabled;localStorage.setItem(GUIDE_KEY,enabled?'1':'0'); render();speak(enabled?'Eu sou a Safira. Toque uma vez para ouvir. Toque de novo no mesmo botão para escolher.':'Eu sou a Safira. Você pode pedir ajuda no botão com a minha imagem.'); }
export function screenGuide(id:string) { if(ui.guide && !ui.visited.includes(id)) { ui.visited.push(id);localStorage.setItem('safras-v1-vistas',JSON.stringify(ui.visited));speak(ui.say); } }
export function queueChanged() { save();render(); }
export function ownerId() {return S.user?.tp==='conta'?S.user.id:'local';}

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
  for (const a of r.acts) {
    if(a.measure && a.householdQ!=null) { const q=convertMeasure(a.householdQ,a.measure,S.cfg); if(q===null) {say("Vamos medir primeiro quanto cabe no seu recipiente. Toque em minhas medidas no perfil.");go("perfil");return;} a.q=q; }
  }
  const ok = r.acts.filter((a) => M[a.m] && (act(a.m, a.k) || a.k === "obs" || a.k==='sem_racao')), no = ok.filter((a) => !Rr.has(a.m)), yes = ok.filter((a) => Rr.has(a.m));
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
  try { ui.tec.S = await sync.carregarSitio(id); ui.reports=await sync.fieldReports(id); }
  catch { ui.tec.sel = null; ui.tec.msg = "Não consegui abrir este sítio. O agricultor pode ter tirado a autorização."; }
  ui.tec.loading = false; render();
}

/* ===================== AÇÕES ===================== */
function go(s: string, p?: string) { ui.stack.push([ui.s, ui.p]); ui.s = s; ui.p = p || null; ui.actionPage=0; if(s==="mod") ui.ctx=p || null; render(); if (s === "tec") void loadTec(); }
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
  email() { ui.portal=true;ui.login="email";ui.loginMsg="";render();say("Entre com seu e-mail de trabalho. Vamos mandar um link, sem senha."); },
  loginback() { ui.login=null;ui.loginMsg="";render(); },
  async link() {
    const email=val('lemail');if(!/.+@.+\..+/.test(email)) return say('Confira seu e-mail de trabalho.');
    ui.busy=true;render();
    try { const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.origin}});if(error) throw error;ui.login='link';say('Abra o link que enviamos ao seu e-mail.'); } catch {say('Não consegui enviar o link agora. Confira a internet e tente de novo.');}
    finally {ui.busy=false;render();}
  },
  portal() { ui.portal=true; if(ME && isConta()) {go('tec');} else F.email(); },
  phone() {ui.portal=false;ui.login='phone';ui.loginMsg='';render();say('Digite seu número de telefone com DDD.');},
  async sendsms() {
    const digits=val('lphone').replace(/\D/g,'');const phone=digits.startsWith('55')&&digits.length>11?'+'+digits:'+55'+digits;
    if(!/^\+55\d{10,11}$/.test(phone)) return say('Confira o telefone e o DDD.');
    ui.busy=true;render();
    try {const {error}=await supabase.auth.signInWithOtp({phone});if(error) throw error;ui.phone=phone;ui.login='sms';say('Digite o código que chegou na mensagem do celular.');}
    catch {ui.loginMsg='O envio de SMS ainda precisa estar configurado. Seus registros podem continuar guardados neste celular.';say(ui.loginMsg);}
    finally {ui.busy=false;render();}
  },
  async checksms() {const token=val('lsms');if(!/^\d{6}$/.test(token)) return say('O código tem seis números.');ui.busy=true;render();try {const {error}=await supabase.auth.verifyOtp({phone:ui.phone,token,type:'sms'});if(error) throw error;}catch {say('Esse código não entrou. Confira os números ou peça outro.');} finally {ui.busy=false;render();}},
  familylogin() {ui.login='family';ui.portal=false;render();say('Use o código temporário mostrado no celular da sua família. Cada celular entra com seu próprio telefone antes de ser vinculado.');},
  async familyjoin() {if(!ME) {say('Primeiro confirme seu telefone. O código da família não substitui a proteção da sua conta.');return F.phone();} if(!/^\d{6}$/.test(val('familyinput'))) return say('O código da família tem seis números.');try {const ok=await sync.familyRequest(val('familyinput'));say(ok?'Pedido guardado. Confirme este celular no aparelho responsável da família.':'O código não entrou. Peça um novo código no celular responsável.');} catch {say('Não consegui pedir o vínculo agora. Tente quando a internet voltar.');}},
  async familycode() {if(!ME) return say('Entre na conta para vincular celulares.');try {ui.familyCode=await sync.familyCode();render();say('Mostre este código à pessoa da família. Ele dura dez minutos. Depois confirme o novo celular aqui.');}catch {say('Use o celular responsável da família para criar o código.');}},
  async familyapprove(id,ok) {try {await sync.familyApprove(id,ok==='1');ui.familyMembers=await sync.familyMembers(ownerId());render();say(ok==='1'?'Celular da família vinculado.':'Vínculo recusado.');}catch {say('Não consegui guardar a decisão. Tente de novo com internet.');}},
  async reloadfamily() { if(ME) { const owner=await sync.familyOwner(ME.id);if(owner!==ownerId()) {const sn=curSnap();if(sn && sync.hasPending(S,sn)) return say('Envie primeiro os registros deste celular antes de trocar de sítio.');await conectarConta();} else await pull();} },
  login(_tp: string, name: string, av: string) { S.user = { tp: "local", name, av }; save(); ui.stack = []; ui.s = "home"; render(); say("Bem-vinda, família! Vamos cuidar do sítio juntas."); },
  sair() {confirmAction("Quer sair? Os registros deste celular não serão apagados.",["signout"]);},
  async signout() {
    if (isConta()) {
      if (snap && sync.hasPending(S, snap) && !online()) return say("Ainda tem registros que não foram para a conta. Ligue a internet antes de sair.");
      if (cloudT) clearTimeout(cloudT); cloudDirty = true; await flush();
      if(syncSt!=="ok" && snap && sync.hasPending(S,snap)) return say("Seus registros ainda não foram enviados. Tente de novo quando a internet voltar.");
      if((await listReports(ownerId()).catch(()=>[])).some(r=>!r.sent)) return say("Ainda há fotos ou áudios guardados para enviar. Espere o envio antes de sair.");
      try { await supabase.auth.signOut(); } catch { /* */ }
      snap = null; sync.saveSnap(null); ME = null;
    }
    if(S.user?.tp==="conta") {localStorage.setItem("safras-v1-conta-reserva",JSON.stringify(S));S=fresh();} else S.user=null; saveLocal(); syncSt = "local"; ui.stack = []; ui.s = "home"; ui.zlog = []; ui.pedidos = []; ui.login = null;
    ui.tec = { isTec: null, sitios: [], sel: null, S: null, loading: false, msg: "" }; render();
  },
  go: (s, p) => go(s, p),
  back() { const x = ui.stack.pop() || ["home", null]; ui.s = x[0]; ui.p = x[1]; if (ui.s !== "tec") { ui.tec.sel = null; ui.tec.S = null; } render(); },
  tab(s) { ui.stack = []; ui.s = s; ui.p = null; if (s === "ze") ui.ctx = null; ui.tec.sel = null; ui.tec.S = null; render(); },
  ouvir() { say(ui.say || ""); }, falar(t) { say(t); },
  close() { closeSheet(); ui.confirm=null; render(); },
  guide(v) {setGuide(v==='1');},
  guidedtoggle() {setGuide(!ui.guide);},
  page(v) {ui.actionPage=Math.max(0,ui.actionPage+(+v));render();},
  date(v) {ui.date=+v;render();say('Registros de '+new Date(ui.date).toLocaleDateString('pt-BR'));},
  week(v) {ui.week+=+v*7*DAY;render();},
  today() {ui.date=now();ui.week=now();render();},
  photo(m) {ui.reportModule=m || ui.ctx || 'geral';render();},
  async reviewed(id) {try {await sync.reviewedReport(id);if(ui.tec.sel) ui.reports=await sync.fieldReports(ui.tec.sel);render();}catch {say('Não consegui guardar a avaliação agora.');}},
  confirm(v) {
    const c=ui.confirm;ui.confirm=null;closeSheet();if(v!=='1'||!c) {render();return say('Tudo bem. Não alterei nada.');}
    if(c.record) {snapshotUndo(); const {m,k,o}=c.record;record(m,k,o);render();after(m,k,o.x);if((m==='peixes'&&k==='sed')||(m==='horta'&&['colher','perda'].includes(k))) {ui.confirm={text:'Quer levar os restos para a pilha de composto?',action:[],record:{m:'compost',k:'material',o:{x:m==='peixes'?'lodo':'folhas'}}};sheet({type:'confirm'});say(ui.confirm.text);} }
    else {const [action,...args]=c.action;void F[action]?.(...args);}
  },
  undo() {if(!ui.undo) return;confirmAction('Quer desfazer o último registro e seus efeitos ligados?',['undoapply']);},
  undoapply() {if(!ui.undo) return;Object.assign(S,ui.undo);ui.undo=null;save();render();say('Desfiz o último registro. Pode fazer de novo.');},
  calibration(m) {ui.cal={measure:m,value:S.cfg.medidas[m] || 0};sheet({type:'calibrate'});say('Vamos guardar quanto cabe no seu recipiente. Use a quantidade medida com a família ou com o técnico.');},
  caladd(v) {ui.cal.value=+v===0?0:Math.max(0,ui.cal.value+(+v));render();},
  calok() {if(ui.cal.value<=0)return say('Meça o recipiente antes de guardar. Não vou adivinhar quanto cabe nele.');confirmAction('Guardar esta medida do seu recipiente?',['calsave']);},
  calsave() {S.cfg.medidas[ui.cal.measure]=ui.cal.value;save();render();say('Sua medida foi guardada.');},
  financeprivacy() {confirmAction(S.financeShare?'Quer deixar seus valores de dinheiro privados?':'Quer permitir que o técnico vinculado veja seus valores de dinheiro?',['financeapply']);},
  financeapply() {S.financeShare=!S.financeShare;save();render();say(S.financeShare?'Seus valores podem ser vistos pelo técnico vinculado.':'Seus valores ficam privados para a família.');},
  qunit(unit) {if(!Q) return;Q.measure=unit==='raw'?null:unit;Q.q=0;render();},
  act(m, k) {
    const a = act(m, k); if (!a) return;
    if (a.crop) return sheet({ type: "crop", m, k });
    if (a.ch) return sheet({ type: "choice", m, k });
    if (a.q) { Q = { m, k, a, q: 0, u: a.q.u, title: M[m].e + " " + a.n, measure:k==='racao'?'lata':k==='estoque'?'saco':['molhar','irrigar','repor'].includes(k)?'regador':['mover','adubar'].includes(k)?'balde':null }; sheet({ type: "qty" });say(Q.title+'. Quanto foi?');return; }
    requestRecord(m,k);
  },
  pick(m, k, x) { requestRecord(m,k,{x}); },
  crop(m, k, c) {
    const a = act(m,k), cr=cropOf(c);if(!a||!cr)return;
    if (a.q) { Q = { m, k, a, c, q: 0, u: cr.u, title: cr.e + " " + a.n + " " + cr.n.toLowerCase() }; return sheet({ type: "qty" }); }
    requestRecord(m,k,{c});
  },
  qadd(v) { const n = +v; Q.q = n === 0 ? 0 : Math.max(0, Q.q + n); render(); },
  qok() {
    if(!Q) return;
    if(Q.a.q.req && !Q.q) return say('Toque em mais para dizer quanto.');
    let q=Q.q;
    if(Q.measure) {q=convertMeasure(Q.q,Q.measure,S.cfg);if(q===null) return say('Essa medida ainda não foi medida. Vá ao perfil para medir o recipiente, ou escolha a unidade conhecida.');}
    requestRecord(Q.m,Q.k,{q:q || null,c:Q.c,x:Q.x,measure:Q.measure,householdQ:Q.measure?Q.q:null});
  },
  qskip() {if(Q) requestRecord(Q.m,Q.k,{c:Q.c});},
  task(id) {
    const t = R().tasks().find((x) => x.id === id); if (!t) return; if (t.done) return say("Essa já está feita.");
    const a = act(t.m, t.k); if(!a)return; if (a.ch || (a.q && a.q.req)) return F.act(t.m, t.k);
    record(t.m, t.k); render(); const p = R().tasks().filter((x) => !x.done).length;
    return say(p ? "Muito bem! " + (p > 1 ? "Faltam " : "Falta ") + p + "." : "Parabéns! Tudo feito hoje!");
  },
  cresceu(id) { const p = S.plant.find((x) => x.id === id); if (!p) return; p.st = Math.min(3, R().stg(p) + 1); save(); festa(); render(); if (p.st === 3) say("Está pronto para colher!"); },
  colherp(id) { const p = S.plant.find((x) => x.id === id); if (p) F.crop(p.m, "colher", p.c); },
  fimplant(id) {confirmAction("Quer encerrar este plantio?",["endplant",id]);},
  endplant(id) {snapshotUndo();S.plant=S.plant.filter(x=>x.id!==id);save();render();say("Plantio encerrado.");},
  fix(id) {confirmAction("Você conferiu e resolveu este aviso?",["fixapply",id]);},
  fixapply(id) {
    const n = now();
    if (id === "p.bomba") record("peixes", "bomba", { x: "ok" }); else if (id === "a.bomba") record("agua", "bomba", { x: "ok" }); else if (id === "p.sed") record("peixes", "sed"); else if (id === "c.rev") record("compost", "revolver"); else if (id === "c.pronto") record("compost", "mover");
    else if (id === "a.nivel") return F.act("agua", "nivel"); else if (id.slice(0, 2) === "f.") return go("comida"); else { S.ack[id] = n; save(); festa(); }
    render(); return say("Marcado como resolvido.");
  },
  per(n) { ui.per = +n; render(); },
  fin(tp) { sheet({ type: "fin", tp: tp as "in" | "out" }); },
  fcat(tp, cat) { MV = { tp: tp as "in" | "out", cat, val: 0 }; sheet({ type: "money" }); },
  madd(v) {if(!MV)return; const n = +v; MV.val = n === 0 ? 0 : MV.val + n; render(); },
  mok() {if(!MV?.val)return say("Toque nas notas para dizer quanto.");confirmAction("Guardar este valor de dinheiro?",["moneycommit"]);},
  moneycommit() {
    if(!MV)return; snapshotUndo();
    if (!MV.val) return say("Toque nas notas para dizer o valor.");
    closeSheet(); S.fin.push({ id: uid(), t: now(), tp: MV.tp, cat: MV.cat, val: MV.val, src: "toque" }); save(); festa(); render();
    say("Anotado: " + (MV.tp === "in" ? "recebeu " : "gastou ") + money(MV.val) + ".");
  },
  destino() { const L = R().prod(now() - 30 * DAY, now() + 1); if (!L.length) return say("Ainda não tem produção registrada."); sheet({ type: "destino" }); },
  dprod(k) { ui.dk = k; sheet({ type: "dprod", k }); },
  ddest(x) { const p = R().prod(0, now() + 1).find((y) => y.k === ui.dk); if(!p)return; Q = { m: "prod", k: "dest", a: { q: { st: [1, 5, 10], req: 1 } }, q: 0, u: p.u, c: ui.dk, title: p.e + " Quanto?", x }; sheet({ type: "qty" }); Q.dest = x; },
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
    if(+ok) snapshotUndo();
    const P = ui.pend; ui.pend = null;
    if (+ok && P) {
      P.acts.forEach((a) => record(a.m, a.k, { q: a.q, x: a.x, c: a.c, note: a.note, measure:a.measure,householdQ:a.householdQ, src: "voz", quiet: 1 }));
      P.fin.forEach((f) => S.fin.push({ id: uid(), t: now(), tp: f.tp, cat: f.cat, val: f.val, src: "voz" }));
      S.ev.push({ id: uid(), t: now(), m: "voz", k: "relato", note: P.text, src: "voz" }); save(); festa();
      const bad = P.acts.some((a) => (a.k === "obs" && a.x === "at") || a.k === "morte");
      const t = bad ? "Guardei. Isso pode ser sinal de problema. Eu não sei dizer a causa. Procure o técnico." : "Pronto, guardei!";
      zlog("ze", t, bad ? "⚠️" : "✅"); render(); say(t);
    } else { zlog("ze", "Tudo bem, não guardei.", "👌"); render(); }
  },

  tmod(m) { const i = S.mods.indexOf(m); if (i >= 0) S.mods.splice(i, 1); else { S.mods.push(m); S.mods.sort((a, b) => MOD_KEYS.indexOf(a) - MOD_KEYS.indexOf(b)); } save(); render(); },
  mute() { S.mute = !S.mute; save(); render(); if (!S.mute) say("Som ligado."); else { try { window.speechSynthesis.cancel(); } catch { /* */ } } },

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
    if (ui.tec.sel) { try { await sync.tecVisita(ui.tec.sel, ME?.id || "", t); festa(); await abrirSitio(ui.tec.sel); } catch { say("Não consegui guardar a visita. Confira a internet."); } return; }
    S.visits.push({ id: uid(), t: now(), txt: t, autor: isConta() ? (S.user as any).id : null }); save(); festa(); render();
  },
  async recom() {
    const t = val("rtxt"), m = val("rmod"); if (!t || !m) return;
    if (ui.tec.sel) { try { await sync.tecRecomenda(ui.tec.sel, ME?.id || "", m, t); festa(); await abrirSitio(ui.tec.sel); } catch { say("Não consegui enviar. Confira a internet."); } return; }
    S.recs.push({ id: uid(), t: now(), m, txt: t, ok: false, autor: isConta() ? (S.user as any).id : null }); save(); festa(); render();
  },
  async salvapar() {
    const T = tecS(), cfg = JSON.parse(JSON.stringify(T.cfg));
    ["sedDias", "aguaMax", "mort", "compDias", "compRev"].forEach((k) => { const v = num("c_" + k); if (v > 0) cfg[k] = v; });
    const fn = num("c_fishN"); if (fn >= 0) { cfg.fishN = fn; cfg.fishT = cfg.fishT || now(); }
    Object.values(CROPS).flat().forEach((c) => { const v = num("y_" + c[0]); if (v > 0) cfg.ciclo[c[0]] = v; else delete cfg.ciclo[c[0]]; });
    cfg.medidas=cfg.medidas || {};cfg.animais=cfg.animais || {};cfg.consumo=cfg.consumo || {};
    ['lata','regador','balde','saco'].forEach(k=>{const v=num('medida_'+k);if(v>0)cfg.medidas[k]=v;});
    ['peixes','galinhas','codornas','coelhos','outros'].forEach(m=>{const n=num('animal_'+m),v=num('consumo_'+m);if(n>0)cfg.animais[m]=n;if(v>0)cfg.consumo[m+'.racao']=v;});
    if (ui.tec.sel) { try { await sync.tecParametros(ui.tec.sel, cfg); festa(); await abrirSitio(ui.tec.sel); } catch { say("Não consegui guardar. Confira a internet."); } return; }
    S.cfg = cfg; save(); festa(); render();
  },
  /* cadastro */
  onb(k, v) { S.prof[k] = v; save(); render(); }, onbn(n) { S.prof.people = +n; save(); render(); },
  onbback() { S.onb--; render(); },
  onbnext() {
    if (S.onb < 5) { S.onb++; if (S.onb === 3 && !S.mods.length) { S.mods = ["peixes", "horta", "galinhas", "compost", "agua"]; } save(); render(); say(ui.say); return; }
    S.onb = 9; S.t0 = now(); save(); ui.s = "home"; ui.stack = []; render(); say("Pronto! Este é o seu sítio. Toque nas figuras para registrar o que você fizer.");
  },
};
function after(m: string, k: string, x?: string) {
  if (m === "peixes" && k === "racao") return say("Anotado. Olhe daqui a dez minutos. Se sobrou ração, foi demais.");
  if (m === "peixes" && k === "morte") { beep(true); return say("Anotado. Se morrerem mais peixes, procure o técnico. O aplicativo não sabe dizer a causa."); }
  if (k === "bomba" && x === "ruim") { beep(true); return say("Atenção! Veja a bomba agora."); }
  if (k === "aguaq" && x !== "ok") { beep(true); return say("Anotado. Confira a bomba e o sedimentador. Se a água continuar assim, procure o técnico."); }
  if (k === "praga") { beep(true); return say("Anotado. Mostre ao técnico antes de usar qualquer produto."); }
  if (k === "sed") return say("Guardei a limpeza do filtro do tanque.");
  if (k === "mover") return say("Composto guardado como adubo disponível para a horta.");
  if (k === "nivel" && (x === "pouco" || x === "vazio")) { beep(true); return say("Atenção! Reponha a água."); }
  say(m==="agua"&&k==="irrigar"?"Guardei a água retirada e marquei que a horta foi molhada.":"Muito bem, guardei o registro!");
}

/** Toque em qualquer botão com data-f, como no arquivo original. */
export function dispatchClick(target: EventTarget | null) {
  const b = (target as HTMLElement | null)?.closest?.("[data-f]") as HTMLElement | null; if (!b) return;
  const a = (b.dataset.f || "").split("|"); const f = F[a[0]]; if (f) void f(...a.slice(1));
}
export { A, CH, FIN };
