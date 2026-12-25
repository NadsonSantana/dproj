"use client";

import { useState, type ReactNode } from "react";

/**
 * Se a atualização da mesma consulta falhar porque o Redmine não respondeu (por exemplo, o
 * router.refresh() depois de salvar), mantém na tela a última lista carregada, com um aviso.
 * Sem lista anterior, com outros filtros ou em outro tipo de erro, mostra o estado de erro.
 */
export function ManterUltimaLista({
  consulta,
  lista,
  erro,
  indisponivel,
}: {
  consulta: string;
  lista: ReactNode;
  erro: ReactNode;
  indisponivel: boolean;
}) {
  const [ultima, setUltima] = useState({ consulta, lista });
  if (lista && lista !== ultima.lista) setUltima({ consulta, lista });

  const anterior = !lista && indisponivel && ultima.consulta === consulta ? ultima.lista : null;

  // As duas posições são fixas para a tabela não ser remontada quando o aviso aparece.
  return (
    <>
      {anterior ? (
        <p
          role="alert"
          className="rounded-control border-2 border-dashed border-line-error px-step-2 py-3 font-ui text-caption text-state-error"
        >
          ! Não foi possível atualizar a lista porque o Redmine não respondeu. Estes são os últimos dados
          carregados; recarregue a página para atualizar.
        </p>
      ) : null}
      {lista || anterior || erro}
    </>
  );
}
