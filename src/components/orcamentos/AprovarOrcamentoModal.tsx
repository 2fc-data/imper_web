import { useCallback, useEffect, useRef, useState } from 'react';
import type { PagamentoAprovacaoInput } from '../../lib/api';
import { brl } from '../../lib/format';
import { Dialog } from '../ui/dialog';
import { PagamentoOrcamentoForm } from '../pagamentos/PagamentoOrcamentoForm';
import {
  estadoPreferencia,
  PREFERENCIA_VAZIA,
  type PreferenciaPagamentoFormulario,
} from '../pagamentos/pagamento-aprovacao';
import { btnPrimarioClasses, btnSecundarioClasses } from './tipos';

interface Props {
  aberto: boolean;
  valorTotal: number;
  processando?: boolean;
  onFechar: () => void;
  onConfirmar: (pagamento?: PagamentoAprovacaoInput) => void;
}

/** Modal de aprovação de orçamento, com preferência de pagamento opcional. */
export function AprovarOrcamentoModal({
  aberto,
  valorTotal,
  processando = false,
  onFechar,
  onConfirmar,
}: Props) {
  const [pref, setPref] = useState<PreferenciaPagamentoFormulario>(
    PREFERENCIA_VAZIA,
  );

  // Leitura sempre atual dentro do handleClose (estável), sem reabrir a
  // lógica de foco do Dialog a cada render do pai: onFechar/processando
  // podem mudar de identidade.
  const processandoRef = useRef(processando);
  const onFecharRef = useRef(onFechar);
  useEffect(() => {
    processandoRef.current = processando;
  });
  useEffect(() => {
    onFecharRef.current = onFechar;
  });

  const handleClose = useCallback(() => {
    if (!processandoRef.current) onFecharRef.current();
  }, []);

  useEffect(() => {
    if (!aberto) return;
    setPref({ ...PREFERENCIA_VAZIA });
  }, [aberto]);

  const estado = estadoPreferencia(pref);

  function confirmar() {
    onConfirmar(
      estado === 'valido' && pref.formaPagamento
        ? {
            formaPagamento: pref.formaPagamento,
            numeroParcelas: pref.numeroParcelas,
            dataPrimeiraParcela: pref.dataPrimeiraParcela,
          }
        : undefined,
    );
  }

  const footerButtons = (
    <>
      <button
        type="button"
        className={btnSecundarioClasses}
        onClick={onFechar}
        disabled={processando}
      >
        Cancelar
      </button>
      <button
        type="button"
        className={btnPrimarioClasses}
        disabled={processando || estado === 'parcial'}
        onClick={confirmar}
      >
        {estado === 'vazio' ? 'Aprovar sem pagamento' : 'Confirmar aprovação'}
      </button>
    </>
  );

  return (
    <Dialog
      open={aberto}
      onClose={handleClose}
      title="Aprovar orçamento"
      size="md"
      footer={footerButtons}
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Valor total da obra:</p>
          <p className="text-lg font-bold">{brl(valorTotal)}</p>
        </div>
        <PagamentoOrcamentoForm
          valorTotal={valorTotal}
          valor={pref}
          onChange={setPref}
        />
      </div>
    </Dialog>
  );
}
