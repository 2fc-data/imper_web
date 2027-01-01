import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { selectClasses, inputClasses } from '../ui/form-classes';
import {
  listarEquipamentos,
  listarEpis,
  listarRetiradasKit,
  registrarDevolucaoKit,
  registrarRetiradaKit,
  type EquipamentoItem,
  type EpiItem,
  type RegistroKitUnificado,
  type StatusKit,
  type TipoItemKit,
} from '../../lib/api';
import { formatarData, formatarDataHora } from '../../lib/format';
import { cn } from '../../lib/utils';

interface ColaboradorBasico {
  id: number;
  nome: string;
}

interface LinhaNovaRetirada {
  key: string;
  tipo: TipoItemKit;
  itemId: string;
  quantidade: string;
  dataPrevisaoDevolucao: string;
}

const STATUS_BADGE: Record<string, string> = {
  EM_USO: 'bg-emerald-500/10 text-emerald-600',
  DEVOLVIDO: 'bg-blue-500/10 text-blue-600',
  PERDIDO: 'bg-rose-500/10 text-rose-600',
};

const STATUS_LABEL: Record<string, string> = {
  EM_USO: 'Em uso',
  DEVOLVIDO: 'Devolvido',
  PERDIDO: 'Perdido',
};

function agoraLocalInput(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

function novaLinha(tipo: TipoItemKit = 'EPI'): LinhaNovaRetirada {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tipo,
    itemId: '',
    quantidade: '1',
    dataPrevisaoDevolucao: '',
  };
}

