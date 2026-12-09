import type { AtendimentoItem, AtendimentoLogItem } from './atendimentos.js';
import type { AgendamentoItem } from './agendamentos.js';
import { api } from './core.js';
import type {
  FormaPagamento,
  OrcamentoAdminDetalhe,
  PagamentoAprovacaoInput,
} from './orcamentos-admin.js';

export interface PerfilAtualizado {
  id: number;
  nome: string;
  email: string | null;
  telefone: string | null;
  cpfCnpj: string | null;
}

export interface AtualizarPerfilInput {
  nome?: string;
  email?: string;
  telefone?: string;
  cpfCnpj?: string;
}

export type StatusObraPortal =
  | 'EM_PREPARACAO'
  | 'EM_EXECUCAO'
  | 'CONCLUIDA'
  | 'CANCELADA';
export type StatusExecucaoPortal =
  | 'PENDENTE'
  | 'EM_ANDAMENTO'
  | 'CONCLUIDA'
  | 'CANCELADA';

export interface EnderecoPortal {
  logradouro: string;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  cep: string | null;
}

export interface ExecucaoPortal {
  status: StatusExecucaoPortal;
}

export type SituacaoCronograma =
  | 'SEM_PREVISAO'
  | 'CONCLUIDA_NO_PRAZO'
  | 'CONCLUIDA_ADIANTADA'
  | 'CONCLUIDA_ATRASADA'
  | 'EM_DIA'
  | 'ATRASADA';

export interface CronogramaAtividade {
  dataPrevista: string | null;
  dataInicio: string | null;
  dataConclusao: string | null;
  diasAtraso: number | null;
  diasAdiantamento: number | null;
  situacao: SituacaoCronograma;
}

export interface AtividadePortal {
  id: string;
  descricao: string;
  ordem: number;
  cancelada: boolean;
  execucoes: ExecucaoPortal[];
}

export interface AtividadePortalDetalhe extends AtividadePortal {
  dataPrevista: string | null;
  cronograma: CronogramaAtividade;
  avaliacaoCliente: number | null;
  comentarioAvaliacao: string | null;
  avaliadoEm: string | null;
  revisaoSolicitada: boolean;
  revisaoMotivo: string | null;
  revisaoSolicitadaEm: string | null;
  revisaoResposta: string | null;
  revisaoRespondidaEm: string | null;
}

export interface EtapaPortal {
  id: number;
  nome: string;
  ordem: number;
  atividades: AtividadePortal[];
}

export interface EtapaPortalDetalhe extends EtapaPortal {
  janela: { inicio: string | null; fim: string | null };
  atividades: AtividadePortalDetalhe[];
}

export interface ObraPortalItem {
  id: number;
  codigo: string;
  urgencia: string;
  status: StatusObraPortal;
  valorContratado: string | number;
  endereco: EnderecoPortal | null;
  etapas: EtapaPortal[];
}

export interface ObraPortalDetalhe extends ObraPortalItem {
  atendimentoId: number;
  createdAt: string;
  etapas: EtapaPortalDetalhe[];
}

export interface AvaliarAtividadePortalInput {
  nota: number;
  comentario?: string;
}

export interface ColaboradorAvaliavelPortal {
  colaboradorId: number;
  nome: string;
  nota: number | null;
  avaliadoEm: string | null;
}

export interface AtendimentoPortalDetalhe extends AtendimentoItem {
  logs: AtendimentoLogItem[];
}

export function listarAtendimentosPortal(): Promise<AtendimentoItem[]> {
  return api.get('/portal/atendimentos');
}

export function obterAtendimentoPortal(
  id: number,
): Promise<AtendimentoPortalDetalhe> {
  return api.get(`/portal/atendimentos/${id}`);
}

export function listarAgendamentosPortal(): Promise<AgendamentoItem[]> {
  return api.get('/portal/agendamentos');
}

export function listarOrcamentosPortal(): Promise<OrcamentoAdminDetalhe[]> {
  return api.get('/portal/orcamentos');
}

export function obterOrcamentoPortal(id: number): Promise<OrcamentoAdminDetalhe> {
  return api.get(`/portal/orcamentos/${id}`);
}

export interface ObraCriadaPortal {
  id: number;
  codigo: string;
  parcelas?: {
    numero: number;
    vencimento: string;
    valor: string | number;
    formaPagamento: FormaPagamento;
  }[];
}

export function aprovarOrcamentoPortal(
  id: number,
  pagamento?: PagamentoAprovacaoInput,
): Promise<{ orcamento: { id: number; status: string }; obra: ObraCriadaPortal }> {
  return pagamento
    ? api.post(`/portal/orcamentos/${id}/aprovar`, pagamento)
    : api.post(`/portal/orcamentos/${id}/aprovar`);
}

export function recusarOrcamentoPortal(
  id: number,
  motivo?: string,
): Promise<OrcamentoAdminDetalhe> {
  const payload = motivo?.trim() ? { motivo: motivo.trim() } : {};
  return api.post(`/portal/orcamentos/${id}/recusar`, payload);
}

export function listarObrasPortal(): Promise<ObraPortalItem[]> {
  return api.get('/portal/obras');
}

export function obterObraPortal(id: number): Promise<ObraPortalDetalhe> {
  return api.get(`/portal/obras/${id}`);
}

export function avaliarAtividadePortal(
  obraId: number,
  atividadeId: string,
  input: AvaliarAtividadePortalInput,
): Promise<{ avaliacaoCliente: number | null }> {
  return api.post(
    `/portal/obras/${obraId}/atividades/${atividadeId}/avaliar`,
    input,
  );
}

export function listarColaboradoresAtividadePortal(
  obraId: number,
  atividadeId: string,
): Promise<{ colaboradores: ColaboradorAvaliavelPortal[] }> {
  return api.get(
    `/portal/obras/${obraId}/atividades/${atividadeId}/colaboradores`,
  );
}

export function avaliarColaboradorPortal(
  obraId: number,
  atividadeId: string,
  colaboradorId: number,
  nota: number,
): Promise<{ colaboradorId: number; nota: number }> {
  return api.put(
    `/portal/obras/${obraId}/atividades/${atividadeId}/colaboradores/${colaboradorId}`,
    { nota },
  );
}

export function solicitarRevisaoPortal(
  obraId: number,
  atividadeId: string,
  motivo: string,
): Promise<{ revisaoSolicitada: boolean }> {
  return api.post(
    `/portal/obras/${obraId}/atividades/${atividadeId}/revisao`,
    { motivo },
  );
}

export function atualizarPerfil(
  input: AtualizarPerfilInput,
): Promise<PerfilAtualizado> {
  return api.patch('/portal/perfil', input);
}
