/* Catálogo de registros locais SAFRAS; quantidades são informadas pela família. */
export type ModKey =
  | "peixes" | "galinhas" | "codornas" | "coelhos" | "outros"
  | "horta" | "roca" | "pomar" | "compost" | "minhoca" | "agua";

export const M: Record<string, { e: string; n: string; c: string }> = {
  peixes: { e: "🐟", n: "Peixes", c: "agua" }, galinhas: { e: "🐔", n: "Galinhas", c: "trato" }, codornas: { e: "🐦", n: "Codornas", c: "trato" },
  coelhos: { e: "🐇", n: "Coelhos", c: "trato" }, outros: { e: "🐖", n: "Porcos / outros bichos", c: "trato" },
  horta: { e: "🥬", n: "Horta", c: "planta" }, roca: { e: "🌽", n: "Roça", c: "planta" }, pomar: { e: "🍌", n: "Pomar", c: "planta" },
  compost: { e: "♻️", n: "Compostagem", c: "solo" }, minhoca: { e: "🪱", n: "Minhocas", c: "solo" }, agua: { e: "💧", n: "Água", c: "agua" },
};
export const MOD_KEYS = Object.keys(M);
export const FEED = ["peixes", "galinhas", "codornas", "coelhos", "outros"];
export const PLANT = ["horta", "roca", "pomar"];

export type Crop = [string, string, string, string];
export const CROPS: Record<string, Crop[]> = {
  horta: [["alface", "🥬", "Alface", "pés"], ["tomate", "🍅", "Tomate", "kg"], ["cenoura", "🥕", "Cenoura", "kg"], ["pimenta", "🌶️", "Pimenta", "kg"], ["maxixe", "🥒", "Maxixe", "kg"], ["couve", "🥦", "Couve", "maços"]],
  roca: [["milho", "🌽", "Milho", "espigas"], ["batata", "🍠", "Batata-doce", "kg"], ["macaxeira", "🥔", "Macaxeira", "kg"], ["jerimum", "🎃", "Jerimum", "unid."]],
  pomar: [["banana", "🍌", "Banana", "cachos"], ["manga", "🥭", "Manga", "unid."], ["limao", "🍋", "Limão", "unid."], ["coco", "🥥", "Coco", "unid."]],
};
export const ALL_CROPS: Crop[] = Object.values(CROPS).flat();
export function cropOf(id: string | null | undefined) {
  if (!id) return null;
  for (const m in CROPS) {
    const c = CROPS[m].find((x) => x[0] === id);
    if (c) return { m, id, e: c[1], n: c[2], u: c[3] };
  }
  return null;
}

export type Choice = [string, string, string, string?];
export const CH: Record<string, Choice[]> = {
  ok3: [["ok", "✔", "Boa", "g"], ["at", "!", "Diferente", "y"], ["ruim", "✖", "Ruim", "r"]],
  bomba: [["ok", "✔", "Funciona", "g"], ["ruim", "✖", "Parou", "r"]],
  nivel: [["cheio", "✔", "Cheio", "g"], ["meio", "✔", "Metade", "g"], ["pouco", "!", "Pouco", "y"], ["vazio", "✖", "Vazio", "r"]],
  mat: [["folhas", "🍂", "Folhas e capim"], ["esterco", "🐔", "Esterco"], ["comida", "🍌", "Restos de comida"], ["lodo", "🐟", "Resíduo do tanque"]],
};
export const NIV: Record<string, number> = { cheio: 94, meio: 55, pouco: 22, vazio: 5 };

