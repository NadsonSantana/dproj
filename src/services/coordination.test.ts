import { describe, expect, it } from "vitest";

import {
  avaliarSaude,
  calcularAlocacao,
  colunasKanban,
  diasEntre,
  hojeEmSalvador,
  paraCard,
  sprintAtual,
  type CardTarefa,
} from "./coordination";
import type { Issue, Membership, Project, Version } from "./redmineSchemas";

const HOJE = "2026-11-30";
const FECHADOS = new Set([7, 8]);

function issue(extra: Partial<Issue> = {}): Issue {
  return {
    id: 1,
    project: { id: 1, name: "Site Clínica" },
    tracker: { id: 1, name: "História / Funcionalidade" },
    status: { id: 2, name: "A Fazer", is_closed: false },
    priority: { id: 2, name: "Normal" },
    author: { id: 1, name: "Coord" },
    subject: "Tarefa",
    done_ratio: 0,
    is_private: false,
    created_on: "2026-11-20T00:00:00Z",
    updated_on: "2026-11-20T00:00:00Z",
    custom_fields: [
      { id: 1, name: "Story Points", value: "5" },
      { id: 2, name: "Stack", multiple: true, value: ["Next.js", "TypeScript"] },
      { id: 3, name: "Link Figma", value: "" },
    ],
    ...extra,
  };
}

function versao(id: number, status: Version["status"], due: string | null): Version {
  return {
    id,
    project: { id: 1, name: "Site Clínica" },
    name: `Sprint ${id}`,
    status,
    due_date: due,
    sharing: "none",
    created_on: "2026-11-01T00:00:00Z",
    updated_on: "2026-11-01T00:00:00Z",
  };
}

const projeto: Project = {
  id: 1,
  name: "Site Clínica",
  identifier: "site-clinica",
  status: 1,
  is_public: false,
  custom_fields: [{ id: 9, name: "Cliente", value: "Clínica Vida" }],
  created_on: "2026-11-01T00:00:00Z",
  updated_on: "2026-11-01T00:00:00Z",
};

function card(extra: Partial<CardTarefa> = {}): CardTarefa {
  return { ...paraCard(issue(), FECHADOS, HOJE), ...extra };
}

describe("datas", () => {
  it("usa o fuso de Salvador", () => {
    // 01:30 UTC de 1/12 ainda é 30/11 em Salvador (UTC-3)
    expect(hojeEmSalvador(new Date("2026-12-01T01:30:00Z"))).toBe("2026-11-30");
  });

  it("conta dias entre datas", () => {
    expect(diasEntre("2026-11-30", "2026-12-05")).toBe(5);
    expect(diasEntre("2026-11-30", "2026-11-28")).toBe(-2);
  });
});

describe("paraCard", () => {
  it("extrai Story Points, Stack e links dos campos personalizados", () => {
    const c = paraCard(issue({ assigned_to: { id: 3, name: "Ana Souza" } }), FECHADOS, HOJE);
    expect(c).toMatchObject({ storyPoints: 5, stack: ["Next.js", "TypeScript"], linkFigma: null, responsavel: { nome: "Ana Souza" } });
  });

  it("marca atraso só em tarefa aberta com prazo vencido", () => {
    expect(paraCard(issue({ due_date: "2026-11-29" }), FECHADOS, HOJE).atrasada).toBe(true);
    expect(paraCard(issue({ due_date: "2026-11-30" }), FECHADOS, HOJE).atrasada).toBe(false);
    const fechada = issue({ due_date: "2026-11-01", status: { id: 7, name: "Concluído", is_closed: true } });
    expect(paraCard(fechada, FECHADOS, HOJE).atrasada).toBe(false);
  });

  it("reconhece bug pelo tracker e tolera Story Points ausente", () => {
    const c = paraCard(issue({ tracker: { id: 4, name: "Bug / Reprovação QA" }, custom_fields: [] }), FECHADOS, HOJE);
    expect(c.bug).toBe(true);
    expect(c.storyPoints).toBeNull();
  });
});

describe("sprintAtual", () => {
  it("escolhe a Sprint aberta mais antiga, mesmo vencida", () => {
    const versoes = [versao(3, "open", "2026-12-14"), versao(2, "open", "2026-11-28"), versao(1, "closed", "2026-11-14")];
    expect(sprintAtual(versoes)?.id).toBe(2);
  });

  it("retorna null sem Sprint aberta", () => {
    expect(sprintAtual([versao(1, "closed", "2026-11-14")])).toBeNull();
  });
});

