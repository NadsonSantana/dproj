import { afterEach, describe, expect, it, vi } from "vitest";

import { idDaRota, mesmaOrigem } from "./bffGuard";
import { RedmineIndisponivelError, TransicaoBloqueadaError } from "./redmineErrors";
import { redmineErrorBody, redmineErrorResponse } from "./redmineHttp";
import { loginDaSessao, loginValido } from "./session";
import { criarToken, VALIDADE_SESSAO_S } from "./sessionToken";

const cookie = vi.hoisted(() => ({ valor: "" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: () => ({ value: cookie.valor }) })) }));

function req(headers: Record<string, string>) {
  return new Request("http://localhost:3001/api/issues/1/status", { method: "PATCH", headers });
}

describe("mesmaOrigem", () => {
  it("aceita a própria origem e recusa outras ou ausentes", () => {
    expect(mesmaOrigem(req({ origin: "http://localhost:3001", host: "localhost:3001" }))).toBe(true);
    expect(mesmaOrigem(req({ origin: "http://evil.example", host: "localhost:3001" }))).toBe(false);
    expect(mesmaOrigem(req({ host: "localhost:3001" }))).toBe(false);
    expect(mesmaOrigem(req({ origin: "não é url", host: "localhost:3001" }))).toBe(false);
  });
});

describe("idDaRota", () => {
  it("aceita só inteiros positivos", () => {
    expect(idDaRota("42")).toBe(42);
    expect(idDaRota("0")).toBeNull();
    expect(idDaRota("-1")).toBeNull();
    expect(idDaRota("1e3")).toBeNull();
    expect(idDaRota("../1")).toBeNull();
  });
});

describe("sessão", () => {
  const segredo = "s".repeat(32);
  afterEach(() => vi.unstubAllEnvs());

  const com = (login: string, chave = segredo, emitidoEm = Date.now()) => {
    cookie.valor = criarToken(login, chave, emitidoEm);
    return loginDaSessao();
  };

  it("aceita só token assinado com o segredo do servidor e dentro da validade", async () => {
    vi.stubEnv("DPROJ_SESSION_SECRET", segredo);
    expect(await com("ana.dtec")).toBe("ana.dtec");
    expect(await com("ana.dtec", "x".repeat(32))).toBeNull();
    expect(await com("ana.dtec", segredo, Date.now() - (VALIDADE_SESSAO_S + 1) * 1000)).toBeNull();
    cookie.valor = "ana.dtec";
    expect(await loginDaSessao()).toBeNull();
  });

  it("recusa conteúdo trocado mantendo a assinatura", async () => {
    vi.stubEnv("DPROJ_SESSION_SECRET", segredo);
    const assinatura = criarToken("ana.dtec", segredo, Date.now()).split(".")[1];
    const corpo = criarToken("coord.demo", segredo, Date.now()).split(".")[0];
    cookie.valor = `${corpo}.${assinatura}`;
    expect(await loginDaSessao()).toBeNull();
  });

  it("não há sessão sem segredo, ou com segredo curto", async () => {
    vi.stubEnv("DPROJ_SESSION_SECRET", "");
    expect(await com("ana.dtec")).toBeNull();
    vi.stubEnv("DPROJ_SESSION_SECRET", "curto");
    expect(await com("ana.dtec", "curto")).toBeNull();
  });

  it("ignora conta de serviço, em qualquer caixa", async () => {
    vi.stubEnv("DPROJ_SESSION_SECRET", segredo);
    for (const login of ["admin", "Admin", "bot-integracoes"]) expect(await com(login)).toBeNull();
  });

  it("valida o formato do login", () => {
    expect(loginValido("ana.dtec")).toBe(true);
    expect(loginValido("ana dtec")).toBe(false);
    expect(loginValido("a;b")).toBe(false);
    expect(loginValido(undefined)).toBe(false);
  });
});

describe("redmineHttp", () => {
  it("transição bloqueada vira 409 com destinos permitidos", async () => {
    const res = redmineErrorResponse(new TransicaoBloqueadaError(1, "Em QA", "Concluído", ["Aguardando Merge (PM)"]));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ erro: "TRANSICAO_BLOQUEADA", detalhes: { permitidos: ["Aguardando Merge (PM)"] } });
  });

  it("indisponibilidade vira 503 com mensagem amigável", () => {
    expect(redmineErrorBody(new RedmineIndisponivelError("ECONNREFUSED 10.0.0.5")).mensagem).not.toContain("ECONNREFUSED");
  });

  it("relança erros que não são do Redmine", () => {
    expect(() => redmineErrorResponse(new TypeError("bug"))).toThrow(TypeError);
  });
});
