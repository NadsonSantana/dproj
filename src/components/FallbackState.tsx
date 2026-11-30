import type { ReactNode } from "react";

import type { BffErrorBody } from "@/services/redmineHttp";

import { Card } from "./ui/Card";

const TITULOS: Partial<Record<BffErrorBody["erro"], string>> = {
  INDISPONIVEL: "Redmine indisponível",
  PERMISSAO_NEGADA: "Sem permissão",
  USUARIO_INVALIDO: "Usuário não habilitado",
  NAO_ENCONTRADO: "Não encontrado",
};

/** Estado de erro das telas: mensagem explícita com marcador, sem depender de cor (prancha 09). */
export function FallbackState({ erro, acao }: { erro: BffErrorBody; acao?: ReactNode }) {
  return (
    <Card eyebrow="Sem dados" title={TITULOS[erro.erro] ?? "Não foi possível carregar"}>
      <p role="alert" className="rounded-control border-2 border-dashed border-line-error px-step-2 py-3 text-state-error">
        ! {erro.mensagem}
      </p>
      {acao}
    </Card>
  );
}
