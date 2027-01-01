// Core
export {
  urlDaApi,
  api,
  initializeCsrf,
} from './core.js';
export type { LoginResponse } from './core.js';

// Dashboard
export { obterDashboardObras } from './dashboard.js';
export type {
  DashboardObrasParams,
  DashboardObrasResponse,
  DashboardObrasPeriodo,
  DashboardObrasGranularidade,
  DashboardObrasKpis,
  DashboardObrasKpisAnterior,
  DashboardObrasVariacoes,
  DashboardObrasSerieItem,
  DashboardObrasDistribuicaoItem,
  DashboardObrasDistribuicoes,
  DashboardObrasFinanceiro,
  DashboardObraCritica,
  DashboardObraAlerta,
  DashboardObraAlertaTipo,
  DashboardObraAlertaSeveridade,
} from './dashboard.js';

// Auth
export {
  login,
  fetchMe,
  logout,
  cadastrar,
  recuperarSenha,
  redefinirSenha,
  alterarSenha,
} from './auth.js';
export type { CadastroInput } from './auth.js';

// Portal
export {
  listarAtendimentosPortal,
  obterAtendimentoPortal,
  listarAgendamentosPortal,
  listarOrcamentosPortal,
  obterOrcamentoPortal,
  aprovarOrcamentoPortal,
  recusarOrcamentoPortal,
  listarObrasPortal,
  obterObraPortal,
  avaliarAtividadePortal,
  listarColaboradoresAtividadePortal,
  avaliarColaboradorPortal,
  solicitarRevisaoPortal,
  atualizarPerfil,
} from './portal.js';
export type {
  PerfilAtualizado,
  AtualizarPerfilInput,
  AtendimentoPortalDetalhe,
  ObraPortalItem,
  ObraPortalDetalhe,
  ObraCriadaPortal,
  EnderecoPortal,
  ExecucaoPortal,
  EtapaPortal,
  EtapaPortalDetalhe,
  AtividadePortal,
  AtividadePortalDetalhe,
  StatusObraPortal,
  StatusExecucaoPortal,
  SituacaoCronograma,
  CronogramaAtividade,
  AvaliarAtividadePortalInput,
  ColaboradorAvaliavelPortal,
} from './portal.js';

// Usuarios
export {
  listarUsuarios,
  listarPapeis,
  definirPerfilUsuario,
  atualizarUsuario,
  criarUsuario,
  listarCargos,
  criarCargo,
  atualizarCargo,
  resetarSenhaUsuario,
  excluirUsuario,
} from './usuarios.js';
export type {
  PapelRbac,
  Usuario,
  CriarUsuarioInput,
  Cargo,
} from './usuarios.js';

// Users
export {
  buscarUsuarios,
} from './users.js';
export type {
  MeuUser,
  MinhaConta,
} from './users.js';

// Servicos
export {
  listarServicos,
  listarServicosAdmin,
  criarServico,
  atualizarServico,
  excluirServico,
} from './servicos.js';
export type {
  ServicoMarketing,
  ServicoMarketingInput,
} from './servicos.js';

// Contato / Orcamento Publico
export {
  listarCidades,
  enviarContato,
} from './contato-publico.js';
export type {
  CidadeAtendida,
  ContatoInput,
  ContatoResult,
  OrcamentoInput,
  OrcamentoResult,
} from './contato-publico.js';

// Lookups (re-exports from schemas + lookup types/functions)
export type {
  BaseLookup,
  CanalAtendimento,
  DadosEndereco,
  ResultadoVisita,
  StatusAgendamento,
  StatusAtendimento,
  StatusManutencao,
  StatusMaterial,
  StatusOrcamento,
  StatusOS,
  StatusVisita,
  TipoAgendamento,
  TipoItemServico,
  TipoMaterial,
  TipoMovimento,
  UnidadeMedida,
  Urgencia,
} from './lookups.js';
export {
  listarLookupsEquipamentos,
  listarLookupsEpis,
  categoriasApi,
  fabricantesApi,
  statusEquipamentoApi,
  estadosConservacaoApi,
  tiposManutencaoApi,
  unidadesMedidaApi,
  categoriasMaterialApi,
  subcategoriasMaterialApi,
  coresMaterialApi,
  fabricantesMaterialApi,
  categoriasEpiApi,
  subcategoriasEpiApi,
  fabricantesEpiApi,
  coresEpiApi,
  tamanhosEpiApi,
  revendedoresEpiApi,
  subcategoriasApi,
  revendedoresApi,
} from './lookups.js';
export type {
  LookupItem,
  LookupInput,
  SubcategoriaItem,
  SubcategoriaInput,
  RevendedorItem,
  RevendedorInput,
  EquipamentoLookups,
  EpiLookups,
} from './lookups.js';

