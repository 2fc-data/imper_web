import { api, UPLOAD_TIMEOUT_MS } from './core.js';
import type {
  Urgencia,
  StatusOrcamento,
} from '../../schemas/index.js';

export interface MaterialLinha {
  materialId: number;
  quantidade: number;
}

export interface EpiLinhaInput {
  epiId: number;
  quantidade: number;
  custoUnitario?: number | null;
}

/** Unidade da área informada na linha do orçamento. */
export type AreaUnidade = 'm' | 'm2' | 'm3' | 'un';

/** Opções do select de unidade da área, na ordem exibida. */
export const AREA_UNIDADES: AreaUnidade[] = ['m', 'm2', 'm3', 'un'];

/** Rótulo exibido para a unidade da área (`m2` → `m²`). Sem unidade → `m²`. */
export function rotuloAreaUnidade(
  unidade?: AreaUnidade | null,
): string {
  switch (unidade) {
    case 'm':
      return 'm';
    case 'm3':
      return 'm³';
    case 'un':
      return 'un';
    case 'm2':
      return 'm²';
    default:
      return 'm²';
  }
}

/** `string` vinda de um select → `AreaUnidade` válida (fora do conjunto → null). */
export function areaUnidadeDe(valor: string): AreaUnidade | null {
  return (AREA_UNIDADES as readonly string[]).includes(valor)
    ? (valor as AreaUnidade)
    : null;
}

export interface LinhaInput {
  titulo?: string | null;
  verboId: number;
  objetoId: number;
  localId?: number | null;
  caracteristicaId?: number | null;
  descricao: string;
  unidadeId?: number | null;
  quantidade?: number | null;
  areaM2?: number | null;
  areaUnidade?: AreaUnidade | null;
  moValorHora?: number | null;
  moPessoas?: number | null;
  moHoras?: number | null;
  /** Desconto % do bloco de materiais (0 a 100); null/ausente = 0. */
  materiaisDescontoPct?: number | null;
  /** Desconto % do bloco de EPIs (0 a 100); null/ausente = 0. */
  episDescontoPct?: number | null;
  materiais: MaterialLinha[];
  epis?: EpiLinhaInput[];
}

export interface AtividadeInput {
  etapaId: number;
  subServicoId: number;
  linhas: LinhaInput[];
}

export type CategoriaDespesaAdicional =
  | 'HOSPEDAGEM'
  | 'ALIMENTACAO'
  | 'COMBUSTIVEL'
  | 'LOCACAO_VEICULO';

export interface DespesaAdicionalInput {
  categoria: CategoriaDespesaAdicional;
  descricao: string;
  /** pernoites, refeições, litros ou diárias */
  quantidade: number;
  /** valor por unidade (noite, refeição, litro, diária) */
  valorUnitario: number;
}

export interface FichaInput {
  areaPisoM2?: number | null;
  areaParedeM2?: number | null;
  areaTetoM2?: number | null;
  perimetroM?: number | null;
  acabamentoPiso?: 'CERAMICA' | 'PORCELANATO' | 'CIMENTO' | 'REVESTIMENTO' | 'OUTRO' | null;
  acabamentoParede?: 'PINTURA' | 'REVESTIMENTO_CERAMICO' | 'APLICACAO' | 'OUTRO' | null;
  tipoForro?: 'GESSO' | 'PVC' | 'DRYWALL' | 'ALVENARIA' | 'NENHUM' | null;
  tipoEsquadria?: 'ALUMINIO' | 'MADEIRA' | 'FERRO' | 'PVC' | 'OUTRO' | null;
  padraoAcabamento?: 'BASICO' | 'STANDARD' | 'PREMIUM' | null;
  caixasLuz?: number | null;
  cuidados?: string[];
  risco1?: string | null;
  acao1?: string | null;
  risco2?: string | null;
  acao2?: string | null;
  risco3?: string | null;
  acao3?: string | null;
}

