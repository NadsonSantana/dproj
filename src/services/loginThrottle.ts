// Freio contra adivinhação de senha: o Redmine não limita tentativas pela API.
// Em memória, por processo: suficiente para a instância única desta fase (ADR-012).
export const MAXIMO_DE_FALHAS = 5;
export const JANELA_MS = 15 * 60 * 1000;
const MAXIMO_DE_LOGINS = 10_000;

export function criarFreio(agora: () => number = () => performance.now()) {
  const falhas = new Map<string, { total: number; ate: number }>();
  const chave = (login: string) => login.toLowerCase();

  function atual(login: string) {
    const registro = falhas.get(chave(login));
    if (registro && registro.ate <= agora()) {
      falhas.delete(chave(login));
      return undefined;
    }
    return registro;
  }

  return {
    bloqueado: (login: string) => (atual(login)?.total ?? 0) >= MAXIMO_DE_FALHAS,
    /** Conta a tentativa antes de conferir a senha, para que pedidos simultâneos não passem juntos. */
    registrar(login: string) {
      const registro = atual(login) ?? { total: 0, ate: agora() + JANELA_MS };
      registro.total += 1;
      if (falhas.size >= MAXIMO_DE_LOGINS) falhas.delete(falhas.keys().next().value!);
      falhas.set(chave(login), registro);
    },
    /** Desfaz o registro quando a senha nem chegou a ser conferida. */
    estornar(login: string) {
      const registro = atual(login);
      if (registro) registro.total -= 1;
    },
    limpar: (login: string) => void falhas.delete(chave(login)),
  };
}
