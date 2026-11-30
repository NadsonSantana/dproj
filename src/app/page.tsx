import { connection } from "next/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { RedmineError } from "@/services/redmineErrors";
import { redmineErrorBody } from "@/services/redmineHttp";
import { getWorkflowMetadata } from "@/services/redmineMetadata";

export default function Home() {
  return (
    <div className="flex flex-col gap-step-6">
      <section className="flex flex-col gap-step-2">
        <p className="font-ui text-label uppercase text-content-accent">Diretoria de Projetos</p>
        <h1 className="font-display text-display">Coordenação de Projetos</h1>
        <p className="max-w-2xl text-body text-content-muted">
          Portfólio, Sprints e alocação da DPROJ e da DTEC, com o Redmine como motor de regras e workflow.
        </p>
      </section>

      <Suspense fallback={<Card eyebrow="Redmine" title="Verificando conexão…" />}>
        <RedmineStatus />
      </Suspense>

      <Card eyebrow="Design system" title="Componentes base">
        <div className="flex flex-wrap gap-step-2">
          <Button>Continuar</Button>
          <Button variant="secondary">Saiba mais</Button>
          <Button disabled>Indisponível</Button>
        </div>
        <div className="grid gap-step-3 md:grid-cols-2">
          <Field label="E-mail" type="email" placeholder="Seu e-mail" help="Use um endereço válido." />
          <Field label="E-mail" type="email" defaultValue="nome@" error="informe um e-mail válido." />
        </div>
      </Card>
    </div>
  );
}

async function loadMetadata() {
  try {
    return { ok: true as const, metadata: await getWorkflowMetadata() };
  } catch (error) {
    if (!(error instanceof RedmineError)) throw error;
    return { ok: false as const, mensagem: redmineErrorBody(error).mensagem };
  }
}

async function RedmineStatus() {
  await connection();
  const result = await loadMetadata();
  if (!result.ok) {
    return (
      <Card eyebrow="Redmine" title="Sem conexão">
        <p role="status" className="text-state-error">
          ! {result.mensagem}
        </p>
      </Card>
    );
  }

  const { statuses, trackers, customFields } = result.metadata;
  return (
    <Card eyebrow="Redmine" title="Conectado">
      <p className="text-content-muted">
        {statuses.length} status na esteira, {trackers.length} tipos de demanda e {customFields.length} campos
        personalizados.
      </p>
      <ol className="flex flex-wrap gap-step-1">
        {statuses.map((status) => (
          <li
            key={status.id}
            className="rounded-control bg-surface-raised px-3 py-1 font-ui text-caption text-content-default"
          >
            {status.name}
            {status.is_closed && <span className="sr-only"> (fechado)</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}
