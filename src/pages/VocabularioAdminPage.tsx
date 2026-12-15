import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { EtapasDeObrasAnalyticsDashboard } from '../components/analytics/EtapasDeObrasAnalyticsDashboard';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { ConfirmDialog } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  atualizarEtapa,
  atualizarSubServico,
  atualizarTermo,
  criarEtapa,
  criarSubServico,
  criarTermo,
  listarEtapasTodas,
  listarSubServicosTodas,
  listarTermos,
  removerEtapa,
  removerSubServico,
  removerTermo,
  type DimensaoVocabulario,
  type Etapa,
  type SubServico,
  type Termo,
} from '../lib/api';
import { cn } from '../lib/utils';
import { selectClasses } from '../components/ui/form-classes';

type ViewAtiva = 'analises' | 'etapas' | 'termos' | 'sub-servicos';

type Formulario = 'etapa' | 'termo' | 'sub';

interface ConfirmacaoEnvio {
  formulario: Formulario;
  titulo: string;
  descricao: string;
  confirmLabel: string;
}

interface Props {
  viewAtiva: ViewAtiva;
  onNavegar: (view: ViewAtiva) => void;
}

const DIMENSOES: { dim: DimensaoVocabulario; rotulo: string }[] = [
  { dim: 'verbos', rotulo: 'Verbos' },
  { dim: 'objetos', rotulo: 'Objetos' },
  { dim: 'locais', rotulo: 'Locais' },
  { dim: 'caracteristicas', rotulo: 'Características' },
];

// Ordem alfabética equivalente à do banco (utf8mb4_unicode_ci): ignora
// caixa e acentos — assim o item inserido aparece na mesma posição em que
// apareceria após um recarregamento da lista.
function compararNome(a: string, b: string): number {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
}

function inserirTermoOrdenado(lista: Termo[], novo: Termo): Termo[] {
  return [...lista, novo].sort((a, b) => compararNome(a.nome, b.nome));
}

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

function Avisos({
  error,
  feedback,
}: {
  error: string | null;
  feedback: string | null;
}) {
  return (
    <>
      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {feedback && (
        <p
          role="status"
          className="rounded-md bg-primary/10 px-3 py-2 text-sm text-primary"
        >
          {feedback}
        </p>
      )}
    </>
  );
}

