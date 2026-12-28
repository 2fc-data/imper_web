import { api } from './core.js';

export type OrigemRetiradaKit = 'KIT' | 'OBRA';
export type TipoItemKit = 'EQUIPAMENTO' | 'EPI';
export type StatusKit = 'EM_USO' | 'DEVOLVIDO' | 'PERDIDO';

export interface RegistroKitUnificado {
  id: number;
  chave: string;
  tipo: TipoItemKit;
  origem: OrigemRetiradaKit;
  status: string;
  quantidade: number;
  dataRetirada: string;
  dataDevolucao: string | null;
  dataPrevisaoDevolucao: string | null;
  observacao: string | null;
  colaborador: { id: number; nome: string };
  registradoPor: { id: number; nome: string } | null;
  item: {
    id: number;
    codigo: string;
    nome: string;
    numeroPatrimonio: string | null;
    numeroCa?: string | null;
  };
}

export interface ResumoKitColaborador {
  colaborador: { id: number; nome: string };
  equipamentosEmUso: number;
  episEmUso: number;
  quantidadeEpisEmUso: number;
  totalDevolvidos: number;
  totalPerdidos: number;
  ultimaRetirada: string | null;
}

export interface ItemRetiradaKitPayload {
  tipo: TipoItemKit;
  epiId?: number;
  equipamentoId?: number;
  quantidade?: number;
  dataPrevisaoDevolucao?: string;
}

export interface RegistrarRetiradaKitPayload {
  colaboradorId: number;
  dataRetirada?: string;
  observacao?: string;
  itens: ItemRetiradaKitPayload[];
}

export function listarRetiradasKit(params?: {
  colaboradorId?: number;
  tipo?: TipoItemKit;
  status?: StatusKit;
  origem?: OrigemRetiradaKit | 'TODAS';
  dataInicio?: string;
  dataFim?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.colaboradorId) qs.set('colaboradorId', String(params.colaboradorId));
  if (params?.tipo) qs.set('tipo', params.tipo);
  if (params?.status) qs.set('status', params.status);
  if (params?.origem) qs.set('origem', params.origem);
  if (params?.dataInicio) qs.set('dataInicio', params.dataInicio);
  if (params?.dataFim) qs.set('dataFim', params.dataFim);
  const q = qs.toString();
  return api.get<RegistroKitUnificado[]>(
    `/retiradas-kit${q ? `?${q}` : ''}`,
  );
}

export function obterResumoKitColaboradores(origem?: OrigemRetiradaKit | 'TODAS') {
  const q = origem ? `?origem=${origem}` : '';
  return api.get<ResumoKitColaborador[]>(
    `/retiradas-kit/resumo-colaboradores${q}`,
  );
}

export function registrarRetiradaKit(payload: RegistrarRetiradaKitPayload) {
  return api.post<{ criados: Array<{ tipo: TipoItemKit; id: number }>; total: number }>(
    '/retiradas-kit',
    payload,
  );
}

export function registrarDevolucaoKit(
  tipo: 'equipamento' | 'epi',
  id: number,
  payload?: {
    status?: 'DEVOLVIDO' | 'PERDIDO';
    dataDevolucao?: string;
    observacao?: string;
  },
) {
  return api.put(`/retiradas-kit/${tipo}/${id}/devolver`, payload ?? {});
}
