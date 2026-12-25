import { describe, expect, it } from "vitest";

import type { Issue, Membership } from "./redmineSchemas";
import { interpretarFiltros, membrosAtribuiveis, paraTarefaLista } from "./taskList";

const OPCOES = { sprints: [{ id: 6 }], membros: [{ id: 9 }], status: [{ id: 1 }, { id: 7 }] };
const NENHUM = { sprint: null, responsavel: null, status: null };

describe("interpretarFiltros", () => {
  it("sem filtros, não restringe nada", () => {
    expect(interpretarFiltros({}, OPCOES)).toEqual(NENHUM);
  });

  it("aceita ids conhecidos", () => {
    expect(interpretarFiltros({ sprint: "6", responsavel: "9", status: "7" }, OPCOES)).toEqual({
      sprint: 6,
      responsavel: 9,
      status: 7,
    });
  });

  it("aceita sem Sprint", () => {
    expect(interpretarFiltros({ sprint: "sem" }, OPCOES).sprint).toBe("sem");
  });

  it.each(["", "99", "-6", "6.0", "1e1", "abc", "*", "!*", "6|7", "me", ["6", "7"]])(
    "ignora o valor inválido %j",
    (valor) => {
      expect(interpretarFiltros({ sprint: valor, responsavel: valor, status: valor }, OPCOES)).toEqual(NENHUM);
    },
  );
});

describe("membrosAtribuiveis", () => {
  const membro = (id: number, papeis: string[], user?: string): Membership => ({
    id,
    project: { id: 1, name: "P" },
    user: user ? { id, name: user } : undefined,
    group: user ? undefined : { id, name: "Grupo" },
    roles: papeis.map((name, i) => ({ id: i + 1, name })),
  });

  it("devolve só pessoas, sem o bot, ordenadas por nome", () => {
    const lista = [
      membro(1, ["Dev"], "Bia"),
      membro(2, ["Bot"], "Integrações"),
      membro(3, ["Dev"]),
      membro(4, ["Bot", "Dev"], "Ana"),
    ];
    expect(membrosAtribuiveis(lista, "Bot")).toEqual([
      { id: 4, nome: "Ana" },
      { id: 1, nome: "Bia" },
    ]);
  });
});

describe("paraTarefaLista", () => {
  const issue: Issue = {
    id: 1,
    project: { id: 1, name: "P" },
    tracker: { id: 1, name: "História / Funcionalidade" },
    status: { id: 1, name: "A Fazer" },
    priority: { id: 2, name: "Normal" },
    author: { id: 1, name: "Coord" },
    subject: "Tarefa",
    done_ratio: 0,
    is_private: false,
    created_on: "2026-11-20T00:00:00Z",
    updated_on: "2026-11-20T00:00:00Z",
  };

  it("inclui a Sprint da tarefa, ou null", () => {
    const comSprint = paraTarefaLista({ ...issue, fixed_version: { id: 6, name: "Sprint 1" } }, new Set(), "2026-11-30");
    expect(comSprint.sprint).toEqual({ id: 6, nome: "Sprint 1" });
    expect(paraTarefaLista(issue, new Set(), "2026-11-30").sprint).toBeNull();
  });
});
