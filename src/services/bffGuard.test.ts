import { afterEach, describe, expect, it, vi } from "vitest";

import { idDaRota, mesmaOrigem } from "./bffGuard";
import { RedmineIndisponivelError, TransicaoBloqueadaError } from "./redmineErrors";
import { redmineErrorBody, redmineErrorResponse } from "./redmineHttp";
import { loginDaSessao, loginDeDesenvolvimentoAtivo, loginValido } from "./session";

const cookie = vi.hoisted(() => ({ valor: "" }));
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

describe("sessão de desenvolvimento", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("só fica ativa com DPROJ_DEV_LOGIN=1", () => {
    vi.stubEnv("DPROJ_DEV_LOGIN", "");
    expect(loginDeDesenvolvimentoAtivo()).toBe(false);
    vi.stubEnv("DPROJ_DEV_LOGIN", "1");
    expect(loginDeDesenvolvimentoAtivo()).toBe(true);
  });

  it("fica desativada em produção", () => {
    vi.stubEnv("DPROJ_DEV_LOGIN", "1");
    vi.stubEnv("NODE_ENV", "production");
    expect(loginDeDesenvolvimentoAtivo()).toBe(false);
  });

  it("ignora cookie com conta de serviço, em qualquer caixa", async () => {
    vi.stubEnv("DPROJ_DEV_LOGIN", "1");
    for (const login of ["admin", "Admin", "bot-integracoes"]) {
      cookie.valor = login;
      expect(await loginDaSessao()).toBeNull();
    }
    cookie.valor = "ana.dtec";
    expect(await loginDaSessao()).toBe("ana.dtec");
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
