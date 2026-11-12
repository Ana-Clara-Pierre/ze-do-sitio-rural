import { useEffect, useSyncExternalStore, type JSX } from "react";
import { rules } from "../rules";
import { S, dispatchClick, getVersion, start, subscribe, ui } from "../store";
import { Navbar } from "./parts";
import { SheetView } from "./Sheet";
import { VAvisos, VComida, VDia, VFin, VHome, VLogin, VMod, VOnb, VPainel, VPerfil, VProd, VTec, VZe } from "./screens";

export function SisteminhaApp() {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  useEffect(() => { void start(); }, []);
  if (!ui.ready) return <div id="app" />;
  let content;
  if (!S.user) content = <VLogin />;
  else if (S.onb < 9) content = <VOnb />;
  else {
    const Rr = rules(S), AL = Rr.alerts(), T = Rr.tasks();
    const screens: Record<string, () => JSX.Element> = {
      home: () => <VHome AL={AL} T={T} Rr={Rr} />, dia: () => <VDia T={T} Rr={Rr} />, mod: () => <VMod m={ui.p as string} AL={AL} T={T} Rr={Rr} />,
      comida: () => <VComida Rr={Rr} />, prod: () => <VProd Rr={Rr} />, fin: () => <VFin Rr={Rr} />, painel: () => <VPainel AL={AL} Rr={Rr} />,
      avisos: () => <VAvisos AL={AL} Rr={Rr} />, ze: () => <VZe />, perfil: () => <VPerfil />, tec: () => <VTec />,
    };
    const v = (ui.s === "mod" && !ui.p) ? screens.home : screens[ui.s] || screens.home;
    content = <>{v()}<Navbar AL={AL} /></>;
  }
  return (
    <div id="app" onClick={(e) => dispatchClick(e.target)}>
      {content}
      <div id="bolha" className="bolha" style={ui.bolha ? undefined : { display: "none" }} role="status" aria-live="polite">
        {ui.bolha ? <><i>🤠</i><span>{ui.bolha}</span></> : null}
      </div>
      <SheetView />
      <div id="festa" className={ui.festaOn ? "on" : ""} aria-hidden="true"><b key={ui.festaN}>✔</b></div>
    </div>
  );
}