export function KitColaboradorSection({
  colaboradores,
}: {
  colaboradores: ColaboradorBasico[];
}) {
  const { user } = useAuth();
  const podeSeparar = user?.permissoes.includes('separar_item') ?? false;
  const [registros, setRegistros] = useState<RegistroKitUnificado[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);

  const [filtroColaborador, setFiltroColaborador] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'' | TipoItemKit>('');
  const [filtroStatus, setFiltroStatus] = useState<'TODOS' | StatusKit>('EM_USO');

  const [modalAberto, setModalAberto] = useState(false);
  const [modalColaboradorId, setModalColaboradorId] = useState('');
  const [modalDataRetirada, setModalDataRetirada] = useState(agoraLocalInput);
  const [modalObservacao, setModalObservacao] = useState('');
  const [linhas, setLinhas] = useState<LinhaNovaRetirada[]>([novaLinha('EPI')]);

  const [equipamentos, setEquipamentos] = useState<EquipamentoItem[]>([]);
  const [epis, setEpis] = useState<EpiItem[]>([]);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const data = await listarRetiradasKit({
        origem: 'KIT',
        colaboradorId: filtroColaborador ? Number(filtroColaborador) : undefined,
        tipo: filtroTipo || undefined,
        status: filtroStatus === 'TODOS' ? undefined : filtroStatus,
      });
      setRegistros(data);
    } catch (e) {
      setErro(
        e instanceof Error && e.message
          ? e.message
          : 'Erro ao carregar retiradas de kit',
      );
    } finally {
      setLoading(false);
    }
  }, [filtroColaborador, filtroTipo, filtroStatus]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const carregarCatalogo = useCallback(async () => {
    setCarregandoCatalogo(true);
    try {
      const [eqs, listaEpis] = await Promise.all([
        listarEquipamentos({ ativo: true, podeComporKit: true }),
        listarEpis({ ativo: true }),
      ]);
      setEquipamentos(eqs.filter((e) => e.podeComporKit));
      setEpis(listaEpis);
    } catch (e) {
      console.error(e);
    } finally {
      setCarregandoCatalogo(false);
    }
  }, []);

  function abrirModalRetirada() {
    setErro(null);
    setModalColaboradorId(filtroColaborador);
    setModalDataRetirada(agoraLocalInput());
    setModalObservacao('');
    setLinhas([novaLinha('EQUIPAMENTO')]);
    setModalAberto(true);
    void carregarCatalogo();
  }

  function atualizarLinha(
    key: string,
    patch: Partial<LinhaNovaRetirada>,
  ) {
    setLinhas((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }

  async function handleSalvarRetirada() {
    if (!modalColaboradorId) return;
    const itensValidos = linhas.filter((l) => l.itemId !== '');
    if (itensValidos.length === 0) {
      setErro('Selecione ao menos um equipamento ou EPI.');
      return;
    }

    for (const l of itensValidos) {
      if (l.tipo === 'EPI' && !(Number(l.quantidade) > 0)) {
        setErro('Informe uma quantidade maior que zero para todos os EPIs.');
        return;
      }
    }

    setErro(null);
    setProcessando(true);
    try {
      await registrarRetiradaKit({
        colaboradorId: Number(modalColaboradorId),
        dataRetirada: modalDataRetirada
          ? new Date(modalDataRetirada).toISOString()
          : undefined,
        observacao: modalObservacao.trim() || undefined,
        itens: itensValidos.map((l) =>
          l.tipo === 'EQUIPAMENTO'
            ? {
                tipo: 'EQUIPAMENTO',
                equipamentoId: Number(l.itemId),
                dataPrevisaoDevolucao: l.dataPrevisaoDevolucao
                  ? new Date(`${l.dataPrevisaoDevolucao}T18:00:00`).toISOString()
                  : undefined,
              }
            : {
                tipo: 'EPI',
                epiId: Number(l.itemId),
                quantidade: Number(l.quantidade),
              },
        ),
      });
      setModalAberto(false);
      await carregar();
    } catch (e) {
      setErro(
        e instanceof Error && e.message
          ? e.message
          : 'Não foi possível registrar a retirada para o kit',
      );
    } finally {
      setProcessando(false);
    }
  }

  async function handleDevolver(
    registro: RegistroKitUnificado,
    status: 'DEVOLVIDO' | 'PERDIDO',
  ) {
    setErro(null);
    setProcessando(true);
    try {
      await registrarDevolucaoKit(
        registro.tipo === 'EQUIPAMENTO' ? 'equipamento' : 'epi',
        registro.id,
        { status },
      );
      await carregar();
    } catch (e) {
      setErro(
        e instanceof Error && e.message
          ? e.message
          : 'Não foi possível atualizar o status do item',
      );
    } finally {
      setProcessando(false);
    }
  }

  const gruposPorColaborador = useMemo(() => {
    const mapa = new Map<
      number,
      { colaborador: ColaboradorBasico; itens: RegistroKitUnificado[] }
    >();
    for (const r of registros) {
      const atual = mapa.get(r.colaborador.id) ?? {
        colaborador: r.colaborador,
        itens: [],
      };
      atual.itens.push(r);
      mapa.set(r.colaborador.id, atual);
    }
    return Array.from(mapa.values()).sort((a, b) =>
      a.colaborador.nome.localeCompare(b.colaborador.nome, 'pt-BR'),
    );
  }, [registros]);

  const resumo = useMemo(() => {
    const emUso = registros.filter((r) => r.status === 'EM_USO');
    const colabs = new Set(emUso.map((r) => r.colaborador.id));
    const qtdEquip = emUso.filter((r) => r.tipo === 'EQUIPAMENTO').length;
    const qtdEpis = emUso
      .filter((r) => r.tipo === 'EPI')
      .reduce((acc, r) => acc + r.quantidade, 0);
    return {
      colaboradoresAtivos: colabs.size,
      equipamentosEmUso: qtdEquip,
      episEmUso: qtdEpis,
    };
  }, [registros]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Kit de Trabalho por Colaborador</h3>
            <p className="text-xs text-muted-foreground">
              Retirada avulsa de equipamentos e EPIs para compor o kit individual de cada colaborador.
            </p>
          </div>
          {podeSeparar && (
            <Button type="button" onClick={abrirModalRetirada}>
              + Nova Retirada para Kit
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Colaborador
            </label>
            <select
              value={filtroColaborador}
              onChange={(e) => setFiltroColaborador(e.target.value)}
              className={selectClasses}
            >
              <option value="">Todos os colaboradores</option>
              {colaboradores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Tipo de Item
            </label>
            <select
              value={filtroTipo}
              onChange={(e) =>
                setFiltroTipo(e.target.value as '' | TipoItemKit)
              }
              className={selectClasses}
            >
              <option value="">Equipamentos e EPIs</option>
              <option value="EQUIPAMENTO">Somente Equipamentos</option>
              <option value="EPI">Somente EPIs</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Status
            </label>
            <select
              value={filtroStatus}
              onChange={(e) =>
                setFiltroStatus(e.target.value as 'TODOS' | StatusKit)
              }
              className={selectClasses}
            >
              <option value="EM_USO">Em uso no kit</option>
              <option value="TODOS">Todos os status</option>
              <option value="DEVOLVIDO">Devolvidos</option>
              <option value="PERDIDO">Perdidos</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t">
          <div className="rounded-lg bg-muted p-3">
            <div className="text-2xl font-bold">{resumo.colaboradoresAtivos}</div>
            <div className="text-xs text-muted-foreground">
              Colaboradores com kit em uso
            </div>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <div className="text-2xl font-bold">{resumo.equipamentosEmUso}</div>
            <div className="text-xs text-muted-foreground">
              Equipamentos em kits
            </div>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <div className="text-2xl font-bold">{resumo.episEmUso}</div>
            <div className="text-xs text-muted-foreground">
              EPIs em kits (unid.)
            </div>
          </div>
        </div>
      </div>

      {erro && !modalAberto && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <span>{erro}</span>
          <button
            type="button"
            className="shrink-0 font-medium underline"
            onClick={() => setErro(null)}
          >
            Fechar
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
          Carregando kits...
        </div>
      ) : gruposPorColaborador.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nenhuma retirada de kit encontrada para os filtros selecionados.
        </div>
      ) : (
        <div className="grid gap-4">
          {gruposPorColaborador.map((grupo) => (
            <div
              key={grupo.colaborador.id}
              className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h4 className="font-semibold text-base">
                    {grupo.colaborador.nome}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {grupo.itens.length} registro(s) no kit
                  </p>
                </div>
                {podeSeparar && <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setModalColaboradorId(String(grupo.colaborador.id));
                    setModalDataRetirada(agoraLocalInput());
                    setModalObservacao('');
                    setLinhas([novaLinha('EPI')]);
                    setModalAberto(true);
                    void carregarCatalogo();
                  }}
                >
                  + Adicionar ao Kit
                </Button>}
              </div>

              <div className="divide-y">
                {grupo.itens.map((r) => (
                  <div
                    key={r.chave}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium',
                            r.tipo === 'EQUIPAMENTO'
                              ? 'bg-amber-500/10 text-amber-700'
                              : 'bg-sky-500/10 text-sky-700',
                          )}
                        >
                          {r.tipo === 'EQUIPAMENTO' ? 'Equipamento' : 'EPI'}
                        </span>
                        <span className="font-medium text-sm">
                          {r.item.nome}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({r.item.codigo}
                          {r.item.numeroPatrimonio
                            ? ` • Patr. ${r.item.numeroPatrimonio}`
                            : ''}
                          {r.item.numeroCa ? ` • CA ${r.item.numeroCa}` : ''})
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                            STATUS_BADGE[r.status] ?? 'bg-muted text-muted-foreground',
                          )}
                        >
                          {STATUS_LABEL[r.status] ?? r.status}
                        </span>
                      </div>

                      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          Qtde: <strong className="text-foreground">{r.quantidade}</strong>
                        </span>
                        <span>
                          Retirado em: {formatarDataHora(r.dataRetirada)}
                        </span>
                        {r.dataPrevisaoDevolucao && (
                          <span>
                            Prev. devolução: {formatarData(r.dataPrevisaoDevolucao)}
                          </span>
                        )}
                        {r.dataDevolucao && (
                          <span>
                            Devolvido em: {formatarDataHora(r.dataDevolucao)}
                          </span>
                        )}
                        {r.observacao && <span>Obs.: {r.observacao}</span>}
                      </div>
                    </div>

                    {podeSeparar && r.status === 'EM_USO' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={processando}
                          onClick={() => handleDevolver(r, 'DEVOLVIDO')}
                        >
                          Devolver
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={processando}
                          onClick={() => handleDevolver(r, 'PERDIDO')}
                        >
                          Perdido
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={podeSeparar && modalAberto}
        onClose={() => {
          if (processando) return;
          setModalAberto(false);
          setErro(null);
        }}
        title="Registrar Retirada para Kit"
        description="Selecione o colaborador, a data e os equipamentos ou EPIs do kit."
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setModalAberto(false);
                setErro(null);
              }}
              disabled={processando}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={processando || !modalColaboradorId}
              onClick={handleSalvarRetirada}
            >
              {processando ? 'Salvando…' : 'Confirmar Retirada'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="kit-colab">
                Colaborador *
              </label>
              <select
                id="kit-colab"
                value={modalColaboradorId}
                onChange={(e) => setModalColaboradorId(e.target.value)}
                className={selectClasses}
              >
                <option value="">Selecione o colaborador...</option>
                {colaboradores.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="kit-data">
                Data da Retirada *
              </label>
              <input
                id="kit-data"
                type="datetime-local"
                value={modalDataRetirada}
                onChange={(e) => setModalDataRetirada(e.target.value)}
                className={inputClasses}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Itens do Kit</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setLinhas((prev) => [...prev, novaLinha('EQUIPAMENTO')])
                  }
                >
                  + Equipamento
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLinhas((prev) => [...prev, novaLinha('EPI')])}
                >
                  + EPI
                </Button>
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {linhas.map((linha) => (
                <div
                  key={linha.key}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end rounded-lg border p-2.5 bg-muted/30"
                >
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      Tipo
                    </label>
                    <select
                      value={linha.tipo}
                      onChange={(e) =>
                        atualizarLinha(linha.key, {
                          tipo: e.target.value as TipoItemKit,
                          itemId: '',
                          quantidade: '1',
                        })
                      }
                      className={selectClasses}
                    >
                      <option value="EQUIPAMENTO">Equipamento</option>
                      <option value="EPI">EPI</option>
                    </select>
                  </div>

                  <div className="sm:col-span-5 space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      {linha.tipo === 'EQUIPAMENTO' ? 'Equipamento' : 'EPI'}
                    </label>
                    <select
                      value={linha.itemId}
                      onChange={(e) =>
                        atualizarLinha(linha.key, { itemId: e.target.value })
                      }
                      className={selectClasses}
                      disabled={carregandoCatalogo}
                    >
                      <option value="">
                        {carregandoCatalogo ? 'Carregando...' : 'Selecione...'}
                      </option>
                      {linha.tipo === 'EQUIPAMENTO'
                        ? equipamentos.map((eq) => (
                            <option key={eq.id} value={eq.id}>
                              {eq.descricao}
                              {eq.numeroPatrimonio
                                ? ` (Patr. ${eq.numeroPatrimonio})`
                                : ` (${eq.codigo})`}
                            </option>
                          ))
                        : epis.map((ep) => (
                            <option key={ep.id} value={ep.id}>
                              {ep.nome}
                              {ep.numeroCa ? ` (CA ${ep.numeroCa})` : ''}
                            </option>
                          ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      {linha.tipo === 'EQUIPAMENTO'
                        ? 'Prev. Devolução'
                        : 'Quantidade'}
                    </label>
                    {linha.tipo === 'EQUIPAMENTO' ? (
                      <input
                        type="date"
                        value={linha.dataPrevisaoDevolucao}
                        onChange={(e) =>
                          atualizarLinha(linha.key, {
                            dataPrevisaoDevolucao: e.target.value,
                          })
                        }
                        className={inputClasses}
                      />
                    ) : (
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={linha.quantidade}
                        onChange={(e) =>
                          atualizarLinha(linha.key, {
                            quantidade: e.target.value,
                          })
                        }
                        className={inputClasses}
                      />
                    )}
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      disabled={linhas.length === 1}
                      onClick={() =>
                        setLinhas((prev) =>
                          prev.filter((l) => l.key !== linha.key),
                        )
                      }
                    >
                      ✕
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="kit-obs">
              Observação (opcional)
            </label>
            <input
              id="kit-obs"
              type="text"
              placeholder="Ex.: Kit para atividade de impermeabilização"
              value={modalObservacao}
              onChange={(e) => setModalObservacao(e.target.value)}
              className={inputClasses}
            />
          </div>

          {erro && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {erro}
            </p>
          )}
        </div>
      </Dialog>
    </div>
  );
}
