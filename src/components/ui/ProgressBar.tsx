export function ProgressBar({ valor, rotulo }: { valor: number; rotulo: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(valor)));
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-surface-raised"
    >
      <div className="h-full rounded-full bg-brand-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}