// Catalogos unificados por tipo de insumo
export * as catalogos from './catalogos.js';
export type {
  TipoInsumo,
  RecursoCatalogo,
  CatalogoItem,
  CatalogosPayload,
  SubcategoriaItem as SubcategoriaCatalogoItem,
  RevendedorItem as RevendedorCatalogoItem,
  CorItem,
  TipoDespesaItem,
  UnidadeMedidaItem,
} from './catalogos.js';
export {
  listarCatalogos,
  listarRecurso,
  RECURSOS_CATALOGOS,
  RECURSO_LABEL,
  RECURSO_TIPO_FIXO,
  RECURSO_TIPOS_PERMITIDOS,
} from './catalogos.js';

// Atendimentos
export {
  listarAtendimentos,
  obterAtendimento,
  criarAtendimento,
  atualizarStatusAtendimento,
  atualizarAtendimento,
  encaminharParaOrcamento,
  listarLogsAtendimento,
  registrarLogAtendimento,
  adicionarItemAtendimento,
  removerItemAtendimento,
} from './atendimentos.js';
export type {
  AtendimentoItem,
  AtendimentoItemVocabulario,
  AtendimentoLogItem,
  CriarAtendimentoInput,
  CriarAtendimentoItemInput,
} from './atendimentos.js';

// Visitas
export {
  listarVisitas,
  detalharVisita,
  criarVisita,
  atualizarVisita,
  adicionarItemVisita,
  removerItemVisita,
} from './visitas.js';
export type {
  VisitaItem,
  VisitaItemVocabulario,
  CriarVisitaInput,
  AtualizarVisitaInput,
  CriarVisitaItemInput,
} from './visitas.js';

// Orcamentos Admin
export {
  listarOrcamentosAdmin,
  obterOrcamentoAdminDetalhe,
  criarOrcamentoAdmin,
  editarOrcamentoAdmin,
  excluirOrcamentoAdmin,
  enviarOrcamentoAdmin,
  aprovarOrcamentoAdmin,
  recusarOrcamentoAdmin,
  rascunhoParaRetomar,
  AREA_UNIDADES,
  areaUnidadeDe,
  rotuloAreaUnidade,
} from './orcamentos-admin.js';
export type {
  FichaInput,
  AreaUnidade,
  FormaPagamento,
  SugestaoPagamento,
  PagamentoAprovacaoInput,
  OrcamentoAdminItem,
  OrcamentoAdminDetalhe,
  OrcamentoAtividadeRow,
  OrcamentoDespesaAdicionalRow,
  OrcamentoObraFichaDetalhe,
  CriarOrcamentoInput,
  CategoriaDespesaAdicional,
  DespesaAdicionalInput,
} from './orcamentos-admin.js';

// Vocabulario (etapas, termos, sub-servicos)
export {
  listarEtapas,
  listarEtapasTodas,
  criarEtapa,
  atualizarEtapa,
  removerEtapa,
  listarTermos,
  atualizarTermo,
  removerTermo,
  listarSubServicos,
  listarSubServicosTodas,
  criarTermo,
  criarSubServico,
  atualizarSubServico,
  removerSubServico,
} from './vocabulario.js';
export type {
  DimensaoVocabulario,
  Termo,
  Etapa,
  SubServico,
  OpcaoCascata,
} from './vocabulario.js';

// Agendamentos
export {
  listarAgendamentos,
  criarAgendamento,
  detalharAgendamento,
  atualizarAgendamento,
  atualizarStatusAgendamento,
  getRotaAgendamento,
} from './agendamentos.js';
export type {
  EnderecoItem,
  AgendamentoItem,
  CriarAgendamentoInput,
  ListarAgendamentosParams,
  RotaAgendamento,
} from './agendamentos.js';

// Equipamentos
export {
  listarEquipamentos,
  obterProximoCodigoEquipamento,
  criarEquipamento,
  atualizarEquipamento,
  excluirEquipamento,
} from './equipamentos.js';
export type {
  RetiradaEquipamentoItem,
  EquipamentoItem,
  EquipamentoInput,
} from './equipamentos.js';

// EPIs
export {
  listarEpis,
  obterProximoCodigoEpi,
  criarEpi,
  atualizarEpi,
  excluirEpi,
} from './epis.js';
export type {
  EntregaEpiItem,
  EpiItem,
  EpiInput,
} from './epis.js';

// Manutencoes
export {
  listarManutencoes,
  criarManutencao,
  atualizarManutencao,
  excluirManutencao,
  listarManutencoesPendentesAprovacao,
  aprovarManutencao,
  recusarManutencao,
} from './manutencoes.js';
export type {
  ManutencaoItem,
  ManutencaoInput,
} from './manutencoes.js';
export {
  ACAO_PECA_LABEL,
  ORIGEM_PECA_LABEL,
} from './pecas-manutencao.js';
export type {
  AcaoPecaManutencao,
  OrigemPecaManutencao,
  PecaManutencaoInput,
  PecaManutencaoItem,
} from './pecas-manutencao.js';

