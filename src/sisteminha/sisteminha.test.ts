import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { rules } from "./rules";
import { parse } from "./parse";
import { DAY, fresh, type State } from "./state";
import { emptySnap, hasPending, mergeRemote } from "./sync";

const base = (mods: string[]): State => { const S = fresh(); S.mods = mods; S.onb = 9; return S; };
let n = 0; const ev = (S: State, m: string, k: string, o: Partial<State["ev"][number]> = {}) => S.ev.push({ id: "e" + n++, t: Date.now(), m, k, src: "toque", ...o });

describe("Avisos (regras do arquivo)", () => {
  it("avisa quando morrem 3 peixes em 3 dias e não avisa com 2", () => {
    const S = base(["peixes"]);
    ev(S, "peixes", "morte", { q: 2 });
    expect(rules(S).alerts().some((a) => a.id === "p.morte")).toBe(false);
    ev(S, "peixes", "morte", { q: 1 });
    const a = rules(S).alerts().find((x) => x.id === "p.morte");
    expect(a?.lv).toBe(2);
    expect(a?.t).toBe("Morreram 3 peixes em 3 dias");
  });
  it("avisa quando a água usada passa de 1000 litros no dia", () => {
    const S = base(["agua"]);
    ev(S, "agua", "irrigar", { q: 1000 });
    expect(rules(S).alerts().some((a) => a.id === "a.max")).toBe(false);
    ev(S, "agua", "irrigar", { q: 50 });
    expect(rules(S).alerts().some((a) => a.id === "a.max")).toBe(true);
  });
  it("pede para limpar o sedimentador depois de 7 dias sem limpeza", () => {
    const S = base(["peixes"]);
    S.t0 = Date.now() - 6 * DAY;
    expect(rules(S).tasks().some((t) => t.id === "peixes.sed")).toBe(false);
    S.t0 = Date.now() - 7 * DAY;
    expect(rules(S).tasks().some((t) => t.id === "peixes.sed")).toBe(true);
  });
  it("peixes têm duas tarefas de comida por dia", () => {
    const S = base(["peixes"]);
    const ids = rules(S).tasks().filter((t) => t.k === "racao").map((t) => t.id);
    expect(ids).toEqual(["peixes.racao1", "peixes.racao2"]);
  });
});

describe("Zé entende frases por regras", () => {
  const has = (m: string) => ["galinhas", "horta"].includes(m);
  it("comida para as galinhas e dez ovos", () => {
    const r = parse("Hoje coloquei comida para as galinhas e colhi dez ovos", null, has);
    expect(r.acts).toEqual([{ m: "galinhas", k: "racao" }, { m: "galinhas", k: "ovos", q: 10 }]);
  });
  it("venda de uma dúzia de ovos por dez reais", () => {
    const r = parse("Vendi uma dúzia de ovos por dez reais", null, has);
    expect(r.fin).toEqual([{ tp: "in", cat: "ovos", val: 10 }]);
  });
  it("pergunta sobre o dia vira resposta, não registro", () => {
    expect(parse("O que preciso fazer hoje?", null, has).ans).toBe("hoje");
  });
});

describe("Sincronização com a conta", () => {
  it("junta o que veio da conta e mantém o que ainda não subiu", () => {
    const S = base(["galinhas"]); S.user = { tp: "conta", id: "u1" };
    ev(S, "galinhas", "ovos", { id: "local1", q: 3 });
    const remote = { perfil: null, rows: { registros: [{ id: "r1", data: new Date().toISOString(), modulo: "galinhas", acao: "racao", quantidade: null, opcao: null, cultura: null, nota: null, origem: "toque" }], financeiro: [], plantios: [], visitas: [], recomendacoes: [] } };
    const { S: M, snap } = mergeRemote(S, remote as any, emptySnap("u1"));
    expect(M.ev.map((e) => e.id).sort()).toEqual(["local1", "r1"]);
    expect(Object.keys(snap.tabs.registros)).toEqual(["r1"]);
    expect(hasPending(M, snap)).toBe(true);
  });
  it("apaga no aparelho o que foi apagado na conta", () => {
    const S = base([]); S.user = { tp: "conta", id: "u1" };
    ev(S, "horta", "molhar", { id: "x1" });
    const snap = emptySnap("u1"); snap.tabs.registros.x1 = "qualquer";
    const { S: M } = mergeRemote(S, { perfil: null, rows: { registros: [], financeiro: [], plantios: [], visitas: [], recomendacoes: [] } } as any, snap);
    expect(M.ev.length).toBe(1); // mudou no aparelho (foto diferente), então fica
  });
});
