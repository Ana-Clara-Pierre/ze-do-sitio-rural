/* Sincronização: tudo é guardado primeiro no aparelho e depois enviado para a conta.
   Guardamos uma "foto" do que já está na conta para saber o que mudou e o que foi apagado. */
import { supabase } from "@/integrations/supabase/client";
import { defaultCfg, fresh, type Ev, type Fin, type Plant, type Rec, type State, type Visit } from "./state";

const db = supabase as any;
const iso = (t: number) => new Date(t).toISOString();
const ms = (s: string) => Date.parse(s);
const nn = <T,>(v: T | undefined | null) => (v === undefined ? null : v);

type TableName = "registros" | "financeiro" | "plantios" | "visitas" | "recomendacoes";
export const TABLES: TableName[] = ["registros", "financeiro", "plantios", "visitas", "recomendacoes"];
type Coll = "ev" | "fin" | "plant" | "visits" | "recs";
const COLL: Record<TableName, Coll> = { registros: "ev", financeiro: "fin", plantios: "plant", visitas: "visits", recomendacoes: "recs" };
const OWNER: Record<TableName, string> = { registros: "user_id", financeiro: "user_id", plantios: "user_id", visitas: "agricultor_id", recomendacoes: "agricultor_id" };

/* ---------- conversões aparelho <-> conta ---------- */
const toRow: Record<TableName, (o: any, uid: string) => any> = {
  registros: (e: Ev, uid) => ({ id: e.id, user_id: uid, data: iso(e.t), modulo: e.m, acao: e.k, quantidade: nn(e.q), opcao: nn(e.x), cultura: nn(e.c), nota: nn(e.note), origem: e.src || "toque", medida: nn(e.measure), quantidade_caseira: nn(e.householdQ) }),
  financeiro: (f: Fin, uid) => ({ id: f.id, user_id: uid, data: iso(f.t), tipo: f.tp, categoria: f.cat, valor: f.val, origem: f.src || "toque" }),
  plantios: (p: Plant, uid) => ({ id: p.id, user_id: uid, modulo: p.m, cultura: p.c, data: iso(p.t), fase: p.st || 0 }),
  visitas: (v: Visit, uid) => ({ id: v.id, agricultor_id: uid, autor_id: v.autor || uid, data: iso(v.t), texto: v.txt }),
  recomendacoes: (r: Rec, uid) => ({ id: r.id, agricultor_id: uid, autor_id: r.autor || uid, data: iso(r.t), modulo: r.m, texto: r.txt, entendido: !!r.ok }),
};
const toLocal: Record<TableName, (r: any) => any> = {
  registros: (r): Ev => ({ id: r.id, t: ms(r.data), m: r.modulo, k: r.acao, src: r.origem, q: r.quantidade == null ? null : Number(r.quantidade), x: r.opcao, c: r.cultura, note: r.nota, measure: r.medida, householdQ: r.quantidade_caseira == null ? null : Number(r.quantidade_caseira) }),
  financeiro: (r): Fin => ({ id: r.id, t: ms(r.data), tp: r.tipo, cat: r.categoria, val: Number(r.valor), src: r.origem }),
  plantios: (r): Plant => ({ id: r.id, m: r.modulo, c: r.cultura, t: ms(r.data), st: r.fase || 0 }),
  visitas: (r): Visit => ({ id: r.id, t: ms(r.data), txt: r.texto, autor: r.autor_id }),
  recomendacoes: (r): Rec => ({ id: r.id, t: ms(r.data), m: r.modulo, txt: r.texto, ok: !!r.entendido, autor: r.autor_id }),
};
const keyOf = (tb: TableName, o: any, uid: string) => JSON.stringify(toRow[tb](o, uid));

