"use client";

import { useId, useRef } from "react";

import { Button } from "@/components/ui/Button";

/**
 * Ação da linha com confirmação. O <dialog> nativo prende o foco, fecha com Esc e devolve o
 * foco ao botão; o foco inicial fica em "Cancelar" para Enter não excluir por engano.
 */
export function ExcluirTarefa({
  id,
  assunto,
  excluindo,
  onConfirmar,
}: {
  id: number;
  assunto: string;
  excluindo: boolean;
  onConfirmar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  return (
    <>
      <button
        type="button"
        disabled={excluindo}
        onClick={() => dialogo.current?.showModal()}
        className="self-start rounded-control py-1 font-ui text-caption font-normal text-content-muted underline hover:text-state-error disabled:cursor-not-allowed"
      >
        {excluindo ? "Excluindo…" : "Excluir"}
        <span className="sr-only"> tarefa #{id}</span>
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby={tituloId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-card border border-line-strong bg-surface-card p-step-3 text-left font-normal text-content-default backdrop:bg-black/60"
      >
        <form method="dialog" className="flex flex-col gap-step-2">
          <h2 id={tituloId} className="font-ui text-button font-medium">
            Excluir a tarefa #{id}?
          </h2>
          <p className="break-words">“{assunto}”</p>
          <p>Não há como desfazer.</p>
          <div className="flex flex-wrap justify-end gap-step-2">
            <Button type="submit" variant="secondary" autoFocus>
              Cancelar
            </Button>
            <Button type="submit" onClick={onConfirmar}>
              Excluir tarefa
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
