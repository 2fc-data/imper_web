import type { ExecucaoAtividadeItem } from './api/execucao';
import { brl, formatarNomeCompletoObra } from './format';
import type { StorytellingProps } from '../components/analytics/StorytellingPanel';
import type { ChartStorytellingNoteProps } from '../components/analytics/ChartStorytellingNote';

export interface ColaboradorExecucaoResumo {
  colaboradorId: number;
  nome: string;
  nomeCurto: string;
  atividades: number;
  obras: number;
  concluidas: number;
  emAndamento: number;
  pendentes: number;
  refazer: number;
  vlrAtividade: number;
  vlrMaoDeObra: number;
  vlrMateriais: number;
  vlrEpis: number;
}

export interface ObraExecucaoResumo {
  obraId: number;
  codigo: string;
  rotulo: string;
  atividades: number;
  colaboradores: number;
  concluidas: number;
  vlrAtividade: number;
  vlrMaoDeObra: number;
  vlrMateriais: number;
  vlrEpis: number;
}

export interface ComposicaoCustoItem {
  nome: string;
  valor: number;
  cor: string;
}

export interface ResumoGeralExecucao {
  totalAtividades: number;
  totalExecucoes: number;
  totalObras: number;
  totalColaboradores: number;
  semResponsavel: number;
  atrasadas: number;
  concluidas: number;
  refazer: number;
  vlrTotal: number;
  vlrMaoDeObra: number;
  vlrMateriais: number;
  vlrEpis: number;
}

function num(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function centavos(v: number): number {
  return Math.round(v * 100) / 100;
}

function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 1) return nome.trim();
  return `${partes[0]} ${partes[partes.length - 1][0]}.`;
}

interface AtividadeConsolidada {
  atividadeId: string;
  descricao: string;
  obraId: number;
  obraCodigo: string;
  obraNome: string;
  status: ExecucaoAtividadeItem['status'];
  dataPrevisao?: string | null;
  colaboradores: Array<{ id: number; nome: string }>;
  moValorTotal: number;
  materiaisValor: number;
  linhaValorTotal: number;
  episValor: number;
}

/**
 * Agrupa registros de ExecucaoAtividade por `atividadeId` para evitar dupla
 * contagem financeira quando múltiplos colaboradores atuam na mesma atividade.
 */
export function consolidarAtividadesExecucao(
  execucoes: ExecucaoAtividadeItem[],
): AtividadeConsolidada[] {
  const mapa = new Map<string, AtividadeConsolidada>();

  for (const exe of execucoes) {
    if (exe.status === 'CANCELADA') continue;
    const obra = exe.atividade.obraEtapa?.obra;
    const obraId = exe.atividade.obraEtapa?.obraId ?? obra?.id ?? 0;
    const obraCodigo = obra?.codigo ?? `OBR-${obraId}`;
    const obraNome = formatarNomeCompletoObra(obra, obraId);
    const mo = num(exe.atividade.moValorTotal);
    const mat = num(exe.atividade.materiaisValor);
    const linha = num(exe.atividade.linhaValorTotal);
    const epis = Math.max(0, linha - mo - mat);

    let item = mapa.get(exe.atividadeId);
    if (!item) {
      item = {
        atividadeId: exe.atividadeId,
        descricao: exe.atividade.descricao,
        obraId,
        obraCodigo,
        obraNome,
        status: exe.status,
        dataPrevisao: exe.dataPrevisao,
        colaboradores: [],
        moValorTotal: mo,
        materiaisValor: mat,
        linhaValorTotal: linha,
        episValor: epis,
      };
      mapa.set(exe.atividadeId, item);
    }

    if (
      exe.atribuidoA &&
      !item.colaboradores.some((c) => c.id === exe.atribuidoA!.id)
    ) {
      item.colaboradores.push({
        id: exe.atribuidoA.id,
        nome: exe.atribuidoA.nome,
      });
    }

    // Prioriza status mais crítico/ativo na consolidação
    if (exe.status === 'REFAZER' || item.status === 'CONCLUIDA') {
      item.status = exe.status;
    } else if (exe.status === 'EM_ANDAMENTO' && item.status === 'PENDENTE') {
      item.status = 'EM_ANDAMENTO';
    }
  }

  return Array.from(mapa.values());
}

