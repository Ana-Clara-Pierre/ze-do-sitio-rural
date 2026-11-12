import type { ReactNode } from "react";
import { S, ui, ME, isConta } from "../store";
import type { Alert, Task } from "../rules";

export const SYM: Record<string, string> = { g: "✔", y: "!", r: "✖", p: "⏳" };
export const Stb = ({ c }: { c: string }) => <span className={"st " + c}>{SYM[c]}</span>;

export const Logo = ({ cls = "logo" }: { cls?: string }) => (
  <svg className={cls} viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#fff" />
    <circle cx="32" cy="32" r="26" fill="#1F7A3A" />
    <path d="M8 42c8-6 16 6 24 0s16 6 24 0v6a26 26 0 0 1-48 0z" fill="#1B6FB5" />
    <path d="M32 40V22" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M32 28c-9 0-12-6-12-11 8 0 12 4 12 11zM32 24c0-7 4-11 12-11 0 6-4 11-12 11z" fill="#fff" />
  </svg>
);

export function Hdr({ t, sub }: { t: ReactNode; sub?: ReactNode }) {
  const back = (ui.stack.length && !["home", "dia", "painel", "avisos", "ze"].includes(ui.s)) || ui.s === "perfil";
  return (
    <header>
      {back ? <button className="hb" data-f="back" aria-label="Voltar">⬅<span>Voltar</span></button> : <Logo />}
      <h1>{t}{sub ? <small>{sub}</small> : null}</h1>
      <button className="hb" data-f="ouvir" aria-label="Ouvir esta tela">🔊<span>Ouvir</span></button>
      {ui.s === "perfil" ? null : <button className="hb" data-f="go|perfil" aria-label="Meu perfil">👤<span>Eu</span></button>}
    </header>
  );
}

export function Navbar({ AL }: { AL: Alert[] }) {
  const b = (s: string, i: string, t: string, x?: string) => (
    <button key={s} data-f={"tab|" + s} className={(ui.s === s ? "on " : "") + (x || "")}>
      <i>{i}</i>{t}{s === "avisos" && AL.length ? <span className="bdg">{AL.length}</span> : null}
    </button>
  );
  return <nav>{b("home", "🏡", "Sítio")}{b("dia", "🌞", "Meu dia")}{b("ze", "🎤", "Falar", "mic")}{b("painel", "📊", "Painel")}{b("avisos", "🔔", "Avisos")}</nav>;
}

export function Semaforo({ AL }: { AL: Alert[] }) {
  const lv = AL.length ? AL[0].lv : 0, c = ["g", "y", "r"][lv];
  return (
    <button className={"sema " + c} data-f="tab|avisos">
      <span className="luz"><b className={lv === 2 ? "on r" : ""}>✖</b><b className={lv === 1 ? "on y" : ""}>!</b><b className={lv === 0 ? "on g" : ""}>✔</b></span>
      <span className="grow"><strong>{["Tudo bem", "Precisa de atenção", "Precisa de ajuda"][lv]}</strong><span className="sm">{AL.length ? AL[0].t + (AL.length > 1 ? " e mais " + (AL.length - 1) : "") : "Nenhum aviso pelos registros"}</span></span>
      <span style={{ fontSize: 44 }}>{["😀", "😐", "😟"][lv]}</span>
    </button>
  );
}

export const Dots = ({ T }: { T: Task[] }) => (
  <span className="dots">{T.map((t, i) => <b key={i} className={t.done ? "d" : "n"}>{t.done ? "✔" : ""}</b>)}</span>
);

export const greet = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
export const meName = () => (isConta() && ME && ME.name ? ME.name : "");
export { S };
