import { ALL_CROPS, A, CH, CROPS, DEST, FEED, FIN, M, MOD_KEYS, NIV, PLANT, RACAO_REF, cropOf } from "../catalog";
import { rules, money, when, type Alert, type Rules, type Task } from "../rules";
import { DAY, d0, now, type State } from "../state";
import { ME, S, SYNC, capsReady, isConta, syncSt, ui } from "../store";
import { Dots, Hdr, Logo, Semaforo, Stb, greet } from "./parts";

const Fonte = ({ children }: { children: React.ReactNode }) => <p className="fonte">{children}</p>;

/* ===================== SÍTIO ===================== */
export function VHome({ AL, T, Rr }: { AL: Alert[]; T: Task[]; Rr: Rules }) {
  const done = T.filter((t) => t.done).length, rec = S.recs.find((r) => !r.ok);
  const oi = greet();
  ui.say = oi + "! " + Rr.answer("geral").t + " Toque na figura para abrir cada parte do sítio.";
  let wq = ""; const a = Rr.last("peixes", "aguaq"); if (a) wq = a.x === "at" ? " turva" : a.x === "ruim" ? " suja" : "";
  const ped = ui.pedidos.filter((p) => p.status === "pendente");
  return (<>
    <Hdr t="Meu Sisteminha" sub={isConta() && ME && ME.name ? oi + ", " + ME.name + "!" : "Produzir, cuidar e acompanhar"} />
    <main key="home">
      <Semaforo AL={AL} />
      <button className="card" data-f="tab|dia" style={{ textAlign: "left" }}>
        <span className="row"><span style={{ fontSize: 34 }}>🌞</span><span className="grow"><h3>Meu dia na roça</h3><span className="sm">{done} de {T.length} feitas</span></span><span style={{ fontSize: 26 }}>➡</span></span>
        <Dots T={T} />
      </button>
      {ped.map((p) => <Pedido key={p.id} p={p} />)}
      {rec ? (
        <div className="card" style={{ borderColor: "var(--agua)" }}>
          <div className="row"><span style={{ fontSize: 36 }}>🧑‍🔬</span><div className="grow"><h3>Recado do técnico {M[rec.m]?.e}</h3><p>{rec.txt}</p></div></div>
          <div className="row"><button className="rd" data-f={"falar|" + rec.txt} aria-label="Ouvir recado">🔊</button><button className="go" data-f={"recok|" + rec.id}>✔ Entendi</button></div>
        </div>
      ) : null}
      <div className="sitio">
        <div className="ceu"><span>🌳</span><span>🏡</span><span>🌴</span><span className="sol">☀️</span></div>
        <div className="campo">
          {S.mods.map((m) => (
            <button key={m} className={"lote c-" + M[m].c + (m === "peixes" ? wq : "")} data-f={"go|mod|" + m}>
              <Stb c={Rr.statusOf(m, AL, T)} /><i>{M[m].e}</i>{M[m].n}<em>{Rr.mini(m)}</em>
            </button>
          ))}
          <button className="lote novo" data-f="go|perfil"><i>➕</i>Pôr mais</button>
        </div>
      </div>
      <div className="g3"><button className="big c-trato" data-f="go|comida"><i>🍽️</i>Comida</button><button className="big" data-f="go|prod"><i>🧺</i>Produção</button><button className="big" data-f="go|fin"><i>💰</i>Dinheiro</button></div>
    </main>
  </>);
}

function Pedido({ p }: { p: (typeof ui.pedidos)[number] }) {
  const nm = p.tecnico_nome || "Um técnico";
  return (
    <div className="card" style={{ borderColor: "var(--agua)" }}>
      <div className="row"><span style={{ fontSize: 36 }}>🧑‍🔬</span><div className="grow"><h3>{nm} quer ver os dados do sítio</h3><p className="sm">Só autorize se você conhece esse técnico.</p></div></div>
      <div className="row"><button className="rd" data-f={"falar|" + nm + " quer ver os dados do seu sítio. Só autorize se você conhece esse técnico."} aria-label="Ouvir pedido">🔊</button>
        <div className="g2 grow"><button className="go" data-f={"pedido|" + p.id + "|1"}>✔ Autorizar</button><button className="go alt" data-f={"pedido|" + p.id + "|0"}>✖ Não</button></div></div>
    </div>
  );
}

/* ===================== MEU DIA ===================== */
export function VDia({ T, Rr }: { T: Task[]; Rr: Rules }) {
  const done = T.filter((t) => t.done).length; ui.say = Rr.answer("hoje").t;
  return (<>
    <Hdr t="Meu dia na roça" sub={"🌞 " + new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} />
    <main key="dia">
      <div className="card"><div className="row"><span className="num" style={{ fontSize: 44 }}>{done}<small> de {T.length}</small></span><span className="grow"><Dots T={T} /></span></div></div>
      {T.length ? T.map((t) => (
        <div key={t.id} className={"tarefa" + (t.done ? " ok" : "")}>
          <span className="fig">{t.e}</span><b>{t.n}</b>
          <button className="rd" data-f={"falar|" + t.say} aria-label="Ouvir como fazer">🔊</button>
          <button className="chk" data-f={"task|" + t.id} aria-label={t.done ? "Feito" : "Marcar como feito"}>{t.done ? "✔" : ""}</button>
        </div>
      )) : <div className="card"><p>Escolha o que você tem no sítio para ver as tarefas.</p><button className="go" data-f="go|perfil">🏡 Escolher</button></div>}
      {T.length && done === T.length ? <div className="card" style={{ borderColor: "var(--ok)", textAlign: "center" }}><span style={{ fontSize: 56 }}>🎉</span><h2>Tudo feito hoje!</h2></div> : null}
    </main>
  </>);
}

function HistList({ list, nmax, Rr }: { list: State["ev"]; nmax: number; Rr: Rules }) {
  const L = list.slice(-nmax).reverse(); if (!L.length) return <p className="sm">Ainda não tem registro.</p>;
  return <>{L.map((e) => { const l = Rr.actLabel(e); return <div key={e.id} className="hist"><i>{Array.from(l.e).slice(0, 2).join("")}</i><b>{l.t.split(": ")[1] || l.t}</b><span>{when(e.t)}<br />{e.src === "voz" ? "🎤 voz" : "👆 toque"}</span></div>; })}</>;
}

