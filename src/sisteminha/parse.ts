/* Interpretação da fala por regras locais (copiada de meu-sisteminha.html). Funciona sem internet. */
import { CROPS, act } from "./catalog";

const NUM: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quinhentos: 500, mil: 1000 };
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function num(s: string): number | null {
  const m = s.match(/\d+([.,]\d+)?/); if (m) return parseFloat(m[0].replace(",", "."));
  if (/meia duzia/.test(s)) return 6; if (/duzia/.test(s)) return 12;
  let t = 0, f = 0;
  s.split(/\s+/).forEach((w) => { if (NUM[w] != null && !(w === "uma" && /uma (olhada|vez)/.test(s))) { t += NUM[w]; f = 1; } });
  return f ? t : null;
}

export type PAct = { m: string; k: string; q?: number | null; x?: string; c?: string; note?: string; measure?: string; householdQ?: number };
export type PFin = { tp: "in" | "out"; cat: string; val: number };
export type Parsed = { acts: PAct[]; fin: PFin[]; ans: string | null; note: string | null; free?: string | null };

export function parse(text: string, cm: string | null, has: (m: string) => boolean): Parsed {
  const s = norm(text).replace(/(vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cento|duzentos|trezentos|quinhentos|mil) e (?=um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|cem)/g, "$1 ");
  const R: Parsed = { acts: [], fin: [], ans: null, note: null };
  const isRec = /\b(dei|coloquei|botei|pus|alimentei|tratei|colhi|peguei|catei|apanhei|molhei|reguei|aguei|irriguei|pesquei|vendi|gastei|comprei|paguei|plantei|adubei|revirei|revolvi|limpei|morre)/.test(s);
  const jaQ = /^(sera que )?ja /.test(s);
  if (!isRec || jaQ || /\?/.test(text) || /\b(quanto|quantos|quantas|como|o que|oque|qual)\b/.test(s)) {
    if (/(o que|oque|que eu).*(fazer|falta|preciso)|tarefa|meu dia/.test(s)) R.ans = "hoje";
    else if (/como.*(peixe|tanque)/.test(s)) R.ans = "peixes";
    else if (/ja.*(molhei|reguei|aguei)|horta.*molhad/.test(s)) R.ans = "horta";
    else if (/quanto.*ovo/.test(s)) R.ans = "ovos";
    else if (/atencao|problema|precisando|cuidado|aviso/.test(s)) R.ans = "atencao";
    else if (/quanto.*(ganhei|gastei|recebi|dinheiro)|dinheiro/.test(s)) R.ans = "dinheiro";
    else if (/como.*(sitio|propriedade|tudo|roca|coisas)/.test(s)) R.ans = "geral";
    if (R.ans) return R;
  }
  const AN = [["galinh", "galinhas"], ["peixe", "peixes"], ["tilapia", "peixes"], ["codorn", "codornas"], ["coelh", "coelhos"], ["minhoc", "minhoca"], ["porco", "outros"]];
  const findCrop = (g: string) => { for (const m in CROPS) for (const c of CROPS[m]) { const k = norm(c[2]).split("-")[0]; if (g.includes(k) || g.includes(c[0])) return { m, id: c[0] }; } if (/verdura|folha/.test(g)) return { m: "horta", id: "alface" }; return null; };
  const pm = (g: string) => (/roca|milho/.test(g) ? "roca" : /pomar|fruta|banan/.test(g) ? "pomar" : "horta");
  let lastV: string | null = null;
  s.split(/,|\.|;|\be\b|depois|tambem/).map((x) => x.trim()).filter(Boolean).forEach((g) => {
    const an = AN.filter((a) => g.includes(a[0])).map((a) => a[1]), q = num(g), cr = findCrop(g);
    const push = (m: string, k: string, o?: Partial<PAct>) => { R.acts.push(Object.assign({ m, k }, o || {})); };
    const mv = g.match(/((?:\d+[.,]?\d*)|(?:[a-z]+(?: [a-z]+)?)) (?:reais|real|conto)/), val = mv ? num(mv[1]) : null;
    if (/vendi/.test(g) && val) { const cat = /ovo/.test(g) ? "ovos" : /peixe|tilapia/.test(g) ? "peixes" : /galinh|frango/.test(g) ? "aves" : cr ? (cr.m === "pomar" ? "frutas" : "verduras") : "outro"; R.fin.push({ tp: "in", cat, val }); lastV = null; return; }
    if (/(gastei|comprei|paguei)/.test(g) && val) { const cat = /racao/.test(g) ? "racao" : /semente|muda/.test(g) ? "sementes" : /alevino/.test(g) ? "alevinos" : /luz|energia/.test(g) ? "luz" : /conserto|bomba/.test(g) ? "conserto" : "outro"; R.fin.push({ tp: "out", cat, val }); lastV = null; return; }
    if (/acabou.*racao/.test(g)) { push(an[0] || cm || "peixes", "sem_racao"); return; }
    if (/((dei|coloquei|botei|pus).*(comida|racao|milho|comer))|alimentei|tratei/.test(g)) { lastV = "racao"; (an.length ? an : []).forEach((m) => push(m, "racao", /lata/.test(g) && q != null ? {measure:"lata",householdQ:q,q} : {})); if (!an.length && cm && act(cm, "racao")) push(cm, "racao", /lata/.test(g) && q != null ? {measure:"lata",householdQ:q,q} : {}); return; }
    if (/ovo/.test(g) && (q != null || /colhi|peguei|catei|juntei|apanhei|tirei|coletei/.test(g))) { push(an.includes("codornas") || (!has("galinhas") && has("codornas")) ? "codornas" : "galinhas", "ovos", { q: q || null }); lastV = null; return; }
    if (/molhei|reguei|aguei|irriguei/.test(g)) { push(cr ? cr.m : pm(g), "molhar", /regador/.test(g) && q != null ? {measure:"regador",householdQ:q,q} : {}); lastV = null; return; }
    if (/morre/.test(g) && (an.includes("peixes") || cm === "peixes")) { push("peixes", "morte", { q: q || 1 }); return; }
    if (/(pesquei|despesca)|((tirei|peguei).*peixe)/.test(g)) { push("peixes", "despesca", { q: q || null }); return; }
    if (/colhi|apanhei|tirei|arranquei/.test(g) && cr) { push(cr.m, "colher", { c: cr.id, q: q || null }); return; }
    if (/plantei/.test(g) && cr) { push(cr.m, "plantar", { c: cr.id }); return; }
    if (/adubei/.test(g)) { push(cr ? cr.m : pm(g), "adubar"); return; }
    if (/(revirei|revolvi|mexi|virei).*(compost|pilha|monte)/.test(g)) { push("compost", "revolver"); return; }
    if (/bomba.*(parou|quebrou|pifou|nao funciona|nao liga)/.test(g)) { push(has("peixes") ? "peixes" : "agua", "bomba", { x: "ruim" }); return; }
    if (/\bcal\b|gesso/.test(g)) { push("peixes", "cal"); return; }
    if (/agua.*(suja|turva)/.test(g)) { push("peixes", "aguaq", {x:/suja/.test(g)?"ruim":"at"}); return; }
    if (/limpei.*(sedimentador|balde|filtro)/.test(g)) { push("peixes", "sed"); return; }
    if (/praga|lagarta|pulgao|formiga/.test(g)) { push(cr ? cr.m : pm(g), "praga"); return; }
    if (an.includes("peixes") || cm === "peixes") {
      if (/boquej|flor da agua|parad|nao com|sem comer|machucad|ferida|mancha|doente|estranh|torto|triste/.test(g)) { push("peixes", "obs", { x: "at", note: text }); return; }
      if (/\bbem\b|saudave|espert|comendo|normal|bonit|otimo/.test(g)) { push("peixes", "obs", { x: "ok", note: text }); return; }
    }
    if (an.length && lastV === "racao") { an.forEach((m) => push(m, "racao", /lata/.test(g) && q != null ? {measure:"lata",householdQ:q,q} : {})); return; }
  });
  return R;
}
