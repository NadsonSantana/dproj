import type { Metadata } from "next";

import { SituacaoBadge } from "@/components/SituacaoBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { ProgressBar } from "@/components/ui/ProgressBar";

export const metadata: Metadata = { title: "Design system" };

/** Vitrine dos componentes base, para revisão visual nos dois temas. */
export default function DesignSystemPage() {
  return (
    <div className="flex flex-col gap-step-6">
      <header className="flex flex-col gap-step-1">
        <p className="font-ui text-label uppercase text-content-accent">Referência</p>
        <h1 className="font-display text-display">Design system</h1>
      </header>
      <Card eyebrow="Prancha 06" title="Botões e campos">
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
      <Card eyebrow="Indicadores" title="Situação e progresso">
        <div className="flex flex-wrap gap-step-2">
          <SituacaoBadge situacao="em-dia" />
          <SituacaoBadge situacao="atencao" />
          <SituacaoBadge situacao="atrasado" />
          <SituacaoBadge situacao="sem-sprint" />
        </div>
        <ProgressBar valor={62} rotulo="Exemplo de progresso: 62%" />
      </Card>
    </div>
  );
}
