import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { AbastecimentosAnalyticsDashboard } from '../components/analytics/AbastecimentosAnalyticsDashboard';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import { InputMoeda } from '../components/ui/input-moeda';
import { Label } from '../components/ui/label';
import {
  atualizarAbastecimento,
  buscarVeiculoLookups,
  criarAbastecimento,
  type AbastecimentoInput,
  type AbastecimentoItem,
  excluirAbastecimento,
  listarAbastecimentos,
  listarVeiculos,
  type VeiculoItem,
} from '../lib/api';
import { dataLocalHoje, formatarData, formatarValor, toLocalDate } from '../lib/datetime';
import { formatarKm, parseKm } from '../lib/km';
import { selectClasses } from '../components/ui/form-classes';

function formVazio(): AbastecimentoInput {
  return {
    veiculoId: 0,
    data: dataLocalHoje(),
    litros: 0,
    valorTotal: 0,
    odometro: undefined,
    motoristaId: 0,
    numeroCupon: '',
    numeroSerie: '',
  };
}

export default function AbastecimentosPage({
  viewAtiva: propViewAtiva,
  onNavegar: propOnNavegar,
}: {
  viewAtiva?: 'analises' | 'lista' | 'novo';
  onNavegar?: (view: 'analises' | 'lista' | 'novo') => void;
} = {}) {
  const { user } = useAuth();
  const podeGerenciar = user?.permissoes.includes('gerenciar_frota') ?? false;
  const [internalView, setInternalView] = useState<'analises' | 'lista' | 'novo'>('lista');
  const viewAtiva = propViewAtiva ?? internalView;
  const setViewAtiva = propOnNavegar ?? setInternalView;

  const [mostrarForm, setMostrarForm] = useState(false);
  const [veiculos, setVeiculos] = useState<VeiculoItem[]>([]);
  const [motoristas, setMotoristas] = useState<{ id: number; nome: string }[]>([]);
  const [abastecimentos, setAbastecimentos] = useState<AbastecimentoItem[]>([]);
  const [veiculoFiltro, setVeiculoFiltro] = useState<number | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<AbastecimentoItem | null>(null);
  const [form, setForm] = useState<AbastecimentoInput>(formVazio);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<number | null>(null);
  const [excluindo, setExcluindo] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    setError(null);
    try {
      const [veics, abasts, lookups] = await Promise.all([
        listarVeiculos(),
        listarAbastecimentos(),
        buscarVeiculoLookups(),
      ]);
      setVeiculos(veics.filter((v) => v.ativo));
      setMotoristas(lookups.motoristas);
      setAbastecimentos(abasts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar abastecimentos');
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    if (viewAtiva === 'novo') {
      setMostrarForm(true);
    } else {
      setMostrarForm(false);
    }
  }, [viewAtiva]);

  function comecarEdicao(a: AbastecimentoItem) {
    setEditando(a);
    setForm({
      veiculoId: a.veiculoId,
      data: toLocalDate(a.data),
      litros: a.litros,
      valorTotal: a.valorTotal,
      odometro: a.odometro,
      motoristaId: a.motoristaId || 0,
      numeroCupon: a.numeroCupon ?? '',
      numeroSerie: a.numeroSerie ?? '',
    });
    setError(null);
    setMostrarForm(true);
  }

  function cancelarEdicao() {
    setEditando(null);
    setForm(formVazio());
    setError(null);
    setMostrarForm(false);
    if (viewAtiva === 'novo') setViewAtiva('lista');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: AbastecimentoInput = {
        veiculoId: form.veiculoId || 0,
        data: form.data,
        litros: form.litros,
        valorTotal: form.valorTotal,
        odometro: form.odometro,
        motoristaId: form.motoristaId || 0,
        numeroCupon: form.numeroCupon?.trim() || null,
        numeroSerie: form.numeroSerie?.trim() || null,
      };
      if (editando) {
        const atualizado = await atualizarAbastecimento(editando.id, payload);
        setAbastecimentos((prev) => prev.map((x) => (x.id === atualizado.id ? atualizado : x)));
        cancelarEdicao();
      } else {
        const criado = await criarAbastecimento(payload);
        setAbastecimentos((prev) => [criado, ...prev]);
        cancelarEdicao();
      }
      const veics = await listarVeiculos();
      setVeiculos(veics.filter((v) => v.ativo));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar abastecimento');
    } finally {
      setSaving(false);
    }
  }

  async function handleExcluir(id: number) {
    setExcluindo(id);
    setError(null);
    try {
      await excluirAbastecimento(id);
      setAbastecimentos((prev) => prev.filter((x) => x.id !== id));
      setConfirmandoExclusao(null);
      const veics = await listarVeiculos();
      setVeiculos(veics.filter((v) => v.ativo));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao excluir abastecimento');
    } finally {
      setExcluindo(null);
    }
  }

  const precoLitroCalculado =
    form.litros > 0 && form.valorTotal > 0 ? form.valorTotal / form.litros : null;

  const formulario = (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{editando ? 'Editar abastecimento' : 'Novo abastecimento'}</CardTitle>
        <CardDescription>
          Preço por litro e km/litro são calculados automaticamente.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="veiculoId">Veículo</Label>
              <select
                id="veiculoId"
                required
                value={form.veiculoId || ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  const v = veiculos.find((x) => x.id === id);
                  setForm({ ...form, veiculoId: id, odometro: v?.odometroAtual || undefined });
                }}
                className={selectClasses}
              >
                <option value="" disabled>Selecione o veículo...</option>
                {veiculos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nome} — {v.placa}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="data">Data</Label>
              <Input
                id="data"
                type="date"
                required
                value={form.data ?? ''}
                onChange={(e) => setForm({ ...form, data: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="motoristaId">Motorista</Label>
              <select
                id="motoristaId"
                required
                value={form.motoristaId || ''}
                onChange={(e) => setForm({ ...form, motoristaId: Number(e.target.value) })}
                className={selectClasses}
              >
                <option value="" disabled>Selecione o motorista...</option>
                {motoristas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="odometro">Odômetro (km) — opcional</Label>
              <Input
                id="odometro"
                inputMode="numeric"
                readOnly
                placeholder="Usa odômetro atual se vazio"
                value={formatarKm(form.odometro)}
                onChange={(e) => setForm({ ...form, odometro: parseKm(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="litros">Litros</Label>
              <Input
                id="litros"
                type="number"
                min={0.01}
                step="0.01"
                required
                value={form.litros || ''}
                onChange={(e) => setForm({ ...form, litros: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="valorTotal">Valor total (R$)</Label>
              <InputMoeda
                id="valorTotal"
                required
                value={form.valorTotal || undefined}
                onChange={(v) => setForm({ ...form, valorTotal: v ?? 0 })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="numeroCupon">Nr Cupom</Label>
              <Input
                id="numeroCupon"
                maxLength={60}
                placeholder="Opcional"
                value={form.numeroCupon ?? ''}
                onChange={(e) => setForm({ ...form, numeroCupon: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="numeroSerie">Nr Série</Label>
              <Input
                id="numeroSerie"
                maxLength={120}
                placeholder="Opcional"
                value={form.numeroSerie ?? ''}
                onChange={(e) => setForm({ ...form, numeroSerie: e.target.value })}
              />
            </div>
          </div>
          {precoLitroCalculado !== null && (
            <p className="text-sm text-muted-foreground">
              Preço por litro calculado: <span className="font-medium">{formatarValor(precoLitroCalculado)}</span>
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
            {editando && (
              <Button type="button" variant="outline" onClick={cancelarEdicao}>Cancelar</Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Abastecimentos</h1>
        <p className="text-sm text-muted-foreground">Registro e análise de abastecimentos da frota.</p>
      </header>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      {viewAtiva === 'analises' && (
        <AbastecimentosAnalyticsDashboard
          abastecimentos={abastecimentos}
          veiculos={veiculos}
        />
      )}

      {viewAtiva !== 'analises' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end justify-between">
            <div className="space-y-1.5 flex-1 max-w-sm">
              <Label htmlFor="veiculoFiltro">Filtrar por veículo</Label>
              <select
                id="veiculoFiltro"
                value={veiculoFiltro}
                onChange={(e) => setVeiculoFiltro(e.target.value ? Number(e.target.value) : '')}
                className={selectClasses}
              >
                <option value="">Todos os veículos</option>
                {veiculos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nome} — {v.placa}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {podeGerenciar && (mostrarForm || editando) && formulario}

          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Histórico de Abastecimentos</h2>
            {(() => {
              const filtrados = veiculoFiltro === ''
                ? abastecimentos
                : abastecimentos.filter((a) => a.veiculoId === veiculoFiltro);
              if (filtrados.length === 0) {
                return (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum abastecimento registrado.
                  </p>
                );
              }
              return (
                <div className="space-y-2">
                  {filtrados.map((a) => (
                    <Card key={a.id}>
                      <CardHeader className="pb-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CardTitle className="text-base">
                            {a.veiculo ? `${a.veiculo.nome} — ${a.veiculo.placa}` : `Veículo #${a.veiculoId}`}
                          </CardTitle>
                          <span className="text-xs text-muted-foreground">{formatarData(a.data)}</span>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="text-sm text-muted-foreground">
                          <span>{Number(a.litros).toFixed(2)} L · {formatarValor(a.valorTotal)}</span>
                          <span> · R$/L: {formatarValor(a.precoLitro)}</span>
                          {a.kmDesdeUltimo != null && (
                            <span> · {a.kmDesdeUltimo.toLocaleString('pt-BR')} km desde último</span>
                          )}
                          {a.kmPorLitro != null && (
                            <span> · {Number(a.kmPorLitro).toFixed(2)} km/L</span>
                          )}
                          <span> · Odômetro: {formatarKm(a.odometro)} km</span>
                          {a.revendedor && <span> · {a.revendedor.nome}</span>}
                          {a.motorista && <span> · Motorista: {a.motorista.nome}</span>}
                          {a.numeroCupon && <span> · Cupom: {a.numeroCupon}</span>}
                          {a.numeroSerie && <span> · Série: {a.numeroSerie}</span>}
                          {a.registradoPor && (
                            <span className="text-xs"> · por {a.registradoPor.nome}</span>
                          )}
                        </div>
                        {podeGerenciar && <div className="flex flex-wrap items-center gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={() => comecarEdicao(a)}>Editar</Button>
                          {confirmandoExclusao === a.id ? (
                            <>
                              <Button type="button" variant="destructive" size="sm" disabled={excluindo === a.id} onClick={() => handleExcluir(a.id)}>
                                {excluindo === a.id ? 'Excluindo...' : 'Confirmar exclusão'}
                              </Button>
                              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmandoExclusao(null)}>Cancelar</Button>
                            </>
                          ) : (
                            <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmandoExclusao(a.id)}>Excluir</Button>
                          )}
                        </div>}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