export function agregarExecucaoPorColaborador(
  execucoes: ExecucaoAtividadeItem[],
): ColaboradorExecucaoResumo[] {
  const atividades = consolidarAtividadesExecucao(execucoes);
  const mapa = new Map<
    number,
    ColaboradorExecucaoResumo & { obrasSet: Set<number> }
  >();

  for (const at of atividades) {
    if (at.colaboradores.length === 0) continue;
    const n = at.colaboradores.length;
    const vlrAtiv = centavos(at.linhaValorTotal / n);
    const vlrMo = centavos(at.moValorTotal / n);
    const vlrMat = centavos(at.materiaisValor / n);
    const vlrEpi = centavos(at.episValor / n);

    for (const c of at.colaboradores) {
      let acc = mapa.get(c.id);
      if (!acc) {
        acc = {
          colaboradorId: c.id,
          nome: c.nome,
          nomeCurto: nomeCurto(c.nome),
          atividades: 0,
          obras: 0,
          concluidas: 0,
          emAndamento: 0,
          pendentes: 0,
          refazer: 0,
          vlrAtividade: 0,
          vlrMaoDeObra: 0,
          vlrMateriais: 0,
          vlrEpis: 0,
          obrasSet: new Set<number>(),
        };
        mapa.set(c.id, acc);
      }

      acc.atividades += 1;
      acc.obrasSet.add(at.obraId);
      if (at.status === 'CONCLUIDA') acc.concluidas += 1;
      else if (at.status === 'EM_ANDAMENTO') acc.emAndamento += 1;
      else if (at.status === 'REFAZER') acc.refazer += 1;
      else acc.pendentes += 1;

      acc.vlrAtividade = centavos(acc.vlrAtividade + vlrAtiv);
      acc.vlrMaoDeObra = centavos(acc.vlrMaoDeObra + vlrMo);
      acc.vlrMateriais = centavos(acc.vlrMateriais + vlrMat);
      acc.vlrEpis = centavos(acc.vlrEpis + vlrEpi);
    }
  }

  return Array.from(mapa.values())
    .map(({ obrasSet, ...rest }) => ({
      ...rest,
      obras: obrasSet.size,
    }))
    .sort((a, b) => b.atividades - a.atividades || b.vlrAtividade - a.vlrAtividade);
}

export function agregarExecucaoPorObra(
  execucoes: ExecucaoAtividadeItem[],
): ObraExecucaoResumo[] {
  const atividades = consolidarAtividadesExecucao(execucoes);
  const mapa = new Map<
    number,
    ObraExecucaoResumo & { colabSet: Set<number> }
  >();

  for (const at of atividades) {
    let acc = mapa.get(at.obraId);
    if (!acc) {
      acc = {
        obraId: at.obraId,
        codigo: at.obraCodigo,
        rotulo: at.obraCodigo,
        atividades: 0,
        colaboradores: 0,
        concluidas: 0,
        vlrAtividade: 0,
        vlrMaoDeObra: 0,
        vlrMateriais: 0,
        vlrEpis: 0,
        colabSet: new Set<number>(),
      };
      mapa.set(at.obraId, acc);
    }

    acc.atividades += 1;
    if (at.status === 'CONCLUIDA') acc.concluidas += 1;
    for (const c of at.colaboradores) acc.colabSet.add(c.id);

    acc.vlrAtividade = centavos(acc.vlrAtividade + at.linhaValorTotal);
    acc.vlrMaoDeObra = centavos(acc.vlrMaoDeObra + at.moValorTotal);
    acc.vlrMateriais = centavos(acc.vlrMateriais + at.materiaisValor);
    acc.vlrEpis = centavos(acc.vlrEpis + at.episValor);
  }

  return Array.from(mapa.values())
    .map(({ colabSet, ...rest }) => ({
      ...rest,
      colaboradores: colabSet.size,
    }))
    .sort((a, b) => b.vlrAtividade - a.vlrAtividade);
}

export function resumirExecucaoGeral(
  execucoes: ExecucaoAtividadeItem[],
  agora = new Date(),
): ResumoGeralExecucao {
  const atividades = consolidarAtividadesExecucao(execucoes);
  const obras = new Set<number>();
  const colabs = new Set<number>();
  const hojeInicio = new Date(agora);
  hojeInicio.setHours(0, 0, 0, 0);

  let semResponsavel = 0;
  let atrasadas = 0;
  let concluidas = 0;
  let refazer = 0;
  let vlrTotal = 0;
  let vlrMaoDeObra = 0;
  let vlrMateriais = 0;
  let vlrEpis = 0;

  for (const at of atividades) {
    obras.add(at.obraId);
    for (const c of at.colaboradores) colabs.add(c.id);
    if (at.colaboradores.length === 0) semResponsavel += 1;
    if (at.status === 'CONCLUIDA') concluidas += 1;
    if (at.status === 'REFAZER') refazer += 1;
    if (
      at.status !== 'CONCLUIDA' &&
      at.dataPrevisao &&
      new Date(at.dataPrevisao) < hojeInicio
    ) {
      atrasadas += 1;
    }
    vlrTotal = centavos(vlrTotal + at.linhaValorTotal);
    vlrMaoDeObra = centavos(vlrMaoDeObra + at.moValorTotal);
    vlrMateriais = centavos(vlrMateriais + at.materiaisValor);
    vlrEpis = centavos(vlrEpis + at.episValor);
  }

  return {
    totalAtividades: atividades.length,
    totalExecucoes: execucoes.filter((e) => e.status !== 'CANCELADA').length,
    totalObras: obras.size,
    totalColaboradores: colabs.size,
    semResponsavel,
    atrasadas,
    concluidas,
    refazer,
    vlrTotal,
    vlrMaoDeObra,
    vlrMateriais,
    vlrEpis,
  };
}

