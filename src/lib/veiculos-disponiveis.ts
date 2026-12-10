import type {
  VeiculoManutencaoJanela,
  VeiculoOption,
} from './api/planejamento.js';

/**
 * Status de manutenção que mantem o veículo indisponível para alocação.
 * `CONCLUIDA` e `CANCELADA` não bloqueiam (já saíram ou nunca aconteceram).
 */
const STATUS_BLOQUEANTES = new Set([
  'PENDENTE',
  'EM_ANDAMENTO',
  'AGUARDANDO_APROVACAO',
]);

/** Normaliza qualquer string ISO para `YYYY-MM-DD` (comparações de data pura). */
function dia(valor?: string | null): string | null {
  if (!valor) return null;
  const parte = valor.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(parte) ? parte : null;
}

/**
 * Indica se o veículo está em manutenção na data informada.
 *
 * - Janela: `data` até `dataSaida` (sem `dataSaida`, apenas o dia da manutenção);
 * - `EM_ANDAMENTO` sem `dataSaida`: veículo segue na oficina até a conclusão;
 * - Sem data → não bloqueia (nada a comparar).
 */
export function veiculoIndisponivelNaData(
  manutencoes: VeiculoManutencaoJanela[] | null | undefined,
  data: string | null | undefined,
): boolean {
  const alvo = dia(data);
  if (!alvo || !manutencoes?.length) return false;

  return manutencoes.some((manutencao) => {
    if (manutencao.status && !STATUS_BLOQUEANTES.has(manutencao.status)) {
      return false;
    }
    const inicio = dia(manutencao.data);
    if (!inicio) return false;
    const fim = dia(manutencao.dataSaida) ?? inicio;
    if (manutencao.status === 'EM_ANDAMENTO' && !manutencao.dataSaida) {
      return alvo >= inicio;
    }
    return alvo >= inicio && alvo <= fim;
  });
}

/**
 * Lista de veículos exibidos no "Veículo Designado" de uma atividade.
 *
 * Remove os veículos em manutenção na data da atividade. A exceção é o veículo
 * já selecionado: ele permanece na lista (marcado como indisponível) para não
 * descartar em silêncio um vínculo já salvo.
 */
export function veiculosDisponiveis(
  veiculos: VeiculoOption[],
  data: string | null | undefined,
  veiculoSelecionadoId: number | null | undefined,
): VeiculoOption[] {
  const liberados = veiculos.filter(
    (veiculo) => !veiculoIndisponivelNaData(veiculo.manutencoes, data),
  );

  if (!veiculoSelecionadoId) return liberados;
  if (liberados.some((veiculo) => veiculo.id === veiculoSelecionadoId)) {
    return liberados;
  }

  const selecionado = veiculos.find(
    (veiculo) => veiculo.id === veiculoSelecionadoId,
  );
  return selecionado ? [selecionado, ...liberados] : liberados;
}
