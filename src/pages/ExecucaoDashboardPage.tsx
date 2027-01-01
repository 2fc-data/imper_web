import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExecucaoAnalyticsDashboard } from '../components/analytics/ExecucaoAnalyticsDashboard';
import {
  MultiSelectColaboradores,
  type ColaboradorOption,
} from '../components/obras/MultiSelectColaboradores';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import {
  filterSelectClasses,
  labelClasses,
} from '../components/ui/form-classes';
import {
  delegarAtividadeExecucao,
  listarColaboradoresExecucao,
  listarExecucoes,
  listarSeparacoes,
  type ExecucaoAtividadeItem,
  type ObraSeparacao,
  type SeparacaoItem,
  type StatusExecucao,
} from '../lib/api';
import {
  brl,
  formatarData,
  formatarNomeCompletoObra,
  paraNumeroMoeda,
} from '../lib/format';
import { cn } from '../lib/utils';

export { formatarNomeCompletoObra };

interface Props {
  viewAtiva: 'dashboard' | string;
}

const STATUS_EXECUCAO_COLORS: Record<string, string> = {
  PENDENTE: 'bg-muted text-muted-foreground',
  EM_ANDAMENTO: 'bg-primary/10 text-primary',
  CONCLUIDA: 'bg-success/10 text-success',
  REFAZER: 'bg-warning/15 text-warning',
  CANCELADA: 'bg-destructive/10 text-destructive',
};

const STATUS_EXECUCAO_LABELS: Record<string, string> = {
  PENDENTE: 'Pendente',
  EM_ANDAMENTO: 'Em Andamento',
  CONCLUIDA: 'Concluída',
  REFAZER: 'Refazer',
  CANCELADA: 'Cancelada',
};

export type PrazoCategoria = 'ATRASADA' | 'HOJE' | 'SEMANA' | 'SEM_DATA';

export function classificarPrazoAtividade(
  dataPrevisao: string | null | undefined,
  agora = new Date(),
): PrazoCategoria | null {
  if (!dataPrevisao) return 'SEM_DATA';
  const alvo = new Date(dataPrevisao);
  if (Number.isNaN(alvo.getTime())) return 'SEM_DATA';

  const inicioHoje = new Date(
    agora.getFullYear(),
    agora.getMonth(),
    agora.getDate(),
  );
  const fimHoje = new Date(inicioHoje.getTime() + 86400000 - 1);
  const fimSemana = new Date(inicioHoje.getTime() + 8 * 86400000 - 1);

  if (alvo < inicioHoje) return 'ATRASADA';
  if (alvo <= fimHoje) return 'HOJE';
  if (alvo <= fimSemana) return 'SEMANA';
  return null;
}

export interface AtividadeAgrupada {
  atividadeId: string;
  descricao: string;
  etapaNome: string;
  obraId: number | null;
  obra: ObraSeparacao | null;
  status: StatusExecucao;
  dataPrevisao: string | null;
  prazo: PrazoCategoria;
  colaboradores: Array<{ id: number; nome: string }>;
  /** Mão de obra orçada da atividade (R$). */
  moValorTotal: number;
  /** Valor dos materiais da atividade (R$). */
  materiaisValor: number;
  /** Faturamento da linha: MO + materiais + EPIs (R$). */
  linhaValorTotal: number;
}

export interface ValoresAtividade {
  /** Faturamento da atividade rateado entre os colaboradores. */
  vlrAtividade: number;
  /** Materiais rateados entre os colaboradores. */
  vlrMateriais: number;
  /** EPIs rateados (derivados: linha − MO − materiais). */
  vlrEpis: number;
  /** Mão de obra rateada do colaborador. */
  valorColaborador: number;
}

/**
 * Rateia os valores da linha do orçamento entre os colaboradores atribuídos.
 * vlrAtividade = faturamento ÷ nº de atribuídos.
 * vlrMateriais / vlrEpis = componentes da linha ÷ nº de atribuídos.
 * valorColaborador = mão de obra ÷ nº de atribuídos.
 */
