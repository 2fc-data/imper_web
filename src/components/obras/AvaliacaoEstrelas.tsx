interface AvaliacaoEstrelasProps {
  valor: number | null;
  onChange?: (nota: number) => void;
  disabled?: boolean;
  tamanho?: 'sm' | 'md';
}

export function AvaliacaoEstrelas({
  valor,
  onChange,
  disabled = false,
  tamanho = 'md',
}: AvaliacaoEstrelasProps) {
  const interativo = typeof onChange === 'function' && !disabled;
  const tamanhoClasse = tamanho === 'sm' ? 'text-base' : 'text-xl';

  return (
    <span
      className="inline-flex items-center gap-0.5"
      role={interativo ? 'radiogroup' : undefined}
      aria-label="Avaliação de 1 a 5 estrelas"
    >
      {[1, 2, 3, 4, 5].map((nota) => {
        const preenchida = nota <= (valor ?? 0);
        return (
          <button
            key={nota}
            type="button"
            disabled={!interativo}
            onClick={() => onChange?.(nota)}
            aria-label={`${nota} de 5`}
            aria-checked={valor === nota}
            role={interativo ? 'radio' : undefined}
            className={`${tamanhoClasse} leading-none transition ${
              preenchida ? 'text-warning' : 'text-muted-foreground/40'
            } ${interativo ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
          >
            ★
          </button>
        );
      })}
    </span>
  );
}