/* ===================== MÓDULO ===================== */
export function VMod({ m, AL, T, Rr }: { m: string; AL: Alert[]; T: Task[]; Rr: Rules }) {
  const d = M[m], st = Rr.statusOf(m, AL, T), al = AL.filter((a) => a.m === m);
  const msg = ({ peixes: { g: "Peixes parecem bem, pelos registros", p: "Atenção à alimentação", y: "Atenção ao tanque", r: "Possível problema no tanque" } } as Record<string, Record<string, string>>)[m] || { g: "Tudo em dia", p: "Tem tarefa para fazer", y: "Precisa de atenção", r: "Precisa de cuidado" };
  ui.say = d.n + ". " + msg[st] + ". " + (al.length ? al.map((a) => a.t + ". " + a.tip).join(" ") : "") + " Toque na figura do que você fez.";
  let w: React.ReactNode = null;
  if (m === "peixes") {
    const c = Rr.fishN(), pe = Rr.last("peixes", "peso"), dias = S.cfg.fishT ? Math.floor((now() - S.cfg.fishT) / DAY) : null;
    const wk = dias == null ? null : Math.floor(dias / 7) + 1;
    w = (<>
      <div className="g3"><div className="stat"><i>🐟</i>{c == null ? "?" : c}<small>peixes</small></div><div className="stat"><i>📅</i>{dias == null ? "?" : dias}<small>dias no tanque</small></div><div className="stat"><i>⚖️</i>{pe ? pe.q + " g" : "?"}<small>último peso</small></div></div>
      <button className="go blue" data-f="contar">🎤 Contar como estão os peixes</button>
      {!S.easy ? (
        <div className="card"><h3>Referência técnica</h3>
          <p className="sm">{(wk && wk <= 14 ? "Semana " + wk + " de criação: " + RACAO_REF[wk - 1] + " g de ração por dia para 150 tilápias, no tanque padrão de cerca de 9 mil litros." : "Tabela de ração por semana disponível até a 14ª semana.") + (pe && c ? " Pela regra de 3% do peso vivo: " + Math.round(c * (pe.q || 0) * 0.03) + " g por dia (" + c + " peixes × " + pe.q + " g)." : "")}</p>
          <Fonte>Embrapa Meio-Norte, Documentos 259 (2019), perguntas 21 e 23. Alimentar no mínimo duas vezes ao dia; se sobrar ração 10 minutos depois, reduzir. Valores do tanque de referência: mudar dimensões, espécie ou densidade exige orientação técnica.</Fonte>
        </div>
      ) : null}
    </>);
  }
  if (PLANT.includes(m)) {
    const P = S.plant.filter((p) => p.m === m);
    w = P.length ? P.map((p) => {
      const c = cropOf(p.c)!, s = Rr.stg(p), E = ["🌱", "🌿", "🌼", c.e], N = ["Plantou", "Crescendo", "Formando", "Pronto"];
      return (
        <div key={p.id} className="card">
          <div className="row"><span style={{ fontSize: 40 }}>{c.e}</span><div className="grow"><h3>{c.n}</h3><span className="sm">plantou há {Math.floor((now() - p.t) / DAY)} dias</span></div><button className="rd" data-f={"fimplant|" + p.id} aria-label="Acabou este plantio">🗑️</button></div>
          <div className="linha">{E.map((e, i) => <Frag key={i}><span className={"et" + (i < s ? " pass" : i === s ? " now" : "")}><i>{e}</i>{N[i]}</span>{i < 3 ? <u>➜</u> : null}</Frag>)}</div>
          {s < 3 ? <button className="go alt" data-f={"cresceu|" + p.id}>➜ Cresceu</button> : <button className="go" data-f={"colherp|" + p.id}>🧺 Colhi</button>}
        </div>
      );
    }) : <div className="card"><p>Nada plantado aqui. Toque em 🌱 Plantei.</p></div>;
  }
  if (m === "compost") {
    const fl = (i: number) => <div className="linha">{[["🍂", "Restos"], ["♻️", "Composto"], ["🪱", "Minhocas"], ["🌱", "Adubo"]].map((x, j) => <Frag key={j}><span className={"et" + (j === i ? " now" : " pass")}><i>{x[0]}</i>{x[1]}</span>{j < 3 ? <u>➜</u> : null}</Frag>)}</div>;
    if (S.pile) {
      const dias = Math.floor((now() - S.pile.t) / DAY), pc = Math.min(100, (dias / S.cfg.compDias) * 100); const mk: number[] = [];
      for (let x = S.cfg.compRev; x < S.cfg.compDias; x += S.cfg.compRev) mk.push(x);
      w = (<div className="card">{fl(1)}
        <div className="row"><span className="num" style={{ fontSize: 48 }}>{dias}</span><div className="grow"><b>dias de pilha</b><div className="sm">de {S.cfg.compDias} · risco = dia de revirar</div></div></div>
        <div className="barra"><b style={{ width: pc + "%" }}></b>{mk.map((x) => <s key={x} style={{ left: (x / S.cfg.compDias) * 100 + "%" }}></s>)}</div>
        <Fonte>Prazo de {S.cfg.compDias} dias, revirando a cada {S.cfg.compRev}, vem de material informativo não oficial. Confirme com o técnico.</Fonte>
      </div>);
    } else w = <div className="card">{fl(0)}<p>Não tem pilha agora. Toque em 🍂 Comecei pilha.</p></div>;
  }
  if (m === "minhoca") {
    const hs = Math.max(0, Rr.sum("minhoca", "humus") - Rr.sum("minhoca", "usar"));
    w = (<div className="card"><div className="linha">{[["🍂", "Resíduo"], ["🪱", "Minhocas"], ["🪣", "Húmus"], ["🌱", "Plantas"]].map((x, j) => <Frag key={j}><span className="et pass"><i>{x[0]}</i>{x[1]}</span>{j < 3 ? <u>➜</u> : null}</Frag>)}</div>
      <div className="g2"><div className="stat"><i>🪣</i>{hs}<small>baldes guardados</small></div><div className="stat"><i>🌱</i>{Rr.sum("minhoca", "usar")}<small>baldes usados</small></div></div></div>);
  }
  if (m === "agua") {
    const v = Rr.last("agua", "nivel"), t0 = d0();
    w = (<div className="card">
      <div className="row"><div className="caixa"><b style={{ height: (v ? NIV[v.x as string] : 0) + "%" }}></b></div>
        <div className="grow"><h2>{v ? CH.nivel.find((o) => o[0] === v.x)![2] : "Sem registro"}</h2><p className="sm">{v ? "👤 Você informou · " + when(v.t) : "Toque em 📏 Olhei o nível"}</p><p className="sm">📡 Sem sensor ligado</p></div></div>
      <div className="g2"><div className="stat"><i>💦</i>{Rr.sum("agua", "irrigar", t0)} L<small>usados hoje (informado)</small></div><div className="stat"><i>🚰</i>{Rr.sum("agua", "repor", t0)} L<small>repostos hoje (informado)</small></div></div>
      {S.easy ? null : <Fonte>Documentos 259, pergunta 19: usar no máximo mil litros por dia de um tanque de cerca de 9 mil litros, repondo o que foi retirado. A pergunta 17 cita 500 a 800 litros por dia para os cultivos. Limite cadastrado: {S.cfg.aguaMax} L.</Fonte>}
    </div>);
  }
  if (["galinhas", "codornas"].includes(m)) { const n = now(); w = <div className="g2"><div className="stat"><i>🥚</i>{Rr.sum(m, "ovos", d0())}<small>ovos hoje</small></div><div className="stat"><i>🧺</i>{Rr.sum(m, "ovos", n - 7 * DAY)}<small>ovos em 7 dias</small></div></div>; }
  const acts = A[m].filter((a) => !(m === "compost" && ((a.k === "iniciar" && S.pile) || (a.k !== "iniciar" && !S.pile))));
  return (<>
    <Hdr t={d.e + " " + d.n} />
    <main key={"mod-" + m}>
      <div className="card" style={{ flexDirection: "row", alignItems: "center" }}><Stb c={st} /><h3 className="grow">{msg[st]}</h3></div>
      {al.map((a) => <div key={a.id} className="card" style={{ borderColor: a.lv === 2 ? "var(--ruim)" : "var(--aten)" }}><div className="row"><span style={{ fontSize: 34 }}>{a.e}</span><div className="grow"><h3>{a.t}</h3><p className="sm">{a.tip}</p></div></div></div>)}
      {w}
      <h2>O que você fez?</h2>
      <div className="g2">{acts.map((a) => <button key={a.k} className={"big " + (a.bad ? "bad" : "c-" + d.c)} data-f={"act|" + m + "|" + a.k}><i>{a.e}{a.bad && a.k === "morte" ? "✖" : ""}</i>{a.n}</button>)}</div>
      <div className="card"><h3>Últimos registros</h3><HistList list={Rr.evs(m)} nmax={S.easy ? 5 : 20} Rr={Rr} /></div>
    </main>
  </>);
}
import { Fragment as Frag } from "react";