export interface CriarOrcamentoInput {
  atendimentoId: number;
  visitaId?: number | null;
  agendamentoId?: number | null;
  enderecoId?: number | null;
  servicoMarketingId?: number | null;
  urgencia?: Urgencia;
  observacoes?: string;
  validade?: string;
  ficha?: FichaInput;
  atividades: AtividadeInput[];
  despesas?: DespesaAdicionalInput[];
  /**
   * Até 4 fotos de referência. Cada item é uma data URL WebP (nova imagem)
   * ou um caminho `/uploads/...` já salvo (preservado na edição).
   */
  imagens?: string[];
  /** Sugestões de pagamento (máx. 5); ausente/[] = nenhuma (limpa no servidor). */
  sugestoesPagamento?: SugestaoPagamento[];
}

export type FormaPagamento =
  | 'DINHEIRO' | 'PIX' | 'BOLETO' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO' | 'TRANSFERENCIA';

/** Sugestão de pagamento criada pelo vendedor no passo 2 do wizard. */
export interface SugestaoPagamento {
  forma: FormaPagamento;
  parcelas: number; // 1..12; à vista = 1
  observacao: string; // máx. 200
}

export interface PagamentoAprovacaoInput {
  formaPagamento: FormaPagamento;
  numeroParcelas: number;
  dataPrimeiraParcela: string; // yyyy-mm-dd
}

export interface OrcamentoAdminItem {
  id: number;
  codigo: string;
  atendimentoId: number;
  agendamentoId: number | null;
  urgencia: Urgencia;
  status: StatusOrcamento;
  valorTotal: string | number;
  validade: string;
  observacoes: string | null;
  areaM2: string | number | null;
  valorM2: string | number | null;
  motivoRejeicao: string | null;
  criadoPorId: number;
  aprovadoPorId: number | null;
  aprovadoEm: string | null;
  confirmadoPorUser: boolean;
  dataConfirmacao: string | null;
  formaPagamento?: FormaPagamento | null;
  numeroParcelas?: number | null;
  dataPrimeiraParcela?: string | null;
  sugestoesPagamento?: SugestaoPagamento[] | null;
  createdAt: string;
  updatedAt: string;
  atendimento?: { id: number; user: { id: number; nome: string } | null };
  user?: { id: number; nome: string } | null;
  obra?: { id: number; codigo: string; status: string; dataInicioPrevista?: string | null } | null;
  ordemServico?: { id: number; codigo: string; status: string } | null;
  servicoMarketing?: { id: number; titulo: string } | null;
  ficha?: { id?: number } | null;
  imagens?: OrcamentoImagemRow[];
  _count?: { atividades: number };
}

export async function listarOrcamentosAdmin(params?: {
  status?: string;
  q?: string;
  atendimentoId?: number;
}): Promise<OrcamentoAdminItem[]> {
  return api.get<OrcamentoAdminItem[]>('/orcamentos', {
    status: params?.status,
    q: params?.q,
    atendimentoId: params?.atendimentoId,
  });
}

/**
 * Melhor orçamento existente para retomar ao abrir o wizard de um
 * atendimento: um rascunho editável (RASCUNHO/ENVIADO), o mais recente
 * (a API já ordena por createdAt desc). Sem candidato → null (wizard novo).
 */
export function rascunhoParaRetomar(
  lista: OrcamentoAdminItem[],
): OrcamentoAdminItem | null {
  return (
    lista.find((o) => o.status === 'RASCUNHO' || o.status === 'ENVIADO') ??
    null
  );
}

export async function criarOrcamentoAdmin(
  input: CriarOrcamentoInput,
): Promise<OrcamentoAdminItem> {
  return api.post<OrcamentoAdminItem>('/orcamentos', input, {
    timeoutMs: UPLOAD_TIMEOUT_MS,
  });
}

export async function editarOrcamentoAdmin(
  id: number,
  input: CriarOrcamentoInput,
): Promise<OrcamentoAdminItem> {
  return api.patch<OrcamentoAdminItem>(`/orcamentos/${id}`, input, {
    timeoutMs: UPLOAD_TIMEOUT_MS,
  });
}

export async function excluirOrcamentoAdmin(id: number): Promise<void> {
  await api.del(`/orcamentos/${id}`);
}

