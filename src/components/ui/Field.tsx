import { useId, type InputHTMLAttributes } from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  help?: string;
  /** Mensagem de erro. O erro não depende de cor: marcador "!", texto e contorno tracejado (prancha 06/09). */
  error?: string;
}

export function Field({ label, help, error, className = "", ...props }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const hint = error ? `! Erro: ${error}` : help;

  return (
    <div className={`flex flex-col gap-2.5 ${className}`}>
      <label htmlFor={id} className="font-ui text-button font-medium text-content-default">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint ? hintId : undefined}
        className={
          "h-input rounded-control bg-surface-card px-step-2 font-ui text-button font-normal text-content-default " +
          "placeholder:text-content-muted focus-visible:outline-none disabled:border-line-subtle disabled:bg-surface-background " +
          (error
            ? "border-2 border-dashed border-line-error"
            : "border border-line-default focus-visible:border-2 focus-visible:border-line-focus-input")
        }
        {...props}
      />
      {hint && (
        <p id={hintId} className={`font-ui text-caption font-normal ${error ? "text-state-error" : "text-content-muted"}`}>
          {hint}
        </p>
      )}
    </div>
  );
}