/* ===================== COMIDA ===================== */
export function VComida({ Rr }: { Rr: Rules }) {
  const L = FEED.filter(Rr.has); ui.say = "Hoje já deu comida? Toque em sim para cada bicho que já comeu.";
  return (<>
    <Hdr t="🍽️ Comida dos bichos" />
    <main key="comida">
      {L.length ? L.map((m) => {
        const c = Rr.cnt(m, "racao", d0()), q = Rr.sum(m, "racao", d0());
        return (
          <div key={m} className="card" style={c ? { borderColor: "var(--ok)", background: "#e3f5e5" } : undefined}>
            <div className="row"><span style={{ fontSize: 64, lineHeight: 1 }}>{M[m].e}</span><div className="grow"><h2>Hoje já deu comida?</h2><p className="sm">{c ? "✔ " + c + (c > 1 ? " vezes" : " vez") + " hoje" + (q ? " · " + q + " g informados" : "") : "⏳ sem registro hoje"}</p></div></div>
            <div className="g2"><button className="go" data-f={"act|" + m + "|racao"}>✔ Sim</button><button className="go alt" data-f="falar|Não esqueça de dar comida e água limpa. Depois volte aqui e toque em sim.">⏳ Ainda não</button></div>
          </div>
        );
      }) : <div className="card"><p>Você não cadastrou bichos.</p><button className="go" data-f="go|perfil">➕ Pôr no sítio</button></div>}
      <Fonte>A quantidade certa depende da espécie, da idade e do peso. Siga o técnico ou o rótulo da ração.</Fonte>
    </main>
  </>);
}

function per() { const n = now(), d = ui.per * DAY; return { a: n - d, b: n + 1, pa: n - 2 * d, pb: n - d, l1: ui.per === 7 ? "Semana passada" : "Mês passado", l2: ui.per === 7 ? "Esta semana" : "Este mês" }; }
const Seg = () => <div className="seg"><button data-f="per|7" className={ui.per === 7 ? "on" : ""}>7 dias</button><button data-f="per|30" className={ui.per === 30 ? "on" : ""}>30 dias</button></div>;
function Trend({ a, b }: { a: number; b: number }) {
  if (!a && !b) return <span className="tr n">sem registro</span>; if (!b) return <span className="tr n">sem dados antes</span>;
  return a > b ? <span className="tr u">▲ subiu</span> : a < b ? <span className="tr d">▼ caiu</span> : <span className="tr n">＝ igual</span>;
}
function Cmp({ e, nm, a, b, u, P }: { e: string; nm: string; a: number; b: number; u: string; P: ReturnType<typeof per> }) {
  const sc = Math.max(1, Math.ceil(Math.max(a, b) / 10)), ic = (q: number) => (q ? e.repeat(Math.max(1, Math.round(q / sc))) : "—");
  return (<div className="card"><div className="row"><h3 className="grow">{e} {nm}</h3><Trend a={a} b={b} /></div>
    <div className="cmp"><span className="sm">{P.l1}</span><span className="ic">{ic(b)}</span><span className="n">{b}</span><span className="sm"><b>{P.l2}</b></span><span className="ic">{ic(a)}</span><span className="n">{a}</span></div>
    <span className="sm">{sc > 1 ? "cada " + e + " = " + sc + " " + u : u}</span></div>);
}

/* ===================== PRODUÇÃO ===================== */
export function VProd({ Rr }: { Rr: Rules }) {
  const P = per(), L = Rr.prod(P.a, P.b);
  ui.say = "Produção do sítio. " + (L.length ? L.map((p) => p.q + " " + p.u + " de " + p.n.toLowerCase()).join("; ") + "." : "Ainda não tem produção registrada neste período.") + " Para contar para onde foi, toque no botão verde.";
  const fn = Rr.fishN();
  return (<>
    <Hdr t="🧺 Produção" />
    <main key="prod">
      <Seg />
      {L.length ? L.map((p) => { const d = Rr.dest(p.k, P.a, P.b); return (
        <div key={p.k} className="card"><div className="row"><span style={{ fontSize: 46 }}>{p.e}</span><div className="grow"><h3>{p.n}</h3><span className="sm">{p.k === "peixes" ? "tirados do tanque" : "colhido no período"}</span></div><span className="num" style={{ fontSize: 40 }}>{p.q}<small> {p.u}</small></span></div>
          <div className="row wrap">{DEST.map((x) => <span key={x[0]} className="tr n">{x[1]} {d[x[0]] || 0}</span>)}</div></div>); })
        : <div className="card"><p>Ainda não tem produção registrada neste período.</p></div>}
      {Rr.has("peixes") ? <div className="card"><div className="row"><span style={{ fontSize: 40 }}>🐟</span><div className="grow"><h3>Peixes no tanque</h3><span className="sm">estimado pelos registros</span></div><span className="num" style={{ fontSize: 36 }}>{fn == null ? "?" : fn}</span></div></div> : null}
      <button className="go" data-f="destino">📦 Para onde foi?</button>
      <Fonte>Primeiro a comida da família. O que sobrar pode ser vendido ou doado.</Fonte>
    </main>
  </>);
}