export type Act = {
  k: string; e: string; n: string;
  q?: { u?: string; st: number[]; req?: number };
  ch?: string; crop?: number; bad?: number;
};
const racao = (st?: number[]): Act => ({ k: "racao", e: "🍽️", n: "Dei comida", q: { u: "g", st: st || [100, 500, 1000] } });
const plantA: Act[] = [
  { k: "plantar", e: "🌱", n: "Plantei", crop: 1 }, { k: "molhar", e: "💦", n: "Molhei", q: { u: "litros", st: [1, 2, 5] } },
  { k: "colher", e: "🧺", n: "Colhi", crop: 1, q: { st: [1, 5, 10], req: 1 } }, { k: "adubar", e: "🌱", n: "Usei adubo", q: { u: "kg", st: [1, 2, 5] } },
  { k: "praga", e: "🐛", n: "Vi praga", bad: 1 }, { k: "perda", e: "🥀", n: "Perdi", crop: 1, q: { st: [1, 5, 10], req: 1 }, bad: 1 },
];
export const A: Record<string, Act[]> = {
  peixes: [racao([50, 100, 500]), { k: "cal", e: "🥄", n: "Usei cal / gesso", q: {u: "g", st:[1,5,10],req:1} }, { k: "aguaq", e: "👀", n: "Olhei a água", ch: "ok3" }, { k: "sed", e: "🧹", n: "Limpei o filtro do tanque" }, { k: "bomba", e: "⚙️", n: "Bomba", ch: "bomba" },
    { k: "peso", e: "⚖️", n: "Pesei um peixe", q: { u: "g", st: [10, 50, 100], req: 1 } }, { k: "despesca", e: "🎣", n: "Pesquei", q: { u: "peixes", st: [1, 5, 10], req: 1 } }, { k: "morte", e: "🐟", n: "Morreu peixe", q: { u: "peixes", st: [1, 5, 10], req: 1 }, bad: 1 }, { k: "povoar", e: "🐠", n: "Chegaram alevinos", q: { u: "peixes", st: [10, 50, 100], req: 1 } }],
  galinhas: [racao(), { k: "ovos", e: "🥚", n: "Peguei ovos", q: { u: "ovos", st: [1, 5, 10], req: 1 } }, { k: "limpar", e: "🧹", n: "Limpei" }],
  codornas: [racao([50, 100, 500]), { k: "ovos", e: "🥚", n: "Peguei ovos", q: { u: "ovos", st: [1, 5, 10], req: 1 } }, { k: "limpar", e: "🧹", n: "Limpei" }],
  coelhos: [racao(), { k: "limpar", e: "🧹", n: "Limpei" }, { k: "filhotes", e: "🐰", n: "Nasceu filhote", q: { u: "filhotes", st: [1, 2, 5], req: 1 } }],
  outros: [racao(), { k: "limpar", e: "🧹", n: "Limpei" }],
  horta: plantA, roca: plantA, pomar: plantA,
  compost: [{ k: "iniciar", e: "🍂", n: "Comecei pilha" }, { k: "material", e: "➕", n: "Pus material", ch: "mat" }, { k: "revolver", e: "🔄", n: "Revirei" }, { k: "olhar", e: "👀", n: "Conferi" }, { k: "mover", e: "🪣", n: "Guardei composto pronto", q: { u: "kg", st: [1, 2, 5], req: 1 } }],
  minhoca: [{ k: "racao", e: "🍽️", n: "Dei comida" }, { k: "olhar", e: "👀", n: "Conferi" }, { k: "humus", e: "🪣", n: "Tirei húmus", q: { u: "baldes", st: [1, 2, 5], req: 1 } }, { k: "usar", e: "🌱", n: "Usei húmus", q: { u: "baldes", st: [1, 2, 5], req: 1 } }],
  agua: [{ k: "nivel", e: "📏", n: "Olhei o nível", ch: "nivel" }, { k: "repor", e: "🚰", n: "Repus água", q: { u: "litros", st: [50, 100, 500] } }, { k: "irrigar", e: "💦", n: "Usei pra molhar", q: { u: "litros", st: [50, 100, 500] } }, { k: "bomba", e: "⚙️", n: "Bomba", ch: "bomba" }, { k: "manut", e: "🔧", n: "Fiz conserto" }],
};
for (const m of FEED) {
  A[m].push({ k: "estoque", e: "🌾", n: "Chegou ração", q: { u: "g", st: [1, 2, 5], req: 1 } });
  if (m !== "peixes") A[m].push({k:"animais", e:M[m].e, n:"Contei os bichos", q:{u:"bichos",st:[1,5,10],req:1}}, {k:"obs",e:"⚠️",n:"Vi algo diferente",bad:1});
}
A.peixes.push({k:"estoque_cal",e:"🪨",n:"Chegou cal / gesso",q:{u:"g",st:[100,500,1000],req:1}});
export const act = (m: string, k: string) => (A[m] || []).find((a) => a.k === k);

export const FIN: Record<"in" | "out", [string, string, string][]> = {
  in: [["ovos", "🥚", "Ovos"], ["peixes", "🐟", "Peixes"], ["verduras", "🥬", "Verduras"], ["frutas", "🍌", "Frutas"], ["aves", "🐔", "Aves"], ["outro", "💵", "Outro"]],
  out: [["racao", "🌾", "Ração"], ["sementes", "🌱", "Sementes"], ["alevinos", "🐠", "Alevinos"], ["conserto", "🔧", "Conserto"], ["luz", "💡", "Luz"], ["outro", "🛒", "Outro"]],
};
export const DEST: [string, string, string][] = [["fam", "🍽️", "Família comeu"], ["vend", "💰", "Vendi"], ["doa", "🎁", "Doei"], ["perd", "🥀", "Perdeu"]];
/* Referência oficial (Embrapa Meio-Norte, Documentos 259, 2019, perg. 21): ração diária em gramas para 150 tilápias, por semana de criação */
export const RACAO_REF = [33, 56, 90, 115, 131, 180, 225, 300, 370, 473, 570, 741, 919, 1013];
