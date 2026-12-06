import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
  delegarAtividadeExecucao,
  listarExecucoes,
  listarSeparacoes,
  listarUsuarios,
  obraDaSeparacao,
  obraIdDaSeparacao,
  type ExecucaoAtividadeItem,
  type ObraSeparacao,
  type SeparacaoItem,
  type StatusExecucao,
} from '../lib/api';
import { formatarData, formatarEnderecoObra } from '../lib/format';
import { cn } from '../lib/utils';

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

export function formatarNomeCompletoObra(
  obra?: ObraSeparacao | null,
  fallbackId?: number | null,
): string {
  if (!obra) {
    return fallbackId != null ? `Obra #${fallbackId}` : 'Obra —';
  }
  const cabecalho = [obra.codigo, obra.user?.nome?.trim()]
    .filter(Boolean)
    .join(' — ');
  const endereco = formatarEnderecoObra(obra.endereco ?? null);
  if (cabecalho && endereco && endereco !== '—') {
    return `${cabecalho} · ${endereco}`;
  }
  return cabecalho || endereco || `Obra #${obra.id}`;
}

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
}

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

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0] ?? ''}${partes[partes.length - 1][0] ?? ''}`.toUpperCase();
}

export function ExecucaoDashboardPage({ viewAtiva: _viewAtiva }: Props) {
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
      listarUsuarios()
        .then((users) =>
          users
            .filter(
              (u) =>
                u.ativo &&
                u.papeis.some((p) => {
                  const n = p.nome.trim().toUpperCase();
                  return n === 'COLABORADOR' || n === 'COLABORADORES';
                }),
            )
            .map((u) => ({
              id: u.id,
              nome: u.nome,
              papeis: u.papeis.map((p) => ({ papel: { id: p.id, nome: p.nome } })),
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
  }, []);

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
    const lista = Array.from(contagem.values()).sort((a, b) => b.qtd - a.qtd);
    const max = Math.max(1, semResponsavel, ...lista.map((x) => x.qtd));
    return { lista, semResponsavel, max };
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

      {/* Carga visual por colaborador na semana */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">
                Distribuição da Equipe na Semana
              </CardTitle>
              <CardDescription>
                Clique em um colaborador para filtrar suas atividades no quadro
                abaixo.
              </CardDescription>
            </div>
            {filtroColabId !== null && (
              <button
                type="button"
                onClick={() => setFiltroColabId(null)}
                className="text-xs font-medium text-primary hover:underline"
              >
                Limpar filtro
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() =>
                setFiltroColabId((prev) => (prev === 'SEM' ? null : 'SEM'))
              }
              className={cn(
                'flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors',
                filtroColabId === 'SEM'
                  ? 'border-warning bg-warning/10'
                  : 'hover:bg-muted/40',
              )}
            >
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-warning">Sem responsável</span>
                <span className="font-bold">{cargaPorColaborador.semResponsavel}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-warning transition-all"
                  style={{
                    width: `${(cargaPorColaborador.semResponsavel / cargaPorColaborador.max) * 100}%`,
                  }}
                />
              </div>
            </button>

            {cargaPorColaborador.lista.map((c) => {
              const ativo = filtroColabId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setFiltroColabId((prev) => (prev === c.id ? null : c.id))
                  }
                  className={cn(
                    'flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors',
                    ativo
                      ? 'border-primary bg-primary/10'
                      : 'hover:bg-muted/40',
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-medium">
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                        {iniciais(c.nome)}
                      </span>
                      <span className="truncate">{c.nome}</span>
                    </span>
                    <span className="font-bold">{c.qtd}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{
                        width: `${(c.qtd / cargaPorColaborador.max) * 100}%`,
                      }}
                    />
                  </div>
                </button>
              );
            })}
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
                              disabled={salvandoAtividadeId === at.atividadeId}
                              placeholder={
                                salvandoAtividadeId === at.atividadeId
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

      {/* Separações pendentes (acionável) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm">Separações Pendentes</CardTitle>
            <CardDescription>
              Ordens de separação aguardando conferência no almoxarifado.
            </CardDescription>
          </div>
          <Link
            to="/retirada-de-itens"
            className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
          >
            Abrir Almoxarifado →
          </Link>
        </CardHeader>
        <CardContent>
          {separacoesPendentes === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma separação pendente.
            </p>
          ) : (
            <div className="space-y-2">
              {separacoes.slice(0, 10).map((sep) => {
                const obra = obraDaSeparacao(sep);
                const obraId = obraIdDaSeparacao(sep);
                const itens = sep.itens ?? [];
                const totalItens = itens.length || sep.totalItens || 0;
                const resumoItens = itens
                  .slice(0, 3)
                  .map(
                    (i) =>
                      i.material?.nome ??
                      i.epi?.nome ??
                      i.equipamento?.descricao ??
                      i.equipamento?.codigo ??
                      i.descricaoItem ??
                      'Item',
                  )
                  .join(', ');
                return (
                  <div
                    key={sep.id}
                    className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                          {sep.codigo}
                        </span>
                        <span className="font-medium text-foreground">
                          {formatarNomeCompletoObra(obra, obraId)}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {totalItens} {totalItens === 1 ? 'item' : 'itens'}
                        {resumoItens ? `: ${resumoItens}` : ''}
                        {itens.length > 3 ? ` (+${itens.length - 3})` : ''}
                        {sep.dataNecessidade
                          ? ` · Previsto: ${formatarData(sep.dataNecessidade)}`
                          : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to="/retirada-de-itens"
                        className="rounded-md border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        Separar / Retirar
                      </Link>
                      {obraId && (
                        <Link
                          to={`/obras/${obraId}?aba=planejamento`}
                          className="rounded-md border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                        >
                          Ver Obra
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default ExecucaoDashboardPage;
