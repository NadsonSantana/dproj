import { afterEach, describe, expect, it, vi } from "vitest";

import {
  aplicar,
  corpoDaAlteracao,
  extrair,
  interpretarRascunho,
  mesmoValor,
  rascunhoDe,
  salvarAlteracao,
  type Alteracao, excluirNoServidor } from "./taskEditClient";
import type { TarefaLista } from "./taskList";

const TAREFA: TarefaLista = {
  id: 12,
  assunto: "Tela de login",
  tipo: "Feature",
  bug: false,
  statusId: 1,
  status: "Backlog",
  fechada: false,
  responsavel: { id: 9, nome: "Ana" },
  sprint: null,
  storyPoints: 3,
  stack: ["React", "Node"],
  linkFigma: null,
  linkMergeRequest: null,
  prazo: null,
  atrasada: false,
};

afterEach(() => vi.unstubAllGlobals());

describe("aplicar", () => {
  it("troca só o campo alterado", () => {
    expect(aplicar(TAREFA, { campo: "storyPoints", valor: null }, "2026-12-24")).toEqual({
      ...TAREFA,
      storyPoints: null,
    });
  });

  it("recalcula o atraso ao mudar o prazo", () => {
    const vencido: Alteracao = { campo: "prazo", valor: "2026-12-01" };
    expect(aplicar(TAREFA, vencido, "2026-12-24").atrasada).toBe(true);
    expect(aplicar({ ...TAREFA, fechada: true }, vencido, "2026-12-24").atrasada).toBe(false);
    expect(aplicar(TAREFA, { campo: "prazo", valor: null }, "2026-12-24").atrasada).toBe(false);
  });
});

describe("mesmoValor e rascunhoDe", () => {
  it("compara referências por id e Stack sem considerar a ordem", () => {
    expect(mesmoValor(extrair(TAREFA, "responsavel"), { campo: "responsavel", valor: { id: 9, nome: "x" } })).toBe(true);
    expect(mesmoValor(extrair(TAREFA, "stack"), { campo: "stack", valor: ["Node", "React"] })).toBe(true);
    expect(mesmoValor(extrair(TAREFA, "stack"), { campo: "stack", valor: ["Node"] })).toBe(false);
    expect(mesmoValor(extrair(TAREFA, "sprint"), { campo: "sprint", valor: { id: 1, nome: "S1" } })).toBe(false);
  });

  it("converte o valor atual para os controles", () => {
    expect(rascunhoDe(extrair(TAREFA, "responsavel"))).toBe("9");
    expect(rascunhoDe(extrair(TAREFA, "sprint"))).toBe("");
    expect(rascunhoDe(extrair(TAREFA, "storyPoints"))).toBe("3");
  });
});

describe("interpretarRascunho", () => {
  it.each([
    ["responsavel", "", { responsavelId: null }],
    ["sprint", "", { sprintId: null }],
    ["prazo", "", { prazo: null }],
    ["storyPoints", "", { storyPoints: null }],
    ["storyPoints", "0", { storyPoints: 0 }],
    ["stack", [], { stack: null }],
    ["assunto", "  Novo  ", { assunto: "Novo" }],
  ] as const)("%s %j vira o corpo do PATCH", (campo, rascunho, corpo) => {
    const resultado = interpretarRascunho(campo, typeof rascunho === "string" ? rascunho : [...rascunho]);
    expect("alteracao" in resultado && corpoDaAlteracao(resultado.alteracao)).toEqual(corpo);
  });

  it("usa o nome da opção escolhida", () => {
    expect(interpretarRascunho("sprint", "4", [{ id: 4, nome: "Sprint 4" }])).toEqual({
      alteracao: { campo: "sprint", valor: { id: 4, nome: "Sprint 4" } },
    });
  });

  it.each([
    ["assunto", "   "],
    ["assunto", "a".repeat(256)],
    ["assunto", "a\tb"],
    ["storyPoints", "1.5"],
    ["storyPoints", "-1"],
    ["storyPoints", "1001"],
    ["responsavel", "99"],
  ] as const)("recusa %s %j", (campo, rascunho) => {
    expect(interpretarRascunho(campo, rascunho)).toHaveProperty("erro");
  });

  it("não trata data ou número incompleto como limpeza", () => {
    expect(interpretarRascunho("prazo", "", [], true)).toHaveProperty("erro");
    expect(interpretarRascunho("storyPoints", "", [], true)).toHaveProperty("erro");
  });
});

describe("salvarAlteracao", () => {
  const alteracao: Alteracao = { campo: "storyPoints", valor: 5 };
  const responder = (status: number, corpo: unknown) =>
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(corpo, { status })));

  it("envia uma chave e devolve a tarefa relida", async () => {
    responder(200, { tarefa: { ...TAREFA, storyPoints: 5 } });
    expect(await salvarAlteracao(12, alteracao)).toEqual({ ok: true, tarefa: { ...TAREFA, storyPoints: 5 } });
    expect(fetch).toHaveBeenCalledWith(
      "/api/issues/12",
      expect.objectContaining({ method: "PATCH", body: '{"storyPoints":5}' }),
    );
  });

  it("usa a mensagem do BFF, preferindo os motivos detalhados", async () => {
    responder(403, { erro: "PERMISSAO_NEGADA", mensagem: "Sem permissão." });
    expect(await salvarAlteracao(12, alteracao)).toEqual({ ok: false, mensagem: "Sem permissão." });
    responder(422, { erro: "VALIDACAO", mensagem: "x", detalhes: { erros: ["A", "B"] } });
    expect(await salvarAlteracao(12, alteracao)).toEqual({ ok: false, mensagem: "A; B" });
  });

  it("pede para recarregar quando o Redmine não responde, pois a gravação pode ter ocorrido", async () => {
    responder(503, { erro: "INDISPONIVEL", mensagem: "O Redmine está indisponível no momento." });
    expect(await salvarAlteracao(12, alteracao)).toEqual({
      ok: false,
      mensagem: "O Redmine está indisponível no momento. Recarregue a página para confirmar o valor.",
    });
  });

  it("trata resposta ilegível", async () => {
    responder(200, { inesperado: true });
    expect(await salvarAlteracao(12, alteracao)).toMatchObject({ ok: false });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));
    expect(await salvarAlteracao(12, alteracao)).toEqual({ ok: false, mensagem: "Não foi possível salvar." });
  });

  it("trata falha de rede sem lançar", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const resultado = await salvarAlteracao(12, alteracao);
    expect(!resultado.ok && resultado.mensagem).toContain("Recarregue");
  });
});

describe("excluirNoServidor", () => {
  afterEach(() => vi.unstubAllGlobals());
  const responder = (resposta: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(resposta));

  it("só dá por excluída com a confirmação do servidor", async () => {
    responder(async () => new Response(null, { status: 204 }));
    expect(await excluirNoServidor(1)).toEqual({ ok: true });
  });

  it("mostra o motivo da recusa e, na falha de rede, pede para recarregar", async () => {
    responder(async () => Response.json({ erro: "EXCLUSAO_BLOQUEADA", mensagem: "Tem horas." }, { status: 409 }));
    expect(await excluirNoServidor(1)).toEqual({ ok: false, mensagem: "Tem horas." });
    responder(async () => Promise.reject(new TypeError("fetch failed")));
    expect(await excluirNoServidor(1)).toMatchObject({ ok: false, mensagem: expect.stringContaining("Recarregue") });
  });
});
