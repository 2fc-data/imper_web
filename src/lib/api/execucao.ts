import { api } from './core.js';
import type { ObraSeparacao } from './separacao.js';

export type StatusExecucao =
  | 'PENDENTE'
  | 'EM_ANDAMENTO'
  | 'CONCLUIDA'
  | 'REFAZER'
  | 'CANCELADA';

export interface ExecucaoAtividadeItem {
  id: string;
  atividadeId: string;
  status: StatusExecucao;
  dataPrevisao?: string | null;
  dataInicio?: string | null;
  dataConclusao?: string | null;
  atribuidoAId?: number | null;
  atribuidoA?: { id: number; nome: string } | null;
  criadoEm: string;
  atualizadoEm?: string;
  atividade: {
    id: string;
    descricao: string;
    /** Mão de obra orçada da linha (moValorHora × moPessoas × moHoras). */
    moValorTotal?: number | string | null;
    /** Valor dos materiais da linha. */
    materiaisValor?: number | string | null;
    /** Faturamento da linha (MO + materiais + EPIs). */
    linhaValorTotal?: number | string | null;
    obraEtapa: {
      id: number;
      nome: string;
      obraId: number;
      obra?: ObraSeparacao | null;
    };
  };
  checklist?: unknown[];
  separacoes?: unknown[];
}

export function listarExecucoes(obraId?: number) {
  return api.get<ExecucaoAtividadeItem[]>(
    '/execucao',
    obraId != null ? { obraId } : undefined,
  );
}

export function listarColaboradoresExecucao() {
  return api.get<
    Array<{
      id: number;
      nome: string;
      papeis: Array<{ papel: { id: number; nome: string } }>;
    }>
  >('/execucao/colaboradores');
}

export function detalharExecucao(id: string) {
  return api.get<
    ExecucaoAtividadeItem & {
      retiradas?: unknown[];
      entregasEpi?: unknown[];
    }
  >(`/execucao/${id}`);
}

export function planificarExecucao(atividadeId: string) {
  return api.post<ExecucaoAtividadeItem>('/execucao/planificar', {
    atividadeId,
  });
}

export function mudarStatusExecucao(id: string, status: StatusExecucao) {
  return api.patch<ExecucaoAtividadeItem>(`/execucao/${id}/status`, {
    status,
  });
}

export function atribuirExecucaoColaborador(
  id: string,
  colaboradorId: number | null,
) {
  return api.patch<ExecucaoAtividadeItem>(`/execucao/${id}/atribuir`, {
    colaboradorId,
  });
}

export function delegarAtividadeExecucao(
  atividadeId: string,
  colaboradoresIds: number[],
) {
  return api.post<ExecucaoAtividadeItem[]>(
    `/execucao/atividade/${atividadeId}/delegar`,
    { colaboradoresIds },
  );
}
