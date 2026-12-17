import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { MateriaisAnalyticsDashboard } from '../components/analytics/MateriaisAnalyticsDashboard';
import { RecordsFilter } from '../components/RecordsFilter';
import { Button } from '../components/ui/button';
import { inputClasses as inputCls } from '../components/ui/form-classes';
import { SearchInput } from '../components/ui/search-input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import {
  atualizarMaterial,
  catalogos as catApi,
  criarMaterial,
  excluirMaterial,
  listarLookupsMateriais,
  listarMateriais,
  type RevendedorItem,
  type MaterialInput,
  type MaterialItem,
  type MaterialLookups,
  type StatusMaterial,
  type UnidadeMedida,
} from '../lib/api';
import { Label } from '../components/ui/label';
import { InputMoeda } from '../components/ui/input-moeda';
import { selectClasses } from '../components/ui/form-classes';
import { formatarData, formatarValor } from '../lib/datetime';
import { cn, rotuloUnidadeMedida } from '../lib/utils';



function toNum(v: number | string | null | undefined): number {
  if (v === null || v === undefined) return 0;
  const n = typeof v === 'string' ? Number(v) : v;
  return Number.isNaN(n) ? 0 : n;
}

function saldoDe(m: MaterialItem): number {
  return toNum(m.saldo?.saldo);
}

function estoqueAtualDe(m: MaterialItem): number {
  return m.estoqueAtual ?? toNum(m.quantidadeMinima) + (m.totalConferido ?? 0);
}

function abaixoDoMinimo(m: MaterialItem): boolean {
  return (
    m.status === 'ATIVO' &&
    m.quantidadeMinima !== null &&
    estoqueAtualDe(m) <= m.quantidadeMinima
  );
}

const emptyForm = {
  nome: '',
  fabricanteId: '' as number | '',
  categoriaId: '' as number | '',
  unidadeId: '' as number | '',
  revendedorId: '' as number | '',
  quantidadeMinima: '',
  custoUnitario: '',
  status: 'ATIVO' as StatusMaterial,
};

type MaterialFormData = typeof emptyForm;

function numOuNull(v: string): number | null {
  const n = Number(v.trim().replace(',', '.'));
  return v.trim() === '' || Number.isNaN(n) ? null : n;
}

function BadgeStatus({ status }: { status: StatusMaterial }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium',
        status === 'ATIVO'
          ? 'bg-primary/10 text-primary'
          : 'bg-muted text-muted-foreground',
      )}
    >
      {status === 'ATIVO' ? 'Ativo' : 'Inativo'}
    </span>
  );
}

interface MateriaisAnalisesProps {
  materiais: MaterialItem[];
}

export function MateriaisAnalises({ materiais }: MateriaisAnalisesProps) {
  const total = materiais.length;
  const saldoTotal = materiais.reduce((acc, m) => acc + saldoDe(m), 0);
  const semEstoque = materiais.filter((m) => saldoDe(m) === 0).length;
  const abaixoMinimo = materiais.filter(abaixoDoMinimo).length;
  const valorEstoque = materiais.reduce(
    (acc, m) => acc + toNum(m.custoUnitario) * saldoDe(m),
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">
          Análises de Materiais
        </h2>
        <p className="text-sm text-muted-foreground">
          Situação do estoque, saldo e valor dos materiais operacionais.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Total de Itens
          </p>
          <p className="mt-2 text-2xl font-bold">{total}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Saldo em Estoque
          </p>
          <p className="mt-2 text-2xl font-bold">{saldoTotal} un.</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-destructive">
            Abaixo do Mínimo
          </p>
          <p className="mt-2 text-2xl font-bold">{abaixoMinimo}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Sem Estoque
          </p>
          <p className="mt-2 text-2xl font-bold">{semEstoque}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Valor do Estoque
          </p>
          <p className="mt-2 text-2xl font-bold">
            {formatarValor(valorEstoque)}
          </p>
        </div>
      </div>

    </div>
  );
}

interface MaterialFormProps {
  editando: boolean;
  totalConferido?: number;
  saving: boolean;
  form: MaterialFormData;
  setForm: (f: MaterialFormData) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  unidadesMedida: UnidadeMedida[];
  revendedores: RevendedorItem[];
  categorias: MaterialLookups['categorias'];
  fabricantes: MaterialLookups['fabricantes'];
}

