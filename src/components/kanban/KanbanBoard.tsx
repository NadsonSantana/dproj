"use client";

import { useRouter } from "next/navigation";
import { useState, type DragEvent } from "react";
import { z } from "zod";

import type { CardTarefa, ColunaKanban } from "@/services/coordination";

import { KanbanCard, type OpcaoStatus } from "./KanbanCard";

// Respostas do BFF validadas também no cliente: nada de any vindo da rede.
const opcaoSchema = z.object({ id: z.number(), nome: z.string() });
const transicoesSchema = z.object({ permitidos: z.array(opcaoSchema) });
const erroSchema = z.object({ mensagem: z.string() });
const cardSchema = z.object({
  card: z.object({
    id: z.number(),
    assunto: z.string(),
    tipo: z.string(),
    bug: z.boolean(),
    statusId: z.number(),
    status: z.string(),
    fechada: z.boolean(),
    responsavel: z.object({ id: z.number(), nome: z.string() }).nullable(),
    storyPoints: z.number().nullable(),
    stack: z.array(z.string()),
    linkFigma: z.string().nullable(),
    linkMergeRequest: z.string().nullable(),
    prazo: z.string().nullable(),
    atrasada: z.boolean(),
  }),
});

const SEM_CONEXAO = "Sem resposta do servidor. Verifique a conexão.";

type Mensagem = { tipo: "ok" | "erro"; texto: string };
type Arraste = { cardId: number; permitidos: Set<number> | null };

async function lerErro(res: Response): Promise<string> {
  // A mensagem do BFF já lista os status permitidos quando a transição é bloqueada.
  const corpo = erroSchema.safeParse(await res.json().catch(() => null));
  return corpo.success ? corpo.data.mensagem : "Não foi possível mover a tarefa.";
}

/**
 * Estado (ADR-007): os cards vêm do servidor (fonte da verdade = Redmine). O cliente só guarda
 * movimentos otimistas em andamento; erro desfaz o card, sucesso pede um router.refresh().
 */