export default function VocabularioAdminPage({
  viewAtiva = 'etapas',
  onNavegar,
}: Props) {
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [subServicos, setSubServicos] = useState<SubServico[]>([]);
  const [termosPorDim, setTermosPorDim] = useState<
    Record<DimensaoVocabulario, Termo[]>
  >({
    verbos: [],
    objetos: [],
    locais: [],
    caracteristicas: [],
  });
  const [error, setError] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  // Etapas form
  const [etapaForm, setEtapaForm] = useState<{ nome: string; ordem: string }>({
    nome: '',
    ordem: '',
  });
  const [editandoEtapa, setEditandoEtapa] = useState<Etapa | null>(null);
  const [savingEtapa, setSavingEtapa] = useState(false);
  const [confirmandoEtapa, setConfirmandoEtapa] = useState<number | null>(
    null,
  );

  // Termo form
  const [dimAtiva, setDimAtiva] = useState<DimensaoVocabulario>('verbos');
  const [termoNome, setTermoNome] = useState('');
  const [savingTermo, setSavingTermo] = useState(false);
  const [editandoTermo, setEditandoTermo] = useState<Termo | null>(null);
  const [confirmandoTermo, setConfirmandoTermo] = useState<number | null>(null);

  // Sub-serviço form
  const [subForm, setSubForm] = useState<{ etapaId: string; nome: string }>({
    etapaId: '',
    nome: '',
  });
  const [editandoSub, setEditandoSub] = useState<SubServico | null>(null);
  const [savingSub, setSavingSub] = useState(false);
  const [confirmandoSub, setConfirmandoSub] = useState<number | null>(null);

  // Confirmação de envio dos forms e feedback de sucesso
  const [confirmacao, setConfirmacao] = useState<ConfirmacaoEnvio | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [filtroSubEtapa, setFiltroSubEtapa] = useState<string>('');

  const carregar = useCallback(async () => {
    setError(null);
    setCarregando(true);
    try {
      const [etapasRes, subsRes, ...termosRes] = await Promise.all([
        listarEtapasTodas(),
        listarSubServicosTodas(),
        ...DIMENSOES.map((d) => listarTermos(d.dim)),
      ]);
      setEtapas(etapasRes);
      setSubServicos(subsRes);
      setTermosPorDim({
        verbos: termosRes[0],
        objetos: termosRes[1],
        locais: termosRes[2],
        caracteristicas: termosRes[3],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao carregar vocabulário',
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);

  // ── Etapas ────────────────────────────────────────────────────────────────

  function editarEtapa(e: Etapa) {
    setEditandoEtapa(e);
    setEtapaForm({ nome: e.nome, ordem: String(e.ordem) });
    setError(null);
  }

  function cancelarEtapa() {
    setEditandoEtapa(null);
    setEtapaForm({ nome: '', ordem: '' });
  }

  function submitEtapa(ev: FormEvent) {
    ev.preventDefault();
    const editando = editandoEtapa;
    const nome = etapaForm.nome.trim();
    const ordem = Number(etapaForm.ordem) || 1;
    setConfirmacao({
      formulario: 'etapa',
      titulo: editando ? 'Confirmar edição de etapa' : 'Confirmar nova etapa',
      descricao: editando
        ? `As alterações da etapa "${nome}" serão salvas.`
        : `A etapa "${nome}" será criada na posição ${ordem}.`,
      confirmLabel: editando ? 'Salvar alterações' : 'Criar etapa',
    });
  }

  async function salvarEtapa() {
    const editando = editandoEtapa;
    setSavingEtapa(true);
    setError(null);
    try {
      const dados = {
        nome: etapaForm.nome.trim(),
        ordem: Number(etapaForm.ordem) || 1,
      };
      if (editando) {
        const atualizada = await atualizarEtapa(editando.id, dados);
        setEtapas((prev) =>
          prev.map((x) => (x.id === atualizada.id ? atualizada : x)),
        );
      } else {
        const criada = await criarEtapa(dados);
        setEtapas((prev) => [...prev, criada].sort((a, b) => a.ordem - b.ordem));
      }
      cancelarEtapa();
      setConfirmacao(null);
      setFeedback(
        editando
          ? `Etapa "${dados.nome}" atualizada com sucesso`
          : `Etapa "${dados.nome}" criada com sucesso`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar etapa');
      setConfirmacao(null);
    } finally {
      setSavingEtapa(false);
    }
  }

  async function toggleEtapa(e: Etapa) {
    setError(null);
    try {
      const atualizada = await atualizarEtapa(e.id, { ativo: !e.ativo });
      setEtapas((prev) =>
        prev.map((x) => (x.id === atualizada.id ? atualizada : x)),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao atualizar etapa',
      );
    }
  }

  async function excluirEtapa(id: number) {
    setError(null);
    try {
      await removerEtapa(id);
      setEtapas((prev) => prev.filter((x) => x.id !== id));
      setConfirmandoEtapa(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao excluir etapa');
    }
  }

  // ── Termos ────────────────────────────────────────────────────────────────

  function submitTermo(ev: FormEvent) {
    ev.preventDefault();
    const nome = termoNome.trim();
    if (!nome) return;
    const editando = editandoTermo;
    const rotulo =
      DIMENSOES.find((d) => d.dim === dimAtiva)?.rotulo.toLowerCase() ?? '';
    setConfirmacao({
      formulario: 'termo',
      titulo: editando ? 'Confirmar edição de termo' : 'Confirmar novo termo',
      descricao: editando
        ? `O termo "${editando.nome}" será renomeado para "${nome}" em ${rotulo}.`
        : `O termo "${nome}" será adicionado a ${rotulo}.`,
      confirmLabel: editando ? 'Salvar alterações' : 'Criar termo',
    });
  }

  async function salvarTermo() {
    const nome = termoNome.trim();
    const editando = editandoTermo;
    setSavingTermo(true);
    setError(null);
    try {
      if (editando) {
        const atualizado = await atualizarTermo(dimAtiva, editando.id, {
          nome,
        });
        setTermosPorDim((prev) => ({
          ...prev,
          [dimAtiva]: inserirTermoOrdenado(
            prev[dimAtiva].filter((t) => t.id !== atualizado.id),
            atualizado,
          ),
        }));
        setEditandoTermo(null);
        setFeedback(`Termo "${nome}" atualizado com sucesso`);
      } else {
        const criado = await criarTermo(dimAtiva, nome);
        setTermosPorDim((prev) => ({
          ...prev,
          [dimAtiva]: inserirTermoOrdenado(prev[dimAtiva], criado),
        }));
        setFeedback(`Termo "${nome}" criado com sucesso`);
      }
      setTermoNome('');
      setConfirmacao(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editando
            ? 'Falha ao atualizar termo'
            : 'Falha ao criar termo',
      );
      setConfirmacao(null);
    } finally {
      setSavingTermo(false);
    }
  }

  async function excluirTermo(t: Termo) {
    setError(null);
    try {
      await removerTermo(dimAtiva, t.id);
      setTermosPorDim((prev) => ({
        ...prev,
        [dimAtiva]: prev[dimAtiva].filter((x) => x.id !== t.id),
      }));
      if (editandoTermo?.id === t.id) {
        setEditandoTermo(null);
        setTermoNome('');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao excluir termo',
      );
    } finally {
      setConfirmandoTermo(null);
    }
  }

  // ── Sub-serviços ──────────────────────────────────────────────────────────

  function editarSub(s: SubServico) {
    setEditandoSub(s);
    setSubForm({ etapaId: String(s.etapaId), nome: s.nome });
    setError(null);
  }

  function cancelarSub() {
    setEditandoSub(null);
    setSubForm({ etapaId: '', nome: '' });
  }

  function submitSub(ev: FormEvent) {
    ev.preventDefault();
    const editando = editandoSub;
    if (!editando && !subForm.etapaId) {
      setError('Selecione uma etapa para o sub-serviço.');
      return;
    }
    const nome = subForm.nome.trim() || (editando ? editando.nome : '');
    if (!nome) return;
    setConfirmacao({
      formulario: 'sub',
      titulo: editando
        ? 'Confirmar edição de sub-serviço'
        : 'Confirmar novo sub-serviço',
      descricao: editando
        ? `As alterações do sub-serviço "${nome}" serão salvas.`
        : `O sub-serviço "${nome}" será criado na etapa "${nomeEtapa(Number(subForm.etapaId))}".`,
      confirmLabel: editando ? 'Salvar alterações' : 'Criar sub-serviço',
    });
  }

  async function salvarSub() {
    const editando = editandoSub;
    setSavingSub(true);
    setError(null);
    try {
      if (editando) {
        const dados: {
          etapaId?: number;
          nome?: string;
        } = {};
        if (subForm.etapaId) dados.etapaId = Number(subForm.etapaId);
        if (subForm.nome.trim()) dados.nome = subForm.nome.trim();
        const atualizado = await atualizarSubServico(editando.id, dados);
        setSubServicos((prev) =>
          prev.map((x) => (x.id === atualizado.id ? atualizado : x)),
        );
        setFeedback(
          `Sub-serviço "${dados.nome ?? editando.nome}" atualizado com sucesso`,
        );
      } else {
        const nome = subForm.nome.trim();
        const criado = await criarSubServico(Number(subForm.etapaId), nome);
        setSubServicos((prev) => [...prev, criado]);
        setFeedback(`Sub-serviço "${nome}" criado com sucesso`);
      }
      cancelarSub();
      setConfirmacao(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao salvar sub-serviço',
      );
      setConfirmacao(null);
    } finally {
      setSavingSub(false);
    }
  }

  async function toggleSub(s: SubServico) {
    setError(null);
    try {
      const atualizado = await atualizarSubServico(s.id, { ativo: !s.ativo });
      setSubServicos((prev) =>
        prev.map((x) => (x.id === atualizado.id ? atualizado : x)),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Falha ao atualizar sub-serviço',
      );
    }
  }

  async function excluirSub(id: number) {
    setError(null);
    try {
      await removerSubServico(id);
      setSubServicos((prev) => prev.filter((x) => x.id !== id));
      setConfirmandoSub(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Falha ao excluir sub-serviço',
      );
    }
  }

  // ── Confirmação de envio ──────────────────────────────────────────────────

  async function executarConfirmacao() {
    if (!confirmacao || savingEtapa || savingTermo || savingSub) return;
    switch (confirmacao.formulario) {
      case 'etapa':
        await salvarEtapa();
        break;
      case 'termo':
        await salvarTermo();
        break;
      case 'sub':
        await salvarSub();
        break;
    }
  }

  // ── Derivados ─────────────────────────────────────────────────────────────

  const etapasAtivas = etapas.filter((e) => e.ativo);
  const subsFiltrados = subServicos.filter(
    (s) => !filtroSubEtapa || s.etapaId === Number(filtroSubEtapa),
  );

  const termosVisiveis = termosPorDim[dimAtiva] ?? [];

  function nomeEtapa(id: number): string {
    return etapas.find((e) => e.id === id)?.nome ?? `#${id}`;
  }

  const salvandoQualquer = savingEtapa || savingTermo || savingSub;

  const dialogoConfirmacao = (
    <ConfirmDialog
      open={confirmacao !== null}
      onClose={() => {
        if (!salvandoQualquer) setConfirmacao(null);
      }}
      onConfirm={() => void executarConfirmacao()}
      title={confirmacao?.titulo ?? 'Confirmar operação'}
      description={confirmacao?.descricao}
      confirmLabel={confirmacao?.confirmLabel ?? 'Confirmar'}
      cancelLabel="Voltar"
      loading={salvandoQualquer}
    />
  );

  // ── Views ─────────────────────────────────────────────────────────────────

  if (carregando) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        Carregando...
      </div>
    );
  }

  if (viewAtiva === 'analises') {
    return (
      <div className="space-y-6">
        <Avisos error={error} feedback={feedback} />
        <EtapasDeObrasAnalyticsDashboard
          etapas={etapas}
          subServicos={subServicos}
          termosPorDim={termosPorDim}
        />
        <div>
          <Button type="button" variant="outline" onClick={() => onNavegar('etapas')}>
            ← Ir para etapas
          </Button>
        </div>
      </div>
    );
  }

  if (viewAtiva === 'etapas') {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Etapas</h1>
          <p className="text-sm text-muted-foreground">
            Sequência de etapas da obra. Não exclua etapas usadas no wizard —
            desative-as.
          </p>
        </header>
        <Avisos error={error} feedback={feedback} />
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {editandoEtapa ? `Editar etapa: ${editandoEtapa.nome}` : 'Nova etapa'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitEtapa} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="etapa-nome">Nome</Label>
                <Input
                  id="etapa-nome"
                  required
                  maxLength={120}
                  placeholder="Ex.: Telhado"
                  value={etapaForm.nome}
                  onChange={(e) =>
                    setEtapaForm((f) => ({ ...f, nome: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="etapa-ordem">Ordem</Label>
                <Input
                  id="etapa-ordem"
                  type="number"
                  min={1}
                  required
                  value={etapaForm.ordem}
                  onChange={(e) =>
                    setEtapaForm((f) => ({ ...f, ordem: e.target.value }))
                  }
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={savingEtapa}>
                  {savingEtapa
                    ? 'Salvando...'
                    : editandoEtapa
                      ? 'Salvar'
                      : 'Criar'}
                </Button>
                {editandoEtapa && (
                  <Button type="button" variant="outline" onClick={cancelarEtapa}>
                    Cancelar
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {etapas.map((e) => (
            <Card key={e.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium">
                      {e.ordem}
                    </span>
                    <CardTitle className="text-base">{e.nome}</CardTitle>
                  </div>
                  <BadgeAtivo ativo={e.ativo} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleEtapa(e)}
                  >
                    {e.ativo ? 'Desativar' : 'Ativar'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => editarEtapa(e)}
                  >
                    Editar
                  </Button>
                  {confirmandoEtapa === e.id ? (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => excluirEtapa(e.id)}
                      >
                        Confirmar exclusão
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmandoEtapa(null)}
                      >
                        Cancelar
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmandoEtapa(e.id)}
                    >
                      Excluir
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {!error && etapas.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma etapa cadastrada.
            </p>
          )}
        </div>
        {dialogoConfirmacao}
      </div>
    );
  }

  if (viewAtiva === 'termos') {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Termos</h1>
          <p className="text-sm text-muted-foreground">
            Termos por dimensão: verbos, objetos, locais e características
          </p>
        </header>
        <Avisos error={error} feedback={feedback} />

        <div className="flex flex-wrap gap-2">
          {DIMENSOES.map((d) => (
            <Button
              key={d.dim}
              type="button"
              variant={dimAtiva === d.dim ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setDimAtiva(d.dim);
                setEditandoTermo(null);
                setTermoNome('');
                setError(null);
              }}
            >
              {d.rotulo} ({termosPorDim[d.dim]?.length ?? 0})
            </Button>
          ))}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {editandoTermo
                ? `Editar termo: ${editandoTermo.nome}`
                : `Novo termo em ${DIMENSOES.find((d) => d.dim === dimAtiva)?.rotulo.toLowerCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitTermo} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="termo-nome">Nome (máx. 60)</Label>
                <Input
                  id="termo-nome"
                  required
                  maxLength={60}
                  value={termoNome}
                  onChange={(e) => setTermoNome(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={savingTermo}>
                  {savingTermo
                    ? 'Salvando...'
                    : editandoTermo
                      ? 'Salvar'
                      : 'Criar'}
                </Button>
                {editandoTermo && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditandoTermo(null);
                      setTermoNome('');
                    }}
                  >
                    Cancelar
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-2">
          {termosVisiveis.map((t) => (
            <Card key={t.id}>
              <CardContent className="flex items-center justify-between gap-2 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{t.nome}</span>
                  <BadgeAtivo ativo={t.ativo} />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditandoTermo(t);
                      setTermoNome(t.nome);
                      setError(null);
                    }}
                  >
                    Editar
                  </Button>
                  {confirmandoTermo === t.id ? (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => excluirTermo(t)}
                      >
                        Confirmar exclusão
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmandoTermo(null)}
                      >
                        Cancelar
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmandoTermo(t.id)}
                    >
                      Excluir
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {!error && termosVisiveis.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum termo nesta dimensão.
            </p>
          )}
        </div>
        {dialogoConfirmacao}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Sub-serviços</h1>
        <p className="text-sm text-muted-foreground">
          Sub-serviços por etapa, usados na cascata do orçamento
          </p>
        </header>
        <Avisos error={error} feedback={feedback} />

        <div className="flex flex-wrap gap-2">
          <select
            value={filtroSubEtapa}
            onChange={(e) => setFiltroSubEtapa(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Todas as etapas</option>
            {etapas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {editandoSub
                ? `Editar sub-serviço: ${editandoSub.nome}`
                : 'Novo sub-serviço'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitSub} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="sub-etapa">Etapa *</Label>
                <select
                  id="sub-etapa"
                  required={!editandoSub}
                  value={subForm.etapaId}
                  onChange={(e) =>
                    setSubForm((f) => ({ ...f, etapaId: e.target.value }))
                  }
                  className={selectClasses}
                >
                  <option value="">Selecione a etapa…</option>
                  {etapasAtivas.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sub-nome">Nome (máx. 120) *</Label>
                <Input
                  id="sub-nome"
                  required
                  maxLength={120}
                  placeholder="Ex.: Reparo de infiltração"
                  value={subForm.nome}
                  onChange={(e) =>
                    setSubForm((f) => ({ ...f, nome: e.target.value }))
                  }
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={savingSub}>
                  {savingSub
                    ? 'Salvando...'
                    : editandoSub
                      ? 'Salvar'
                      : 'Criar'}
                </Button>
                {editandoSub && (
                  <Button type="button" variant="outline" onClick={cancelarSub}>
                    Cancelar
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {subsFiltrados.map((s) => (
            <Card key={s.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{s.nome}</CardTitle>
                    <CardDescription>{nomeEtapa(s.etapaId)}</CardDescription>
                  </div>
                  <BadgeAtivo ativo={s.ativo} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleSub(s)}
                  >
                    {s.ativo ? 'Desativar' : 'Ativar'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => editarSub(s)}
                  >
                    Editar
                  </Button>
                  {confirmandoSub === s.id ? (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => excluirSub(s.id)}
                      >
                        Confirmar exclusão
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmandoSub(null)}
                      >
                        Cancelar
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmandoSub(s.id)}
                    >
                      Excluir
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {!error && subsFiltrados.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum sub-serviço encontrado.
            </p>
          )}
        </div>
        {dialogoConfirmacao}
      </div>
    );
}