export async function enviarOrcamentoAdmin(
  id: number,
): Promise<OrcamentoAdminItem> {
  return api.post<OrcamentoAdminItem>(`/orcamentos/${id}/enviar`);
}

export async function aprovarOrcamentoAdmin(
  id: number,
  pagamento?: PagamentoAprovacaoInput,
): Promise<OrcamentoAdminItem> {
  return pagamento
    ? api.post<OrcamentoAdminItem>(`/orcamentos/${id}/aprovar`, pagamento)
    : api.post<OrcamentoAdminItem>(`/orcamentos/${id}/aprovar`);
}

export async function recusarOrcamentoAdmin(
  id: number,
  motivo: string,
): Promise<OrcamentoAdminItem> {
  return api.post<OrcamentoAdminItem>(`/orcamentos/${id}/recusar`, { motivo });
}

// ---------- Detalhe (T14 — hidratação do wizard) ----------

export interface OrcamentoAtividadeMaterialRow {
  materialId: number;
  quantidade: string | number;
  custoUnitario: string | number;
  material?: { id: number; nome: string } | null;
}

export interface OrcamentoAtividadeEpiRow {
  epiId: number;
  quantidade: string | number;
  custoUnitario: string | number;
  epi?: {
    id: number;
    nome: string;
    codigo: string;
    numeroPatrimonio: string | null;
  } | null;
}

export interface OrcamentoAtividadeRow {
  id: string;
  ordem: number;
  etapaId: number;
  subServicoId: number;
  titulo?: string | null;
  descricao: string;
  verboId: number;
  objetoId: number;
  localId: number | null;
  caracteristicaId: number | null;
  unidadeId: number | null;
  quantidade: string | number | null;
  areaM2: string | number | null;
  areaUnidade?: AreaUnidade | null;
  moValorHora: string | number | null;
  moPessoas: number | null;
  moHoras: string | number | null;
  materiaisDescontoPct?: string | number | null;
  episDescontoPct?: string | number | null;
  materiais: OrcamentoAtividadeMaterialRow[];
  epis?: OrcamentoAtividadeEpiRow[];
}

export interface OrcamentoDespesaAdicionalRow {
  id: number;
  ordem: number;
  categoria: CategoriaDespesaAdicional;
  descricao: string;
  quantidade: string | number;
  valorUnitario: string | number;
  valorTotal: string | number;
}

export interface OrcamentoImagemRow {
  id: number;
  ordem: number;
  url: string;
}

export interface OrcamentoObraFichaDetalhe {
  id?: number;
  orcamentoId?: number;
  areaPisoM2?: string | number | null;
  areaParedeM2?: string | number | null;
  areaTetoM2?: string | number | null;
  perimetroM?: string | number | null;
  acabamentoPiso?: NonNullable<FichaInput['acabamentoPiso']>;
  acabamentoParede?: NonNullable<FichaInput['acabamentoParede']>;
  tipoForro?: NonNullable<FichaInput['tipoForro']>;
  tipoEsquadria?: NonNullable<FichaInput['tipoEsquadria']>;
  padraoAcabamento?: NonNullable<FichaInput['padraoAcabamento']>;
  caixasLuz?: number | null;
  cuidados?: string[] | null;
  risco1?: string | null;
  acao1?: string | null;
  risco2?: string | null;
  acao2?: string | null;
  risco3?: string | null;
  acao3?: string | null;
}

export interface OrcamentoAdminDetalhe extends OrcamentoAdminItem {
  visitaId: number | null;
  enderecoId: number | null;
  servicoMarketingId: number | null;
  ficha: OrcamentoObraFichaDetalhe | null;
  atividades: OrcamentoAtividadeRow[];
  despesas?: OrcamentoDespesaAdicionalRow[];
  imagens?: OrcamentoImagemRow[];
}

export async function obterOrcamentoAdminDetalhe(
  id: number,
): Promise<OrcamentoAdminDetalhe> {
  return api.get<OrcamentoAdminDetalhe>(`/orcamentos/${id}`);
}
