import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ExecucaoAtividadeItem } from '../../lib/api';
import {
  agregarComposicaoCustos,
  agregarExecucaoPorColaborador,
  agregarExecucaoPorObra,
  consolidarAtividadesExecucao,
  gerarNotasGraficosExecucao,
  gerarStorytellingExecucao,
  resumirExecucaoGeral,
} from '../../lib/execucao-analytics';
import { brl } from '../../lib/format';
import {
  formatarMoedaCompacta,
  formatarNumero,
} from '../../lib/obras-analytics';
import { ChartStorytellingNote } from './ChartStorytellingNote';
import { KpiCard } from './KpiCard';
import { StorytellingPanel } from './StorytellingPanel';

const CORES = {
  mo: '#10b981',
  materiais: '#f59e0b',
  epis: '#8b5cf6',
  faturamento: '#3b82f6',
  concluidas: '#10b981',
  emAndamento: '#3b82f6',
  pendentes: '#94a3b8',
  refazer: '#f43f5e',
};

/** Séries monetárias exibem BRL no tooltip; as demais exibem quantidade. */
const NOMES_MOEDA = new Set([
  'Faturamento',
  'Ganho (Mão de Obra)',
  'Custos (Materiais + EPIs)',
  'Mão de Obra',
  'Materiais',
  'EPIs',
]);

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--color-card, #fff)',
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
};

const centavos = (v: number): number => Math.round(v * 100) / 100;

const formatarTooltip = (valor: unknown, nome: unknown): string => {
  const n = Number(valor ?? 0);
  return NOMES_MOEDA.has(String(nome)) ? brl(n) : formatarNumero(n);
};

const truncar = (texto: string, max = 20): string => {
  const limpo = texto.trim();
  return limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo;
};

const icone = (d: string) => (
  <svg
    className="h-4 w-4"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d={d}
    />
  </svg>
);

const semDados = (mensagem: string) => (
  <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
    {mensagem}
  </div>
);

interface ExecucaoAnalyticsDashboardProps {
  execucoes: ExecucaoAtividadeItem[];
}

/**
 * Painel executivo de /execucao: custos e ganhos por colaborador,
 * carga de atividades e obras, faturamento por obra e utilização de
 * materiais e EPIs, com storytelling por gráfico.
 */
