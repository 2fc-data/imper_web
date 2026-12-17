import { api } from './core.js';
import type { UnidadeMedida } from '../../schemas/index.js';
import type { LookupItem, SubcategoriaItem, RevendedorItem } from './lookups.js';

export interface EntregaEpiItem {
  id: number;
  epiId: number;
  colaboradorId: number;
  colaborador?: { id: number; nome: string };
  quantidade: number;
  observacao: string | null;
  registradoPorId: number;
  registradoPor?: { id: number; nome: string };
  data: string;
}

export interface EpiItem {
  id: number;
  codigo: string;
  nome: string;
  custoUnitario?: string | number | null;
  numeroCa: string | null;
  numeroPatrimonio: string | null;
  dataValidade: string | null;
  quantidadeMinima: number | null;
  ativo: boolean;
  fabricanteId: number | null;
  fabricante?: LookupItem | null;
  categoriaId: number | null;
  categoria?: LookupItem | null;
  subcategoriaId: number | null;
  subcategoria?: SubcategoriaItem | null;
  revendedorId: number | null;
  revendedor?: RevendedorItem | null;
  unidadeMedidaId: number | null;
  unidadeMedida?: UnidadeMedida | null;
  createdAt: string;
  updatedAt: string;
  entregas?: EntregaEpiItem[];
  totalConferido?: number;
  estoqueAtual?: number;
}

export interface EpiInput {
  codigo: string;
  nome: string;
  custoUnitario?: number | null;
  numeroCa?: string;
  numeroPatrimonio?: string;
  dataValidade?: string;
  quantidadeMinima?: number;
  fabricanteId?: number;
  categoriaId?: number;
  subcategoriaId?: number;
  revendedorId?: number;
  unidadeMedidaId?: number;
}

export async function listarEpis(params?: {
  q?: string;
  ativo?: boolean;
}): Promise<EpiItem[]> {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set('q', params.q);
  if (params?.ativo !== undefined)
    searchParams.set('ativo', String(params.ativo));
  const queryStr = searchParams.toString();
  return api.get<EpiItem[]>(`/epis${queryStr ? `?${queryStr}` : ''}`);
}

export async function obterProximoCodigoEpi(): Promise<{ codigo: string }> {
  return api.get<{ codigo: string }>('/epis/proximo-codigo');
}

export async function criarEpi(input: EpiInput): Promise<EpiItem> {
  return api.post<EpiItem>('/epis', input);
}

export async function atualizarEpi(
  id: number,
  input: Partial<Omit<EpiInput, 'dataValidade' | 'quantidadeMinima'>> & {
    dataValidade?: string | null;
    quantidadeMinima?: number | null;
    ativo?: boolean;
  },
): Promise<EpiItem> {
  return api.put<EpiItem>(`/epis/${id}`, input);
}

export async function excluirEpi(id: number): Promise<EpiItem> {
  return api.del<EpiItem>(`/epis/${id}`);
}