/* ===================== DINHEIRO ===================== */
export function VFin({ Rr }: { Rr: Rules }) {
  const P = per(), f = S.fin.filter((x) => x.t >= P.a), i = f.filter((x) => x.tp === "in").reduce((s, x) => s + x.val, 0), o = f.filter((x) => x.tp === "out").reduce((s, x) => s + x.val, 0), mx = Math.max(i, o, 1);
  const by: Record<string, number> = {}; f.filter((x) => x.tp === "out").forEach((x) => { by[x.cat] = (by[x.cat] || 0) + x.val; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3);
  ui.say = Rr.answer("dinheiro").t + " Para anotar, toque em recebi ou gastei.";
  return (<>
    <Hdr t="💰 Dinheiro" />
    <main key="fin">
      <div className="g2"><button className="big c-planta" data-f="fin|in"><i>💰</i>Recebi</button><button className="big c-trato" data-f="fin|out"><i>🛒</i>Gastei</button></div>
      <Seg />
      <div className="card">
        <div className="hbar"><span style={{ width: 92 }}>💰 Recebi</span><b style={{ width: (i / mx) * 45 + "%", background: "var(--ok)" }}></b>{money(i)}</div>
        <div className="hbar"><span style={{ width: 92 }}>🛒 Gastei</span><b style={{ width: (o / mx) * 45 + "%", background: "var(--trato)" }}></b>{money(o)}</div>
        <div className="row"><Stb c={i >= o ? "g" : "y"} /><h2>{f.length ? (i >= o ? "Sobrou " : "Faltou ") + money(Math.abs(i - o)) : "Sem registro"}</h2></div>
      </div>
      {top.length ? <div className="card"><h3>Onde mais gastou</h3>{top.map((t) => { const c = FIN.out.find((x) => x[0] === t[0]) || ["", "🛒", "Outro"]; return <div key={t[0]} className="hbar"><span style={{ fontSize: 30 }}>{c[1]}</span><span className="grow">{c[2]}</span>{money(t[1])}</div>; })}</div> : null}
      <div className="card"><h3>Últimos</h3>{f.length ? f.slice(-6).reverse().map((x) => { const c = FIN[x.tp].find((y) => y[0] === x.cat) || ["", "💵", "Outro"]; return <div key={x.id} className="hist"><i>{c[1]}</i><b>{(x.tp === "in" ? "▲ " : "▼ ") + c[2] + " · " + money(x.val)}</b><span>{when(x.t)}</span></div>; }) : <p className="sm">Ainda não tem registro.</p>}</div>
    </main>
  </>);
}

/* ===================== PAINEL ===================== */
export function VPainel({ AL, Rr }: { AL: Alert[]; Rr: Rules }) {
  const P = per(), S2 = (m: string, k: string) => [Rr.sum(m, k, P.a, P.b), Rr.sum(m, k, P.pa, P.pb)];
  const h: React.ReactNode[] = []; const add = (e: string, nm: string, v: number[], u: string) => { if (v[0] || v[1]) h.push(<Cmp key={nm} e={e} nm={nm} a={v[0]} b={v[1]} u={u} P={P} />); };
  if (Rr.has("galinhas")) {
    add("🥚", "Ovos de galinha", S2("galinhas", "ovos"), "ovos");
    const days: [number, number][] = []; for (let i = 6; i >= 0; i--) days.push([d0() - i * DAY, Rr.sum("galinhas", "ovos", d0() - i * DAY, d0() - (i - 1) * DAY)]); const mx = Math.max(1, ...days.map((d) => d[1]));
    h.push(<div key="ovosdia" className="card"><h3>🥚 Ovos por dia</h3><div className="cols">{days.map((d, i) => <div key={i}>{d[1]}<b style={{ height: (d[1] / mx) * 80 + "%" }}></b></div>)}</div><div className="colsl">{days.map((d, i) => <span key={i}>{i === 6 ? "hoje" : new Date(d[0]).toLocaleDateString("pt-BR", { weekday: "short" }).slice(0, 3)}</span>)}</div></div>);
  }
  if (Rr.has("codornas")) add("🥚", "Ovos de codorna", S2("codornas", "ovos"), "ovos");
  if (Rr.has("peixes")) add("🐟", "Peixes pescados", S2("peixes", "despesca"), "peixes");
  const pa = Rr.prod(P.a, P.b), pb = Rr.prod(P.pa, P.pb);
  [...new Set(pa.concat(pb).map((p) => p.k))].forEach((k) => { if (["ovos", "ovosc", "peixes"].includes(k)) return; const x = pa.find((p) => p.k === k), y = pb.find((p) => p.k === k), r = (x || y)!; add(r.e, r.n + " colhido", [x ? x.q : 0, y ? y.q : 0], r.u); });
  FEED.forEach((m) => { if (Rr.has(m) && m !== "minhoca") add("🌾", "Ração: " + M[m].n.toLowerCase() + " (informada)", S2(m, "racao").map((v) => Math.round(v / 100) / 10), "kg"); });
  if (Rr.has("agua")) add("💧", "Água usada (informada)", S2("agua", "irrigar"), "litros");
  const fi = (tp: string, a: number, b: number) => Math.round(S.fin.filter((x) => x.tp === tp && x.t >= a && x.t < b).reduce((s, x) => s + x.val, 0));
  add("💰", "Dinheiro recebido", [fi("in", P.a, P.b), fi("in", P.pa, P.pb)], "reais"); add("🛒", "Dinheiro gasto", [fi("out", P.a, P.b), fi("out", P.pa, P.pb)], "reais");
  const perd = (a: number, b: number) => Rr.sum("peixes", "morte", a, b) + PLANT.reduce((s, m) => s + Rr.sum(m, "perda", a, b), 0) + S.ev.filter((e) => e.m === "prod" && e.x === "perd" && e.t >= a && e.t < b).reduce((s, e) => s + (e.q || 0), 0);
  add("🥀", "Perdas (peixes, colheita, estragou)", [perd(P.a, P.b), perd(P.pa, P.pb)], "unidades");
  ui.say = "Painel do sítio. " + Rr.answer("geral").t + " As figuras mostram o período de antes em cima e o de agora embaixo.";
  return (<>
    <Hdr t="📊 Painel" />
    <main key="painel">
      <Semaforo AL={AL} /><Seg />
      {h.length ? h : <div className="card"><p>Ainda não tem registros para mostrar.</p></div>}
      {S.easy ? null : <div className="card"><h3>Todos os registros</h3><HistList list={S.ev.filter((e) => M[e.m])} nmax={40} Rr={Rr} /></div>}
    </main>
  </>);
}

/* ===================== AVISOS ===================== */
export function VAvisos({ AL, Rr }: { AL: Alert[]; Rr: Rules }) {
  const lv = AL.length ? AL[0].lv : 0; ui.say = Rr.answer("atencao").t;
  return (<>
    <Hdr t="🔔 Avisos" />
    <main key="avisos">
      <div className={"sema " + ["g", "y", "r"][lv]}><Stb c={["g", "y", "r"][lv]} /><span className="grow"><strong>{["Tudo certo!", "Atenção!", "Precisa de cuidado!"][lv]}</strong></span><span style={{ fontSize: 44 }}>{["😀", "😐", "😟"][lv]}</span></div>
      {AL.map((a) => (
        <div key={a.id} className="card" style={{ borderColor: a.lv === 2 ? "var(--ruim)" : "var(--aten)" }}>
          <div className="row"><Stb c={a.lv === 2 ? "r" : "y"} /><span style={{ fontSize: 52, lineHeight: 1 }}>{a.e}</span><h2 className="grow">{a.t}</h2></div>
          <p>{a.tip}</p>
          <div className="row"><button className="rd" data-f={"falar|" + a.t + ". " + a.tip} aria-label="Ouvir aviso">🔊</button><button className="go" data-f={"fix|" + a.id}>✔ Resolvido</button></div>
        </div>
      ))}
      <Fonte>Os avisos vêm só dos seus registros e dos limites cadastrados. O aplicativo não mede nada sozinho e não diz qual é a doença.</Fonte>
    </main>
  </>);
}

/* ===================== ZÉ ===================== */
export function VZe() {
  const P = ui.pend, mic = ui.mic;
  ui.say = "Eu sou o Zé. " + (mic ? "Aperte o microfone e fale." : "Toque numa pergunta.") + " Por exemplo: hoje coloquei comida para as galinhas e colhi dez ovos.";
  const q = [["hoje", "🌞", "Hoje"], ["peixes", "🐟", "Peixes"], ["horta", "🥬", "Horta"], ["ovos", "🥚", "Ovos"], ["atencao", "⚠️", "Atenção"], ["dinheiro", "💰", "Dinheiro"]];
  const ex = ui.ctx === "peixes" ? ["Os peixes estão espertos e comendo bem", "Morreram dois peixes e a água está estranha"] : ["Hoje coloquei comida para as galinhas e colhi dez ovos", "Molhei a horta e colhi cinco pés de alface", "Vendi uma dúzia de ovos por dez reais"];
  const Rr = rules(S); const heard = (ui.heard + " " + ui.partial).trim();
  return (<>
    <Hdr t="🤠 Zé do Sisteminha" />
    <main key="ze">
      {ui.zlog.length ? ui.zlog.map((l, i) => l.who === "eu"
        ? <div key={i} className="ze"><div className="fala eu">🗣️ {l.t}</div></div>
        : <div key={i} className="ze"><span className="av">🤠</span><div className="fala">{l.im ? <div className="im">{l.im}</div> : null}{l.t}</div></div>)
        : <div className="ze"><span className="av">🤠</span><div className="fala">{ui.ctx === "peixes" ? "Conte como estão os peixes." : "Bom dia! Vamos cuidar da nossa propriedade? Fale o que você fez ou pergunte."}</div></div>}
      {P ? (
        <div className="card" style={{ borderColor: "var(--folha)" }}>
          {P.acts.map((a, i) => { const l = Rr.actLabel(a); return <div key={"a" + i} className="hist"><i>{Array.from(l.e).slice(0, 2).join("")}</i><b>{l.t}</b></div>; })}
          {P.fin.map((f, i) => { const c = FIN[f.tp as "in" | "out"].find((y) => y[0] === f.cat) || ["", "💵", "Outro"]; return <div key={"f" + i} className="hist"><i>{c[1]}</i><b>{(f.tp === "in" ? "Recebi " : "Gastei ") + money(f.val) + " · " + c[2]}</b></div>; })}
          <div className="g2"><button className="go" data-f="pend|1">✔ Guardar</button><button className="go alt" data-f="pend|0">✖ Não</button></div>
        </div>
      ) : null}
      {mic ? (<>
        <button className={"micg" + (ui.lis ? " on" : "")} data-f="mic" aria-label={ui.lis ? "Parar" : "Falar"}>{ui.lis ? "⏹" : "🎤"}</button>
        <p id="heard" style={{ textAlign: "center", minHeight: 24 }}>{ui.lis ? heard || "Estou ouvindo…" : "Aperte e fale"}</p>
      </>) : <Fonte>🎤 O microfone não está disponível nesta tela. Use as figuras e as frases de exemplo abaixo.</Fonte>}
      <div className="g3">{q.map((x) => <button key={x[0]} className="big" data-f={"perg|" + x[0]}><i>{x[1]}</i>{x[2]}</button>)}</div>
      <h3>Frases de exemplo</h3>
      {ex.map((e) => <button key={e} className="chip" data-f={"frase|" + e}>💬 {e}</button>)}
      {S.easy ? null : (<><label htmlFor="zetxt">Escrever para o Zé<input id="zetxt" type="text" placeholder="Digite e toque em enviar" /></label><button className="go alt" data-f="zetxt">Enviar</button></>)}
      <Fonte>Entendimento por regras no próprio aparelho, sem internet. O Zé só responde com base nos seus registros.</Fonte>
    </main>
  </>);
}

/* ===================== PERFIL ===================== */
export function VPerfil() {
  ui.say = "Aqui você escolhe o que tem no sítio, liga ou desliga o som e decide se o técnico pode ver seus dados.";
  const tot = S.ev.length + S.fin.length, conta = isConta();
  const ped = ui.pedidos.filter((p) => p.status === "pendente"), aut = ui.pedidos.filter((p) => p.status === "autorizado");
  const onl = typeof navigator === "undefined" || navigator.onLine !== false;
  return (<>
    <Hdr t="👤 Meu perfil" />
    <main key="perfil">
      <div className="card">
        <div className="row">
          {conta && ME && ME.avatarUrl ? <img src={ME.avatarUrl} alt="" style={{ width: 56, height: 56, borderRadius: "50%" }} /> : <span style={{ fontSize: 48, lineHeight: 1 }}>👨‍🌾</span>}
          <div className="grow"><h2>{conta ? (ME && (ME.name || ME.email)) || "Minha conta" : "Sem conta"}</h2><span className="sm" id="sync">{SYNC[conta ? syncSt : "local"]}</span></div>
        </div>
        <button className="go alt" data-f="sair">🚪 {conta ? "Sair" : "Sair e entrar com conta"}</button>
        {conta ? null : <Fonte>Ao sair sem conta, os registros deste aparelho são apagados.</Fonte>}
      </div>
      <div className="g2"><button className={"big" + (S.easy ? " sel" : "")} data-f="modo|1"><i>👨‍🌾</i>Modo fácil</button><button className={"big" + (!S.easy ? " sel" : "")} data-f="modo|0"><i>🧑‍🔬</i>Modo técnico</button></div>
      <h2>O que tem no meu sítio</h2>
      <div className="g3">{MOD_KEYS.map((m) => <button key={m} className={"big" + (S.mods.includes(m) ? " sel" : "")} data-f={"tmod|" + m}><i>{M[m].e}</i>{M[m].n}{S.mods.includes(m) ? " ✔" : ""}</button>)}</div>
      <div className="g2"><button className={"big" + (!S.mute ? " sel" : "")} data-f="mute"><i>{S.mute ? "🔇" : "🔊"}</i>{S.mute ? "Som desligado" : "Som ligado"}</button><button className={"big" + (S.share ? " sel" : "")} data-f="share"><i>{S.share ? "🤝" : "🔒"}</i>{S.share ? "Técnico pode ver" : "Técnico não vê"}</button></div>
      {ped.map((p) => <Pedido key={p.id} p={p} />)}
      {conta && aut.length ? (
        <div className="card"><h3>🧑‍🔬 Técnicos autorizados</h3>
          {aut.map((p) => <div key={p.id} className="hist"><i>🤝</i><b>{p.tecnico_nome || "Técnico"}</b><button className="go alt" style={{ width: "auto", minHeight: 48, fontSize: 16 }} data-f={"pedido|" + p.id + "|0"}>✖ Tirar</button></div>)}
          {S.share ? null : <p className="sm">🔒 Com "Técnico não vê", nenhum técnico vê os dados agora.</p>}
        </div>
      ) : null}
      <div className="card"><div className="row"><span style={{ fontSize: 34 }}>📱</span><div className="grow"><h3>{tot} registros guardados neste aparelho</h3><p className="sm">{(onl ? "📶 Com internet" : "✖ Sem internet") + " · " + (conta ? "cópia salva na sua conta a cada registro" : "entre com a conta para salvar fora do aparelho") + "."}</p></div></div></div>
      <button className="go blue" data-f="go|tec">🧑‍🔬 Área do técnico</button>
      {ui.wipe ? (
        <div className="card" style={{ borderColor: "var(--ruim)" }}><h3>Apagar tudo e começar de novo?</h3><div className="g2"><button className="go danger" data-f="wipe|1">✔ Sim</button><button className="go alt" data-f="wipe|0">✖ Não</button></div></div>
      ) : <button className="go alt" data-f="wipe">🗑️ Apagar tudo</button>}
      <div className="card"><h3>Fontes e limites desta versão</h3>
        <Fonte><b>Oficial:</b> Sisteminha Embrapa – UFU – FAPEMIG, Módulo 1: tanque de peixes. Embrapa Meio-Norte, Documentos 259, 2019. Dele vêm: alimentar os peixes no mínimo duas vezes ao dia, cal e gesso todo dia, limpeza semanal do sedimentador, reposição de água e tabela de ração.</Fonte>
        <Fonte><b>Não oficial:</b> site sisteminhaembrapa.org. Dele vêm os 45 dias de compostagem com revolvimento a cada 15. O documento oficial só mostra pilhas montadas com 15 dias de intervalo, sem fixar o prazo total. Por isso esse prazo é ajustável na área do técnico.</Fonte>
        <Fonte><b>Ainda falta conectar:</b> lembretes com o aplicativo fechado, fotos e sensores.</Fonte>
      </div>
    </main>
  </>);
}

/* ===================== TÉCNICO ===================== */
export function VTec() {
  ui.say = "Área do técnico.";
  const conta = isConta(), tec = ui.tec, remote = !!(tec.sel && tec.S);
  const T0: State = remote ? tec.S! : S;
  const Rr = rules(T0), AL = Rr.alerts(), T = Rr.tasks();
  const sit = tec.sitios.find((x) => x.agricultor_id === tec.sel);
  const topo = conta ? (
    <div className="card" style={{ borderColor: "var(--agua)" }}>
      {tec.isTec === false ? (<>
        <div className="row"><span style={{ fontSize: 40 }}>🧑‍🔬</span><div className="grow"><h3>Você é técnico?</h3><p className="sm">Com o perfil de técnico, você vê os sítios cujo agricultor autorizou.</p></div></div>
        <button className="go blue" data-f="soutec">🧑‍🔬 Sou técnico</button>
      </>) : tec.isTec ? (<>
        <h3>Sítios</h3>
        <div className="g2">
          <button className={"big" + (!tec.sel ? " sel" : "")} data-f="sitio|eu"><i>📱</i>Este aparelho</button>
          {tec.sitios.filter((x) => x.status === "autorizado").map((x) => <button key={x.agricultor_id} className={"big" + (tec.sel === x.agricultor_id ? " sel" : "")} data-f={"sitio|" + x.agricultor_id}><i>🏡</i>{x.nome || x.email || "Sítio"}</button>)}
        </div>
        {tec.sitios.filter((x) => x.status !== "autorizado").map((x) => <div key={x.agricultor_id} className="hist"><i>{x.status === "pendente" ? "⏳" : "✖"}</i><b>{x.email}</b><span>{x.status === "pendente" ? "esperando o agricultor" : "sem autorização"}</span></div>)}
        <label htmlFor="tecemail">Pedir acesso pelo e-mail do agricultor<input id="tecemail" type="email" autoComplete="off" placeholder="agricultor@email.com" /></label>
        <button className="go alt" data-f="pediracesso">📨 Pedir acesso</button>
      </>) : <p className="sm">{tec.loading ? "⏳ Carregando…" : "Sem internet para ver os sítios autorizados."}</p>}
      {tec.msg ? <p className="sm">{tec.msg}</p> : null}
    </div>
  ) : null;
  if (tec.sel && !tec.S) return (<><Hdr t="🧑‍🔬 Área do técnico" /><main key="tec-load">{topo}<div className="card"><p>⏳ Abrindo o sítio…</p></div></main></>);
  if (!remote && !S.share) return (<>
    <Hdr t="🧑‍🔬 Área do técnico" />
    <main key="tec">{topo}
      <div className="card" style={{ borderColor: "var(--aten)" }}><div className="row"><span style={{ fontSize: 40 }}>🔒</span><div className="grow"><h3>Este sítio não autorizou</h3><p className="sm">Os dados só aparecem aqui quando o agricultor autoriza.</p></div></div><button className="go" data-f="share">🤝 Autorizar (como agricultor)</button></div>
    </main>
  </>);
  const P = per(), pr = Rr.prod(P.a, P.b), n = now(), m30 = n - 30 * DAY;
  const rec: [string, number][] = [["Mortes de peixes", Rr.sum("peixes", "morte", m30)], ["Registros de praga", PLANT.reduce((s, m) => s + Rr.cnt(m, "praga", m30), 0)], ["Bomba parada", T0.ev.filter((e) => e.k === "bomba" && e.x === "ruim" && e.t >= m30).length], ["Água do tanque diferente ou ruim", T0.ev.filter((e) => e.k === "aguaq" && e.x !== "ok" && e.t >= m30).length], ["Perdas de colheita", PLANT.reduce((s, m) => s + Rr.sum(m, "perda", m30), 0)]];
  const tabs = [["ind", "Indicadores"], ["rec", "Visitas"], ["par", "Parâmetros"]];
  const f = (id: string, l: string, v: number | null | undefined) => <label key={id} htmlFor={id}>{l}<input id={id} type="number" min="0" defaultValue={v == null ? "" : v} /></label>;
  let b: React.ReactNode = null;
  if (ui.tecTab === "ind") b = (<>
    <div className="card"><h3>Produção ({ui.per} dias)</h3><Seg /><div className="tw"><table><tbody><tr><th>Produto</th><th className="r">Qtd.</th><th>Un.</th></tr>{pr.length ? pr.map((p) => <tr key={p.k}><td>{p.e} {p.n}</td><td className="r">{p.q}</td><td>{p.u}</td></tr>) : <tr><td colSpan={3}>Sem registros</td></tr>}</tbody></table></div></div>
    <div className="card"><h3>Pendências de hoje</h3>{T.filter((t) => !t.done).length ? T.filter((t) => !t.done).map((t) => <div key={t.id} className="hist"><i>{t.e}</i><b>{t.n}</b></div>) : <p className="sm">Nenhuma.</p>}</div>
    <div className="card"><h3>Avisos ativos</h3>{AL.length ? AL.map((a) => <div key={a.id} className="hist"><i>{a.e}</i><b>{a.t}</b></div>) : <p className="sm">Nenhum.</p>}</div>
    <div className="card"><h3>Problemas recorrentes (30 dias)</h3><div className="tw"><table><tbody>{rec.map((r) => <tr key={r[0]}><td>{r[0]}</td><td className="r">{r[1]}</td></tr>)}</tbody></table></div></div>
    <div className="card"><h3>Dados brutos</h3><p className="sm">Copia todos os registros em JSON para colar em outro sistema.</p><button className="go alt" data-f="copiar">📋 Copiar registros</button></div>
  </>);
  if (ui.tecTab === "rec") b = (<>
    <div className="card"><h3>Registrar visita</h3><label htmlFor="vtxt">O que foi visto<textarea id="vtxt" rows={3}></textarea></label><button className="go" data-f="visita">✔ Guardar visita</button>
      {T0.visits.slice().reverse().map((v) => <div key={v.id} className="hist"><i>📋</i><b>{v.txt}</b><span>{when(v.t)}</span></div>)}</div>
    <div className="card"><h3>Nova recomendação</h3><label htmlFor="rmod">Módulo<select id="rmod">{T0.mods.map((m) => <option key={m} value={m}>{M[m].n}</option>)}</select></label><label htmlFor="rtxt">Recado curto (o agricultor vai ouvir)<textarea id="rtxt" rows={3}></textarea></label><button className="go" data-f="recom">✔ Enviar ao agricultor</button>
      {T0.recs.slice().reverse().map((r) => <div key={r.id} className="hist"><i>{M[r.m]?.e}</i><b>{r.txt}</b><span>{r.ok ? "✔ entendido" : "⏳ não visto"}</span></div>)}</div>
  </>);
  if (ui.tecTab === "par") b = (<>
    <div className="card" key={"par-" + (tec.sel || "eu") + "-" + JSON.stringify(T0.cfg)}><h3>Parâmetros dos avisos</h3>
      {f("c_sedDias", "Limpeza do sedimentador a cada (dias). Oficial: semanal", T0.cfg.sedDias)}
      {f("c_aguaMax", "Máximo de água tirada do tanque por dia (L). Oficial: mil litros para tanque de ~9 mil L", T0.cfg.aguaMax)}
      {f("c_mort", "Avisar se morrerem tantos peixes em 3 dias. Sem valor oficial: definir pelo técnico", T0.cfg.mort)}
      {f("c_compDias", "Dias de compostagem. Fonte não oficial: 45", T0.cfg.compDias)}
      {f("c_compRev", "Revirar a cada (dias). Fonte não oficial: 15", T0.cfg.compRev)}
      {f("c_fishN", "Peixes colocados no tanque", T0.cfg.fishN)}
    </div>
    <div className="card" key={"cic-" + (tec.sel || "eu") + "-" + JSON.stringify(T0.cfg.ciclo)}><h3>Dias até a colheita, por cultura</h3><p className="sm">Em branco, o agricultor avança as fases tocando em "Cresceu". Preencha conforme variedade e região.</p>
      <div className="g2">{ALL_CROPS.map((c) => f("y_" + c[0], c[1] + " " + c[2], T0.cfg.ciclo[c[0]]))}</div></div>
    <button className="go" data-f="salvapar">✔ Guardar parâmetros</button>
  </>);
  return (<>
    <Hdr t="🧑‍🔬 Área do técnico" sub={remote ? "Sítio de " + (sit?.nome || sit?.email || "agricultor") + " · autorizado" : "Sítio deste aparelho · autorizado"} />
    <main key={"tec-" + (tec.sel || "eu")}>
      {topo}
      <div className="seg">{tabs.map((t) => <button key={t[0]} data-f={"tectab|" + t[0]} className={ui.tecTab === t[0] ? "on" : ""}>{t[1]}</button>)}</div>
      {b}
    </main>
  </>);
}

/* ===================== ENTRADA ===================== */
const GoogleG = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.730-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" /><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.930-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" /><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" /><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" /></svg>
);
export function VLogin() {
  ui.say = "Meu Sisteminha. Para os seus registros ficarem salvos, toque em entrar com Google ou entrar com e-mail. Se preferir, entre sem conta.";
  const L = ui.login, busy = ui.busy;
  const capa = (<><Logo /><h2>Meu Sisteminha</h2><p style={{ font: "800 18px var(--display)", color: "var(--agua)" }}>Agricultura Familiar Inteligente</p></>);
  let body: React.ReactNode;
  if (busy && !L) body = <button className="go" disabled>🔐 Abrindo seus registros…</button>;
  else if (L === "email") body = (<>
    <label htmlFor="lemail" style={{ width: "100%", textAlign: "left" }}>📧 Seu e-mail<input id="lemail" type="email" autoComplete="email" inputMode="email" defaultValue={ui.loginMsg.includes("@") ? ui.loginMsg : ""} /></label>
    {ui.loginMsg && !ui.loginMsg.includes("@") ? <p className="sm">{ui.loginMsg}</p> : null}
    <button className="go" data-f="link" disabled={busy}>📬 {busy ? "Enviando…" : "Receber link no e-mail"}</button>
    <button className="go alt" data-f="senha" disabled={busy}>🔑 Usar senha</button>
    <button className="go alt" data-f="loginback">⬅ Voltar</button>
  </>);
  else if (L === "senha") body = (<>
    <p className="sm">📧 {ui.loginMsg}</p>
    <label htmlFor="lsenha" style={{ width: "100%", textAlign: "left" }}>🔑 Senha<input id="lsenha" type="password" autoComplete="current-password" /></label>
    <button className="go" data-f="entrar" disabled={busy}>🔐 {busy ? "Entrando…" : "Entrar"}</button>
    <button className="go alt" data-f="criar" disabled={busy}>➕ Criar conta</button>
    <button className="go alt" data-f="loginback">⬅ Voltar</button>
  </>);
  else if (L === "link" || L === "confirme") body = (<>
    <div className="card" style={{ borderColor: "var(--folha)", width: "100%" }}><span style={{ fontSize: 56 }}>📬</span><h3>{L === "link" ? "Enviamos um link para o seu e-mail" : "Enviamos um e-mail para confirmar a conta"}</h3><p className="sm">Abra o e-mail neste aparelho e toque no link. O aplicativo abre já com a sua conta.</p></div>
    <button className="go alt" data-f="email">⬅ Voltar</button>
  </>);
  else body = (<>
    <button className="go google" data-f="google"><GoogleG /> Entrar com Google</button>
    <button className="go blue" data-f="email">📧 Entrar com e-mail</button>
    <button className="go alt" data-f="login|local|Visitante|👨‍🌾">📱 Entrar sem conta</button>
    {ui.loginMsg && !L ? <p className="sm">{ui.loginMsg}</p> : null}
  </>);
  return (
    <main key={"login-" + (L || "")}>
      <div className="capa">
        {capa}
        {!L ? <p>Produzir, cuidar e acompanhar.<br />Tudo na palma da mão!</p> : null}
        {body}
        <button className="rd" data-f="ouvir" aria-label="Ouvir">🔊</button>
        {!L ? <p className="fonte" style={{ textAlign: "left" }}>{capsReady ? "" : ""}Com a conta, tudo o que você registrar fica salvo e volta quando você abrir de novo, em qualquer aparelho. Sem conta, fica só neste aparelho.</p> : null}
      </div>
    </main>
  );
}