describe("avaliarSaude", () => {
  it("em dia: prazo folgado e sem pendências", () => {
    const s = avaliarSaude(projeto, versao(1, "open", "2026-12-10"), [card({ storyPoints: 5 })], 0, HOJE);
    expect(s.situacao).toBe("em-dia");
    expect(s.projeto.cliente).toBe("Clínica Vida");
    expect(s.sprint?.diasRestantes).toBe(10);
  });

  it("atrasado: Sprint vencida com tarefas abertas", () => {
    const s = avaliarSaude(projeto, versao(1, "open", "2026-11-28"), [card()], 0, HOJE);
    expect(s.situacao).toBe("atrasado");
    expect(s.motivos[0]).toContain("venceu há 2 dia(s)");
  });

  it("atenção: 2+ bugs abertos ou pouco progresso perto do fim", () => {
    expect(avaliarSaude(projeto, versao(1, "open", "2026-12-10"), [card()], 2, HOJE).situacao).toBe("atencao");
    expect(avaliarSaude(projeto, versao(1, "open", "2026-12-01"), [card()], 0, HOJE).situacao).toBe("atencao");
  });

  it("calcula progresso por Story Points e, sem pontos, por quantidade", () => {
    const cards = [card({ storyPoints: 8, fechada: true }), card({ storyPoints: 2 })];
    expect(avaliarSaude(projeto, versao(1, "open", "2026-12-10"), cards, 0, HOJE).progresso).toBe(80);
    const semPontos = [card({ storyPoints: null, fechada: true }), card({ storyPoints: null })];
    expect(avaliarSaude(projeto, versao(1, "open", "2026-12-10"), semPontos, 0, HOJE).progresso).toBe(50);
  });

  it("sem Sprint aberta", () => {
    expect(avaliarSaude(projeto, null, [], 0, HOJE).situacao).toBe("sem-sprint");
  });
});

describe("colunasKanban", () => {
  const statuses = [
    { id: 1, name: "Backlog", is_closed: false },
    { id: 6, name: "Aguardando Merge (PM)", is_closed: false },
    { id: 7, name: "Concluído", is_closed: true },
    { id: 8, name: "Cancelado", is_closed: true },
  ];

  it("mantém a ordem da esteira e esconde Cancelado vazio", () => {
    expect(colunasKanban(statuses, []).map((c) => c.nome)).toEqual(["Backlog", "Aguardando Merge (PM)", "Concluído"]);
  });

  it("mostra Cancelado quando há card nele", () => {
    expect(colunasKanban(statuses, [card({ statusId: 8 })]).map((c) => c.nome)).toContain("Cancelado");
  });
});

describe("calcularAlocacao", () => {
  const membros: Membership[] = [
    { id: 1, project: { id: 1, name: "A" }, user: { id: 3, name: "Ana" }, roles: [{ id: 3, name: "Dev DTEC" }] },
    { id: 2, project: { id: 2, name: "B" }, user: { id: 3, name: "Ana" }, roles: [{ id: 3, name: "Dev DTEC" }] },
    { id: 3, project: { id: 1, name: "A" }, user: { id: 4, name: "Bruno" }, roles: [{ id: 4, name: "Trainee" }] },
  ];

  it("soma pontos abertos por membro e projeto, ignorando fechadas", () => {
    const ana = { id: 3, nome: "Ana" };
    const sprints = [
      { projeto, sprint: versao(1, "open", "2026-12-10"), cards: [card({ responsavel: ana, storyPoints: 5 }), card({ responsavel: ana, storyPoints: 3, fechada: true })] },
      {
        projeto: { ...projeto, id: 2, identifier: "app", name: "App" },
        sprint: versao(2, "open", "2026-12-10"),
        cards: [card({ responsavel: ana, storyPoints: 8 })],
      },
    ];

    const [primeiro, segundo] = calcularAlocacao(sprints, membros);

    expect(primeiro).toMatchObject({ usuario: ana, pontos: 13, tarefas: 2, papeis: ["Dev DTEC"] });
    expect(primeiro.projetos.map((p) => [p.identificador, p.pontos])).toEqual([["site-clinica", 5], ["app", 8]]);
    expect(segundo).toMatchObject({ usuario: { nome: "Bruno" }, pontos: 0, projetos: [] });
  });
});
