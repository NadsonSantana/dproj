import type { Situacao } from "@/services/coordination";

// A situação nunca depende só da cor (prancha 09): cada uma tem marcador e texto próprios.
const ESTILO: Record<Situacao, { rotulo: string; marcador: string; classes: string }> = {
  "em-dia": { rotulo: "Em dia", marcador: "✓", classes: "border border-state-success text-state-success" },
  atencao: { rotulo: "Atenção", marcador: "!", classes: "border-2 border-dashed border-line-error text-content-default" },
  atrasado: { rotulo: "Atrasado", marcador: "✕", classes: "bg-surface-inverse text-content-on-inverse" },
  "sem-sprint": { rotulo: "Sem Sprint", marcador: "–", classes: "border border-line-default text-content-muted" },
};

export function SituacaoBadge({ situacao }: { situacao: Situacao }) {
  const { rotulo, marcador, classes } = ESTILO[situacao];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-control px-2.5 py-1 font-ui text-caption ${classes}`}>
      <span aria-hidden>{marcador}</span>
      {rotulo}
    </span>
  );
}
