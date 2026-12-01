export const DAY = 864e5;
export const now = () => Date.now();
export const d0 = (t?: number | null) => { const d = new Date(t == null ? now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); });

export type Ev = { id: string; t: number; m: string; k: string; src: string; q?: number | null; x?: string | null; c?: string | null; note?: string | null; measure?: string | null; householdQ?: number | null };
export type Fin = { id: string; t: number; tp: "in" | "out"; cat: string; val: number; src: string };
export type Plant = { id: string; m: string; c: string; t: number; st: number };
export type Visit = { id: string; t: number; txt: string; autor?: string | null };
export type Rec = { id: string; t: number; m: string; txt: string; ok: boolean; autor?: string | null };
export type Cfg = { compDias: number; compRev: number; sedDias: number; mort: number; aguaMax: number; fishN: number | null; fishT: number | null; ciclo: Record<string, number>; medidas: Record<string, number>; animais: Record<string, number>; consumo: Record<string, number> };
export type User = { tp: "local"; name: string; av: string } | { tp: "conta"; id: string };
export type State = {
  v: 1; user: User | null; onb: number; prof: Record<string, any>; mods: string[]; ev: Ev[]; fin: Fin[]; plant: Plant[];
  pile: { t: number } | null; cfg: Cfg; easy: boolean; mute: boolean; share: boolean; ack: Record<string, number>;
  recs: Rec[]; visits: Visit[]; t0: number; ts?: number; financeShare: boolean;
};

export const defaultCfg = (): Cfg => ({ compDias: 45, compRev: 15, sedDias: 7, mort: 3, aguaMax: 1000, fishN: null, fishT: null, ciclo: {}, medidas: {}, animais: {}, consumo: {} });

export function fresh(): State {
  return { v: 1, user: null, onb: 0, prof: {}, mods: ["peixes", "horta", "galinhas", "compost", "agua"], ev: [], fin: [], plant: [], pile: null, cfg: defaultCfg(), easy: true, mute: false, share: true, financeShare: false, ack: {}, recs: [], visits: [], t0: now() };
}