export function agregarComposicaoCustos(
  resumo: ResumoGeralExecucao,
): ComposicaoCustoItem[] {
  return [
    { nome: 'Mão de Obra (Colaboradores)', valor: resumo.vlrMaoDeObra, cor: '#10b981' },
    { nome: 'Materiais', valor: resumo.vlrMateriais, cor: '#f59e0b' },
    { nome: 'EPIs', valor: resumo.vlrEpis, cor: '#8b5cf6' },
  ].filter((item) => item.valor > 0);
}

export function gerarStorytellingExecucao(
  resumo: ResumoGeralExecucao,
  porColaborador: ColaboradorExecucaoResumo[],
  porObra: ObraExecucaoResumo[],
): StorytellingProps {
  if (resumo.totalAtividades === 0) {
    return {
      statusGeral: 'estavel',
      resumoExecutivo:
        'Ainda não há atividades planificadas no recorte atual para análise de execução.',
      cenario: ['Nenhuma atividade ativa vinculada a obras neste filtro.'],
      diagnostico: [
        'As análises de colaboradores, custos de materiais, EPIs e faturamento aparecem automaticamente após o planejamento das obras.',
      ],
      recomendacoes: [
        'Acesse Atendimento → Obras, abra uma obra e salve o Planejamento da Execução.',
      ],
    };
  }

  const pctConcluido = Math.round(
    (resumo.concluidas / resumo.totalAtividades) * 100,
  );
  const topColab = porColaborador[0];
  const topObra = porObra[0];

  const statusGeral: StorytellingProps['statusGeral'] =
    resumo.atrasadas > 0 || resumo.refazer > 0
      ? 'critico'
      : resumo.semResponsavel > 0
        ? 'atencao'
        : pctConcluido >= 70
          ? 'otimo'
          : 'estavel';

  const cenario = [
    `${resumo.totalAtividades} atividade(s) distribuída(s) em ${resumo.totalObras} obra(s), envolvendo ${resumo.totalColaboradores} colaborador(es).`,
    `Volume total das atividades: ${brl(resumo.vlrTotal)} — sendo ${brl(resumo.vlrMaoDeObra)} em mão de obra, ${brl(resumo.vlrMateriais)} em materiais e ${brl(resumo.vlrEpis)} em EPIs.`,
    `Taxa de conclusão atual: ${pctConcluido}% (${resumo.concluidas}/${resumo.totalAtividades} atividades).`,
  ];

  const diagnostico: string[] = [];
  if (topColab) {
    diagnostico.push(
      `${topColab.nome} concentra a maior carga com ${topColab.atividades} atividade(s) em ${topColab.obras} obra(s) (${brl(topColab.vlrAtividade)}).`,
    );
  }
  if (topObra) {
    diagnostico.push(
      `A obra ${topObra.codigo} lidera o volume financeiro em execução com ${brl(topObra.vlrAtividade)} (${topObra.atividades} atividade(s) e ${topObra.colaboradores} colaborador(es)).`,
    );
  }
  if (resumo.atrasadas > 0 || resumo.refazer > 0) {
    diagnostico.push(
      `Há ${resumo.atrasadas} atividade(s) atrasada(s) e ${resumo.refazer} marcada(s) para refazer.`,
    );
  }
  if (resumo.semResponsavel > 0) {
    diagnostico.push(
      `${resumo.semResponsavel} atividade(s) ainda estão sem colaborador responsável.`,
    );
  }

  const recomendacoes: string[] = [];
  if (resumo.semResponsavel > 0) {
    recomendacoes.push(
      'Delegar imediatamente as atividades sem responsável no Quadro da Semana abaixo.',
    );
  }
  if (resumo.atrasadas > 0 || resumo.refazer > 0) {
    recomendacoes.push(
      'Priorizar a redistribuição ou reforço de equipe nas atividades atrasadas e em refazer.',
    );
  }
  if (resumo.vlrMateriais > resumo.vlrMaoDeObra) {
    recomendacoes.push(
      'Acompanhar as separações pendentes no almoxarifado, pois o custo de materiais supera o de mão de obra neste recorte.',
    );
  }
  if (recomendacoes.length === 0) {
    recomendacoes.push(
      'Manter o ritmo atual de entregas e acompanhar a conferência de materiais e EPIs por equipe.',
    );
  }

  return {
    statusGeral,
    resumoExecutivo: `${resumo.totalAtividades} atividades em ${resumo.totalObras} obra(s), totalizando ${brl(resumo.vlrTotal)} entre mão de obra, materiais e EPIs (${pctConcluido}% concluídas).`,
    cenario,
    diagnostico,
    recomendacoes,
  };
}

