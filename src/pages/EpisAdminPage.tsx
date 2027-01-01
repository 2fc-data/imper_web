import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { EpisAnalyticsDashboard } from '../components/analytics/EpisAnalyticsDashboard';
import { ItemForm, type ItemFormData } from '../components/ItemForm';
import { RecordsFilter } from '../components/RecordsFilter';
import { Button } from '../components/ui/button';
import { SearchInput } from '../components/ui/search-input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import {
  atualizarEpi,
  criarEpi,
  type EpiInput,
  type EpiItem,
  type EpiLookups,
  excluirEpi,
  listarEpis,
  listarLookupsEpis,
  obterProximoCodigoEpi,
} from '../lib/api';
import { fromLocalDateTime, toLocalDateTime } from '../lib/datetime';
import { formatarData } from '../lib/format';
import { cn } from '../lib/utils';

function BadgeAtivo({ ativo }: { ativo: boolean }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium',
        ativo ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
      )}
    >
      {ativo ? 'Ativo' : 'Inativo'}
    </span>
  );
}

function FormatoValidade({ value }: { value: string | null }) {
  if (!value) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className="text-xs text-muted-foreground">
      Validade: {formatarData(value)}
    </span>
  );
}

const emptyForm: ItemFormData = {
  codigo: '',
  nome: '',
  numeroCa: '',
  dataValidade: '',
  quantidadeMinima: 0,
};

