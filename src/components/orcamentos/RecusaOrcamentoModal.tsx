import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../ui/dialog';
import {
  labelClasses,
  textareaClasses,
} from './tipos';

interface Props {
  aberto: boolean;
  onConfirmar: (motivo: string) => void;
  onFechar: () => void;
}

/** Modal de recusa de orçamento (motivo 1–500 caracteres, obrigatório). */
export function RecusaOrcamentoModal({ aberto, onConfirmar, onFechar }: Props) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setMotivo('');
      setEnviando(false);
    }
  }, [aberto]);

  if (!aberto) return null;

  const valido = motivo.trim().length >= 1 && motivo.trim().length <= 500;

  return (
    <ConfirmDialog
      open={aberto}
      onClose={onFechar}
      onConfirm={() => {
        if (!valido || enviando) return;
        setEnviando(true);
        onConfirmar(motivo.trim());
      }}
      title="Recusar orçamento"
      confirmLabel="Recusar"
      cancelLabel="Cancelar"
      loading={enviando}
      description="Informe o motivo da recusa (1–500 caracteres)."
    >
      <label className="flex flex-col gap-1">
        <span className={labelClasses}>Motivo da recusa *</span>
        <textarea
          className={`${textareaClasses} min-h-24`}
          maxLength={500}
          placeholder="Explique o motivo da recusa…"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          disabled={enviando}
        />
        <span className="text-right text-[10px] text-muted-foreground">
          {motivo.length}/500
        </span>
      </label>
    </ConfirmDialog>
  );
}
