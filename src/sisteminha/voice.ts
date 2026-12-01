/* Voz do navegador (Web Speech API, pt-BR): o Zé fala e escuta. */
type Listener = { onPartial: (t: string) => void; onFinal: (t: string) => void; onState: (listening: boolean) => void; onError: (e: string) => void };

let voice: SpeechSynthesisVoice | null = null;
export function chooseVoice(vs: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const brazilian = vs.filter(v => v.lang.toLowerCase().replace('_','-') === 'pt-br');
  const feminine = /luciana|francisca|maria|raquel|let[ií]cia|fernanda|helena|vit[oó]ria|female|feminina/i;
  return brazilian.find(v => feminine.test(v.name)) || brazilian[0] || vs.find(v=>v.lang.toLowerCase().startsWith('pt')) || null;
}
function pickVoice() {
  try {
    const vs = window.speechSynthesis.getVoices();
    voice = chooseVoice(vs);
  } catch { voice = null; }
}
export function initVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}
export function speak(txt: string) {
  try {
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = "pt-BR"; u.rate = 0.95; if (voice) u.voice = voice;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  } catch { /* sem voz neste aparelho */ }
}

function getSR(): any {
  if (typeof window === "undefined") return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

/** Só mostra o microfone se o navegador entende fala e o aparelho tem microfone. */
export async function hasMicrophone(): Promise<boolean> {
  if (!getSR()) return false;
  try {
    if (navigator.mediaDevices?.enumerateDevices) {
      const ds = await navigator.mediaDevices.enumerateDevices();
      if (ds.length && !ds.some((d) => d.kind === "audioinput")) return false;
    }
  } catch { /* deixa tentar */ }
  return true;
}

export function createDictation(L: Listener) {
  const SR = getSR();
  if (!SR) return null;
  let rec: any = null;
  return {
    start() {
      rec = new SR();
      rec.lang = "pt-BR"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      rec.onstart = () => L.onState(true);
      rec.onresult = (ev: any) => {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) L.onFinal(r[0].transcript); else interim += r[0].transcript;
        }
        L.onPartial(interim);
      };
      rec.onerror = (e: any) => L.onError(e?.error || "erro");
      rec.onend = () => L.onState(false);
      try { window.speechSynthesis?.cancel(); } catch { /* */ }
      rec.start();
    },
    stop() { try { rec?.stop(); } catch { /* */ } },
  };
}
