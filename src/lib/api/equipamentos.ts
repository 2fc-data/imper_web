import { api } from './core.js';
import type { UnidadeMedida } from '../../schemas/index.js';
import type { LookupItem, SubcategoriaItem } from './lookups.js';

export interface RetiradaEquipamentoItem {
  id: number;
  equipamentoId: number;
  colaboradorId: number;
  colaborador?: { id: number; nome: string };
  observacao: string | null;
  registradoPorId: number;
  dataRetirada: string;
  dataDevolucao: string | null;
}

export interface EquipamentoItem {
  id: number;
  codigo: string;
  numeroPatrimonio: string | null;
  descricao: string;
  modelo: string | null;
  numeroSerie: string | null;
  fabricanteId: number | null;
  fabricante?: LookupItem | null;
  categoriaId: number | null;
  categoria?: LookupItem | null;
  subcategoriaId: number | null;
  subcategoria?: SubcategoriaItem | null;
  revendedorId: number | null;
  statusId: number;
  status?: LookupItem;
  estadoConservacaoId: number | null;
  estadoConservacao?: LookupItem | null;
  responsavelId: number | null;
  responsavel?: { id: number; nome: string } | null;
  unidadeMedidaId: number | null;
  unidadeMedida?: UnidadeMedida | null;
  dataGarantia: string | null;
  observacoes: string | null;
  custoUnitario?: number | string | null;
  quantidadeMinima?: number | string | null;
  totalConferido?: number;
  estoqueAtual?: number;
  ativo: boolean;
  podeComporKit: boolean;
  createdAt: string;
  updatedAt: string;
  retiradas?: RetiradaEquipamentoItem[];
}

export interface EquipamentoInput {
  codigo: string;
  numeroPatrimonio?: string;
  descricao: string;
  modelo?: string;
  numeroSerie?: string;
  fabricanteId?: number;
  categoriaId?: number;
  subcategoriaId?: number;
  revendedorId?: number;
  statusId: number;
  estadoConservacaoId?: number;
  unidadeMedidaId?: number;
  dataGarantia?: string;
  observacoes?: string;
  custoUnitario?: number | null;
  quantidadeMinima?: number | null;
  podeComporKit?: boolean;
}

export async function listarEquipamentos(params?: {
  q?: string;
  statusId?: number;
  categoriaId?: number;
  ativo?: boolean;
  podeComporKit?: boolean;
}): Promise<EquipamentoItem[]> {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set('q', params.q);
  if (params?.statusId) searchParams.set('statusId', String(params.statusId));
  if (params?.categoriaId)
    searchParams.set('categoriaId', String(params.categoriaId));
  if (params?.ativo !== undefined)
    searchParams.set('ativo', String(params.ativo));
  if (params?.podeComporKit !== undefined)
    searchParams.set('podeComporKit', String(params.podeComporKit));
  const queryStr = searchParams.toString();
  return api.get<EquipamentoItem[]>(
    `/equipamentos${queryStr ? `?${queryStr}` : ''}`,
  );
}

export async function obterProximoCodigoEquipamento(): Promise<{
  codigo: string;
}> {
  return api.get<{ codigo: string }>('/equipamentos/proximo-codigo');
}

export async function criarEquipamento(
  input: EquipamentoInput,
): Promise<EquipamentoItem> {
  return api.post<EquipamentoItem>('/equipamentos', input);
}

export async function atualizarEquipamento(
  id: number,
  input: Partial<EquipamentoInput> & { ativo?: boolean },
): Promise<EquipamentoItem> {
  return api.put<EquipamentoItem>(`/equipamentos/${id}`, input);
}

export async function excluirEquipamento(id: number): Promise<EquipamentoItem> {
  return api.del<EquipamentoItem>(`/equipamentos/${id}`);
}

export interface PatrimoniosDisponiveis {
  disponiveis: number[];
  proximo: number;
  existentes: number[];
}

export async function obterPatrimoniosDisponiveis(): Promise<PatrimoniosDisponiveis> {
  return api.get<PatrimoniosDisponiveis>('/equipamentos/patrimonios-disponiveis');
}
