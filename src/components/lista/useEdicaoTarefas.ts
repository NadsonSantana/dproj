"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { hojeEmSalvador } from "@/services/coordination";
import { aplicar, excluirNoServidor, extrair, salvarAlteracao, type Alteracao, type CampoEditavel } from "@/services/taskEditClient";
import type { TarefaLista } from "@/services/taskList";

export interface EstadoCelula {
  /** Valor exibido por cima do que veio do servidor: em andamento ou já confirmado. */
  alteracao?: Alteracao;
  /** Valor a restaurar se a gravação em andamento falhar. */
  anterior?: Alteracao;
  salvando: boolean;
  erro?: string;
}

type Celulas = Readonly<Record<string, EstadoCelula>>;

const chave = (id: number, campo: CampoEditavel) => `${id}:${campo}`;

/** Com dados novos do servidor, sobram só as gravações em andamento e os erros. */
function reconciliar(celulas: Celulas): Celulas {
  return Object.fromEntries(
    Object.entries(celulas).flatMap(([k, c]): [string, EstadoCelula][] => {
      if (c.salvando) return [[k, { ...c, anterior: undefined }]];
      return c.erro ? [[k, { salvando: false, erro: c.erro }]] : [];
    }),
  );
}

/**
 * Estado (ADR-007): o servidor é a fonte da verdade. O cliente guarda, por célula, o valor
 * otimista; falha desfaz só aquela célula, sucesso exibe o valor relido e pede router.refresh().
 */
export function useEdicaoTarefas(doServidor: TarefaLista[]) {
  const router = useRouter();
  const [celulas, setCelulas] = useState<Celulas>({});
  const [origem, setOrigem] = useState(doServidor);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [excluidas, setExcluidas] = useState<ReadonlySet<number>>(new Set());
  const [excluindo, setExcluindo] = useState<ReadonlySet<number>>(new Set());

  if (doServidor !== origem) {
    setOrigem(doServidor);
    setCelulas(reconciliar);
  }

  // Só há alterações depois de interação no navegador, então "hoje" não afeta a hidratação.
  const tarefas = doServidor.filter((tarefa) => !excluidas.has(tarefa.id)).map((tarefa) =>
    Object.values(celulas).length === 0
      ? tarefa
      : (["assunto", "responsavel", "sprint", "prazo", "storyPoints", "stack"] as const).reduce((atual, campo) => {
          const alteracao = celulas[chave(tarefa.id, campo)]?.alteracao;
          return alteracao ? aplicar(atual, alteracao, hojeEmSalvador()) : atual;
        }, tarefa),
  );

  async function salvar(id: number, rotulo: string, alteracao: Alteracao) {
    const k = chave(id, alteracao.campo);
    setMensagem(null);
    setCelulas((c) => ({ ...c, [k]: { alteracao, anterior: c[k]?.alteracao, salvando: true } }));

    const resultado = await salvarAlteracao(id, alteracao);

    if (resultado.ok) {
      const confirmada = extrair(resultado.tarefa, alteracao.campo);
      setCelulas((c) => ({ ...c, [k]: { alteracao: confirmada, salvando: false } }));
      setMensagem({ tipo: "ok", texto: `#${id}: ${rotulo} salvo.` });
      router.refresh();
    } else {
      setCelulas((c) => ({ ...c, [k]: { alteracao: c[k]?.anterior, salvando: false, erro: resultado.mensagem } }));
      setMensagem({ tipo: "erro", texto: `#${id}, ${rotulo}: ${resultado.mensagem}` });
    }
  }

  async function excluir(id: number) {
    setMensagem(null);
    setExcluindo((s) => new Set(s).add(id));
    const resultado = await excluirNoServidor(id);
    setExcluindo((s) => new Set([...s].filter((i) => i !== id)));
    if (resultado.ok) {
      setExcluidas((s) => new Set(s).add(id));
      setMensagem({ tipo: "ok", texto: `#${id} excluída.` });
      router.refresh();
    } else {
      setMensagem({ tipo: "erro", texto: `#${id} não foi excluída: ${resultado.mensagem}` });
    }
  }

  return {
    tarefas,
    excluir,
    excluindo: (id: number) => excluindo.has(id),
    mensagem,
    salvar,
    celula: (id: number, campo: CampoEditavel): EstadoCelula | undefined => celulas[chave(id, campo)],
    salvandoTarefa: (id: number) => Object.entries(celulas).some(([k, c]) => c.salvando && k.startsWith(`${id}:`)),
    limparErro: (id: number, campo: CampoEditavel) =>
      setCelulas((c) => {
        const k = chave(id, campo);
        return c[k]?.erro ? { ...c, [k]: { ...c[k], erro: undefined } } : c;
      }),
  };
}