function MaterialForm({
  editando,
  totalConferido = 0,
  saving,
  form,
  setForm,
  onSubmit,
  onCancel,
  unidadesMedida,
  revendedores,
  categorias,
  fabricantes,
}: MaterialFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border bg-card p-5 shadow-sm space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="nome" required>Descrição</Label>
          <input
            id="nome"
            type="text"
            required
            minLength={2}
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value.toUpperCase() })}
            placeholder="Ex.: Água sanitária, Desengraxante..."
            className={inputCls}
          />
        </div>
        <div>
          <Label htmlFor="fabricanteId">Fabricante</Label>
          <select
            id="fabricanteId"
            value={form.fabricanteId}
            onChange={(e) =>
              setForm({
                ...form,
                fabricanteId: e.target.value ? Number(e.target.value) : '',
              })
            }
            className={selectClasses}
          >
            <option value="">—</option>
            {fabricantes.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="categoriaId">Categoria</Label>
          <select
            id="categoriaId"
            value={form.categoriaId}
            onChange={(e) =>
              setForm({
                ...form,
                categoriaId: e.target.value ? Number(e.target.value) : '',
              })
            }
            className={selectClasses}
          >
            <option value="">Selecione...</option>
            {[...categorias]
              .sort((a, b) => a.nome.localeCompare(b.nome))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
          </select>
        </div>
        <div>
          <Label htmlFor="unidadeId" required>Unidade de Medida</Label>
          <select
            id="unidadeId"
            required
            value={form.unidadeId}
            onChange={(e) =>
              setForm({ ...form, unidadeId: e.target.value === '' ? '' : Number(e.target.value) })
            }
            className={selectClasses}
          >
            <option value="">Selecione...</option>
            {[...unidadesMedida]
              .sort((a, b) => a.nome.localeCompare(b.nome))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {rotuloUnidadeMedida(u)}
                </option>
              ))}
          </select>
        </div>
        <div>
          <Label htmlFor="revendedorId">Revendedor</Label>
          <select
            id="revendedorId"
            value={form.revendedorId}
            onChange={(e) =>
              setForm({
                ...form,
                revendedorId: e.target.value ? Number(e.target.value) : '',
              })
            }
            className={selectClasses}
          >
            <option value="">Sem revendedor</option>
            {[...(revendedores ?? [])]
              .sort((a, b) => a.nome.localeCompare(b.nome))
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
          </select>
        </div>
        <div>
          <Label htmlFor="quantidadeMinima">Estoque Mínimo</Label>
          <input
            id="quantidadeMinima"
            type="number"
            min={0}
            value={form.quantidadeMinima}
            onChange={(e) =>
              setForm({ ...form, quantidadeMinima: e.target.value })
            }
            placeholder="0"
            className={inputCls}
          />
        </div>
        <div>
          <Label htmlFor="estoqueAtual">Estoque Atual</Label>
          <input
            id="estoqueAtual"
            type="number"
            readOnly
            disabled
            value={(Number(form.quantidadeMinima) || 0) + totalConferido}
            className={`${inputCls} bg-muted cursor-not-allowed font-medium`}
          />
        </div>
        <div>
          <Label htmlFor="custoUnitario">Custo (R$)</Label>
          <InputMoeda
            id="custoUnitario"
            value={form.custoUnitario}
            onChange={(v) =>
              setForm({ ...form, custoUnitario: v !== undefined ? String(v) : '' })
            }
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={saving}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving
            ? 'Salvando...'
            : editando
              ? 'Salvar alterações'
              : 'Cadastrar'}
        </Button>
      </div>
    </form>
  );
}

