import { CH, CROPS, DEST, FIN, M, act } from "../catalog";
import { MV, Q, R, ui } from "../store";
import { money } from "../rules";
import { now } from "../state";
import { Stb } from "./parts";

function Body() {
  const s = ui.sheet; if (!s) return null;
  if (s.type === "qty") {
    const a = Q.a;
    return (<>
      <h2>{Q.title}</h2>
      <div className="num"><span id="qv">{Q.q}</span><small> {Q.u}</small></div>
      <div className="g3">{a.q.st.map((v: number) => <button key={v} className="nota" data-f={"qadd|" + v}>+{v}</button>)}</div>
      <div className="g2"><button className="go alt" data-f="qadd|-1">− 1</button><button className="go alt" data-f="qadd|0">Zerar</button></div>
      <button className="go" data-f="qok">✔ Guardar</button>
      {a.q.req ? null : <button className="go alt" data-f="qskip">🤷 Não sei quanto</button>}
    </>);
  }
  if (s.type === "crop") return (<><h2>Qual planta?</h2><div className="g3">{CROPS[s.m].map((c) => <button key={c[0]} className="big c-planta" data-f={"crop|" + s.m + "|" + s.k + "|" + c[0]}><i>{c[1]}</i>{c[2]}</button>)}</div></>);
  if (s.type === "choice") {
    const a = act(s.m, s.k)!;
    return (<><h2>{M[s.m].e} {a.n}</h2><div className="g2">{CH[a.ch!].map((o) => <button key={o[0]} className="big" data-f={"pick|" + s.m + "|" + s.k + "|" + o[0]}>{o[3] ? <Stb c={o[3]} /> : <i>{o[1]}</i>}{o[2]}</button>)}</div></>);
  }
  if (s.type === "fin") return (<><h2>{s.tp === "in" ? "💰 De onde veio?" : "🛒 Com o quê?"}</h2><div className="g3">{FIN[s.tp].map((c) => <button key={c[0]} className="big" data-f={"fcat|" + s.tp + "|" + c[0]}><i>{c[1]}</i>{c[2]}</button>)}</div></>);
  if (s.type === "money") return (<>
    <h2>{MV!.tp === "in" ? "💰 Quanto recebeu?" : "🛒 Quanto gastou?"}</h2>
    <div className="num" id="mv">{money(MV!.val)}</div>
    <div className="g3">{[2, 5, 10, 20, 50, 100].map((v) => <button key={v} className="nota" data-f={"madd|" + v}>+{v}</button>)}</div>
    <div className="g3"><button className="nota" data-f="madd|1">+1</button><button className="nota" data-f="madd|0.5">+0,50</button><button className="go alt" style={{ minHeight: 64 }} data-f="madd|0">Zerar</button></div>
    <button className="go" data-f="mok">✔ Guardar</button>
  </>);
  if (s.type === "destino") { const L = R().prod(now() - 30 * 864e5, now() + 1); return (<><h2>📦 O quê?</h2><div className="g3">{L.map((p) => <button key={p.k} className="big" data-f={"dprod|" + p.k}><i>{p.e}</i>{p.n}</button>)}</div></>); }
  if (s.type === "dprod") { const p = R().prod(0, now() + 1).find((x) => x.k === s.k); if (!p) return null; return (<><h2>{p.e} Para onde foi?</h2><div className="g2">{DEST.map((d) => <button key={d[0]} className="big" data-f={"ddest|" + d[0]}><i>{d[1]}</i>{d[2]}</button>)}</div></>); }
  return null;
}

export function SheetView() {
  return (
    <div id="sheet" className={ui.sheet ? "on" : ""}>
      {ui.sheet ? <div className="in"><Body /><button className="go alt" data-f="close">✖ Fechar</button></div> : null}
    </div>
  );
}