export function ExecucaoAnalyticsDashboard({
  execucoes,
}: ExecucaoAnalyticsDashboardProps) {
  const resumo = useMemo(() => resumirExecucaoGeral(execucoes), [execucoes]);
  const porColaborador = useMemo(
    () => agregarExecucaoPorColaborador(execucoes),
    [execucoes],
  );
  const porObra = useMemo(() => agregarExecucaoPorObra(execucoes), [execucoes]);
  const atividades = useMemo(
    () => consolidarAtividadesExecucao(execucoes),
    [execucoes],
  );
  const composicao = useMemo(
    () => agregarComposicaoCustos(resumo),
    [resumo],
  );
  const storytelling = useMemo(
    () => gerarStorytellingExecucao(resumo, porColaborador, porObra),
    [resumo, porColaborador, porObra],
  );
  const notas = useMemo(
    () => gerarNotasGraficosExecucao(resumo, porColaborador, porObra),
    [resumo, porColaborador, porObra],
  );

  // Gráfico 1 — custos (insumos) x ganhos (mão de obra) por colaborador
  const custosGanhos = useMemo(
    () =>
      [...porColaborador]
        .sort((a, b) => b.vlrAtividade - a.vlrAtividade)
        .slice(0, 8)
        .map((c) => ({
          nome: truncar(c.nomeCurto || c.nome, 18),
          completo: c.nome,
          ganho: c.vlrMaoDeObra,
          insumos: centavos(c.vlrMateriais + c.vlrEpis),
        })),
    [porColaborador],
  );

  // Gráfico 2 — carga de atividades por status por colaborador
  const cargaEquipe = useMemo(
    () =>
      porColaborador.slice(0, 8).map((c) => ({
        nome: truncar(c.nomeCurto || c.nome, 18),
        completo: c.nome,
        concluidas: c.concluidas,
        emAndamento: c.emAndamento,
        pendentes: c.pendentes,
        refazer: c.refazer,
      })),
    [porColaborador],
  );

  // Gráfico 3 — ganhos (faturamento) por atividade
  const ganhosAtividade = useMemo(
    () =>
      [...atividades]
        .sort((a, b) => b.linhaValorTotal - a.linhaValorTotal)
        .slice(0, 10)
        .map((a) => ({
          rotulo: truncar(a.descricao, 16),
          completo: a.descricao,
          maoDeObra: a.moValorTotal,
          materiais: a.materiaisValor,
          epis: a.episValor,
        })),
    [atividades],
  );

  // Gráfico 4 — ganhos por obra (faturamento x mão de obra)
  const ganhosObra = useMemo(
    () =>
      porObra.slice(0, 8).map((o) => ({
        nome: truncar(o.codigo, 14),
        rotulo: o.rotulo,
        faturamento: o.vlrAtividade,
        maoDeObra: o.vlrMaoDeObra,
        atividades: o.atividades,
      })),
    [porObra],
  );

  // Gráfico 6 — utilização de materiais e EPIs por obra
  const insumosPorObra = useMemo(
    () =>
      [...porObra]
        .sort(
          (a, b) =>
            b.vlrMateriais +
            b.vlrEpis -
            (a.vlrMateriais + a.vlrEpis),
        )
        .slice(0, 8)
        .map((o) => ({
          nome: truncar(o.codigo, 14),
          materiais: o.vlrMateriais,
          epis: o.vlrEpis,
        })),
    [porObra],
  );

  const composicaoPie = useMemo(
    () => composicao.map((c) => ({ name: c.nome, value: c.valor, cor: c.cor })),
    [composicao],
  );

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
  const pctInsumos = pctMat + pctEpi;

  const topInsumo = insumosPorObra[0];
  const notaInsumos = {
    oQueAconteceu: topInsumo
      ? `A obra ${topInsumo.nome} concentra ${brl(
          centavos(topInsumo.materiais + topInsumo.epis),
        )} em materiais e EPIs — o maior consumo de insumos do recorte.`
      : 'Nenhuma obra com consumo de materiais ou EPIs no recorte atual.',
    impacto:
      resumo.vlrTotal > 0
        ? `Insumos pesam ${pctInsumos}% do faturamento executado (${brl(
            centavos(resumo.vlrMateriais + resumo.vlrEpis),
          )} sobre ${brl(resumo.vlrTotal)}), impactando direto a margem da obra.`
        : 'Sem faturamento registrado no recorte para dimensionar o peso dos insumos.',
    acaoRecomendada:
      'Conferir separações pendentes e quantidades consumidas por obra antes de liberar novas compras.',
    destaque: pctInsumos >= 55 ? ('alerta' as const) : ('info' as const),
  };

  const topAtividade = ganhosAtividade[0];
  const notaAtividades = {
    oQueAconteceu: topAtividade
      ? `"${topAtividade.completo}" lidera o faturamento com ${brl(
          centavos(
            topAtividade.maoDeObra +
              topAtividade.materiais +
              topAtividade.epis,
          ),
        )} entre os 10 maiores.`
      : 'Nenhuma atividade com valor orçado no recorte atual.',
    impacto:
      'Concentração em poucas atividades indica onde o ganho por hora da equipe tem maior impacto no resultado.',
    acaoRecomendada:
      'Priorizar conclusão das atividades de maior valor e revisar as de menor faturamento para reposicionamento.',
    destaque: 'info' as const,
  };

  const temAtividades = resumo.totalAtividades > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            Análise Executiva da Execução
          </h3>
          <p className="text-xs text-muted-foreground">
            Custos, ganhos, atividades, obras e consumo de materiais e EPIs
            consolidados por atividade (sem dupla contagem).
          </p>
        </div>
      </div>

      {/* KPIs financeiros e operacionais */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          titulo="Faturamento executado"
          valor={formatarMoedaCompacta(resumo.vlrTotal)}
          subtitulo={`${formatarNumero(resumo.totalAtividades)} atividade(s) em ${formatarNumero(resumo.totalObras)} obra(s)`}
          destaque="primary"
          icone={icone('M3 3v18h18M7 15l4-4 4 4 5-6')}
        />
        <KpiCard
          titulo="Ganhos da equipe (mão de obra)"
          valor={formatarMoedaCompacta(resumo.vlrMaoDeObra)}
          subtitulo={`${pctMo}% do faturamento executado`}
          destaque="success"
          icone={icone('M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-3.13a4 4 0 100-8 4 4 0 000 8z')}
        />
        <KpiCard
          titulo="Materiais utilizados"
          valor={formatarMoedaCompacta(resumo.vlrMateriais)}
          subtitulo={`${pctMat}% do faturamento executado`}
          destaque="warning"
          icone={icone('M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4')}
        />
        <KpiCard
          titulo="EPIs utilizados"
          valor={formatarMoedaCompacta(resumo.vlrEpis)}
          subtitulo={`${pctEpi}% do faturamento executado`}
          destaque="info"
          icone={icone('M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z')}
        />
      </div>

      {/* Storytelling executivo */}
      <StorytellingPanel
        statusGeral={storytelling.statusGeral}
        resumoExecutivo={storytelling.resumoExecutivo}
        cenario={storytelling.cenario}
        diagnostico={storytelling.diagnostico}
        recomendacoes={storytelling.recomendacoes}
      />

      {/* Gráficos */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Gráfico 1: custos x ganhos por colaborador */}
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Colaboradores: Custos e Ganhos
            </h4>
            <p className="text-xs text-muted-foreground">
              Ganhos (mão de obra) x custos (materiais + EPIs) — top 8 por valor
              movimentado
            </p>
          </div>
          <div className="h-72 w-full">
            {custosGanhos.length === 0 ? (
              semDados('Sem colaboradores com valores executados no recorte.')
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={custosGanhos}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border/60"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v: number) => formatarMoedaCompacta(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={100}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={formatarTooltip}
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.completo ?? '')
                    }
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="ganho"
                    name="Ganho (Mão de Obra)"
                    fill={CORES.mo}
                    radius={[0, 4, 4, 0]}
                  />
                  <Bar
                    dataKey="insumos"
                    name="Custos (Materiais + EPIs)"
                    fill={CORES.materiais}
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <ChartStorytellingNote {...notas.notaValoresColab} />
        </section>

        {/* Gráfico 2: carga de atividades por colaborador */}
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Atividades por Colaborador
            </h4>
            <p className="text-xs text-muted-foreground">
              Distribuição da carga por status — top 8 por nº de atividades
            </p>
          </div>
          <div className="h-72 w-full">
            {cargaEquipe.length === 0 ? (
              semDados('Nenhuma atividade atribuída a colaboradores.')
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cargaEquipe}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border/60"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="nome"
                    tick={{ fontSize: 10 }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10 }}
                    width={40}
                  />
                  <Tooltip
                    formatter={formatarTooltip}
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.completo ?? '')
                    }
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="concluidas"
                    name="Concluídas"
                    stackId="carga"
                    fill={CORES.concluidas}
                  />
                  <Bar
                    dataKey="emAndamento"
                    name="Em andamento"
                    stackId="carga"
                    fill={CORES.emAndamento}
                  />
                  <Bar
                    dataKey="pendentes"
                    name="Pendentes"
                    stackId="carga"
                    fill={CORES.pendentes}
                  />
                  <Bar
                    dataKey="refazer"
                    name="Refazer"
                    stackId="carga"
                    fill={CORES.refazer}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <ChartStorytellingNote {...notas.notaColaboradores} />
        </section>

        {/* Gráfico 3: ganhos por atividade */}
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Ganhos por Atividade
            </h4>
            <p className="text-xs text-muted-foreground">
              Composição do faturamento (mão de obra, materiais e EPIs) — top 10
              atividades
            </p>
          </div>
          <div className="h-72 w-full">
            {ganhosAtividade.length === 0 ? (
              semDados('Nenhuma atividade com valores orçados no recorte.')
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ganhosAtividade}
                  margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border/60"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="rotulo"
                    tick={{ fontSize: 9 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v: number) => formatarMoedaCompacta(v)}
                  />
                  <Tooltip
                    formatter={formatarTooltip}
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.completo ?? '')
                    }
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="maoDeObra"
                    name="Mão de Obra"
                    stackId="atv"
                    fill={CORES.mo}
                  />
                  <Bar
                    dataKey="materiais"
                    name="Materiais"
                    stackId="atv"
                    fill={CORES.materiais}
                  />
                  <Bar
                    dataKey="epis"
                    name="EPIs"
                    stackId="atv"
                    fill={CORES.epis}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <ChartStorytellingNote {...notaAtividades} />
        </section>

        {/* Gráfico 4: ganhos por obra */}
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Ganhos por Obra
            </h4>
            <p className="text-xs text-muted-foreground">
              Faturamento executado x ganho de mão de obra — top 8 obras
            </p>
          </div>
          <div className="h-72 w-full">
            {ganhosObra.length === 0 ? (
              semDados('Nenhuma obra com atividades executadas no recorte.')
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={ganhosObra}
                  margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border/60"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="nome"
                    tick={{ fontSize: 10 }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v: number) => formatarMoedaCompacta(v)}
                  />
                  <Tooltip
                    formatter={formatarTooltip}
                    labelFormatter={(_, payload) =>
                      String(
                        payload?.[0]?.payload?.rotulo ??
                          payload?.[0]?.payload?.nome ??
                          '',
                      )
                    }
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="faturamento"
                    name="Faturamento"
                    fill={CORES.faturamento}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="maoDeObra"
                    name="Mão de Obra"
                    fill={CORES.mo}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="atividades"
                    name="Atividades"
                    stroke={CORES.refazer}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
          <ChartStorytellingNote {...notas.notaObras} />
        </section>

        {/* Gráfico 5: composição de custos */}
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Composição de Custos: Mão de Obra, Materiais e EPIs
            </h4>
            <p className="text-xs text-muted-foreground">
              Participação de cada componente no faturamento executado
            </p>
          </div>
          <div className="h-72 w-full">
            {composicaoPie.length === 0 ? (
              semDados('Sem valores de custo no recorte atual.')
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={composicaoPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={4}
                    label={({ name, percent }) =>
                      `${name} (${((percent || 0) * 100).toFixed(0)}%)`
                    }
                    labelLine={false}
                  >
                    {composicaoPie.map((item) => (
                      <Cell key={item.name} fill={item.cor} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(valor: unknown) => brl(Number(valor))}
                    contentStyle={TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {composicao.map((item) => (
              <span
                key={item.nome}
                className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.cor }}
                />
                {item.nome}: <strong>{brl(item.valor)}</strong>
              </span>
            ))}
          </div>
          <ChartStorytellingNote {...notas.notaComposicao} />
        </section>

        {/* Gráfico 6: utilização de materiais e EPIs por obra */}
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Utilização de Materiais e EPIs por Obra
            </h4>
            <p className="text-xs text-muted-foreground">
              Consumo consolidado de insumos — top 8 obras por volume
            </p>
          </div>
          <div className="h-72 w-full">
            {insumosPorObra.length === 0 ? (
              semDados('Nenhuma obra com consumo de materiais ou EPIs.')
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={insumosPorObra}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border/60"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v: number) => formatarMoedaCompacta(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={90}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={formatarTooltip}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="materiais"
                    name="Materiais"
                    stackId="insumos"
                    fill={CORES.materiais}
                    radius={[0, 4, 4, 0]}
                  />
                  <Bar
                    dataKey="epis"
                    name="EPIs"
                    stackId="insumos"
                    fill={CORES.epis}
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <ChartStorytellingNote {...notaInsumos} />
        </section>
      </div>

      {!temAtividades && (
        <p className="text-center text-xs text-muted-foreground">
          Os gráficos acima se preenchem automaticamente assim que houver
          atividades planificadas e executadas nas obras.
        </p>
      )}
    </div>
  );
}