export default function MateriaisAdminPage({
  viewAtiva = 'lista',
  onNavegar,
}: {
  viewAtiva?: 'analises' | 'lista' | 'novo';
  onNavegar?: (v: 'analises' | 'lista' | 'novo') => void;
}) {
  const [materiais, setMateriais] = useState<MaterialItem[]>([]);
  const [lookups, setLookups] = useState<MaterialLookups | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<number | ''>('');
  const [itensPorPagina, setItensPorPagina] = useState(25);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<MaterialItem | null>(null);
  const [form, setForm] = useState<MaterialFormData>(emptyForm);
  const [toggling, setToggling] = useState<number | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<number | null>(
    null,
  );
  const [excluindo, setExcluindo] = useState<number | null>(null);

  const carregarTodos = useCallback(async () => {
    setError(null);
    try {
      const lista = await listarMateriais();
      setMateriais(lista);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao carregar materiais',
      );
    }
  }, []);

  useEffect(() => {
    carregarTodos();
    listarLookupsMateriais()
      .then(async (lk) => {
        let f = lk.revendedores;
        let u = lk.unidadesMedida;
        if (!f || f.length === 0) {
          f = await catApi.revendedoresApi.listar().catch(() => []);
        }
        if (!u || u.length === 0) {
          u = await catApi.unidadesMedidaApi.listar().catch(() => []);
        }
        setLookups({ ...lk, revendedores: f, unidadesMedida: u });
      })
      .catch(() => {});
  }, [carregarTodos]);

  function comecarEdicao(m: MaterialItem) {
    setEditando(m);
    setForm({
      nome: m.nome,
      categoriaId: m.categoriaId ?? '',
      unidadeId: m.unidadeId ?? '',
      revendedorId: m.revendedorId ?? '',
      fabricanteId: m.fabricanteId ?? '',
      quantidadeMinima:
        m.quantidadeMinima === null ? '' : String(m.quantidadeMinima),
      custoUnitario:
        m.custoUnitario === null ? '' : String(toNum(m.custoUnitario)),
      status: m.status,
    });
    setError(null);
    onNavegar?.('novo');
  }

  function cancelarEdicao() {
    setEditando(null);
    setForm(emptyForm);
    setError(null);
    onNavegar?.('lista');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: MaterialInput = {
        nome: form.nome,
        categoriaId: form.categoriaId === '' ? null : Number(form.categoriaId),
        unidadeId: form.unidadeId === '' ? null : Number(form.unidadeId),
        revendedorId: form.revendedorId === '' ? null : Number(form.revendedorId),
        fabricanteId: form.fabricanteId === '' ? null : Number(form.fabricanteId),
        quantidadeMinima: numOuNull(form.quantidadeMinima) ?? undefined,
        custoUnitario: numOuNull(form.custoUnitario) ?? undefined,
      };

      if (editando) {
        const atualizado = await atualizarMaterial(editando.id, {
          ...payload,
          quantidadeMinima: numOuNull(form.quantidadeMinima),
          custoUnitario: numOuNull(form.custoUnitario),
          status: form.status,
        });
        setMateriais((prev) =>
          prev.map((x) => (x.id === atualizado.id ? atualizado : x)),
        );
        cancelarEdicao();
      } else {
        const criado = await criarMaterial(payload);
        setMateriais((prev) => [criado, ...prev]);
        cancelarEdicao();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar material');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(m: MaterialItem) {
    setToggling(m.id);
    setError(null);
    try {
      const atualizado = await atualizarMaterial(m.id, {
        status: m.status === 'ATIVO' ? 'INATIVO' : 'ATIVO',
      });
      setMateriais((prev) =>
        prev.map((x) => (x.id === atualizado.id ? atualizado : x)),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao alterar material',
      );
    } finally {
      setToggling(null);
    }
  }

  async function handleExcluir(id: number) {
    setExcluindo(id);
    setError(null);
    try {
      await excluirMaterial(id);
      setMateriais((prev) => prev.filter((x) => x.id !== id));
      setConfirmandoExclusao(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao excluir material',
      );
    } finally {
      setExcluindo(null);
    }
  }

  const filtrados = materiais.filter((m) => {
    if (categoriaFiltro !== '' && m.categoriaId !== categoriaFiltro)
      return false;
    return busca.trim()
      ? `${m.nome} ${m.categoria?.nome ?? ''}`
          .toLowerCase()
          .includes(busca.trim().toLowerCase())
      : true;
  });

  if (viewAtiva === 'analises') {
    return (
      <div className="space-y-6">
        <MateriaisAnalyticsDashboard materiais={materiais} lookups={lookups} />
      </div>
    );
  }

  if (viewAtiva === 'novo') {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editando ? `Editar ${editando.nome}` : 'Novo Material'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre ou edite um material/equipamento e seu estoque mínimo.
          </p>
        </header>

        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <MaterialForm
          editando={!!editando}
          totalConferido={editando?.totalConferido ?? 0}
          saving={saving}
          form={form}
          setForm={setForm}
          onSubmit={handleSubmit}
          onCancel={cancelarEdicao}
          unidadesMedida={lookups?.unidadesMedida ?? []}
          revendedores={lookups?.revendedores ?? []}
          categorias={lookups?.categorias ?? []}
          fabricantes={lookups?.fabricantes ?? []}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Materiais</h1>
        <p className="text-sm text-muted-foreground">
          Cadastro e gestão de estoque de materiais operacionais.
        </p>
      </header>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput
          placeholder="Buscar material por nome..."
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
        ).map((m) => {
          const baixo = abaixoDoMinimo(m);
          return (
            <Card key={m.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{m.nome}</CardTitle>
                    <BadgeStatus status={m.status} />
                  </div>
                </div>
                <CardDescription>
                  {m.unidade?.nome || '—'}
                  {m.quantidadeMinima !== null &&
                    ` · Estoque Mínimo: ${m.quantidadeMinima}`}
                  <span
                    className={
                      baixo ? 'font-semibold text-destructive' : undefined
                    }
                  >
                    {` · Estoque Atual: ${estoqueAtualDe(m)}`}
                  </span>
                  {m.custoUnitario !== null &&
                    ` · custo ${formatarValor(toNum(m.custoUnitario))}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {baixo
                      ? 'Estoque abaixo do mínimo recomendado. Programe a reposição.'
                      : `Cadastrado em ${formatarData(m.createdAt)}`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => comecarEdicao(m)}
                    >
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={toggling === m.id}
                      onClick={() => handleToggleStatus(m)}
                    >
                      {toggling === m.id
                        ? 'Salvando...'
                        : m.status === 'ATIVO'
                          ? 'Desativar'
                          : 'Ativar'}
                    </Button>
                    {confirmandoExclusao === m.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={excluindo === m.id}
                          onClick={() => handleExcluir(m.id)}
                        >
                          {excluindo === m.id ? 'Excluindo...' : 'Confirmar'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={excluindo === m.id}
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
                        onClick={() => setConfirmandoExclusao(m.id)}
                      >
                        Excluir
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {!error && filtrados.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum material encontrado.
          </p>
        )}
      </div>
    </div>
  );
}
