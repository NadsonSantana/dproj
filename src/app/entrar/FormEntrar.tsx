"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

import { entrar, type EstadoEntrar } from "./actions";

export function FormEntrar() {
  const [estado, acao, enviando] = useActionState<EstadoEntrar, FormData>(entrar, {});

  return (
    <form action={acao} className="flex w-full max-w-sm flex-col gap-step-2">
      {estado.mensagem ? (
        <p role="alert" className="rounded-control border-2 border-dashed border-line-error px-step-2 py-3 text-state-error">
          ! {estado.mensagem}
        </p>
      ) : null}
      <Field
        label="Usuário"
        name="usuario"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        maxLength={60}
        defaultValue={estado.usuario}
      />
      <Field label="Senha" name="senha" type="password" autoComplete="current-password" required maxLength={200} />
      <Button type="submit" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
