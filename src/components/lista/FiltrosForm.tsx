"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import type { ListaDados } from "@/services/coordinationLoaders";
import { SEM_SPRINT } from "@/services/taskList";

type Props = Pick<ListaDados, "projetos" | "projeto" | "sprints" | "membros" | "status" | "filtros">;

/**
 * Filtros da lista, enviados por GET. Os campos não são controlados: quem usa este componente deve
 * trocar a `key` quando os filtros aplicados mudarem, para que os valores sejam relidos.
 */
export function FiltrosForm({ projetos, projeto, sprints, membros, status, filtros }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [outroProjeto, setOutroProjeto] = useState(false);

  // A navegação no cliente preserva a página escondida: descarta o que não foi aplicado.
  useLayoutEffect(() => {
    const atual = form.current;
    return () => {
      atual?.reset();
      setOutroProjeto(false);
    };
  }, []);

  // Desabilitados, os filtros do projeto anterior não são enviados.
  return (
    <form
      ref={form}
      method="get"
      action="/lista"
      autoComplete="off"
      className="flex flex-col gap-step-2 rounded-card bg-surface-card p-step-3 md:flex-row md:flex-wrap md:items-end"
    >
      <Select
        label="Projeto"
        name="projeto"
        className="md:w-64"
        defaultValue={projeto.identificador}
        onChange={(e) => setOutroProjeto(e.target.value !== projeto.identificador)}
      >
        {projetos.map((p) => (
          <option key={p.identificador} value={p.identificador}>
            {p.nome}
          </option>
        ))}
      </Select>
      <Select
        label="Sprint"
        name="sprint"
        className="md:w-48"
        defaultValue={filtros.sprint ?? ""}
        disabled={outroProjeto}
      >
        <option value="">Todas</option>
        <option value={SEM_SPRINT}>Sem Sprint</option>
        {sprints.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
            {s.status === "closed" ? " (encerrada)" : ""}
          </option>
        ))}
      </Select>
      <Select
        label="Responsável"
        name="responsavel"
        className="md:w-48"
        defaultValue={filtros.responsavel ?? ""}
        disabled={outroProjeto}
      >
        <option value="">Todos</option>
        {membros.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nome}
          </option>
        ))}
      </Select>
      <Select
        label="Status"
        name="status"
        className="md:w-48"
        defaultValue={filtros.status ?? ""}
        disabled={outroProjeto}
      >
        <option value="">Todos</option>
        {status.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="secondary">
        Aplicar filtros
      </Button>
      <Link
        href={{ pathname: "/lista", query: { projeto: projeto.identificador } }}
        onClick={() => {
          form.current?.reset();
          setOutroProjeto(false);
        }}
        className="flex h-control items-center justify-center rounded-control px-2 font-ui text-button text-content-accent underline"
      >
        Limpar filtros
      </Link>
      <p role="status" className="w-full font-ui text-caption text-content-muted empty:hidden">
        {outroProjeto ? "Aplique para carregar os filtros do projeto escolhido." : ""}
      </p>
    </form>
  );
}
