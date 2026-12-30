"use client";

import { Box, Ellipsis, FileText, FireExtinguisher, Shield } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { HAMIR, getHamur, hladaHam, useHamur, type HamAdgerd, type HamurId } from "../../lib/board/hamir";
import { useBoardStore } from "../../lib/board/store";
import { useVeggjaRitill } from "../../lib/board/veggja-ritill-stada";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@kjarni/ui/components/dropdown-menu";
import { ADGERDIR } from "./HamStika";

const modes = [
  { id: "teikning", label: "Teikning", mobile: "Teikning", Icon: FileText },
  { id: "slokkvitaeki", label: "Slökkvitæki og búnaður", mobile: "Búnaður", Icon: FireExtinguisher },
  { id: "veggir", label: "Veggir og hurðir fyrir 3D", mobile: "3D-vinna", Icon: Box },
  { id: "brunathettingar", label: "Brunaveggir fyrir Ajour", mobile: "Ajour", Icon: Shield },
] as const;

const actions: Partial<Record<HamurId, readonly HamAdgerd[]>> = {
  teikning: ["croppa-oft", "kvarda"],
  slokkvitaeki: ["slt-brsl"],
  veggir: ["teikna-vegg", "teikna-hurd", "thrividd"],
  brunathettingar: ["teikna-ei60", "teikna-ei30", "ei"],
};

export function WorkspaceModes({ onAction, analysis }: {
  onAction: (action: HamAdgerd) => void;
  analysis?: ReactNode;
}) {
  const mode = useHamur((s) => s.hamur);
  useEffect(() => hladaHam(), []);

  const openMode = (next: HamurId) => {
    if (next === mode) return;
    const editor = useVeggjaRitill.getState();
    if (editor.virkur) editor.slokkva();
    useBoardStore.getState().setTool("select");
    useHamur.getState().setHamur(next);
  };

  return (
    <section className="tp-workspace" aria-label="Vinnusvæði TurboPaint">
      <nav className="tp-mode-row" aria-label="Vinnuhamur">
        {modes.map(({ id, label, mobile, Icon }) => (
          <button key={id} type="button" className="tp-mode-button" aria-label={label}
            aria-pressed={id === mode} onClick={() => openMode(id)}>
            <Icon aria-hidden="true" />
            <span className="tp-mode-full">{label}</span>
            <span className="tp-mode-short">{mobile}</span>
          </button>
        ))}
      </nav>
      <div className="tp-workspace-actions">
        <div className="tp-action-list" role="group" aria-label="Verkfæri vinnuhams">
          {(actions[mode] ?? getHamur(mode).adgerdir).map((id) => (
            <button key={id} type="button" className={`tp-action-button ${id === "finna-rymi" ? "min-h-11!" : ""}`} title={ADGERDIR[id].titill}
              data-adgerd={id}
              onClick={() => onAction(id)}>
              {ADGERDIR[id].takn}
              {id === "croppa-oft" ? "Skera til" : id === "teikna-ei60" ? "EI-60" : id === "ei" ? "Lesa EI" : ADGERDIR[id].texti}
            </button>
          ))}
        </div>
        {analysis}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger render={
            <button type="button" className="tp-action-button tp-more-modes" aria-label="Fleiri vinnuhamir" title="Fleiri vinnuhamir" />
          }>
            <Ellipsis className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {HAMIR.filter((option) => !modes.some(({ id }) => id === option.id)).map((option) => (
              <DropdownMenuItem key={option.id} onClick={() => openMode(option.id)}>
                {mode === option.id && <span aria-hidden="true">✓</span>}
                {option.heiti}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </section>
  );
}
