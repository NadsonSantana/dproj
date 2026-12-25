// Token de sessão assinado (HMAC-SHA256), sem estado no servidor: login e validade.
import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const VALIDADE_SESSAO_S = 60 * 60 * 8;

const assinar = (corpo: string, segredo: string) => createHmac("sha256", segredo).update(corpo).digest();

export function criarToken(login: string, segredo: string, agoraMs: number): string {
  const corpo = Buffer.from(JSON.stringify({ login, exp: Math.floor(agoraMs / 1000) + VALIDADE_SESSAO_S })).toString(
    "base64url",
  );
  return `${corpo}.${assinar(corpo, segredo).toString("base64url")}`;
}

/** Login de um token íntegro e dentro da validade; caso contrário, null. */
export function lerToken(token: string, segredo: string, agoraMs: number): string | null {
  const [corpo, assinatura, resto] = token.split(".");
  if (!corpo || !assinatura || resto !== undefined) return null;
  const esperada = assinar(corpo, segredo);
  const recebida = Buffer.from(assinatura, "base64url");
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const dados: unknown = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8"));
    if (typeof dados !== "object" || dados === null) return null;
    const { login, exp } = dados as { login?: unknown; exp?: unknown };
    return typeof login === "string" && typeof exp === "number" && exp * 1000 > agoraMs ? login : null;
  } catch {
    return null;
  }
}