/* ===================== CADASTRO ===================== */
export function VOnb() {
  const st = S.onb, P = S.prof;
  const opt = (k: string, v: string, i: string, t: string) => <button key={v} className={"big" + (P[k] === v ? " sel" : "")} data-f={"onb|" + k + "|" + v}><i>{i}</i>{t}</button>;
  const Qs = ["", "Qual o tamanho do seu terreno?", "Você tem água?", "O que você tem ou quer ter?", "Quantas pessoas moram aí?", "O que você mais quer?"];
  ui.say = st ? Qs[st] : "Meu Sisteminha. Produzir, cuidar e acompanhar. Tudo na palma da mão! Toque em começar.";
  if (!st) return (<main key="onb0"><div className="capa"><Logo /><h2>Meu Sisteminha</h2><p style={{ font: "800 18px var(--display)", color: "var(--agua)" }}>Agricultura Familiar Inteligente</p><p>Produzir, cuidar e acompanhar.<br />Tudo na palma da mão!</p><button className="go" data-f="onbnext">▶ Começar</button><button className="rd" data-f="ouvir" aria-label="Ouvir">🔊</button></div></main>);
  let b: React.ReactNode = null;
  if (st === 1) b = <div className="g3">{opt("size", "p", "🏡", "Quintal")}{opt("size", "m", "🏡🌳", "Sítio")}{opt("size", "g", "🏡🌳🌾", "Terra grande")}</div>;
  if (st === 2) b = (<><div className="g2">{opt("water", "s", "💧", "Sim")}{opt("water", "n", "🚫", "Não")}</div>{P.water === "n" ? <Fonte>Sem água fica difícil criar peixe. Converse com o técnico.</Fonte> : null}</>);
  if (st === 3) b = <div className="g3">{MOD_KEYS.map((m) => <button key={m} className={"big" + (S.mods.includes(m) ? " sel" : "")} data-f={"tmod|" + m}><i>{M[m].e}</i>{M[m].n}{S.mods.includes(m) ? " ✔" : ""}</button>)}</div>;
  if (st === 4) b = <div className="g3">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} className={"big" + (P.people === n ? " sel" : "")} data-f={"onbn|" + n}><span className="num" style={{ fontSize: 44 }}>{n}{n === 9 ? "+" : ""}</span></button>)}</div>;
  if (st === 5) b = <>{opt("goal", "fam", "🍽️", "Comida para a família")}{opt("goal", "vend", "💰", "Vender o que sobra")}{opt("goal", "ini", "🌱", "Começar a produzir")}</>;
  return (<>
    <header>{st > 1 ? <button className="hb" data-f="onbback" aria-label="Voltar">⬅<span>Voltar</span></button> : <Logo />}<h1>{Qs[st]}</h1><button className="hb" data-f="ouvir" aria-label="Ouvir pergunta">🔊<span>Ouvir</span></button></header>
    <main key={"onb" + st}>
      <span className="dots">{[1, 2, 3, 4, 5].map((i) => <b key={i} className={i <= st ? "d" : "n"}>{i}</b>)}</span>
      {b}
      <button className="go" data-f="onbnext">{st === 5 ? "✔ Pronto" : "➡ Seguir"}</button>
    </main>
  </>);
}
export { CROPS };
