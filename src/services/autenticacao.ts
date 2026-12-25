// Confere usuário e senha no Redmine e devolve o login que a sessão pode usar (ADR-012).
import "server-only";

import { criarFreio } from "./loginThrottle";
import { RedmineError } from "./redmineErrors";
import { getRedmineClient, type RedmineClient } from "./redmineClient";
import { redmineErrorBody } from "./redmineHttp";
import { loginDePessoa } from "./session";

export type Autenticacao = { ok: true; login: string } | { ok: false; mensagem: string };

const INVALIDO = "Usuário ou senha inválidos.";

export function criarAutenticador(cliente: () => Pick<RedmineClient, "autenticar">, freio = criarFreio()) {
  return async function autenticar(login: string, senha: string): Promise<Autenticacao> {
    if (!loginDePessoa(login) || senha.length === 0 || senha.length > 200) return { ok: false, mensagem: INVALIDO };
    if (freio.bloqueado(login)) {
      return { ok: false, mensagem: "Muitas tentativas para este usuário. Aguarde 15 minutos." };
    }
    freio.registrar(login);

    try {
      const usuario = await cliente().autenticar(login, senha);
      // O Redmine também aceita uma chave de API no lugar do usuário: só vale o login digitado.
      if (!usuario || usuario.login.toLowerCase() !== login.toLowerCase() || !loginDePessoa(usuario.login)) {
        return { ok: false, mensagem: INVALIDO };
      }
      freio.limpar(login);
      return { ok: true, login: usuario.login };
    } catch (error) {
      if (!(error instanceof RedmineError)) throw error;
      if (error.code !== "PERMISSAO_NEGADA") freio.estornar(login);
      if (error.code === "PERMISSAO_NEGADA") {
        return { ok: false, mensagem: "O Redmine exige uma ação na sua conta. Entre nele, troque a senha e volte." };
      }
      return { ok: false, mensagem: redmineErrorBody(error).mensagem };
    }
  };
}

export const autenticar = criarAutenticador(getRedmineClient);