export function KanbanBoard({
  colunas,
  cards: doServidor,
  podeMover,
}: {
  colunas: ColunaKanban[];
  cards: CardTarefa[];
  podeMover: boolean;
}) {
  const router = useRouter();
  const [cards, setCards] = useState(doServidor);
  const [origem, setOrigem] = useState(doServidor);
  const [pendentes, setPendentes] = useState<ReadonlySet<number>>(new Set());
  const [arraste, setArraste] = useState<Arraste | null>(null);
  const [mensagem, setMensagem] = useState<Mensagem | null>(null);

  // Novos dados do servidor (refresh, troca de Sprint) substituem o estado local.
  if (doServidor !== origem) {
    setOrigem(doServidor);
    setCards(doServidor);
  }

  const nomeDaColuna = (id: number) => colunas.find((c) => c.id === id)?.nome ?? `#${id}`;

  async function buscarPermitidos(cardId: number): Promise<OpcaoStatus[] | null> {
    try {
      const res = await fetch(`/api/issues/${cardId}/transicoes`, { cache: "no-store" });
      if (!res.ok) {
        setMensagem({ tipo: "erro", texto: await lerErro(res) });
        return null;
      }
      const corpo = transicoesSchema.safeParse(await res.json());
      if (corpo.success) return corpo.data.permitidos;
      setMensagem({ tipo: "erro", texto: "Não foi possível consultar o workflow." });
    } catch {
      setMensagem({ tipo: "erro", texto: SEM_CONEXAO });
    }
    return null;
  }

  async function mover(card: CardTarefa, destino: number) {
    if (card.statusId === destino || pendentes.has(card.id)) return;
    setMensagem(null);
    setCards((atual) =>
      atual.map((c) => (c.id === card.id ? { ...c, statusId: destino, status: nomeDaColuna(destino) } : c)),
    );
    setPendentes((p) => new Set(p).add(card.id));

    // Desfaz só este card, sem apagar outros movimentos em andamento.
    const desfazer = (texto: string) => {
      setCards((atual) => atual.map((c) => (c.id === card.id ? card : c)));
      setMensagem({ tipo: "erro", texto: `#${card.id}: ${texto}` });
    };

    try {
      const res = await fetch(`/api/issues/${card.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusId: destino }),
      });

      if (res.ok) {
        const corpo = cardSchema.safeParse(await res.json().catch(() => null));
        const atualizado = corpo.success ? corpo.data.card : null;
        setCards((atual) => atual.map((c) => (c.id === card.id && atualizado ? atualizado : c)));
        setMensagem({ tipo: "ok", texto: `#${card.id} movida para ${nomeDaColuna(destino)}.` });
        router.refresh();
      } else {
        desfazer(await lerErro(res));
      }
    } catch {
      // A resposta se perdeu: o Redmine pode ou não ter gravado. Sem router.refresh(), que
      // também falharia sem conexão.
      desfazer(`${SEM_CONEXAO} Recarregue a página para confirmar o status.`);
    } finally {
      setPendentes((p) => {
        const n = new Set(p);
        n.delete(card.id);
        return n;
      });
    }
  }

  function aoIniciarArraste(e: DragEvent, card: CardTarefa) {
    e.dataTransfer.setData("text/plain", String(card.id));
    e.dataTransfer.effectAllowed = "move";
    setArraste({ cardId: card.id, permitidos: null });
    void buscarPermitidos(card.id).then((lista) =>
      // Sem a lista (falha na consulta), nenhuma coluna é bloqueada aqui: o BFF valida no drop.
      setArraste((a) =>
        a?.cardId === card.id ? { cardId: card.id, permitidos: lista && new Set(lista.map((o) => o.id)) } : a,
      ),
    );
  }

  function aoSoltar(e: DragEvent, coluna: ColunaKanban) {
    e.preventDefault();
    const card = cards.find((c) => c.id === Number(e.dataTransfer.getData("text/plain")));
    const permitidos = arraste?.permitidos;
    setArraste(null);
    if (!card || card.statusId === coluna.id) return;
    if (permitidos && !permitidos.has(coluna.id)) {
      setMensagem({
        tipo: "erro",
        texto: `Seu papel não permite mover #${card.id} de "${card.status}" para "${coluna.nome}".`,
      });
      return;
    }
    void mover(card, coluna.id);
  }

  return (
    <div className="flex flex-col gap-step-2">
      <p
        role="status"
        aria-live="polite"
        className={
          mensagem
            ? `rounded-control px-step-2 py-3 font-ui text-caption ${
                mensagem.tipo === "erro"
                  ? "border-2 border-dashed border-line-error text-state-error"
                  : "border border-state-success text-state-success"
              }`
            : "sr-only"
        }
      >
        {mensagem ? `${mensagem.tipo === "erro" ? "!" : "✓"} ${mensagem.texto}` : ""}
      </p>

      <div className="-mx-6 overflow-x-auto px-6 pb-step-2 md:-mx-8 md:px-8 xl:mx-0 xl:px-0">
        <ol className="flex min-w-max gap-step-2" aria-label="Colunas da esteira">
          {colunas.map((coluna) => {
            const doStatus = cards.filter((c) => c.statusId === coluna.id);
            const pontos = doStatus.reduce((s, c) => s + (c.storyPoints ?? 0), 0);
            const destinoValido = arraste?.permitidos ? arraste.permitidos.has(coluna.id) : null;
            return (
              <li
                key={coluna.id}
                onDragOver={(e) => {
                  // Aceita o drop mesmo em coluna inválida, para explicar a recusa em aoSoltar.
                  if (arraste) e.preventDefault();
                }}
                onDrop={(e) => aoSoltar(e, coluna)}
                className={
                  "flex w-72 flex-col gap-step-1 rounded-card bg-surface-card p-step-2 transition-opacity " +
                  (destinoValido === true ? "outline-2 outline-dashed outline-line-focus-input " : "") +
                  (destinoValido === false ? "opacity-50 " : "")
                }
              >
                <header className="flex items-baseline justify-between gap-2 px-1">
                  <h2 className="font-ui text-button">{coluna.nome}</h2>
                  <span className="font-ui text-caption text-content-muted">
                    {doStatus.length} · {pontos} pts
                  </span>
                </header>
                <ul className="flex min-h-24 flex-col gap-step-1">
                  {doStatus.map((card) => (
                    <KanbanCard
                      key={card.id}
                      card={card}
                      podeMover={podeMover}
                      pendente={pendentes.has(card.id)}
                      arrastando={arraste?.cardId === card.id}
                      onDragStart={(e) => aoIniciarArraste(e, card)}
                      onDragEnd={() => setArraste(null)}
                      carregarOpcoes={() => buscarPermitidos(card.id)}
                      onMover={(destino) => mover(card, destino)}
                    />
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