export default function EpisAdminPage({
  viewAtiva = 'lista',
  onNavegar,
}: {
  viewAtiva?: 'analises' | 'lista' | 'novo';
  onNavegar?: (v: 'analises' | 'lista' | 'novo') => void;
}) {
  const { user } = useAuth();
  const podeGerenciar = user?.permissoes.includes('gerenciar_epis') ?? false;
  const [epis, setEpis] = useState<EpiItem[]>([]);
  const [lookups, setLookups] = useState<EpiLookups | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<number | ''>('');
  const [itensPorPagina, setItensPorPagina] = useState(25);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<EpiItem | null>(null);
  const [form, setForm] = useState<ItemFormData>(emptyForm);
  const [codigoVersao, setCodigoVersao] = useState(0);
  const [toggling, setToggling] = useState<number | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<number | null>(
    null,
  );
  const [excluindo, setExcluindo] = useState<number | null>(null);

  const carregarTodos = useCallback(async () => {
    setError(null);
    try {
      const [lista, cats] = await Promise.all([
        listarEpis(),
        listarLookupsEpis(),
      ]);
      setEpis(lista);
      setLookups(cats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar EPIs');
    }
  }, []);

  useEffect(() => {
    carregarTodos();
  }, [carregarTodos]);

  useEffect(() => {
    if (editando || viewAtiva !== 'novo') return;
    let cancelado = false;
    obterProximoCodigoEpi()
      .then((r) => {
        if (!cancelado) setForm((prev) => ({ ...prev, codigo: r.codigo }));
      })
      .catch(() => {
        /* silencioso */
      });
    return () => {
      cancelado = true;
    };
  }, [editando, viewAtiva, codigoVersao]);

  function comecarEdicao(e: EpiItem) {
    setEditando(e);
    setForm({
      codigo: e.codigo,
      nome: e.nome,
      numeroPatrimonio: e.numeroPatrimonio ?? undefined,
      numeroCa: e.numeroCa ?? '',
      dataValidade: toLocalDateTime(e.dataValidade),
      custoUnitario:
        e.custoUnitario == null ? undefined : Number(e.custoUnitario),
      quantidadeMinima: e.quantidadeMinima ?? 0,
      totalConferido: e.totalConferido ?? 0,
      estoqueAtual:
        e.estoqueAtual ?? ((e.quantidadeMinima ?? 0) + (e.totalConferido ?? 0)),
      fabricanteId: e.fabricanteId ?? undefined,
      categoriaId: e.categoriaId ?? undefined,
      subcategoriaId: e.subcategoriaId ?? undefined,
      revendedorId: e.revendedorId ?? undefined,
      unidadeMedidaId: e.unidadeMedidaId ?? undefined,
    });
    setError(null);
    onNavegar?.('novo');
  }

  function cancelarEdicao() {
    setEditando(null);
    setForm(emptyForm);
    setCodigoVersao((v) => v + 1);
    setError(null);
    onNavegar?.('lista');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: EpiInput = {
        codigo: form.codigo,
        nome: form.nome ?? '',
        numeroPatrimonio: form.numeroPatrimonio || undefined,
        numeroCa: form.numeroCa || undefined,
        dataValidade: fromLocalDateTime(form.dataValidade ?? ''),
        custoUnitario: form.custoUnitario,
        quantidadeMinima: form.quantidadeMinima,
        fabricanteId: form.fabricanteId,
        categoriaId: form.categoriaId,
        subcategoriaId: form.subcategoriaId,
        revendedorId: form.revendedorId,
        unidadeMedidaId: form.unidadeMedidaId,
      };

      if (editando) {
        const atualizado = await atualizarEpi(editando.id, {
          ...payload,
          custoUnitario: form.custoUnitario ?? null,
          dataValidade: fromLocalDateTime(form.dataValidade ?? '') ?? null,
          quantidadeMinima: form.quantidadeMinima ?? null,
        });
        setEpis((prev) =>
          prev.map((x) => (x.id === atualizado.id ? atualizado : x)),
        );
        cancelarEdicao();
      } else {
        const criado = await criarEpi(payload);
        setEpis((prev) => [criado, ...prev]);
        cancelarEdicao();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar EPI');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAtivo(e: EpiItem) {
    setToggling(e.id);
    setError(null);
    try {
      const atualizado = await atualizarEpi(e.id, { ativo: !e.ativo });
      setEpis((prev) =>
        prev.map((x) => (x.id === atualizado.id ? atualizado : x)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao alterar EPI');
    } finally {
      setToggling(null);
    }
  }

  async function handleExcluir(id: number) {
    setExcluindo(id);
    setError(null);
    try {
      await excluirEpi(id);
      setEpis((prev) => prev.filter((x) => x.id !== id));
      setConfirmandoExclusao(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao excluir EPI');
    } finally {
      setExcluindo(null);
    }
  }

  const filtrados = epis.filter((e) => {
    if (categoriaFiltro && e.categoriaId !== categoriaFiltro) return false;
    return busca.trim()
      ? `${e.codigo} ${e.nome} ${e.numeroCa ?? ''}`
          .toLowerCase()
          .includes(busca.trim().toLowerCase())
      : true;
  });

  // --- Views ---

  if (viewAtiva === 'analises') {
    return (
      <div className="space-y-6">
        <EpisAnalyticsDashboard epis={epis} lookups={lookups} />
      </div>
    );
  }

  if (viewAtiva === 'novo' && podeGerenciar) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editando ? `Editar EPI ${editando.codigo}` : 'Novo EPI'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre ou edite um equipamento de proteção individual.
          </p>
        </header>

        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <ItemForm
          tipo="EPI"
          editando={!!editando}
          saving={saving}
          form={form}
          setForm={setForm}
          lookups={lookups}
          onSubmit={handleSubmit}
          onCancel={cancelarEdicao}
        />
      </div>
    );
  }

  // Default: lista
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">EPIs</h1>
        <p className="text-sm text-muted-foreground">
          Cadastro e gestão de equipamentos de proteção individual.
        </p>
      </header>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput
          placeholder="Buscar EPI por código, nome ou CA..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          value={categoriaFiltro}
          onChange={(e) =>
            setCategoriaFiltro(e.target.value ? Number(e.target.value) : '')
          }
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">TODAS AS CATEGORIAS</option>
          {(lookups?.categorias ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-4">
        <RecordsFilter
          value={itensPorPagina}
          onChange={setItensPorPagina}
          total={filtrados.length}
        />
      </div>

      <div className="space-y-3">
        {(itensPorPagina > 0
          ? filtrados.slice(0, itensPorPagina)
          : filtrados
        ).map((e) => (
          <Card key={e.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">{e.nome}</CardTitle>
                  <BadgeAtivo ativo={e.ativo} />
                </div>
                <span className="text-xs text-muted-foreground">
                  {typeof e.categoria === 'object' && e.categoria?.nome
                    ? e.categoria.nome
                    : '—'}
                </span>
              </div>
              <CardDescription className="text-sm">
                {e.unidadeMedida && (
                  <>
                    {e.unidadeMedida.nome}
                    {' · '}
                  </>
                )}
                CA: {e.numeroCa ?? '—'}
                {e.quantidadeMinima !== null && ` · Estoque Mínimo: ${e.quantidadeMinima}`}
                {(() => {
                  const estoqueAtual =
                    e.estoqueAtual ??
                    (e.quantidadeMinima ?? 0) + (e.totalConferido ?? 0);
                  const baixo =
                    e.ativo &&
                    e.quantidadeMinima !== null &&
                    estoqueAtual <= e.quantidadeMinima;
                  return (
                    <span
                      className={
                        baixo ? 'font-semibold text-destructive' : undefined
                      }
                    >
                      {` · Estoque Atual: ${estoqueAtual}`}
                    </span>
                  );
                })()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <FormatoValidade value={e.dataValidade} />
                  {e.fabricante && typeof e.fabricante === 'object' && (
                    <span>· Fabricante: {e.fabricante.nome}</span>
                  )}
                </div>
                {podeGerenciar && <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => comecarEdicao(e)}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={toggling === e.id}
                    onClick={() => handleToggleAtivo(e)}
                  >
                    {toggling === e.id
                      ? 'Salvando...'
                      : e.ativo
                        ? 'Desativar'
                        : 'Ativar'}
                  </Button>
                  {confirmandoExclusao === e.id ? (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={excluindo === e.id}
                        onClick={() => handleExcluir(e.id)}
                      >
                        {excluindo === e.id ? 'Excluindo...' : 'Confirmar'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={excluindo === e.id}
                        onClick={() => setConfirmandoExclusao(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => setConfirmandoExclusao(e.id)}
                    >
                      Excluir
                    </Button>
                  )}
                </div>}
              </div>
            </CardContent>
          </Card>
        ))}
        {!error && filtrados.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum EPI encontrado.
          </p>
        )}
      </div>
    </div>
  );
}
