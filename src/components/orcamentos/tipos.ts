// Estado e helpers puros do wizard de orçamento (T14).
// Sem React: tudo aqui é coberto por tipos.test.ts.

import type {
  AreaUnidade,
  CategoriaDespesaAdicional,
  CriarOrcamentoInput,
  DespesaAdicionalInput,
  DimensaoVocabulario,
  FichaInput,
  OrcamentoAdminDetalhe,
  OrcamentoObraFichaDetalhe,
  SugestaoPagamento,
} from '../../lib/api';
import type { Urgencia } from '../../schemas';
import { buttonVariants } from '../ui/button';
import {
  cardClasses,
  inputClasses,
  labelClasses,
  selectClasses,
  textareaClasses,
} from '../ui/form-classes';
import {
  calcularTotais,
  linhaValorTotal,
  type TotaisOrcamento,
} from '../../lib/orcamento-calculo';

export type PassoWizard = 1 | 2 | 3;

export const PASSOS: { passo: PassoWizard; titulo: string }[] = [
  { passo: 1, titulo: 'Cliente & Serviço' },
  { passo: 2, titulo: 'Cobertura' },
  { passo: 3, titulo: 'Ficha & Resumo' },
];

export interface MaterialLinhaForm {
  materialId: number;
  nome: string;
  quantidade: number;
  custoUnitario: number | null;
}

export interface EpiLinhaForm {
  epiId: number;
  nome: string;
  codigo?: string | null;
  numeroPatrimonio?: string | null;
  quantidade: number;
  custoUnitario: number | null;
}

export interface LinhaForm {
  titulo?: string | null;
  verboId: number;
  objetoId: number;
  localId: number | null;
  caracteristicaId: number | null;
  verboNome: string;
  objetoNome: string;
  localNome: string | null;
  caracteristicaNome: string | null;
  descricao: string;
  unidadeId: number | null;
  quantidade: number | null;
  areaM2: number | null;
  /** Unidade da área (`m`, `m2`, `m3`, `un`); null = ainda não informada. */
  areaUnidade: AreaUnidade | null;
  moValorHora: number | null;
  moPessoas: number | null;
  moHoras: number | null;
  /** Desconto % do bloco de materiais (0 a 100); null = 0 (sem desconto). */
  materiaisDescontoPct?: number | null;
  /** Desconto % do bloco de EPIs (0 a 100); null = 0 (sem desconto). */
  episDescontoPct?: number | null;
  materiais: MaterialLinhaForm[];
  epis: EpiLinhaForm[];
}

export interface AtividadeForm {
  etapaId: number;
  subServicoId: number;
  etapaNome: string;
  /** `Etapa.ordem` — usado para ordenar a exibição das atividades. */
  etapaOrdem: number;
  subServicoNome: string;
  linhas: LinhaForm[];
}

/**
 * Linha do card "4. Despesas adicionais" (hospedagem, alimentação,
 * combustível, locação de veículos). `quantidade` = pernoites, refeições,
 * litros ou diárias; `valorUnitario` = valor por unidade.
 */
export interface DespesaAdicionalForm {
  categoria: CategoriaDespesaAdicional;
  descricao: string;
  quantidade: number | null;
  valorUnitario: number | null;
}

export interface WizardState {
  passo: PassoWizard;
  atendimentoId: number | null;
  visitaId: number | null;
  agendamentoId: number | null;
  enderecoId: number | null;
  servicoMarketingId: number | null;
  urgencia: Urgencia;
  observacoes: string;
  validade: string; // yyyy-mm-dd
  atividades: AtividadeForm[];
  despesas: DespesaAdicionalForm[];
  ficha: FichaInput;
  /** Fotos de referência (data URL WebP nova ou `/uploads/...` já salvo). */
  imagens: string[];
  /** Formas de pagamento sugeridas ao cliente (máx. 5; passo 2, card 5). */
  sugestoesPagamento: SugestaoPagamento[];
}

