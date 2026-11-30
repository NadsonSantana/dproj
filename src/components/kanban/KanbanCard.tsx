"use client";

import { useState, type DragEvent } from "react";

import type { CardTarefa } from "@/services/coordination";

export type OpcaoStatus = { id: number; nome: string };

function dataCurta(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
}

export function KanbanCard({
  card,
  podeMover,
  pendente,
  arrastando,
  onDragStart,
  onDragEnd,
  carregarOpcoes,
  onMover,
}: {
  card: CardTarefa;
  podeMover: boolean;
  pendente: boolean;
  arrastando: boolean;
  onDragStart: (e: DragEvent) => void;
  onDragEnd: () => void;
  carregarOpcoes: () => Promise<OpcaoStatus[] | null>;
  onMover: (statusId: number) => void;
}) {
  const [opcoes, setOpcoes] = useState<OpcaoStatus[] | null | "carregando">(null);
  const menuId = `mover-${card.id}`;

  async function abrirMenu() {
    if (opcoes !== null) {
      setOpcoes(null);
      return;
    }
    setOpcoes("carregando");
    setOpcoes((await carregarOpcoes()) ?? []);
  }

  return (
    <li
      draggable={podeMover && !pendente}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      aria-busy={pendente}
      className={
        "flex flex-col gap-step-1 rounded-control border border-line-subtle bg-surface-background p-3 " +
        (podeMover && !pendente ? "cursor-grab active:cursor-grabbing " : "") +
        (pendente || arrastando ? "opacity-60" : "")
      }
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-ui text-caption text-content-muted">
          #{card.id} · {card.bug ? <strong className="text-content-default">! Bug</strong> : card.tipo}
        </span>
        {card.storyPoints !== null && (
          <span className="shrink-0 rounded-control bg-surface-raised px-2 font-ui text-caption" title="Story Points">
            {card.storyPoints} pts
          </span>
        )}
      </div>

      <p className="font-ui text-button font-medium leading-snug">{card.assunto}</p>

      {card.stack.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Stack">
          {card.stack.map((s) => (
            <li key={s} className="rounded-control border border-line-subtle px-1.5 font-ui text-caption text-content-muted">
              {s}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-ui text-caption">
        <span className={card.responsavel ? "text-content-default" : "text-content-muted"}>
          {card.responsavel?.nome ?? "Sem responsável"}
        </span>
        {card.prazo && (
          <span className={card.atrasada ? "font-semibold text-content-default" : "text-content-muted"}>
            {card.atrasada ? `! Venceu ${dataCurta(card.prazo)}` : `Prazo ${dataCurta(card.prazo)}`}
          </span>
        )}
      </div>

      {(card.linkFigma || card.linkMergeRequest) && (
        <div className="flex flex-wrap gap-step-2 font-ui text-caption">
          {card.linkFigma && (
            <a href={card.linkFigma} target="_blank" rel="noreferrer" className="text-content-accent underline">
              Figma ↗
            </a>
          )}
          {card.linkMergeRequest && (
            <a href={card.linkMergeRequest} target="_blank" rel="noreferrer" className="text-content-accent underline">
              Merge Request ↗
            </a>
          )}
        </div>
      )}

      {podeMover && (
        <div className="relative">
          <button
            type="button"
            onClick={abrirMenu}
            disabled={pendente}
            aria-expanded={opcoes !== null}
            aria-controls={menuId}
            className="font-ui text-caption text-content-muted underline underline-offset-2 hover:text-content-default disabled:no-underline"
          >
            {pendente ? "Movendo…" : "Mover para…"}
          </button>
          {opcoes !== null && (
            <div
              id={menuId}
              onKeyDown={(e) => e.key === "Escape" && setOpcoes(null)}
              className="mt-1 flex flex-col gap-1 rounded-control border border-line-default bg-surface-card p-1"
            >
              {opcoes === "carregando" ? (
                <span className="px-2 py-1 font-ui text-caption text-content-muted">Consultando o workflow…</span>
              ) : opcoes.length === 0 ? (
                <span className="px-2 py-1 font-ui text-caption text-content-muted">
                  Seu papel não pode mover esta tarefa daqui.
                </span>
              ) : (
                opcoes.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setOpcoes(null);
                      onMover(o.id);
                    }}
                    className="rounded-control px-2 py-1 text-left font-ui text-caption hover:bg-surface-raised"
                  >
                    {o.nome}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
