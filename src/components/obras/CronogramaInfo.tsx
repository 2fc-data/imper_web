import type {
  CronogramaAtividade,
  SituacaoCronograma,
} from '../../lib/api/portal';
import { formatarData } from '../../lib/format';

const LABEL: Record<SituacaoCronograma, string> = {
  SEM_PREVISAO: 'Sem previsão',
  CONCLUIDA_NO_PRAZO: 'Concluída no prazo',
  CONCLUIDA_ADIANTADA: 'Concluída adiantada',
  CONCLUIDA_ATRASADA: 'Concluída com atraso',
  EM_DIA: 'Em dia',
  ATRASADA: 'Atrasada',
};

const ESTILO: Record<SituacaoCronograma, string> = {
  SEM_PREVISAO: 'bg-muted text-muted-foreground border-border/60',
  CONCLUIDA_NO_PRAZO: 'bg-success/10 text-success border-success/30',
  CONCLUIDA_ADIANTADA: 'bg-info/10 text-info border-info/30',
  CONCLUIDA_ATRASADA: 'bg-destructive/10 text-destructive border-destructive/30',
  EM_DIA: 'bg-primary/10 text-primary border-primary/30',
  ATRASADA: 'bg-destructive/10 text-destructive border-destructive/30',
};

function detalhe(cronograma: CronogramaAtividade): string | null {
  if (cronograma.diasAtraso && cronograma.diasAtraso > 0) {
    return `${cronograma.diasAtraso} dia${cronograma.diasAtraso > 1 ? 's' : ''} de atraso`;
  }
  if (cronograma.diasAdiantamento && cronograma.diasAdiantamento > 0) {
    return `${cronograma.diasAdiantamento} dia${cronograma.diasAdiantamento > 1 ? 's' : ''} de adiantamento`;
  }
  return null;
}

export function SituacaoCronogramaBadge({
  situacao,
  detalheTexto,
}: {
  situacao: SituacaoCronograma;
  detalheTexto?: string | null;
}) {
  const sufixo = detalheTexto ? ` · ${detalheTexto}` : '';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ESTILO[situacao]}`}
    >
      {LABEL[situacao]}
      {sufixo}
    </span>
  );
}

export function CronogramaInfo({
  cronograma,
  compacto = false,
}: {
  cronograma: CronogramaAtividade;
  compacto?: boolean;
}) {
  const previsao = cronograma.dataPrevista
    ? `Prevista: ${formatarData(cronograma.dataPrevista)}`
    : 'Sem data prevista';
  const conclusao = cronograma.dataConclusao
    ? ` · Concluída: ${formatarData(cronograma.dataConclusao)}`
    : '';

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <span>
        {previsao}
        {compacto ? '' : conclusao}
      </span>
      <SituacaoCronogramaBadge
        situacao={cronograma.situacao}
        detalheTexto={detalhe(cronograma)}
      />
    </span>
  );
}
