import { DAY, d0, type State, type Ev } from './state';
import { cropOf } from './catalog';

export const AUDIO_LIMIT = 15;
export const CORE = ['peixes', 'horta', 'galinhas', 'compost', 'agua'];
export const MEASURES = { lata: { label: 'latas', unit: 'g', emoji: '🥫' }, regador: { label: 'regadores', unit: 'litros', emoji: '💦' }, balde: { label: 'baldes', unit: 'kg', emoji: '🪣' }, saco: { label: 'sacos', unit: 'g', emoji: '🌾' } };
export function convertMeasure(quantity: number, measure: string, cfg: State['cfg']): number | null {
  const factor = cfg.medidas?.[measure];
  return quantity >= 0 && factor && factor > 0 ? Math.round(quantity * factor * 1000) / 1000 : null;
}
export function stock(S: State, m: string, item = 'racao', at = Date.now()) {
  const entries = S.ev.filter(e => e.m === m && e.k === 'estoque' && (e.x || 'racao') === item && e.t <= at);
  if (!entries.length) return { known: false, remaining: 0, daily: 0, days: null as number | null };
  const start = Math.min(...entries.map(e => e.t));
  const uses = S.ev.filter(e => e.m === m && e.k === item && e.t >= start && e.t <= at);
  const amount = entries.reduce((a,e) => a + (e.q || 0), 0);
  const remaining = Math.max(0, amount - uses.reduce((a,e) => a + (e.q || 0), 0));
  const count = m === 'peixes' ? S.cfg.fishN : S.cfg.animais?.[m];
  const configured = (S.cfg.consumo?.[m + '.' + item] || 0) * (count || 0);
  const from = Math.max(start, d0(at) - 7 * DAY);
  const elapsedDays = Math.floor((d0(at) - d0(from)) / DAY);
  const observed = elapsedDays > 0 ? uses.filter(e => e.t >= from && e.t < d0(at)).reduce((a,e) => a + (e.q || 0), 0) / elapsedDays : 0;
  const daily = configured || observed;
  return { known: true, remaining, daily, days: daily > 0 ? remaining / daily : remaining === 0 ? 0 : null };
}
export function stockAlerts(S: State, at = Date.now()) {
  return S.mods.flatMap(m => ['racao','cal'].flatMap(item => {
    const v = stock(S,m,item,at);
    return v.known && v.days !== null && v.days < 3 ? [{ id: 'estoque.'+m+'.'+item, m, lv: 1, e: '🌾', t: (item === 'racao' ? 'Ração' : 'Cal/gesso') + ' acabando', tip: v.days === 0 ? 'O estoque registrado acabou. Confira o que tem guardado e combine a reposição com a família.' : 'Pelo consumo informado, deve durar cerca de ' + Math.max(1,Math.ceil(v.days)) + ' dias. Combine a reposição com a família.' }] : [];
  }));
}
export function linkedEvents(e: Ev, makeId: () => string): Ev[] {
  if (e.m === 'agua' && e.k === 'irrigar') return [{ id: makeId(), t: e.t, m: 'horta', k: 'molhar', q: e.q, src: 'auto', note: 'Molhada com água retirada do tanque' }];
  if (e.m === 'compost' && e.k === 'mover' && e.q) return [{ id: makeId(), t: e.t, m: 'horta', k: 'adubo_entrada', q: e.q, measure: e.measure, householdQ: e.householdQ, src: 'auto' }];
  return [];
}
export function milestones(S: State) {
  const list: { t: number; m: string; text: string }[] = [];
  S.plant.forEach(p => { const days = S.cfg.ciclo[p.c]; if (days > 0 && p.st < 3) list.push({ t: p.t + days * DAY, m: p.m, text: 'Previsão de colheita: ' + (cropOf(p.c)?.n || 'plantio') }); });
  if (S.pile) {
    const lastTurn = Math.max(S.pile.t, ...S.ev.filter(e=>e.m==='compost'&&e.k==='revolver').map(e=>e.t));
    if (S.cfg.compRev > 0) list.push({ t: lastTurn + S.cfg.compRev * DAY, m:'compost', text:'Revirar a pilha de composto' });
    if (S.cfg.compDias > 0) list.push({ t: S.pile.t + S.cfg.compDias * DAY, m:'compost', text:'Conferir com o técnico se o composto está pronto' });
  }
  S.mods.forEach(m => { const v=stock(S,m); if(v.days !== null && v.known) list.push({t:Date.now()+v.days*DAY,m,text:'Previsão de término da ração'}); });
  return list.sort((a,b)=>a.t-b.t);
}
export function comparison(a: number, b: number) { const max = Math.max(a,b,1); return { before: b/max*100, after:a/max*100 }; }