export function calcularValoresAtividade(
  moValorTotal: number,
  materiaisValor: number,
  linhaValorTotal: number,
  qtdColaboradores: number,
): ValoresAtividade {
  const atribuidos = Math.max(1, qtdColaboradores);
  // ObraAtividade não guarda episValor: deriva da linha (linha = MO + mat + EPIs).
  const vlrEpis = Math.max(0, linhaValorTotal - moValorTotal - materiaisValor);
  const centavos = (v: number) => Math.round(v * 100) / 100;
  return {
    vlrAtividade: centavos(linhaValorTotal / atribuidos),
    vlrMateriais: centavos(materiaisValor / atribuidos),
    vlrEpis: centavos(vlrEpis / atribuidos),
    valorColaborador: centavos(moValorTotal / atribuidos),
  };
}

/** Encurta rótulo de atividade para o eixo X do gráfico. */
function rotuloAtividade(descricao: string, max = 18): string {
  const limpo = descricao.trim();
  return limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo;
}

/** Séries do gráfico "Valores por Atividade" (rótulo, chave e cor da barra). */
const SERIES_VALORES: Array<{
  key: keyof ValoresAtividade;
  nome: string;
  cor: string;
}> = [
  { key: 'vlrAtividade', nome: 'Vlr Atividade', cor: '#3b82f6' },
  { key: 'vlrMateriais', nome: 'Vlr Materiais', cor: '#f59e0b' },
  { key: 'vlrEpis', nome: 'Vlr EPIs', cor: '#8b5cf6' },
  { key: 'valorColaborador', nome: 'Valor Colaborador', cor: '#10b981' },
];

const PRAZO_COLUNAS: Array<{
  key: PrazoCategoria;
  titulo: string;
  borda: string;
  badge: string;
}> = [
  {
    key: 'ATRASADA',
    titulo: 'Atrasadas',
    borda: 'border-destructive/40 bg-destructive/5',
    badge: 'bg-destructive/15 text-destructive',
  },
  {
    key: 'HOJE',
    titulo: 'Para Hoje',
    borda: 'border-primary/40 bg-primary/5',
    badge: 'bg-primary/15 text-primary',
  },
  {
    key: 'SEMANA',
    titulo: 'Próximos 7 dias',
    borda: 'border-info/40 bg-info/5',
    badge: 'bg-info/15 text-info',
  },
  {
    key: 'SEM_DATA',
    titulo: 'Sem data definida',
    borda: 'border-border bg-muted/30',
    badge: 'bg-muted text-muted-foreground',
  },
];