function perfilRow(S: State, uid: string) {
  return {
    user_id: uid, propriedade: S.prof || {}, modulos: S.mods, parametros: S.cfg as any, modo_facil: !!S.easy, som_desligado: !!S.mute,
    compartilhar: true, financeiro_publico: !!S.financeShare, cadastro_etapa: S.onb, avisos_resolvidos: S.ack || {}, pilha: S.pile, inicio: iso(S.t0),
  };
}
const perfilKey = (S: State, uid: string) => JSON.stringify(perfilRow(S, uid));
function perfilToState(p: any, S: State) {
  S.prof = p.propriedade || {}; S.mods = p.modulos || []; S.cfg = Object.assign(defaultCfg(), p.parametros || {});
  S.easy = true; S.mute = !!p.som_desligado; S.share = true; S.financeShare = !!p.financeiro_publico; S.onb = p.cadastro_etapa || 0;
  S.ack = p.avisos_resolvidos || {}; S.pile = p.pilha || null; S.t0 = p.inicio ? ms(p.inicio) : S.t0;
}

/* ---------- foto do que já está na conta ---------- */
export type Snap = { uid: string; perfil: string | null; tabs: Record<TableName, Record<string, string>> };
const SNAP_KEY = "safras-v1-conta";
export const emptySnap = (uid: string): Snap => ({ uid, perfil: null, tabs: { registros: {}, financeiro: {}, plantios: {}, visitas: {}, recomendacoes: {} } });
export function loadSnap(uid: string): Snap {
  try { const r = localStorage.getItem(SNAP_KEY); if (r) { const s = JSON.parse(r); if (s && s.uid === uid) return s; } } catch { /* */ }
  return emptySnap(uid);
}
export function saveSnap(s: Snap | null) { try { if (s) localStorage.setItem(SNAP_KEY, JSON.stringify(s)); else localStorage.removeItem(SNAP_KEY); } catch { /* */ } }

/** Existe algo no aparelho que ainda não foi para a conta? */
export function hasPending(S: State, snap: Snap) {
  if (perfilKey(S, snap.uid) !== snap.perfil) return true;
  for (const tb of TABLES) {
    const list = S[COLL[tb]] as any[], tab = snap.tabs[tb];
    if (list.length !== Object.keys(tab).length) return true;
    for (const o of list) if (tab[o.id] !== keyOf(tb, o, snap.uid)) return true;
  }
  return false;
}