export function gerarNotasGraficosExecucao(
  resumo: ResumoGeralExecucao,
  porColaborador: ColaboradorExecucaoResumo[],
  porObra: ObraExecucaoResumo[],
): {
  notaColaboradores: ChartStorytellingNoteProps;
  notaValoresColab: ChartStorytellingNoteProps;
  notaObras: ChartStorytellingNoteProps;
  notaComposicao: ChartStorytellingNoteProps;
} {
  const topColab = porColaborador[0];
  const topValorColab = [...porColaborador].sort(
    (a, b) => b.vlrAtividade - a.vlrAtividade,
  )[0];
  const topObra = porObra[0];

  const pctMo =
    resumo.vlrTotal > 0
      ? Math.round((resumo.vlrMaoDeObra / resumo.vlrTotal) * 100)
      : 0;
  const pctMat =
    resumo.vlrTotal > 0
      ? Math.round((resumo.vlrMateriais / resumo.vlrTotal) * 100)
      : 0;
  const pctEpi =
    resumo.vlrTotal > 0 ? Math.max(0, 100 - pctMo - pctMat) : 0;

  return {
    notaColaboradores: {
      destaque: resumo.semResponsavel > 0 || resumo.refazer > 0 ? 'alerta' : 'info',
      oQueAconteceu: topColab
        ? `${topColab.nome} atua em ${topColab.obras} obra(s) com ${topColab.atividades} atividade(s) (${topColab.concluidas} concluída(s)).`
        : 'Nenhum colaborador atribuído às atividades atuais.',
      impacto:
        resumo.semResponsavel > 0
          ? `${resumo.semResponsavel} atividade(s) ainda estão sem equipe definida, podendo gerar gargalos no cronograma.`
          : 'A carga está distribuída entre os colaboradores ativos com visibilidade por status.',
      acaoRecomendada:
        'Equilibre novas delegações priorizando colaboradores com menor número de pendências simultâneas.',
    },
    notaValoresColab: {
      destaque: 'info',
      oQueAconteceu: topValorColab
        ? `${topValorColab.nome} movimenta ${brl(topValorColab.vlrAtividade)} em atividades (${brl(topValorColab.vlrMaoDeObra)} de mão de obra, ${brl(topValorColab.vlrMateriais)} de materiais e ${brl(topValorColab.vlrEpis)} de EPIs).`
        : 'Sem valores rateados para colaboradores.',
      impacto:
        'O rateio proporcional entre colaboradores da mesma atividade evita dupla contagem de faturamento e custos.',
      acaoRecomendada:
        'Use o filtro de colaborador acima para inspecionar o detalhe financeiro atividade por atividade.',
    },
    notaObras: {
      destaque: 'sucesso',
      oQueAconteceu: topObra
        ? `${topObra.codigo} concentra ${brl(topObra.vlrAtividade)} distribuídos em ${topObra.atividades} atividade(s) e ${topObra.colaboradores} colaborador(es).`
        : 'Nenhuma obra com atividades no recorte.',
      impacto:
        'Obras com maior peso de materiais e EPIs exigem sincronia antecipada com o almoxarifado para evitar paradas.',
      acaoRecomendada:
        'Verifique as separações pendentes das obras de maior valor antes da data prevista de início.',
    },
    notaComposicao: {
      destaque: pctMat >= 55 ? 'alerta' : 'neutro',
      oQueAconteceu: `Do total de ${brl(resumo.vlrTotal)}, ${pctMo}% corresponde à Mão de Obra, ${pctMat}% a Materiais e ${pctEpi}% a EPIs.`,
      impacto:
        'A proporção direta entre mão de obra, materiais e EPIs orienta o fluxo de caixa de compras e o dimensionamento da equipe.',
      acaoRecomendada:
        'Acompanhe itens de material com alto consumo para antecipar reposições em Compras.',
    },
  };
}