// Materiais
export {
  listarLookupsMateriais,
  listarMateriais,
  criarMaterial,
  atualizarMaterial,
  excluirMaterial,
  listarTiposDespesas,
  criarTipoDespesa,
  atualizarTipoDespesa,
  desativarTipoDespesa,
} from './materiais.js';
export type {
  MaterialSaldo,
  MaterialMovimentoItem,
  MaterialItem,
  MaterialInput,
  MaterialLookups,
  TipoDespesa,
  ObraLookupItem,
} from './materiais.js';

// Listas de compras
export {
  obterListaCompras,
  obterListaComprasPorId,
  listarRodadasListaCompras,
  listarPreListaEstoqueMinimo,
  listarListasComprasPendentesAprovacao,
  salvarItensListaCompras,
  enviarListaCompras,
  aprovarListaCompras,
  recusarListaCompras,
  recusarItemListaCompras,
  reverterItemListaCompras,
  comprarItemListaCompras,
  conferirItemListaCompras,
  desfazerConferenciaItemListaCompras,
  salvarPagamentoListaCompras,
} from './listas-compras.js';
export type {
  ListaCompraDto,
  ListaCompraItemDto,
  MetodoPagamento,
  OpcaoCatalogo,
  PreListaEstoqueMinimoItem,
  RodadaResumoDto,
  SalvarPagamentoListaInput,
} from './listas-compras.js';

// RBAC
export {
  listarPapeisRbac,
  criarPapelRbac,
  atualizarPapelRbac,
  excluirPapelRbac,
  listarPermissoesRbac,
  definirPermissoesRbac,
} from './rbac.js';
export type {
  PermissaoRbac,
  PapelRbacAdmin,
} from './rbac.js';

// Execucao
export {
  listarExecucoes,
  listarColaboradoresExecucao,
  detalharExecucao,
  planificarExecucao,
  mudarStatusExecucao,
  atribuirExecucaoColaborador,
  delegarAtividadeExecucao,
} from './execucao.js';
export type {
  StatusExecucao,
  ExecucaoAtividadeItem,
} from './execucao.js';

// Separacao
export {
  listarSeparacoes,
  detalharSeparacao,
  confirmarSeparacao,
  registrarRetiradaSeparacao,
  registrarDevolucaoSeparacao,
  adicionarItemSeparacao,
  registrarRetiradaItemSeparacao,
  registrarDevolucaoItemSeparacao,
  removerItemSeparacao,
  excluirSeparacao,
  obraIdDaSeparacao,
  obraDaSeparacao,
} from './separacao.js';
export type {
  SeparacaoItem,
  SeparacaoItemDetalhe,
  NovoItemSeparacao,
  ObraSeparacao,
  EnderecoSeparacaoObra,
} from './separacao.js';

// Disponibilidade
export {
  apiListarPadroes,
  apiCriarPadrao,
  apiAtualizarPadrao,
  apiExcluirPadrao,
  apiListarDatas,
  apiCriarData,
  apiAtualizarData,
  apiExcluirData,
  apiObterSlots,
} from './disponibilidade.js';
export type {
  DisponibilidadePadrao,
  DisponibilidadeData,
  DisponibilidadeSlot,
} from './disponibilidade.js';

// Frota
export {
  listarVeiculos,
  buscarVeiculoLookups,
  buscarAnalisesFrota,
  obterVeiculo,
  obterProximoCodigoVeiculo,
  criarVeiculo,
  atualizarVeiculo,
  excluirVeiculo,
  listarTodosRegistrosKm,
  listarRegistrosKm,
  registrarKm,
  atualizarRegistroKm,
  excluirRegistroKm,
  listarAbastecimentos,
  criarAbastecimento,
  atualizarAbastecimento,
  excluirAbastecimento,
  listarManutencoesVeiculos,
  buscarManutencoesVeiculosLookups,
  criarManutencaoVeiculo,
  atualizarManutencaoVeiculo,
  excluirManutencaoVeiculo,
  listarManutencoesVeiculosPendentesAprovacao,
  aprovarManutencaoVeiculo,
  recusarManutencaoVeiculo,
} from './veiculos.js';
export * from './notificacoes.js';
export * from './retiradas-kit.js';
export type {
  VeiculoItem,
  VeiculoInput,
  RegistroKmItem,
  RegistroKmInput,
  AbastecimentoItem,
  AbastecimentoInput,
  ManutencaoVeiculoItem,
  ManutencaoVeiculoInput,
  AnalisesFrota,
  VeiculoLookups,
  ManutencoesVeiculosLookups,
} from './veiculos.js';
