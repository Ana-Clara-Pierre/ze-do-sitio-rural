/* Regras copiadas de meu-sisteminha.html (tasks, alerts, answer, prod…). Cada função recebe o estado S. */
import { A, CH, CROPS, FEED, FIN, M, PLANT, act, cropOf } from "./catalog";
import { DAY, d0, now, type Ev, type State } from "./state";

export const hm = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
export function when(t: number) { const d = Math.round((d0() - d0(t)) / DAY); return d <= 0 ? "hoje " + hm(t) : d === 1 ? "ontem " + hm(t) : "há " + d + " dias"; }
export const money = (v: number) => "R$ " + (Math.round(v * 100) / 100).toFixed(2).replace(".", ",");

export type Task = { id: string; m: string; k: string; e: string; n: string; say: string; done: boolean };
export type Alert = { id: string; m: string; lv: number; e: string; t: string; tip: string };
export type Answer = { t: string; im: string };
export type ProdItem = { k: string; e: string; n: string; u: string; q: number };

export function rules(S: State) {
  const has = (m: string) => S.mods.includes(m);
  function evs(m: string, k?: string | null, a?: number, b?: number): Ev[] { a = a || 0; b = b || Infinity; return S.ev.filter((e) => e.m === m && (!k || e.k === k) && e.t >= a! && e.t < b!); }
  const cnt = (m: string, k?: string | null, a?: number, b?: number) => evs(m, k, a, b).length;
  const sum = (m: string, k?: string | null, a?: number, b?: number) => evs(m, k, a, b).reduce((s, e) => s + (e.q || 0), 0);
  function last(m: string, k: string): Ev | null { for (let i = S.ev.length - 1; i >= 0; i--) { const e = S.ev[i]; if (e.m === m && e.k === k) return e; } return null; }
  const fishN = () => (S.cfg.fishN == null ? null : Math.max(0, S.cfg.fishN - sum("peixes", "morte", S.cfg.fishT || 0) - sum("peixes", "despesca", S.cfg.fishT || 0)));

  /* ===================== TAREFAS DO DIA ===================== */
  function tasks(): Task[] {
    const T: Task[] = [], t0 = d0(), n = now();
    const add = (m: string, k: string, e: string, nm: string, say: string, need?: number, suf?: string) => { T.push({ id: m + "." + k + (suf || ""), m, k, e, n: nm, say, done: cnt(m, k, t0) >= (need || 1) }); };
    if (has("peixes")) {
      const s = "Dê ração aos peixes. Olhe dez minutos depois. Se sobrou ração na água, foi demais. Da próxima vez, ponha menos.";
      add("peixes", "racao", "🐟", "Comida dos peixes, de manhã", s, 1, "1"); add("peixes", "racao", "🐟", "Comida dos peixes, de tarde", s, 2, "2");
      add("peixes", "cal", "🥄", "Cal e gesso no sedimentador", "Ponha uma colher de sopa da mistura de cal e gesso no sedimentador. Todo dia.");
      const ls = last("peixes", "sed"); if (n - (ls ? ls.t : S.t0) >= S.cfg.sedDias * DAY || cnt("peixes", "sed", t0)) add("peixes", "sed", "🧹", "Limpar o sedimentador", "Desligue a bomba. Lave o filtro na água do próprio balde. O resíduo vai para a compostagem ou para as minhocas. Nunca lave a cabeleira do biofiltro.");
    }
    ["galinhas", "codornas", "coelhos", "outros"].forEach((m) => { if (!has(m)) return; add(m, "racao", M[m].e, "Dar comida: " + M[m].n.toLowerCase(), "Dê comida e água limpa. A quantidade certa depende da idade e do tamanho. Pergunte ao técnico."); if (act(m, "ovos")) add(m, "ovos", "🥚", "Pegar os ovos: " + M[m].n.toLowerCase(), "Pegue os ovos e conte quantos foram."); });
    if (has("agua")) add("agua", "nivel", "💧", "Conferir a água", "Veja o nível da água. O que saiu do tanque precisa ser reposto.");
    if (has("horta")) add("horta", "molhar", "🥬", "Molhar a horta", "Molhe a horta. A água do tanque de peixes serve de adubo.");
    if (has("compost") && S.pile) {
      add("compost", "olhar", "♻️", "Conferir a compostagem", "Veja se a pilha está úmida e quente.");
      const lr = last("compost", "revolver"), b = Math.max(S.pile.t, lr ? lr.t : 0); if (n - b >= S.cfg.compRev * DAY || cnt("compost", "revolver", t0)) add("compost", "revolver", "🔄", "Revirar a compostagem", "Está na hora de revirar a pilha.");
    }
    if (has("minhoca")) add("minhoca", "olhar", "🪱", "Ver o minhocário", "Veja se está úmido e na sombra.");
    return T;
  }

  /* ===================== ALERTAS ===================== */
  function alerts(): Alert[] {
    const L: Alert[] = [], n = now(), ack = (id: string) => S.ack[id] || 0;
    const add = (id: string, m: string, lv: number, e: string, t: string, tip: string) => L.push({ id, m, lv, e, t, tip });
    const tec = " Procure o técnico.";
    if (has("peixes")) {
      const b = last("peixes", "bomba"); if (b && b.x === "ruim") add("p.bomba", "peixes", 2, "⚙️", "Bomba do tanque parada", "A bomba faz a água circular e dá ar para os peixes. Veja a bomba agora.");
      const a = last("peixes", "aguaq"); if (a && a.x !== "ok" && a.t > ack("p.agua")) add("p.agua", "peixes", a.x === "ruim" ? 2 : 1, "💧", a.x === "ruim" ? "Água do tanque ruim" : "Água do tanque diferente", "Confira a bomba e o sedimentador. Veja se está sobrando ração. Se continuar," + tec.toLowerCase());
      const md = sum("peixes", "morte", n - 3 * DAY), lm = last("peixes", "morte"); if (lm && md >= S.cfg.mort && lm.t > ack("p.morte")) add("p.morte", "peixes", 2, "🐟", "Morreram " + md + " peixes em 3 dias", "Pode ser um problema no tanque. O aplicativo não sabe dizer a causa." + tec);
      const o = last("peixes", "obs"); if (o && o.x === "at" && o.t > ack("p.obs")) add("p.obs", "peixes", 1, "🐟", "Peixes diferentes", "Você contou algo estranho nos peixes. Pode não ser nada. Fique de olho e fale com o técnico.");
      const ls = last("peixes", "sed"), dd = Math.floor((n - (ls ? ls.t : S.t0)) / DAY); if (dd > S.cfg.sedDias) add("p.sed", "peixes", 1, "🧹", "Limpar o sedimentador", "Faz " + dd + " dias sem registro de limpeza.");
    }
    FEED.forEach((m) => { if (!has(m)) return; const l = last(m, "racao"); if (l && n - l.t > 1.5 * DAY) add("f." + m, m, 1, M[m].e, "Sem registro de comida: " + M[m].n.toLowerCase(), "O último registro foi " + when(l.t) + "."); });
    if (has("agua")) {
      const v = last("agua", "nivel"); if (v && (v.x === "pouco" || v.x === "vazio")) add("a.nivel", "agua", v.x === "vazio" ? 2 : 1, "💧", v.x === "vazio" ? "Reservatório vazio" : "Pouca água", "Reponha a água. Você informou isso " + when(v.t) + ".");
      const b = last("agua", "bomba"); if (b && b.x === "ruim") add("a.bomba", "agua", 2, "⚙️", "Bomba da água parada", "Veja a bomba.");
      const u = sum("agua", "irrigar", d0()); if (u > S.cfg.aguaMax) add("a.max", "agua", 1, "💦", "Muita água tirada hoje", "Você informou " + u + " litros. O limite cadastrado é " + S.cfg.aguaMax + " litros por dia.");
    }
    PLANT.forEach((m) => { if (!has(m)) return; const p = last(m, "praga"); if (p && p.t > ack("g." + m)) add("g." + m, m, 1, "🐛", "Praga: " + M[m].n.toLowerCase(), "Mostre ao técnico antes de usar qualquer produto."); });
    if (has("compost") && S.pile) {
      const lr = last("compost", "revolver"), b = Math.max(S.pile.t, lr ? lr.t : 0), dias = Math.floor((n - S.pile.t) / DAY);
      if (dias >= S.cfg.compDias) add("c.pronto", "compost", 1, "♻️", "Composto com " + dias + " dias", "Pode estar pronto para ir ao minhocário. Confira com o técnico.");
      else if (n - b >= S.cfg.compRev * DAY) add("c.rev", "compost", 1, "🔄", "Revirar a compostagem", "Faz " + Math.floor((n - b) / DAY) + " dias sem revirar.");
    }
    return L.sort((a, b) => b.lv - a.lv);
  }
  function statusOf(m: string, AL: Alert[], T: Task[]) { const a = AL.filter((x) => x.m === m); if (a.length) return a[0].lv === 2 ? "r" : "y"; return T.some((t) => t.m === m && !t.done) ? "p" : "g"; }

  function actLabel(a: { m: string; k: string; c?: string | null; q?: number | null; x?: string | null }) {
    const d = act(a.m, a.k) || { e: M[a.m].e, n: a.k === "obs" ? (a.x === "at" ? "Peixes diferentes" : "Peixes bem") : a.k, q: undefined as any, ch: undefined as any };
    const c = a.c ? cropOf(a.c) : null;
    const u = c && d.q ? c.u : (d.q && d.q.u) || "";
    const x = a.x && d.ch ? (CH[d.ch].find((o) => o[0] === a.x) || [])[2] : "";
    return { e: (c ? c.e : M[a.m].e) + (d.e && d.e !== M[a.m].e ? d.e : ""), t: M[a.m].n + ": " + d.n.toLowerCase() + (c ? " " + c.n.toLowerCase() : "") + (a.q != null ? " · " + a.q + " " + u : "") + (x ? " · " + x : "") };
  }

  function answer(kind: string): Answer {
    const AL = alerts(), T = tasks(), n = now();
    if (kind === "hoje") { const p = T.filter((t) => !t.done); return p.length ? { t: "Hoje ainda falta: " + p.map((t) => t.n.toLowerCase()).join("; ") + ".", im: p.map((t) => t.e).join("") } : T.length ? { t: "Parabéns! Tudo de hoje está feito.", im: "✅" } : { t: "Ainda não tem tarefas. Escolha o que você tem no sítio.", im: "🏡" }; }
    if (kind === "peixes") {
      if (!has("peixes")) return { t: "Você não tem tanque de peixes cadastrado.", im: "🐟" }; if (!evs("peixes").length) return { t: "Ainda não tenho registros dos peixes.", im: "🐟" };
      const c = fishN(), f = cnt("peixes", "racao", d0()), a = last("peixes", "aguaq"), pa = AL.filter((x) => x.m === "peixes");
      return { t: (c != null ? "Pelos registros, tem " + c + " peixes no tanque. " : "") + (f ? "Hoje comeram " + f + (f > 1 ? " vezes. " : " vez. ") : "Hoje ainda não tem registro de comida. ") + (a ? "A água estava " + (a.x === "ok" ? "boa" : a.x === "at" ? "diferente" : "ruim") + " " + when(a.t) + ". " : "") + (pa.length ? "Atenção: " + pa.map((x) => x.t.toLowerCase()).join("; ") + "." : "Nenhum aviso."), im: "🐟" + (pa.length ? "⚠️" : "✅") };
    }
    if (kind === "horta") { if (!has("horta")) return { t: "Você não tem horta cadastrada.", im: "🥬" }; const e = evs("horta", "molhar", d0()).pop(); return e ? { t: "Sim. A horta foi molhada hoje às " + hm(e.t) + ".", im: "🥬💦✅" } : { t: "Hoje ainda não tem registro de rega na horta.", im: "🥬⏳" }; }
    if (kind === "ovos") { const a = sum("galinhas", "ovos", n - 7 * DAY) + sum("codornas", "ovos", n - 7 * DAY); if (!cnt("galinhas", "ovos") && !cnt("codornas", "ovos")) return { t: "Ainda não tenho registro de ovos.", im: "🥚" }; return { t: "Nos últimos 7 dias você pegou " + a + " ovos.", im: "🥚" }; }
    if (kind === "atencao") return AL.length ? { t: "Precisa de atenção: " + AL.map((x) => x.t.toLowerCase()).join("; ") + ".", im: AL.map((x) => x.e).join("") } : { t: "Pelos registros, está tudo certo.", im: "✅" };
    if (kind === "dinheiro") { const f = S.fin.filter((x) => x.t >= n - 7 * DAY); if (!f.length) return { t: "Ainda não tenho registro de dinheiro nesta semana.", im: "💰" }; const i = f.filter((x) => x.tp === "in").reduce((s, x) => s + x.val, 0), o = f.filter((x) => x.tp === "out").reduce((s, x) => s + x.val, 0); return { t: "Em 7 dias: recebeu " + money(i) + " e gastou " + money(o) + ". " + (i >= o ? "Sobrou " : "Faltou ") + money(Math.abs(i - o)) + ".", im: "💰" }; }
    const p = T.filter((t) => !t.done).length, lv = AL.length ? AL[0].lv : 0;
    return { t: (lv === 2 ? "O sítio precisa de ajuda. " : lv === 1 ? "O sítio precisa de atenção. " : "O sítio está bem. ") + (AL.length ? AL.map((x) => x.t).join("; ") + ". " : "") + (p ? (p > 1 ? "Faltam " + p + " tarefas hoje." : "Falta 1 tarefa hoje.") : "As tarefas de hoje estão feitas."), im: lv === 2 ? "🔴" : lv === 1 ? "🟡" : "🟢" };
  }

  /* ===================== PRODUÇÃO ===================== */
  function prod(a: number, b: number): ProdItem[] {
    const P: Record<string, ProdItem> = {}, add = (k: string, e: string, n: string, u: string, q: number) => { if (!q) return; P[k] = P[k] || { k, e, n, u, q: 0 }; P[k].q += q; };
    add("peixes", "🐟", "Peixes", "peixes", sum("peixes", "despesca", a, b)); add("ovos", "🥚", "Ovos de galinha", "ovos", sum("galinhas", "ovos", a, b)); add("ovosc", "🥚", "Ovos de codorna", "ovos", sum("codornas", "ovos", a, b));
    S.ev.forEach((e) => { if (e.k === "colher" && e.t >= a && e.t < b && e.c) { const c = cropOf(e.c); if (c) add(c.id, c.e, c.n, c.u, e.q || 0); } });
    return Object.values(P);
  }
  const dest = (k: string, a: number, b: number) => { const o: Record<string, number> = {}; S.ev.forEach((e) => { if (e.m === "prod" && e.c === k && e.t >= a && e.t < b) o[e.x as string] = (o[e.x as string] || 0) + (e.q || 0); }); return o; };

  const stg = (p: { c: string; t: number; st: number }) => { const cy = S.cfg.ciclo[p.c]; const a = cy ? Math.min(3, Math.floor(((now() - p.t) / DAY / cy) * 3)) : 0; return Math.max(p.st || 0, a); };
  const stageE = (p: { c: string; t: number; st: number }) => ["🌱", "🌿", "🌼", cropOf(p.c)!.e][stg(p)];

  function mini(m: string) {
    if (m === "peixes") { const c = fishN(); return c == null ? "toque aqui" : c + " peixes"; }
    if (m === "galinhas" || m === "codornas") { const o = sum(m, "ovos", d0()); return "🥚 " + o + " hoje"; }
    if (PLANT.includes(m)) { const p = S.plant.filter((x) => x.m === m); return p.length ? p.slice(0, 4).map((x) => stageE(x)).join(" ") : "sem plantio"; }
    if (m === "compost") return S.pile ? "dia " + Math.floor((now() - S.pile.t) / DAY) + " de " + S.cfg.compDias : "sem pilha";
    if (m === "minhoca") return "🪣 " + Math.max(0, sum("minhoca", "humus") - sum("minhoca", "usar")) + " de húmus";
    if (m === "agua") { const v = last("agua", "nivel"); return v ? CH.nivel.find((o) => o[0] === v.x)![2] : "sem registro"; }
    return cnt(m, "racao", d0()) ? "comeu hoje" : "não comeu";
  }

  return { has, evs, cnt, sum, last, fishN, tasks, alerts, statusOf, actLabel, answer, prod, dest, stg, stageE, mini };
}
export type Rules = ReturnType<typeof rules>;
export { A, CROPS, FIN };