export type AtualizarEstado = (fn: (s: WizardState) => WizardState) => void;

// ---------- classes compartilhadas ----------

export { cardClasses, inputClasses, labelClasses, selectClasses, textareaClasses };
export const btnPrimarioClasses = buttonVariants({ variant: 'default', size: 'sm' });
export const btnSecundarioClasses = buttonVariants({ variant: 'outline', size: 'sm' });
export const btnPerigoClasses = buttonVariants({ variant: 'destructive', size: 'sm' });

// ---------- utilitários ----------

export function numero(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function dataLocalIso(d: Date): string {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function isoParaData(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return dataLocalIso(d);
}

export function dataValidadePadrao(): string {
  return validadeDiasParaData(30);
}

export const OPCOES_VALIDADE = [15, 20, 30] as const;

export function validadeDiasParaData(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return dataLocalIso(d);
}

/** Dias de validade se a data corresponder a 15/20/30; senão null. */
export function diasDeValidade(validade: string): number | null {
  if (!validade) return null;
  const alvo = new Date(`${validade}T12:00:00`);
  if (Number.isNaN(alvo.getTime())) return null;
  const hoje = new Date();
  hoje.setHours(12, 0, 0, 0);
  const dias = Math.round((alvo.getTime() - hoje.getTime()) / 86400000);
  return (OPCOES_VALIDADE as readonly number[]).includes(dias) ? dias : null;
}

export function dataBr(iso: string): string {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-');
  if (!a || !m || !d) return '—';
  return `${d}/${m}/${a}`;
}

/** Algum campo da despesa já foi tocado (rascunho em andamento). */
export function despesaPreenchida(d: DespesaAdicionalForm): boolean {
  return (
    d.descricao.trim().length > 0 || d.quantidade != null || d.valorUnitario != null
  );
}

/**
 * Despesa com quantidade e valor — a única contabilizada no total e enviada
 * à API. A descrição é opcional (ex.: "Hospedagem 2 × R$ 150,00" já é
 * identificável pela categoria); o que importa para a soma é qtd × valor.
 */
export function despesaCompleta(d: DespesaAdicionalForm): boolean {
  return (
    d.quantidade != null &&
    d.quantidade > 0 &&
    d.valorUnitario != null &&
    d.valorUnitario >= 0
  );
}

export function estadoInicialWizard(
  parcial?: Partial<WizardState>,
): WizardState {
  const base: WizardState = {
    passo: 1,
    atendimentoId: null,
    visitaId: null,
    agendamentoId: null,
    enderecoId: null,
    servicoMarketingId: null,
    urgencia: 'NORMAL',
    observacoes: '',
    validade: dataValidadePadrao(),
    atividades: [],
    despesas: [],
    ficha: {},
    imagens: [],
    sugestoesPagamento: [],
  };
  return parcial ? { ...base, ...parcial } : base;
}

export function chaveAtividade(a: {
  etapaId: number;
  subServicoId: number;
}): string {
  return `${a.etapaId}:${a.subServicoId}`;
}

/** Cabeçalho de atividade: etapa › sub-serviço (catálogo é detalhe de origem). */
export function rotuloAtividade(a: {
  etapaNome: string;
  subServicoNome: string;
}): string {
  return `${a.etapaNome} › ${a.subServicoNome}`;
}

/**
 * Atividades (e as linhas de cada uma) na ordem em que foram **adicionadas**,
 * crescente. O estado mantém a mais recente no topo (`adicionarLinha`
 * insere no índice 0), então relatórios — ficha na tela e PDF — invertem a
 * lista para ler do primeiro ao último.
 */
export function atividadesEmOrdemDeAdicao(
  atividades: AtividadeForm[],
): AtividadeForm[] {
  return [...atividades]
    .reverse()
    .map((a) => ({ ...a, linhas: [...a.linhas].reverse() }));
}

// ---------- transições de estado ----------

export function adicionarLinha(
  state: WizardState,
  atividade: Omit<AtividadeForm, 'linhas'>,
  linha: LinhaForm,
): WizardState {
  const chave = chaveAtividade(atividade);
  const idx = state.atividades.findIndex((a) => chaveAtividade(a) === chave);
  if (idx === -1) {
    return {
      ...state,
      atividades: [{ ...atividade, linhas: [linha] }, ...state.atividades],
    };
  }
  const atividadeExistente = state.atividades[idx];
  const atividadeAtualizada: AtividadeForm = {
    ...atividadeExistente,
    linhas: [linha, ...atividadeExistente.linhas],
  };
  const outrasAtividades = state.atividades.filter((_, i) => i !== idx);
  return {
    ...state,
    atividades: [atividadeAtualizada, ...outrasAtividades],
  };
}

export function atualizarLinha(
  state: WizardState,
  aIdx: number,
  lIdx: number,
  patch: Partial<LinhaForm>,
): WizardState {
  const atividades = state.atividades.map((a, i) => {
    if (i !== aIdx) return a;
    const linhas = a.linhas.map((l, j) =>
      j === lIdx ? { ...l, ...patch } : l,
    );
    return { ...a, linhas };
  });
  return { ...state, atividades };
}

export function removerLinha(
  state: WizardState,
  aIdx: number,
  lIdx: number,
): WizardState {
  const atividades: AtividadeForm[] = [];
  state.atividades.forEach((a, i) => {
    if (i !== aIdx) {
      atividades.push(a);
      return;
    }
    const linhas = a.linhas.filter((_, j) => j !== lIdx);
    if (linhas.length > 0) atividades.push({ ...a, linhas });
  });
  return { ...state, atividades };
}

export function removerAtividade(
  state: WizardState,
  aIdx: number,
): WizardState {
  return { ...state, atividades: state.atividades.filter((_, i) => i !== aIdx) };
}

export function atualizarFicha(
  state: WizardState,
  patch: Partial<FichaInput>,
): WizardState {
  return { ...state, ficha: { ...state.ficha, ...patch } };
}

// ---------- validação ----------

export function validarPasso(
  state: WizardState,
  passo: PassoWizard,
): string | null {
  switch (passo) {
    case 1:
      if (state.atendimentoId == null)
        return 'Selecione um atendimento.';
      if (state.observacoes.length > 2000)
        return 'Observações excedem 2000 caracteres.';
      return null;
    case 2:
      if (state.atividades.length === 0)
        return 'Adicione ao menos uma atividade (passo Cobertura).';
      for (const a of state.atividades) {
        if (a.linhas.length === 0)
          return `Atividade "${rotuloAtividade(a)}" sem linhas.`;
      }
      for (const d of state.despesas) {
        if (despesaPreenchida(d) && !despesaCompleta(d))
          return 'Despesa adicional incompleta: informe quantidade e valor.';
      }
      return null;
    case 3: {
      if (!state.validade) return 'Informe a validade da proposta.';
      if (Number.isNaN(new Date(`${state.validade}T12:00:00`).getTime()))
        return 'Data de validade inválida.';
      const f = state.ficha;
      for (const n of [1, 2, 3] as const) {
        const risco = f[`risco${n}`];
        const acao = f[`acao${n}`];
        if (risco?.trim() && !acao?.trim())
          return `Risco ${n} sem a ação correspondente.`;
        if (acao?.trim() && !risco?.trim())
          return `Ação ${n} sem o risco correspondente.`;
      }
      return null;
    }
    default:
      return null;
  }
}

export function validarAte(state: WizardState, ate: PassoWizard): string | null {
  for (const p of [1, 2, 3] as PassoWizard[]) {
    if (p >= ate) break;
    const erro = validarPasso(state, p);
    if (erro) return erro;
  }
  return null;
}

// ---------- montagem do input da API ----------

function temFicha(f: FichaInput): boolean {
  return Object.values(f).some((v) => {
    if (v == null || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    return true;
  });
}

function montarFicha(f: FichaInput): FichaInput {
  const texto = (v: string | null | undefined) =>
    v == null || !v.trim() ? null : v.trim();
  const cuidados = f.cuidados
    ? f.cuidados.map((c) => c.trim()).filter((c) => c.length > 0)
    : undefined;
  return {
    ...f,
    risco1: texto(f.risco1),
    acao1: texto(f.acao1),
    risco2: texto(f.risco2),
    acao2: texto(f.acao2),
    risco3: texto(f.risco3),
    acao3: texto(f.acao3),
    cuidados,
  };
}

export function montarInput(state: WizardState): CriarOrcamentoInput {
  if (state.atendimentoId == null) {
    throw new Error('Atendimento obrigatório.');
  }
  const input: CriarOrcamentoInput = {
    atendimentoId: state.atendimentoId,
    visitaId: state.visitaId,
    agendamentoId: state.agendamentoId,
    enderecoId: state.enderecoId,
    servicoMarketingId: state.servicoMarketingId,
    urgencia: state.urgencia,
    observacoes: state.observacoes.trim()
      ? state.observacoes.trim()
      : undefined,
    validade: new Date(`${state.validade}T12:00:00`).toISOString(),
    atividades: state.atividades.map((a) => ({
      etapaId: a.etapaId,
      subServicoId: a.subServicoId,
      linhas: a.linhas.map((l) => ({
        titulo: l.titulo ? l.titulo.trim().toUpperCase() : null,
        verboId: l.verboId,
        objetoId: l.objetoId,
        localId: l.localId,
        caracteristicaId: l.caracteristicaId,
        descricao: l.descricao.trim(),
        unidadeId: l.unidadeId,
        // servidor exige > 0: vazio/0/negativo vira o default 1.
        quantidade:
          l.quantidade != null && l.quantidade > 0 ? l.quantidade : 1,
        // mesmo critério do zod: 0 em medida/mão de obra não é aceito, e
        // null passa — então zera vira "não informado" em vez de 400.
        areaM2: l.areaM2 != null && l.areaM2 > 0 ? l.areaM2 : null,
        areaUnidade: l.areaUnidade,
        moValorHora: l.moValorHora,
        moPessoas:
          l.moPessoas != null && l.moPessoas >= 1 ? l.moPessoas : null,
        moHoras: l.moHoras,
        // desconto % do bloco (0 a 100); null vira 0 (sem desconto)
        materiaisDescontoPct: l.materiaisDescontoPct ?? 0,
        episDescontoPct: l.episDescontoPct ?? 0,
        // material/EPI com quantidade 0 não tem custo e o servidor recusa:
        // fora do payload (não altera o total).
        materiais: l.materiais
          .filter((m) => m.quantidade > 0)
          .map((m) => ({
            materialId: m.materialId,
            quantidade: m.quantidade,
          })),
        epis: l.epis
          .filter(({ quantidade }) => quantidade > 0)
          .map(({ epiId, quantidade, custoUnitario }) => ({
            epiId,
            quantidade,
            custoUnitario,
          })),
      })),
    })),
    despesas: state.despesas.filter(despesaCompleta).map(despesaParaInput),
    imagens: state.imagens,
    // vazio ⇒ omitido (servidor limpa com Prisma.DbNull)
    ...(state.sugestoesPagamento.length > 0
      ? { sugestoesPagamento: state.sugestoesPagamento }
      : {}),
  };
  if (temFicha(state.ficha)) input.ficha = montarFicha(state.ficha);
  return input;
}

// ---------- totais ----------

function despesaParaInput(d: DespesaAdicionalForm): DespesaAdicionalInput {
  return {
    categoria: d.categoria,
    descricao: d.descricao.trim(),
    quantidade: d.quantidade ?? 0,
    valorUnitario: d.valorUnitario ?? 0,
  };
}

export function totaisDoEstado(state: WizardState): TotaisOrcamento {
  return calcularTotais(
    state.atividades.map((a) => ({ linhas: linhasCalculo(a) })),
    undefined,
    state.despesas.filter(despesaCompleta).map(despesaParaInput),
  );
}

export function subtotalLinha(l: LinhaForm): number {
  return linhaValorTotal(
    { moPessoas: l.moPessoas, moHoras: l.moHoras, moValorHora: l.moValorHora },
    l.materiais.map((m) => ({
      quantidade: m.quantidade,
      custoUnitario: m.custoUnitario ?? 0,
    })),
    l.epis.map((e) => ({
      epiId: e.epiId,
      quantidade: e.quantidade,
      custoUnitario: e.custoUnitario ?? 0,
    })),
    { materiais: l.materiaisDescontoPct, epis: l.episDescontoPct },
  );
}

function linhasCalculo(a: AtividadeForm) {
  return a.linhas.map((l) => ({
    moPessoas: l.moPessoas,
    moHoras: l.moHoras,
    moValorHora: l.moValorHora,
    materiais: l.materiais.map((m) => ({
      quantidade: m.quantidade,
      custoUnitario: m.custoUnitario ?? 0,
    })),
    epis: l.epis.map((e) => ({
      epiId: e.epiId,
      quantidade: e.quantidade,
      custoUnitario: e.custoUnitario ?? 0,
    })),
    materiaisDescontoPct: l.materiaisDescontoPct,
    episDescontoPct: l.episDescontoPct,
  }));
}

// ---------- hidratação (edição) ----------

export interface ResolverEdicao {
  etapaNome?: (id: number) => string | undefined;
  etapaOrdem?: (id: number) => number | undefined;
  subServicoNome?: (id: number) => string | undefined;
  termoNome?: (dim: DimensaoVocabulario, id: number) => string | undefined;
  materialNome?: (id: number) => string | undefined;
}

function hydrataFicha(f: OrcamentoObraFichaDetalhe | null): FichaInput {
  if (!f) return {};
  return {
    areaPisoM2: numero(f.areaPisoM2),
    areaParedeM2: numero(f.areaParedeM2),
    areaTetoM2: numero(f.areaTetoM2),
    perimetroM: numero(f.perimetroM),
    acabamentoPiso: f.acabamentoPiso ?? null,
    acabamentoParede: f.acabamentoParede ?? null,
    tipoForro: f.tipoForro ?? null,
    tipoEsquadria: f.tipoEsquadria ?? null,
    padraoAcabamento: f.padraoAcabamento ?? null,
    caixasLuz: f.caixasLuz ?? null,
    cuidados: f.cuidados ?? undefined,
    risco1: f.risco1 ?? null,
    acao1: f.acao1 ?? null,
    risco2: f.risco2 ?? null,
    acao2: f.acao2 ?? null,
    risco3: f.risco3 ?? null,
    acao3: f.acao3 ?? null,
  };
}

export function estadoDeEdicao(
  det: OrcamentoAdminDetalhe,
  resolver: ResolverEdicao = {},
): WizardState {
  const porChave = new Map<string, AtividadeForm>();
  const atividades: AtividadeForm[] = [];

  for (const row of [...det.atividades].sort((a, b) => a.ordem - b.ordem)) {
    const chave = `${row.etapaId}:${row.subServicoId}`;
    let atividade = porChave.get(chave);
    if (!atividade) {
      atividade = {
        etapaId: row.etapaId,
        subServicoId: row.subServicoId,
        etapaNome:
          resolver.etapaNome?.(row.etapaId) ?? `#${row.etapaId}`,
        etapaOrdem: resolver.etapaOrdem?.(row.etapaId) ?? 0,
        subServicoNome:
          resolver.subServicoNome?.(row.subServicoId) ?? `#${row.subServicoId}`,
        linhas: [],
      };
      porChave.set(chave, atividade);
      atividades.push(atividade);
    }
    const nome = (dim: DimensaoVocabulario, id: number | null) =>
      id == null
        ? null
        : resolver.termoNome?.(dim, id) ?? `#${id}`;
    atividade.linhas.push({
      titulo: row.titulo ?? null,
      verboId: row.verboId,
      objetoId: row.objetoId,
      localId: row.localId,
      caracteristicaId: row.caracteristicaId,
      verboNome: nome('verbos', row.verboId) ?? `#${row.verboId}`,
      objetoNome: nome('objetos', row.objetoId) ?? `#${row.objetoId}`,
      localNome: nome('locais', row.localId),
      caracteristicaNome: nome('caracteristicas', row.caracteristicaId),
      descricao: row.descricao,
      unidadeId: row.unidadeId,
      // snapshot sem quantidade (ou com 0) edita com 1, o default do campo.
      quantidade: numero(row.quantidade) ?? 1,
      areaM2: numero(row.areaM2),
      areaUnidade: row.areaUnidade ?? null,
      moValorHora: numero(row.moValorHora),
      moPessoas: row.moPessoas,
      moHoras: numero(row.moHoras),
      materiaisDescontoPct: numero(row.materiaisDescontoPct) ?? 0,
      episDescontoPct: numero(row.episDescontoPct) ?? 0,
      materiais: (row.materiais ?? []).map((m) => ({
        materialId: m.materialId,
        nome:
          m.material?.nome ??
          resolver.materialNome?.(m.materialId) ??
          `#${m.materialId}`,
        quantidade: numero(m.quantidade) ?? 0,
        custoUnitario: numero(m.custoUnitario),
      })),
      epis: (row.epis ?? []).map((e) => ({
        epiId: e.epiId,
        nome: e.epi?.nome ?? `#${e.epiId}`,
        codigo: e.epi?.codigo ?? null,
        numeroPatrimonio: e.epi?.numeroPatrimonio ?? null,
        quantidade: numero(e.quantidade) ?? 0,
        custoUnitario: numero(e.custoUnitario),
      })),
    });
  }

  return estadoInicialWizard({
    atendimentoId: det.atendimentoId,
    visitaId: det.visitaId ?? null,
    agendamentoId: det.agendamentoId ?? null,
    enderecoId: det.enderecoId ?? null,
    servicoMarketingId:
      det.servicoMarketingId ?? det.servicoMarketing?.id ?? null,
    urgencia: det.urgencia,
    observacoes: det.observacoes ?? '',
    validade: isoParaData(det.validade),
    atividades,
    despesas: [...(det.despesas ?? [])]
      .sort((a, b) => a.ordem - b.ordem)
      .map((d) => ({
        categoria: d.categoria,
        descricao: d.descricao,
        quantidade: numero(d.quantidade),
        valorUnitario: numero(d.valorUnitario),
      })),
    imagens: [...(det.imagens ?? [])]
      .sort((a, b) => a.ordem - b.ordem)
      .map((i) => i.url),
    sugestoesPagamento: det.sugestoesPagamento ?? [],
    ficha: hydrataFicha(det.ficha),
  });
}

// --- Cascata de vocabulário (passo 2) -------------------------------------

export interface ValorCascata {
  etapaId: number | null;
  etapaNome: string | null;
  etapaOrdem: number | null;
  subServicoId: number | null;
  subServicoNome: string | null;
  verboId: number | null;
  verboNome: string | null;
  objetoId: number | null;
  objetoNome: string | null;
  localId: number | null;
  localNome: string | null;
  caracteristicaId: number | null;
  caracteristicaNome: string | null;
}

export function cascataVazia(): ValorCascata {
  return {
    etapaId: null,
    etapaNome: null,
    etapaOrdem: null,
    subServicoId: null,
    subServicoNome: null,
    verboId: null,
    verboNome: null,
    objetoId: null,
    objetoNome: null,
    localId: null,
    localNome: null,
    caracteristicaId: null,
    caracteristicaNome: null,
  };
}

/** Nomes capturados no momento da seleção; null em ids nulos. */
export function linhaDaCascata(
  c: ValorCascata,
  descricao: string,
  titulo?: string | null,
): LinhaForm {
  return {
    titulo: titulo ? titulo.trim().toUpperCase() : null,
    verboId: c.verboId ?? 0,
    objetoId: c.objetoId ?? 0,
    localId: c.localId,
    caracteristicaId: c.caracteristicaId,
    verboNome: c.verboNome ?? `#${c.verboId}`,
    objetoNome: c.objetoNome ?? `#${c.objetoId}`,
    localNome: c.localNome,
    caracteristicaNome: c.caracteristicaNome,
    descricao,
    unidadeId: null,
    // Quantidade (un.) nasce com 1: o servidor exige > 0 e o campo só faz
    // sentido com pelo menos uma unidade.
    quantidade: 1,
    areaM2: null,
    areaUnidade: 'm2',
    moValorHora: null,
    moPessoas: null,
    moHoras: null,
    materiais: [],
    epis: [],
  };
}

export interface ItemVocabularioBase {
  etapaId: number;
  subServicoId: number;
  verboId: number;
  objetoId: number;
  localId?: number | null;
  caracteristicaId?: number | null;
  unidadeId?: number | null;
  quantidade?: number | null;
  areaM2?: number | null;
  observacoes?: string | null;
  etapa?: { id: number; nome: string; ordem?: number };
  subServico?: { id: number; nome: string };
  verbo?: { id: number; nome: string };
  objeto?: { id: number; nome: string };
  local?: { id: number; nome: string } | null;
  caracteristica?: { id: number; nome: string } | null;
}

export function mapearItensParaAtividades(
  itens: ItemVocabularioBase[],
): AtividadeForm[] {
  const mapa = new Map<string, AtividadeForm>();

  for (const it of itens) {
    const chave = `${it.etapaId}_${it.subServicoId}`;
    if (!mapa.has(chave)) {
      mapa.set(chave, {
        etapaId: it.etapaId,
        subServicoId: it.subServicoId,
        etapaNome: it.etapa?.nome ?? `Etapa #${it.etapaId}`,
        etapaOrdem: it.etapa?.ordem ?? 0,
        subServicoNome: it.subServico?.nome ?? `Sub-serviço #${it.subServicoId}`,
        linhas: [],
      });
    }

    const atv = mapa.get(chave)!;
    const linha: LinhaForm = {
      verboId: it.verboId,
      objetoId: it.objetoId,
      localId: it.localId ?? null,
      caracteristicaId: it.caracteristicaId ?? null,
      verboNome: it.verbo?.nome ?? `#${it.verboId}`,
      objetoNome: it.objeto?.nome ?? `#${it.objetoId}`,
      localNome: it.local?.nome ?? null,
      caracteristicaNome: it.caracteristica?.nome ?? null,
      descricao: it.observacoes ?? '',
      unidadeId: it.unidadeId ?? null,
      // item herdado sem quantidade (ou com 0) herda o default 1.
      quantidade:
        it.quantidade != null && Number(it.quantidade) > 0
          ? Number(it.quantidade)
          : 1,
      areaM2: it.areaM2 != null ? Number(it.areaM2) : null,
      areaUnidade: 'm2',
      moValorHora: null,
      moPessoas: null,
      moHoras: null,
      materiais: [],
      epis: [],
    };

    atv.linhas.push(linha);
  }

  return Array.from(mapa.values()).sort((a, b) => a.etapaOrdem - b.etapaOrdem);
}

