import type { FormaPagamento, MetodoPagamento } from '../../lib/api';

// Re-exporta o tipo de sugestão (mora em lib/api, dono de FormaPagamento,
// para evitar import de components em lib). Import público: './pagamento-aprovacao'.
export type { SugestaoPagamento } from '../../lib/api';

export interface PreferenciaPagamentoFormulario {
  formaPagamento: FormaPagamento | null;
  numeroParcelas: number;
  dataPrimeiraParcela: string; // '' quando não informada
}

export const PREFERENCIA_VAZIA: PreferenciaPagamentoFormulario = {
  formaPagamento: null,
  numeroParcelas: 1,
  dataPrimeiraParcela: '',
};

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: 'DINHEIRO', rotulo: 'Dinheiro' },
  { valor: 'PIX', rotulo: 'Pix' },
  { valor: 'BOLETO', rotulo: 'Boleto' },
  { valor: 'CARTAO_CREDITO', rotulo: 'Cartão de Crédito' },
  { valor: 'CARTAO_DEBITO', rotulo: 'Cartão de Débito' },
  { valor: 'TRANSFERENCIA', rotulo: 'Transferência' },
];

const AVISTA = new Set<FormaPagamento>([
  'DINHEIRO',
  'CARTAO_DEBITO',
  'TRANSFERENCIA',
]);

export function ehFormaAVista(f: FormaPagamento): boolean {
  return AVISTA.has(f);
}

export function rotuloFormaPagamento(f: FormaPagamento): string {
  return FORMAS_PAGAMENTO.find((x) => x.valor === f)?.rotulo ?? f;
}

export const METODOS_PAGAMENTO: {
  valor: MetodoPagamento;
  rotulo: string;
}[] = [
  { valor: 'AVISTA', rotulo: 'À vista' },
  { valor: 'APRAZO', rotulo: 'A prazo' },
  { valor: 'PARCELADO', rotulo: 'Parcelado' },
];

export function rotuloMetodoPagamento(
  m: MetodoPagamento | null | undefined,
): string {
  return METODOS_PAGAMENTO.find((x) => x.valor === m)?.rotulo ?? '—';
}

/**
 * Deriva o método (AVISTA/APRAZO/PARCELADO) a partir da forma + parcelas +
 * data — o usuário nunca escolhe o método manualmente.
 * 1) forma à vista → AVISTA; 2) parcelas > 1 → PARCELADO;
 * 3) 1x com data futura → APRAZO; 4) senão → AVISTA.
 */
export function derivarMetodoPagamento(
  forma: FormaPagamento | null | undefined,
  numeroParcelas: number | null | undefined,
  dataPrimeiraParcela: string | null | undefined,
): MetodoPagamento | null {
  if (!forma) return null;
  if (ehFormaAVista(forma)) return 'AVISTA';
  const parcelas = numeroParcelas ?? 1;
  if (parcelas > 1) return 'PARCELADO';
  if (dataPrimeiraParcela && dataPrimeiraParcela > hojeIso()) return 'APRAZO';
  return 'AVISTA';
}

/** 'vazio' aprova sem pagamento; 'parcial' bloqueia confirmar; 'valido' envia. */
export function estadoPreferencia(
  p: PreferenciaPagamentoFormulario,
): 'vazio' | 'parcial' | 'valido' {
  if (!p.formaPagamento && !p.dataPrimeiraParcela) return 'vazio';
  if (!p.formaPagamento || !p.dataPrimeiraParcela) return 'parcial';
  if (!Number.isInteger(p.numeroParcelas) || p.numeroParcelas < 1 || p.numeroParcelas > 12) return 'parcial';
  if (ehFormaAVista(p.formaPagamento) && p.numeroParcelas !== 1) return 'parcial';
  return 'valido';
}

export interface ParcelaPrevia {
  numero: number;
  vencimento: string | null;
  valor: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function somarMesesClamp(dataIso: string, meses: number): string {
  const [a, m, d] = dataIso.split('-').map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimoDia = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const dia = Math.min(d, ultimoDia);
  const mm = String(alvo.getUTCMonth() + 1).padStart(2, '0');
  return `${alvo.getUTCFullYear()}-${mm}-${String(dia).padStart(2, '0')}`;
}

/** Espelho da prévia do backend (sem data → vencimentos null). */
export function calcularPreviaParcelas(
  total: number,
  numeroParcelas: number,
  dataPrimeiraParcela: string,
): ParcelaPrevia[] {
  const n = Math.trunc(numeroParcelas);
  if (!Number.isFinite(n) || n < 1) return [];
  const base = round2(total / n);
  return Array.from({ length: n }, (_, i) => ({
    numero: i + 1,
    vencimento: dataPrimeiraParcela ? somarMesesClamp(dataPrimeiraParcela, i) : null,
    valor: i < n - 1 ? base : round2(total - base * (n - 1)),
  }));
}

/** yyyy-mm-dd de `date` no fuso local (para `min` do input date). */
export function hojeIso(date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