export function ExecucaoDashboardPage({ viewAtiva: _viewAtiva }: Props) {
  const { user } = useAuth();
  const podeEditar = user?.permissoes.includes('editar_execucao') ?? false;
  const [execucoes, setExecucoes] = useState<ExecucaoAtividadeItem[]>([]);
  const [separacoes, setSeparacoes] = useState<SeparacaoItem[]>([]);
  const [colaboradores, setColaboradores] = useState<ColaboradorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [salvandoAtividadeId, setSalvandoAtividadeId] = useState<string | null>(
    null,
  );
  const [erroDelegacao, setErroDelegacao] = useState<string | null>(null);
  const [filtroColabId, setFiltroColabId] = useState<number | 'SEM' | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      listarExecucoes().catch(() => []),
      listarSeparacoes({ status: 'PENDENTE' }).catch(() => []),
      (podeEditar ? listarColaboradoresExecucao() : Promise.resolve([]))
        .then((users) =>
          users
            .map((u) => ({
              id: u.id,
              nome: u.nome,
              papeis: u.papeis,
            })),
        )
        .catch(() => [] as ColaboradorOption[]),
    ])
      .then(([exe, sep, colabs]) => {
        setExecucoes(exe);
        setSeparacoes(sep);
        setColaboradores(colabs);
      })
      .finally(() => setLoading(false));
  }, [podeEditar]);

  // Agrupa por atividadeId para não duplicar a mesma atividade quando há vários colaboradores
  const atividadesSemana = useMemo<AtividadeAgrupada[]>(() => {
    const agora = new Date();
    const mapa = new Map<string, AtividadeAgrupada>();

    for (const exe of execucoes) {
      if (
        exe.status !== 'PENDENTE' &&
        exe.status !== 'EM_ANDAMENTO' &&
        exe.status !== 'REFAZER'
      ) {
        continue;
      }
      const prazo = classificarPrazoAtividade(exe.dataPrevisao, agora);
      if (!prazo) continue;

      const atual = mapa.get(exe.atividadeId);
      const colab = exe.atribuidoA ?? null;
      if (!atual) {
        mapa.set(exe.atividadeId, {
          atividadeId: exe.atividadeId,
          descricao:
            exe.atividade?.descricao ?? `Atividade #${exe.atividadeId}`,
          etapaNome: exe.atividade?.obraEtapa?.nome ?? '',
          obraId: exe.atividade?.obraEtapa?.obraId ?? null,
          obra: exe.atividade?.obraEtapa?.obra ?? null,
          status: exe.status,
          dataPrevisao: exe.dataPrevisao ?? null,
          prazo,
          colaboradores: colab ? [colab] : [],
          moValorTotal: paraNumeroMoeda(exe.atividade?.moValorTotal) ?? 0,
          materiaisValor: paraNumeroMoeda(exe.atividade?.materiaisValor) ?? 0,
          linhaValorTotal: paraNumeroMoeda(exe.atividade?.linhaValorTotal) ?? 0,
        });
      } else {
        if (
          colab &&
          !atual.colaboradores.some((c) => c.id === colab.id)
        ) {
          atual.colaboradores.push(colab);
        }
        if (exe.status === 'REFAZER' || exe.status === 'EM_ANDAMENTO') {
          atual.status = exe.status;
        }
      }
    }

    return Array.from(mapa.values()).sort((a, b) => {
      const tA = a.dataPrevisao
        ? new Date(a.dataPrevisao).getTime()
        : Number.MAX_SAFE_INTEGER;
      const tB = b.dataPrevisao
        ? new Date(b.dataPrevisao).getTime()
        : Number.MAX_SAFE_INTEGER;
      return tA - tB;
    });
  }, [execucoes]);

  // Carga visual por colaborador (quantas atividades da semana cada um possui)
  const cargaPorColaborador = useMemo(() => {
    const contagem = new Map<number, { id: number; nome: string; qtd: number }>();
    for (const c of colaboradores) {
      contagem.set(c.id, { id: c.id, nome: c.nome, qtd: 0 });
    }
    let semResponsavel = 0;
    for (const at of atividadesSemana) {
      if (at.colaboradores.length === 0) {
        semResponsavel++;
      } else {
        for (const c of at.colaboradores) {
          const item = contagem.get(c.id);
          if (item) item.qtd++;
          else contagem.set(c.id, { id: c.id, nome: c.nome, qtd: 1 });
        }
      }
    }
    const lista = Array.from(contagem.values()).sort(
      (a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, 'pt-BR'),
    );
    return { lista, semResponsavel };
  }, [atividadesSemana, colaboradores]);

  const atividadesFiltradas = useMemo(() => {
    if (filtroColabId === null) return atividadesSemana;
    if (filtroColabId === 'SEM') {
      return atividadesSemana.filter((a) => a.colaboradores.length === 0);
    }
    return atividadesSemana.filter((a) =>
      a.colaboradores.some((c) => c.id === filtroColabId),
    );
  }, [atividadesSemana, filtroColabId]);

  // Valores da atividade rateados para o colaborador selecionado
  const serieFinanceira = useMemo(() => {
    if (typeof filtroColabId !== 'number') return [];
    return atividadesFiltradas.map((at) => {
      const valores = calcularValoresAtividade(
        at.moValorTotal,
        at.materiaisValor,
        at.linhaValorTotal,
        at.colaboradores.length,
      );
      return {
        atividadeId: at.atividadeId,
        rotulo: rotuloAtividade(at.descricao),
        descricao: at.descricao,
        ...valores,
      };
    });
  }, [atividadesFiltradas, filtroColabId]);

  const totaisFinanceiros = useMemo(
    () =>
      serieFinanceira.reduce(
        (acc, p) => ({
          vlrAtividade: acc.vlrAtividade + p.vlrAtividade,
          vlrMateriais: acc.vlrMateriais + p.vlrMateriais,
          vlrEpis: acc.vlrEpis + p.vlrEpis,
          valorColaborador: acc.valorColaborador + p.valorColaborador,
        }),
        { vlrAtividade: 0, vlrMateriais: 0, vlrEpis: 0, valorColaborador: 0 },
      ),
    [serieFinanceira],
  );

  const ultimasExecutadas = useMemo(() => {
    return execucoes
      .filter((e) => e.status === 'CONCLUIDA')
      .sort((a, b) => {
        const tA = new Date(
          a.dataConclusao ?? a.atualizadoEm ?? a.criadoEm,
        ).getTime();
        const tB = new Date(
          b.dataConclusao ?? b.atualizadoEm ?? b.criadoEm,
        ).getTime();
        return tB - tA;
      })
      .slice(0, 10);
  }, [execucoes]);

  const handleDelegarEquipe = async (
    atividadeId: string,
    novosIds: number[],
  ) => {
    if (!podeEditar) return;
    setSalvandoAtividadeId(atividadeId);
    setErroDelegacao(null);
    try {
      const atualizadas = await delegarAtividadeExecucao(atividadeId, novosIds);
      setExecucoes((prev) => [
        ...prev.filter((e) => e.atividadeId !== atividadeId),
        ...atualizadas,
      ]);
    } catch (err) {
      setErroDelegacao(
        err instanceof Error
          ? err.message
          : 'Não foi possível delegar colaboradores para a atividade.',
      );
    } finally {
      setSalvandoAtividadeId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center">
        <span className="text-sm text-muted-foreground">Carregando...</span>
      </div>
    );
  }

  const emAndamento = execucoes.filter(
    (e) => e.status === 'EM_ANDAMENTO',
  ).length;
  const pendentes = execucoes.filter((e) => e.status === 'PENDENTE').length;
  const concluidas = execucoes.filter((e) => e.status === 'CONCLUIDA').length;
  const separacoesPendentes = separacoes.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Dashboard de Execução</h2>
        <span className="text-xs text-muted-foreground">
          Visão operacional de atividades, delegação da semana e separações
        </span>
      </div>

      {/* Cards de resumo */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Em Andamento</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-blue-600">
              {emAndamento}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pendentes</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-amber-600">
              {pendentes}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Concluídas</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-emerald-600">
              {concluidas}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Separações Pendentes</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-primary">
              {separacoesPendentes}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Filtro de atividades por colaborador na semana */}
      <Card>
        <CardHeader className="pb-3">
          <div>
            <CardTitle className="text-sm">
              Distribuição da Equipe na Semana
            </CardTitle>
            <CardDescription>
              Selecione um colaborador para filtrar suas atividades no quadro
              abaixo.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="w-full max-w-md space-y-1.5">
            <label
              htmlFor="filtro-colaborador-execucao"
              className={labelClasses}
            >
              Colaborador
            </label>
            <select
              id="filtro-colaborador-execucao"
              className={filterSelectClasses}
              value={filtroColabId === null ? 'TODOS' : String(filtroColabId)}
              onChange={(e) => {
                const valor = e.target.value;
                if (valor === 'TODOS') setFiltroColabId(null);
                else if (valor === 'SEM') setFiltroColabId('SEM');
                else setFiltroColabId(Number(valor));
              }}
            >
              <option value="TODOS">Todos os colaboradores</option>
              {cargaPorColaborador.semResponsavel > 0 && (
                <option value="SEM">
                  Sem responsável ({cargaPorColaborador.semResponsavel})
                </option>
              )}
              {cargaPorColaborador.lista.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} ({c.qtd})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Quadro visual da semana & Delegação */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm">
              Quadro da Semana & Delegação de Equipe
            </CardTitle>
            <CardDescription>
              Atividades agrupadas por prazo. Adicione ou remova colaboradores
              diretamente em cada atividade.
            </CardDescription>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {atividadesFiltradas.length}{' '}
            {atividadesFiltradas.length === 1 ? 'atividade' : 'atividades'}
          </span>
        </CardHeader>
        <CardContent className="space-y-4">
          {erroDelegacao && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {erroDelegacao}
            </p>
          )}
          {atividadesFiltradas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma atividade encontrada para os filtros selecionados.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {PRAZO_COLUNAS.map((col) => {
                const itens = atividadesFiltradas.filter(
                  (a) => a.prazo === col.key,
                );
                if (itens.length === 0) return null;
                return (
                  <div
                    key={col.key}
                    className={cn('space-y-3 rounded-xl border p-3', col.borda)}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wide">
                        {col.titulo}
                      </h3>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          col.badge,
                        )}
                      >
                        {itens.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {itens.map((at) => (
                        <div
                          key={at.atividadeId}
                          className="space-y-2.5 rounded-lg border bg-card p-3 shadow-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-sm font-semibold text-foreground">
                                {at.descricao}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {at.obraId ? (
                                  <Link
                                    to={`/obras/${at.obraId}`}
                                    className="font-medium text-foreground hover:text-primary hover:underline"
                                  >
                                    {formatarNomeCompletoObra(
                                      at.obra,
                                      at.obraId,
                                    )}
                                  </Link>
                                ) : (
                                  formatarNomeCompletoObra(at.obra, at.obraId)
                                )}
                                {at.etapaNome ? ` · ${at.etapaNome}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {at.dataPrevisao && (
                                <span className="text-[11px] text-muted-foreground">
                                  {formatarData(at.dataPrevisao)}
                                </span>
                              )}
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[11px] font-medium',
                                  STATUS_EXECUCAO_COLORS[at.status],
                                )}
                              >
                                {STATUS_EXECUCAO_LABELS[at.status] ?? at.status}
                              </span>
                            </div>
                          </div>

                          {/* Delegação intuitiva com MultiSelectColaboradores */}
                          <div className="border-t pt-2">
                            <MultiSelectColaboradores
                              colaboradores={colaboradores}
                              value={at.colaboradores.map((c) => c.id)}
                              disabled={
                                !podeEditar ||
                                salvandoAtividadeId === at.atividadeId
                              }
                              placeholder={
                                !podeEditar
                                  ? 'Sem permissão para editar execução'
                                  : salvandoAtividadeId === at.atividadeId
                                  ? 'Salvando equipe...'
                                  : '+ Delegar colaboradores...'
                              }
                              onChange={(ids) =>
                                void handleDelegarEquipe(at.atividadeId, ids)
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Últimas atividades executadas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Últimas Atividades Executadas</CardTitle>
          <CardDescription>
            10 últimas atividades concluídas em obra.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {ultimasExecutadas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma atividade concluída ainda.
            </p>
          ) : (
            <div className="space-y-2">
              {ultimasExecutadas.map((exe) => {
                const obra = exe.atividade?.obraEtapa?.obra ?? null;
                const obraId = exe.atividade?.obraEtapa?.obraId ?? null;
                const dataFim =
                  exe.dataConclusao ?? exe.atualizadoEm ?? exe.criadoEm;
                return (
                  <div
                    key={exe.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5"
                  >
                    <div className="space-y-0.5 text-sm">
                      <div className="font-medium">
                        {exe.atividade?.descricao ??
                          `Atividade #${exe.atividadeId}`}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {obraId ? (
                          <Link
                            to={`/obras/${obraId}`}
                            className="font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {formatarNomeCompletoObra(obra, obraId)}
                          </Link>
                        ) : (
                          formatarNomeCompletoObra(obra, obraId)
                        )}
                        {exe.atividade?.obraEtapa?.nome
                          ? ` · ${exe.atividade.obraEtapa.nome}`
                          : ''}
                        {exe.atribuidoA?.nome
                          ? ` · Executado por: ${exe.atribuidoA.nome}`
                          : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {formatarData(dataFim)}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-medium',
                          STATUS_EXECUCAO_COLORS[exe.status],
                        )}
                      >
                        {STATUS_EXECUCAO_LABELS[exe.status]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Análise executiva: colaboradores x custos, ganhos por atividade/obra
          e utilização de materiais e EPIs */}
      <Card>
        <CardContent className="pt-6">
          <ExecucaoAnalyticsDashboard execucoes={execucoes} />
        </CardContent>
      </Card>

      {/* Valores da atividade rateados para o colaborador selecionado */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Valores por Atividade</CardTitle>
          <CardDescription>
            {typeof filtroColabId === 'number'
              ? `Vlr Atividade, Vlr Materiais, Vlr EPIs e Valor Colaborador rateados para ${
                  colaboradores.find((c) => c.id === filtroColabId)?.nome ??
                  'colaborador'
                }.`
              : 'Selecione um colaborador específico no filtro acima.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {typeof filtroColabId !== 'number' ? (
            <p className="text-sm text-muted-foreground">
              Escolha um colaborador no seletor acima para ver os valores de
              cada atividade da semana.
            </p>
          ) : serieFinanceira.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma atividade na semana para este colaborador.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={serieFinanceira}
                    margin={{ top: 8, right: 12, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      className="stroke-border/60"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="rotulo"
                      tick={{ fontSize: 10 }}
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={70}
                    />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v: number) =>
                        v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
                      }
                    />
                    <Tooltip
                      formatter={(value) => brl(Number(value))}
                      labelFormatter={(_, payload) =>
                        String(payload?.[0]?.payload?.descricao ?? '')
                      }
                      contentStyle={{
                        backgroundColor: 'var(--color-card, #fff)',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 12 }}
                      formatter={(value) => (
                        <span
                          className="text-xs font-medium"
                          style={{
                            color:
                              SERIES_VALORES.find((s) => s.nome === value)
                                ?.cor ?? '#64748b',
                          }}
                        >
                          {value}
                        </span>
                      )}
                    />
                    {SERIES_VALORES.map((s) => (
                      <Bar
                        key={s.key}
                        dataKey={s.key}
                        name={s.nome}
                        fill={s.cor}
                        radius={[6, 6, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-md bg-muted px-2 py-1">
                  Vlr Atividade: <strong>{brl(totaisFinanceiros.vlrAtividade)}</strong>
                </span>
                <span className="rounded-md bg-muted px-2 py-1">
                  Vlr Materiais: <strong>{brl(totaisFinanceiros.vlrMateriais)}</strong>
                </span>
                <span className="rounded-md bg-muted px-2 py-1">
                  Vlr EPIs: <strong>{brl(totaisFinanceiros.vlrEpis)}</strong>
                </span>
                <span className="rounded-md bg-muted px-2 py-1">
                  Valor Colaborador:{' '}
                  <strong>{brl(totaisFinanceiros.valorColaborador)}</strong>
                </span>
                <span className="rounded-md bg-muted px-2 py-1">
                  {serieFinanceira.length}{' '}
                  {serieFinanceira.length === 1 ? 'atividade' : 'atividades'}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default ExecucaoDashboardPage;
