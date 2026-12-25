import { describe, expect, it, vi } from "vitest";

import { criarAutenticador } from "./autenticacao";
import { criarFreio, JANELA_MS, MAXIMO_DE_FALHAS } from "./loginThrottle";
import { createRedmineClient } from "./redmineClient";
import { PermissaoNegadaError, RedmineIndisponivelError } from "./redmineErrors";

const usuario = (login: string) => ({ id: 7, login, firstname: "Ana", lastname: "Souza" });

function montar(resposta: () => Promise<ReturnType<typeof usuario> | null>, agora = () => 0) {
  const autenticar = vi.fn(resposta);
  return { autenticar, entrar: criarAutenticador(() => ({ autenticar }), criarFreio(agora)) };
}

describe("identidade → login do Redmine", () => {
  it("usa o login devolvido pelo Redmine, não o que foi digitado", async () => {
    const { entrar } = montar(async () => usuario("ana.dtec"));
    expect(await entrar("ANA.dtec", "segredo")).toEqual({ ok: true, login: "ana.dtec" });
  });

  it("recusa quando o Redmine responde por outra conta (chave de API como usuário)", async () => {
    const { entrar } = montar(async () => usuario("coord.demo"));
    expect(await entrar("0123456789abcdef0123456789abcdef01234567", "x")).toMatchObject({ ok: false });
  });

  it("nem consulta o Redmine para conta de serviço ou senha vazia", async () => {
    const { entrar, autenticar } = montar(async () => usuario("admin"));
    expect(await entrar("Admin", "segredo")).toMatchObject({ ok: false });
    expect(await entrar("ana.dtec", "")).toMatchObject({ ok: false });
    expect(autenticar).not.toHaveBeenCalled();
  });

  it("bloqueia após falhas seguidas e libera depois da janela", async () => {
    let agora = 0;
    const { entrar, autenticar } = montar(async () => null, () => agora);
    for (let i = 0; i < MAXIMO_DE_FALHAS; i++) await entrar("ana.dtec", "errada");
    expect(await entrar("Ana.Dtec", "errada")).toMatchObject({ mensagem: expect.stringContaining("Muitas tentativas") });
    expect(autenticar).toHaveBeenCalledTimes(MAXIMO_DE_FALHAS);
    agora = JANELA_MS + 1;
    await entrar("ana.dtec", "errada");
    expect(autenticar).toHaveBeenCalledTimes(MAXIMO_DE_FALHAS + 1);
  });

  it("não bloqueia ninguém por tentativas feitas com o Redmine fora do ar", async () => {
    const { entrar, autenticar } = montar(async () => Promise.reject(new RedmineIndisponivelError("fora")));
    for (let i = 0; i <= MAXIMO_DE_FALHAS; i++) await entrar("ana.dtec", "certa");
    expect(autenticar).toHaveBeenCalledTimes(MAXIMO_DE_FALHAS + 1);
  });

  it("traduz exigência de troca de senha e indisponibilidade sem vazar detalhes", async () => {
    const troca = montar(async () => Promise.reject(new PermissaoNegadaError("/users/current.json")));
    expect(await troca.entrar("ana.dtec", "x")).toMatchObject({ mensagem: expect.stringContaining("troque a senha") });
    const fora = montar(async () => Promise.reject(new RedmineIndisponivelError("ECONNREFUSED 10.0.0.5")));
    const resultado = await fora.entrar("ana.dtec", "x");
    expect(resultado).not.toMatchObject({ mensagem: expect.stringContaining("ECONNREFUSED") });
  });
});

describe("redmineClient.autenticar", () => {
  it("envia só usuário e senha, sem a chave de serviço, e devolve null no 401", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 401 }));
    const cliente = createRedmineClient({ baseUrl: "http://redmine", apiKey: "chave-de-servico", fetch });
    expect(await cliente.autenticar("ana.dtec", "senha com acentuação")).toBeNull();
    const headers = (fetch.mock.calls[0] as unknown as [URL, RequestInit])[1].headers as Record<string, string>;
    expect(headers["X-Redmine-API-Key"]).toBeUndefined();
    expect(headers.Authorization).toBe(`Basic ${Buffer.from("ana.dtec:senha com acentuação").toString("base64")}`);
  });
});
