"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { interpretarRascunho, mesmoValor, rascunhoDe, type Alteracao } from "@/services/taskEditClient";

import type { EstadoCelula } from "./useEdicaoTarefas";

export type Opcao = { id: number; nome: string; desabilitada?: boolean };

interface Props {
  tarefaId: number;
  rotulo: string;
  /** Valor atual do campo (já com o otimismo aplicado). */
  atual: Alteracao;
  estado: EstadoCelula | undefined;
  /** Destinos de responsável e Sprint. */
  opcoes?: Opcao[];
  opcoesStack?: string[];
  onAbrir: () => void;
  onSalvar: (alteracao: Alteracao) => void;
  /** Valor em modo leitura. */
  children: ReactNode;
}

/**
 * Célula em leitura (um botão) ou em edição (um formulário). Enter salva, Esc cancela; sair da
 * célula não salva nem descarta.
 */
export function CelulaEditavel(props: Props) {
  const { tarefaId, rotulo, estado, onAbrir, children } = props;
  const [editando, setEditando] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const devolverFoco = useRef(false);
  const erroId = useId();
  const salvando = estado?.salvando ?? false;

  useEffect(() => {
    if (!editando && devolverFoco.current) {
      devolverFoco.current = false;
      botao.current?.focus();
    }
  }, [editando]);

  if (editando) {
    return (
      <Editor
        {...props}
        fechar={() => {
          devolverFoco.current = true;
          setEditando(false);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      {/* aria-disabled, e não disabled, para o foco não se perder enquanto salva. */}
      <button
        ref={botao}
        type="button"
        aria-disabled={salvando || undefined}
        aria-describedby={estado?.erro ? erroId : undefined}
        onClick={() => {
          if (salvando) return;
          onAbrir();
          setEditando(true);
        }}
        className={
          "min-h-8 max-w-full break-words rounded-control border border-dashed border-transparent px-1 text-left " +
          "hover:border-line-default focus-visible:border-line-default aria-disabled:cursor-wait aria-disabled:opacity-60"
        }
      >
        <span className="sr-only">
          Editar {rotulo} da tarefa #{tarefaId}:{" "}
        </span>
        {children}
      </button>
      {salvando && <span className="font-ui text-caption font-normal text-content-muted">Salvando…</span>}
      {estado?.erro && (
        <p id={erroId} className="font-ui text-caption font-normal text-state-error">
          ! {estado.erro}
        </p>
      )}
    </div>
  );
}

function Editor({ tarefaId, rotulo, atual, opcoes = [], opcoesStack = [], onSalvar, fechar }: Props & { fechar: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [rascunho, setRascunho] = useState(() => rascunhoDe(atual));
  const [erro, setErro] = useState<string>();
  const nome = `${rotulo} da tarefa #${tarefaId}`;
  const texto = typeof rascunho === "string" ? rascunho : "";
  const marcados = Array.isArray(rascunho) ? rascunho : [];

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("input, select, button")?.focus();
  }, []);

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const incompleto = e.currentTarget.querySelector("input")?.validity.badInput ?? false;
    const resultado = interpretarRascunho(atual.campo, rascunho, opcoes, incompleto);
    if ("erro" in resultado) {
      setErro(resultado.erro);
      return;
    }
    fechar();
    if (!mesmoValor(atual, resultado.alteracao)) onSalvar(resultado.alteracao);
  }

  function aoTeclar(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      fechar();
      return;
    }
    // Listas e caixas de marcação não enviam o formulário com Enter por conta própria.
    const alvo = e.target;
    if (
      e.key === "Enter" &&
      (alvo instanceof HTMLSelectElement || (alvo instanceof HTMLInputElement && alvo.type === "checkbox"))
    ) {
      e.preventDefault();
      form.current?.requestSubmit();
    }
  }

  const campoDeTexto = { label: rotulo, "aria-label": nome, value: texto, error: erro, autoComplete: "off" };
  const aoDigitar = (valor: string) => {
    setRascunho(valor);
    setErro(undefined);
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={enviar}
      onKeyDown={aoTeclar}
      className="flex w-full min-w-56 flex-col gap-step-1 font-normal"
    >
      {atual.campo === "assunto" && (
        <Field {...campoDeTexto} maxLength={255} onChange={(e) => aoDigitar(e.target.value)} />
      )}
      {atual.campo === "prazo" && <Field {...campoDeTexto} type="date" onChange={(e) => aoDigitar(e.target.value)} />}
      {atual.campo === "storyPoints" && (
        <Field
          {...campoDeTexto}
          type="number"
          min={0}
          max={1000}
          step={1}
          inputMode="numeric"
          onChange={(e) => aoDigitar(e.target.value)}
        />
      )}
      {(atual.campo === "responsavel" || atual.campo === "sprint") && (
        <Select label={rotulo} aria-label={nome} value={texto} onChange={(e) => aoDigitar(e.target.value)}>
          <option value="">{atual.campo === "sprint" ? "Sem Sprint" : "Sem responsável"}</option>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id} disabled={o.desabilitada}>
              {o.nome}
            </option>
          ))}
        </Select>
      )}
      {atual.campo === "stack" && (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-ui text-button font-medium">
            {rotulo}
            <span className="sr-only"> da tarefa #{tarefaId}</span>
          </legend>
          {/* Valores gravados que saíram das opções continuam visíveis para poderem ser desmarcados. */}
          {[...new Set([...opcoesStack, ...atual.valor])].map((s) => (
            <label key={s} className="flex min-h-8 items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-brand-primary"
                checked={marcados.includes(s)}
                onChange={(e) =>
                  setRascunho(e.target.checked ? [...marcados, s] : marcados.filter((m) => m !== s))
                }
              />
              {s}
            </label>
          ))}
          {opcoesStack.length === 0 && atual.valor.length === 0 && (
            <p className="text-content-muted">Nenhuma opção de Stack cadastrada.</p>
          )}
        </fieldset>
      )}
      <div className="flex flex-wrap gap-step-1">
        <Button type="submit">Salvar</Button>
        <Button variant="secondary" onClick={fechar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