/* ---------- baixar da conta ---------- */
async function fetchAll(tb: string, col: string, uid: string) {
  const out: any[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from(tb).select("*").eq(col, uid).order("data", { ascending: true }).range(i, i + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}
export type Remote = { perfil: any | null; rows: Record<TableName, any[]> };
export async function pullRemote(uid: string): Promise<Remote> {
  const { data: perfil, error } = await db.from("perfis").select("*").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  const rows = {} as Record<TableName, any[]>;
  await Promise.all(TABLES.map(async (tb) => { rows[tb] = await fetchAll(tb, OWNER[tb], uid); }));
  return { perfil, rows };
}
/** A conta já tem dados de verdade (e não só o perfil vazio criado no primeiro acesso)? */
export const remoteHasData = (r: Remote) => !!r.perfil && (Number(r.perfil.atualizado_em) > 0 || TABLES.some((tb) => r.rows[tb].length > 0));

/** Junta o que veio da conta com o que está no aparelho. O que mudou no aparelho e ainda não subiu é mantido. */
export function mergeRemote(S: State, R: Remote, snap: Snap): { S: State; snap: Snap } {
  const uid = snap.uid, ns: Snap = emptySnap(uid);
  for (const tb of TABLES) {
    const c = COLL[tb], local = new Map((S[c] as any[]).map((o) => [o.id, o])), seen = new Set<string>(), out: any[] = [];
    for (const r of R.rows[tb]) {
      const ro = toLocal[tb](r), k = keyOf(tb, ro, uid), l = local.get(ro.id);
      ns.tabs[tb][ro.id] = k; seen.add(ro.id);
      if (!l && snap.tabs[tb][ro.id] !== undefined) continue;
      if (l && keyOf(tb, l, uid) !== snap.tabs[tb][ro.id]) out.push(l); else out.push(ro);
    }
    for (const [id, l] of local) { if (seen.has(id)) continue; if (snap.tabs[tb][id] === undefined) out.push(l); }
    (S as any)[c] = out;
  }
  S.ev.sort((a, b) => a.t - b.t);
  S.fin.sort((a, b) => a.t - b.t);
  if (R.perfil) {
    const localDirty = perfilKey(S, uid) !== snap.perfil;
    const tmp = fresh(); tmp.t0 = S.t0; perfilToState(R.perfil, tmp);
    ns.perfil = perfilKey(tmp, uid);
    if (!localDirty || Number(R.perfil.atualizado_em) > (S.ts || 0)) perfilToState(R.perfil, S);
  }
  return { S, snap: ns };
}

/** Envia para a conta o que mudou no aparelho. */
export async function pushChanges(S: State, snap: Snap): Promise<Snap> {
  const uid = snap.uid;
  const pk = perfilKey(S, uid);
  if (pk !== snap.perfil) {
    const { error } = await db.from("perfis").upsert({ ...perfilRow(S, uid), atualizado_em: S.ts || Date.now() }, { onConflict: "user_id" });
    if (error) throw error;
    snap.perfil = pk; saveSnap(snap);
  }
  for (const tb of TABLES) {
    const list = S[COLL[tb]] as any[], tab = snap.tabs[tb];
    const ids = new Set(list.map((o) => o.id));
    const novos: any[] = [], mudados: any[] = [];
    for (const o of list) { const k = keyOf(tb, o, uid); if (tab[o.id] === undefined) novos.push([o, k]); else if (tab[o.id] !== k) mudados.push([o, k]); }
    for (let i = 0; i < novos.length; i += 500) {
      const part = novos.slice(i, i + 500);
      const { error } = await db.from(tb).upsert(part.map(([o]) => toRow[tb](o, uid)), { onConflict: "id" });
      if (error) throw error;
      part.forEach(([o, k]) => { tab[o.id] = k; }); saveSnap(snap);
    }
    for (const [o, k] of mudados) {
      const { id, ...row } = toRow[tb](o, uid);
      if (tb === "visitas" || tb === "recomendacoes") delete row.autor_id;
      const { error } = await db.from(tb).update(row).eq("id", id);
      if (error) throw error;
      tab[o.id] = k; saveSnap(snap);
    }
    const apagar = Object.keys(tab).filter((id) => !ids.has(id));
    for (let i = 0; i < apagar.length; i += 200) {
      const part = apagar.slice(i, i + 200);
      const { error } = await db.from(tb).delete().in("id", part);
      if (error) throw error;
      part.forEach((id) => { delete tab[id]; }); saveSnap(snap);
    }
  }
  return snap;
}

/* ---------- técnico ---------- */
export type Pedido = { id: string; agricultor_id: string; tecnico_id: string; tecnico_nome: string | null; agricultor_email: string | null; status: string };
export async function pedidosDoAgricultor(uid: string): Promise<Pedido[]> {
  const { data, error } = await db.from("autorizacoes").select("*").eq("agricultor_id", uid).order("created_at");
  if (error) throw error; return data || [];
}
export async function decidirPedido(id: string, status: "autorizado" | "recusado") {
  const { error } = await db.from("autorizacoes").update({ status }).eq("id", id);
  if (error) throw error;
}
export async function souTecnico(uid: string): Promise<boolean> {
  const { data } = await db.from("user_roles").select("role").eq("user_id", uid).eq("role", "tecnico");
  return !!(data && data.length);
}
export async function ativarTecnico(uid: string) {
  if (!await souTecnico(uid)) throw new Error('Seu acesso precisa ser liberado pela instituição.');
}
export async function pedirAcesso(email: string) {
  const { error } = await db.rpc("solicitar_acesso", { _email: email });
  if (error) throw error;
}
export type SitioTec = { agricultor_id: string; status: string; email: string | null; nome: string | null };
export async function sitiosDoTecnico(uid: string): Promise<SitioTec[]> {
  const { data, error } = await db.from("autorizacoes").select("*").eq("tecnico_id", uid).order("created_at");
  if (error) throw error;
  const L: SitioTec[] = (data || []).map((a: any) => ({ agricultor_id: a.agricultor_id, status: a.status, email: a.agricultor_email, nome: null }));
  const ok = L.filter((s) => s.status === "autorizado").map((s) => s.agricultor_id);
  if (ok.length) {
    const { data: ps } = await db.from("perfis").select("user_id,nome").in("user_id", ok);
    (ps || []).forEach((p: any) => { const s = L.find((x) => x.agricultor_id === p.user_id); if (s) { s.nome = p.nome; s.status = "autorizado"; } });
    L.forEach((s) => { if (s.status === "autorizado" && !(ps || []).some((p: any) => p.user_id === s.agricultor_id)) s.status = "fechado"; });
  }
  return L;
}
/** Monta o estado do sítio de outro agricultor (só leitura, conforme a autorização). */
export async function carregarSitio(agricultorId: string): Promise<State> {
  const R = await pullRemote(agricultorId);
  if (!R.perfil) throw new Error("sem acesso");
  const S = fresh(); perfilToState(R.perfil, S);
  for (const tb of TABLES) (S as any)[COLL[tb]] = R.rows[tb].map(toLocal[tb]);
  S.ev.sort((a, b) => a.t - b.t); S.fin.sort((a, b) => a.t - b.t);
  S.onb = 9;
  return S;
}
export async function tecVisita(agricultorId: string, autor: string, txt: string) {
  const { error } = await db.from("visitas").insert({ id: crypto.randomUUID(), agricultor_id: agricultorId, autor_id: autor, data: new Date().toISOString(), texto: txt });
  if (error) throw error;
}
export async function tecRecomenda(agricultorId: string, autor: string, m: string, txt: string) {
  const { error } = await db.from("recomendacoes").insert({ id: crypto.randomUUID(), agricultor_id: agricultorId, autor_id: autor, data: new Date().toISOString(), modulo: m, texto: txt, entendido: false });
  if (error) throw error;
}
export async function tecParametros(agricultorId: string, cfg: any) {
  const { error } = await db.rpc("definir_parametros", { _agricultor: agricultorId, _parametros: cfg });
  if (error) throw error;
}
export async function familyOwner(userId: string): Promise<string> {
  const {data,error}=await db.from('familia_membros').select('agricultor_id,aprovado').eq('member_id',userId).maybeSingle();
  if(error) throw error;
  return data?.aprovado ? data.agricultor_id : userId;
}
export async function familyMembers(owner:string) {
  const {data,error}=await db.from('familia_membros').select('*').eq('agricultor_id',owner);
  if(error) throw error;return data || [];
}
export async function familyCode() { const {data,error}=await db.rpc('gerar_codigo_familia');if(error) throw error;return String(data); }
export async function familyRequest(code:string) { const {data,error}=await db.rpc('pedir_vinculo_familia',{_codigo:code});if(error) throw error;return data===true; }
export async function familyApprove(member:string,approve:boolean) { const {error}=await db.rpc('confirmar_familiar',{_membro:member,_aprovar:approve});if(error) throw error; }
export async function fieldReports(owner:string) {
  const {data,error}=await db.from('relatos_campo').select('*').eq('agricultor_id',owner).order('data',{ascending:false});if(error) throw error;
  return Promise.all((data || []).map(async (r:any)=> {
    const photo=r.foto_path ? await supabase.storage.from('safras-relatos').createSignedUrl(r.foto_path,3600) : null;
    const audio=r.audio_path ? await supabase.storage.from('safras-relatos').createSignedUrl(r.audio_path,3600) : null;
    return {...r,photo:photo?.data?.signedUrl,audio:audio?.data?.signedUrl};
  }));
}
export async function reviewedReport(id:string) { const {error}=await db.from('relatos_campo').update({avaliado:true}).eq('id',id);if(error) throw error; }
