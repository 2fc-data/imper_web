import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { GanttCronograma } from "../components/obras/GanttCronograma";
import { PlanejamentoObra } from "../components/obras/PlanejamentoObra";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Button } from "../components/ui/button";
import { ConfirmDialog, Dialog } from "../components/ui/dialog";
import { InputMoeda } from "../components/ui/input-moeda";
import { Lightbox, type ImagemLightbox } from "../components/ui/lightbox";
import { api, rotuloAreaUnidade, urlDaApi, type AreaUnidade } from "../lib/api";
import { listarExecucoes, type ExecucaoAtividadeItem } from "../lib/api";
import {
  obterPlanejamentoObra,
  type DadosPlanejamentoObra,
} from "../lib/api/planejamento";
import {
  obterOrcamentoAdminDetalhe,
  type OrcamentoAdminDetalhe,
} from "../lib/api/orcamentos-admin";
import { brl, formatarData } from "../lib/format";
import { atividadesDePlanejamento } from "../lib/gantt";
import { custosPorAtividade } from "../lib/curva-s";
import { CurvaSFinanceira } from "../components/obras/CurvaSFinanceira";

// ── Types ──────────────────────────────────────────────────────────────────
interface ObraMaterial {
  id: string;
  material: { nome: string };
  quantidade: number;
  custoUnitario: number;
}
interface ObraAtividade {
  id: string;
  descricao: string;
  ordem: number;
  quantidade: number | null;
  areaM2: number | null;
  areaUnidade?: AreaUnidade | null;
  moValorTotal: number;
  materiaisValor: number;
  linhaValorTotal: number;
  cancelada: boolean;
  materiais: ObraMaterial[];
  execucoes?: Array<{ id: string; status: string }>;
}
interface ObraEtapa {
  id: number;
  nome: string;
  ordem: number;
  inativo: boolean;
  atividades: ObraAtividade[];
}
interface Aditivo {
  id: number;
  descricao: string;
  valor: number;
  status: "PENDENTE" | "APROVADO" | "RECUSADO";
  createdAt: string;
}
interface Obra {
  id: number;
  codigo: string;
  status: string;
  urgencia: string;
  valorContratado: number;
  createdAt: string;
  user?: { id: number; nome: string; email: string };
  aprovadoPor?: { nome: string };
  orcamento?: {
    id: number;
    codigo: string;
    valorTotal: number;
    atividades: AtividadeComparavel[];
  };
  imagens?: Array<{ id: number; url: string; ordem: number }>;
  etapas: ObraEtapa[];
  aditivos: Aditivo[];
}
interface AtividadeComparavel {
  linhaValorTotal: number | string;
  etapaId?: number;
  obraEtapaId?: number;
  cancelada?: boolean;
}
interface Comparacao {
  obraId: number;
  codigo: string;
  valorContratado: number;
  baseline: AtividadeComparavel[];
  mestre: AtividadeComparavel[];
  aditivos: Aditivo[];
}

// ── Formatters ─────────────────────────────────────────────────────────────
const STATUS_OBRA_LABEL: Record<string, string> = {
  EM_PREPARACAO: "Em Preparação",
  EM_EXECUCAO: "Em Execução",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

// ── Sub-components ─────────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <span className="text-lg font-bold text-foreground font-mono">
        {value}
      </span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

function AbaBtn({
  ativa,
  onClick,
  children,
}: {
  ativa: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
        ativa
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

// ── Aba Escopo ─────────────────────────────────────────────────────────────
function AbaEscopo({ etapas }: { etapas: ObraEtapa[] }) {
  if (!etapas?.length)
    return (
      <p className="py-12 text-center text-muted-foreground">
        Nenhuma etapa cadastrada na obra.
      </p>
    );

  return (
    <div className="space-y-4">
      {etapas.map((etapa) => (
        <Card key={etapa.id} className={etapa.inativo ? "opacity-60" : ""}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                <span className="text-muted-foreground mr-2 text-sm">
                  #{etapa.ordem}
                </span>
                {etapa.nome}
              </CardTitle>
              {etapa.inativo && <StatusBadge status="INATIVO" size="sm" />}
            </div>
          </CardHeader>
          <CardContent>
            {etapa.atividades?.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                Sem atividades nesta etapa.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {etapa.atividades.map((ativ) => (
                  <div
                    key={ativ.id}
                    className={`py-3 flex items-start justify-between gap-4 text-sm ${ativ.cancelada ? "opacity-40 line-through" : ""}`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {ativ.descricao}
                      </p>
                      <div className="flex gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                        {ativ.quantidade != null && (
                          <span>Qtd: {ativ.quantidade}</span>
                        )}
                        {ativ.areaM2 != null && (
                          <span>
                            Área: {ativ.areaM2}{" "}
                            {rotuloAreaUnidade(ativ.areaUnidade)}
                          </span>
                        )}
                        {ativ.materiais?.length > 0 && (
                          <span>📦 {ativ.materiais.length} material(is)</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold">
                        {brl(ativ.linhaValorTotal)}
                      </p>
                      {ativ.materiaisValor > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Mat: {brl(ativ.materiaisValor)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ── Aba Cronograma ────────────────────────────────────────────────────────
function AbaCronograma({
  obraId,
  custos,
}: {
  obraId: number;
  /** Mapa `atividadeId → valor (R$)` do payload da obra (curva S). */
  custos: Record<string, number>;
}) {
  const [dados, setDados] = useState<DadosPlanejamentoObra | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await obterPlanejamentoObra(obraId);
      setDados(res);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar cronograma");
    } finally {
      setCarregando(false);
    }
  }, [obraId]);

  // Busca uma única vez, na primeira abertura da aba (dados do Planejamento
  // já carregados não são requisitados de novo).
  const buscouRef = useRef(false);
  useEffect(() => {
    if (buscouRef.current) return;
    buscouRef.current = true;
    void carregar();
  }, [carregar]);

  if (carregando && !dados)
    return (
      <div
        className="space-y-3 pt-4"
        aria-busy="true"
        aria-label="Carregando cronograma"
      >
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
        <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      </div>
    );

  if (erro)
    return (
      <Card className="mt-4">
        <CardContent className="py-8 text-center">
          <p className="text-sm text-destructive">{erro}</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void carregar()}
          >
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );

  const atividades = dados ? atividadesDePlanejamento(dados.obra.etapas) : [];

  return (
    <div className="space-y-4 pt-4">
      <GanttCronograma
        atividades={atividades}
        vazio={
          <div className="space-y-1">
            <p>Nenhuma atividade com dados de cronograma ainda.</p>
            <p className="text-xs text-muted-foreground">
              Defina as datas na aba &quot;Planejamento da Execução&quot; para
              que elas apareçam aqui.
            </p>
          </div>
        }
      />

      {atividades.length > 0 && (
        <CurvaSFinanceira atividades={atividades} custos={custos} />
      )}
    </div>
  );
}

// ── Aba Execução ──────────────────────────────────────────────────────────
const STATUS_EXECUCAO_LABEL: Record<string, string> = {
  PENDENTE: "Pendente",
  EM_ANDAMENTO: "Em Andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

function AbaExecucao({ obraId }: { obraId: number }) {
  const [execucoes, setExecucoes] = useState<ExecucaoAtividadeItem[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    listarExecucoes(obraId)
      .then((lista) => {
        if (ativo) setExecucoes(lista);
      })
      .catch(() => {
        if (ativo) setExecucoes([]);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [obraId]);

  if (carregando)
    return (
      <p className="py-12 text-center text-muted-foreground">
        Carregando execução…
      </p>
    );

  if (!execucoes.length)
    return (
      <p className="py-12 text-center text-muted-foreground">
        Nenhuma execução planificada.
      </p>
    );

  const porEtapa = new Map<
    number,
    { nome: string; execucoes: ExecucaoAtividadeItem[] }
  >();
  for (const ex of execucoes) {
    const etapa = ex.atividade?.obraEtapa;
    if (!etapa) continue;
    const grupo = porEtapa.get(etapa.id) ?? { nome: etapa.nome, execucoes: [] };
    grupo.execucoes.push(ex);
    porEtapa.set(etapa.id, grupo);
  }

  return (
    <div className="space-y-4">
      {[...porEtapa.entries()]
        .sort(([a], [b]) => a - b)
        .map(([etapaId, grupo]) => (
          <Card key={etapaId}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{grupo.nome}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border/60">
                {grupo.execucoes.map((ex) => (
                  <div
                    key={ex.id}
                    className="py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="flex-1 min-w-0 truncate">
                      {ex.atividade?.descricao ??
                        `Atividade #${ex.atividadeId}`}
                    </span>
                    <StatusBadge
                      status={ex.status}
                      labelOverride={
                        STATUS_EXECUCAO_LABEL[ex.status] ?? ex.status
                      }
                      size="sm"
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
    </div>
  );
}

// ── Variation Bar ──────────────────────────────────────────────────────────
function VariationBar({
  baseline,
  current,
}: {
  baseline: number;
  current: number;
}) {
  if (baseline <= 0 && current <= 0) return null;
  const ratio = baseline > 0 ? current / baseline : 2;
  const pct = Math.min(ratio * 100, 100);
  const color =
    ratio <= 1
      ? "bg-success/70"
      : ratio <= 1.2
        ? "bg-warning/70"
        : "bg-destructive/70";

  return (
    <div className="w-full bg-muted/20 rounded-full h-1.5 mt-1.5 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${color}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// ── Aba Aditivos ───────────────────────────────────────────────────────────
function AbaAditivos({
  obra,
  comparacao,
  onNovoAditivo,
  onAprovar,
  onRecusar,
}: {
  obra: Obra;
  comparacao: Comparacao | null;
  onNovoAditivo: () => void;
  onAprovar: (id: number) => void;
  onRecusar: (id: number) => void;
}) {
  const usandoFallback = !comparacao;

  // ── Derive metrics from comparacao endpoint or fallback to local obra ──
  const baselineAtivs: AtividadeComparavel[] =
    comparacao?.baseline ?? obra.orcamento?.atividades ?? [];
  const mestreAtivs: AtividadeComparavel[] =
    comparacao?.mestre ?? obra.etapas.flatMap((e) => e.atividades);
  const aditivosAprovados = obra.aditivos.filter(
    (a) => a.status === "APROVADO",
  );
  const totalAditivos = aditivosAprovados.reduce(
    (s, a) => s + Number(a.valor),
    0,
  );

  // Valor Total
  const baselineTotal = comparacao
    ? baselineAtivs.reduce((s, a) => s + Number(a.linhaValorTotal ?? 0), 0)
    : Number(obra.orcamento?.valorTotal ?? 0);
  const mestreTotal = mestreAtivs.reduce(
    (s, a) => s + Number(a.linhaValorTotal ?? 0),
    0,
  );
  const valorContratado = Number(
    comparacao?.valorContratado ?? obra.valorContratado,
  );

  // Nº Etapas
  const baselineEtapas = new Set(baselineAtivs.map((a) => a.etapaId)).size;
  const mestreEtapas = comparacao
    ? new Set(mestreAtivs.map((a) => a.obraEtapaId)).size
    : obra.etapas.filter((e) => !e.inativo).length;

  // Nº Atividades
  const baselineAtivCount = baselineAtivs.length;
  const mestreAtivAtivas = mestreAtivs.filter((a) => !a.cancelada).length;
  const mestreAtivCanceladas = mestreAtivs.length - mestreAtivAtivas;

  // Variation helpers
  const fmtDelta = (base: number, curr: number) => {
    if (base === 0) return "—";
    const d = ((curr - base) / base) * 100;
    return d === 0 ? "0%" : `${d > 0 ? "+" : ""}${d.toFixed(1)}%`;
  };
  const clrDelta = (base: number, curr: number) => {
    if (base === 0) return "text-muted-foreground";
    const r = curr / base;
    return r <= 1
      ? "text-success"
      : r <= 1.2
        ? "text-warning"
        : "text-destructive";
  };

  return (
    <div className="space-y-5">
      {/* Fallback warning */}
      {usandoFallback && (
        <div className="rounded-xl border border-warning/30 bg-warning/5 px-4 py-2.5 flex items-center gap-2 text-xs text-warning">
          <span>⚠</span>
          <span>
            Dados de comparação indisponíveis — usando valores locais. Alguns
            dados podem estar incompletos.
          </span>
        </div>
      )}

      {/* Quick-glance stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">
              Baseline (Orçamento)
            </span>
            <p className="text-xl font-bold font-mono mt-1">
              {brl(baselineTotal)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {baselineAtivCount} atividade{baselineAtivCount !== 1 ? "s" : ""}{" "}
              · {baselineEtapas} etapa{baselineEtapas !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">
              Mestre (Obra Atual)
            </span>
            <p className="text-xl font-bold font-mono mt-1">
              {brl(mestreTotal)}
            </p>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-xs text-muted-foreground">
                {mestreAtivAtivas} ativa{mestreAtivAtivas !== 1 ? "s" : ""} ·{" "}
                {mestreEtapas} etapa{mestreEtapas !== 1 ? "s" : ""}
              </span>
              {mestreAtivCanceladas > 0 && (
                <span className="text-xs text-destructive/70">
                  {mestreAtivCanceladas} canc.
                </span>
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">
              Aditivos Aprovados
            </span>
            <p
              className={`text-xl font-bold font-mono mt-1 ${totalAditivos > 0 ? "text-warning" : ""}`}
            >
              {totalAditivos > 0 ? `+ ${brl(totalAditivos)}` : brl(0)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {aditivosAprovados.length} de {obra.aditivos.length} aprovado
              {aditivosAprovados.length !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabela comparação detalhada */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            Comparação: Baseline × Mestre × Aditivos
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 text-muted-foreground text-xs uppercase tracking-wider">
                <th className="text-left pb-2 font-medium">Métrica</th>
                <th className="text-right pb-2 font-medium">Baseline (Orç.)</th>
                <th className="text-right pb-2 font-medium">Mestre (Obra)</th>
                <th className="text-right pb-2 font-medium">
                  Δ Aditivos Aprov.
                </th>
                <th className="text-right pb-2 font-medium w-20">Variação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {/* Valor Total */}
              <tr>
                <td className="py-3 text-foreground font-medium">
                  <div>Valor Total</div>
                  <VariationBar
                    baseline={baselineTotal}
                    current={mestreTotal}
                  />
                </td>
                <td className="py-3 text-right font-mono">
                  {brl(baselineTotal)}
                </td>
                <td className="py-3 text-right font-mono font-semibold">
                  {brl(mestreTotal)}
                </td>
                <td
                  className={`py-3 text-right font-mono ${totalAditivos > 0 ? "text-warning" : "text-muted-foreground"}`}
                >
                  {totalAditivos > 0 ? `+ ${brl(totalAditivos)}` : "—"}
                </td>
                <td
                  className={`py-3 text-right font-mono text-xs font-semibold ${clrDelta(baselineTotal, valorContratado)}`}
                >
                  {fmtDelta(baselineTotal, valorContratado)}
                </td>
              </tr>
              {/* Nº Etapas */}
              <tr>
                <td className="py-3 text-foreground font-medium">
                  <div>Nº Etapas</div>
                  <VariationBar
                    baseline={baselineEtapas}
                    current={mestreEtapas}
                  />
                </td>
                <td className="py-3 text-right font-mono">{baselineEtapas}</td>
                <td className="py-3 text-right font-mono font-semibold">
                  {mestreEtapas}
                </td>
                <td className="py-3 text-right font-mono text-muted-foreground">
                  —
                </td>
                <td
                  className={`py-3 text-right font-mono text-xs font-semibold ${clrDelta(baselineEtapas, mestreEtapas)}`}
                >
                  {fmtDelta(baselineEtapas, mestreEtapas)}
                </td>
              </tr>
              {/* Nº Atividades */}
              <tr>
                <td className="py-3 text-foreground font-medium">
                  <div>Nº Atividades</div>
                  <VariationBar
                    baseline={baselineAtivCount}
                    current={mestreAtivAtivas}
                  />
                </td>
                <td className="py-3 text-right font-mono">
                  {baselineAtivCount}
                </td>
                <td className="py-3 text-right font-mono font-semibold">
                  {mestreAtivAtivas}
                  {mestreAtivCanceladas > 0 && (
                    <span className="text-xs text-destructive/60 ml-1">
                      ({mestreAtivCanceladas} canc.)
                    </span>
                  )}
                </td>
                <td className="py-3 text-right font-mono text-muted-foreground">
                  —
                </td>
                <td
                  className={`py-3 text-right font-mono text-xs font-semibold ${clrDelta(baselineAtivCount, mestreAtivAtivas)}`}
                >
                  {fmtDelta(baselineAtivCount, mestreAtivAtivas)}
                </td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Histórico de Aditivos */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Histórico de Aditivos</CardTitle>
            {obra.status !== "CONCLUIDA" && obra.status !== "CANCELADA" && (
              <Button size="sm" variant="outline" onClick={onNovoAditivo}>
                + Novo Aditivo
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!obra.aditivos?.length ? (
            <p className="py-6 text-center text-muted-foreground text-sm">
              Nenhum aditivo registrado.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {obra.aditivos.map((aditivo) => (
                <div
                  key={aditivo.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">
                      {aditivo.descricao}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {brl(aditivo.valor)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={aditivo.status} size="sm" />
                    {aditivo.status === "PENDENTE" && (
                      <>
                        <Button
                          size="sm"
                          className="h-7 px-2 text-xs bg-success/10 text-success hover:bg-success/20 border border-success/30"
                          variant="ghost"
                          onClick={() => onAprovar(aditivo.id)}
                        >
                          Aprovar
                        </Button>
                        <Button
                          size="sm"
                          className="h-7 px-2 text-xs bg-destructive/10 text-destructive hover:bg-destructive/20 border border-destructive/30"
                          variant="ghost"
                          onClick={() => onRecusar(aditivo.id)}
                        >
                          Recusar
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Modal Criar Aditivo ────────────────────────────────────────────────────
function ModalCriarAditivo({
  obra,
  onClose,
  onSuccess,
}: {
  obra: Obra;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<number | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    try {
      setSubmitting(true);
      setErro(null);
      await api.post(`/obras/${obra.id}/aditivos`, {
        descricao,
        valor: valor ?? 0,
        itens: [{ acrescimo: "novaEtapa", nome: descricao }],
      });
      onSuccess();
      onClose();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao criar aditivo");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Novo Aditivo"
      description="Registra uma alteração contratual formal"
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="form-aditivo"
            disabled={submitting || !descricao || !valor}
          >
            {submitting ? "Registrando..." : "Registrar Aditivo"}
          </Button>
        </>
      }
    >
      <form
        id="form-aditivo"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor="aditivo-descricao"
            className="block text-sm font-medium mb-1.5"
          >
            Descrição *
          </label>
          <input
            id="aditivo-descricao"
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Inclusão de calha galvanizada"
            className="w-full border border-border/60 rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div>
          <label
            htmlFor="aditivo-valor"
            className="block text-sm font-medium mb-1.5"
          >
            Valor Total (R$) *
          </label>
          <InputMoeda
            id="aditivo-valor"
            value={valor}
            onChange={(v) => setValor(v)}
            required
          />
        </div>
        {erro && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {erro}
          </div>
        )}
      </form>
    </Dialog>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export function ObraDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [obra, setObra] = useState<Obra | null>(null);
  const [comparacao, setComparacao] = useState<Comparacao | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<
    | "escopo"
    | "execucao"
    | "aditivos"
    | "planejamento"
    | "cronograma"
    | "orcamento"
  >(searchParams.get("aba") === "planejamento" ? "planejamento" : "escopo");
  const [modalAditivo, setModalAditivo] = useState(false);
  const [concluindo, setConcluindo] = useState(false);
  // Confirmação destrutiva (substitui window.confirm nativo) + erro visível
  // no lugar dos window.alert.
  const [confirmacao, setConfirmacao] = useState<{
    mensagem: string;
    executar: () => Promise<void>;
  } | null>(null);
  const [confirmacaoCarregando, setConfirmacaoCarregando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  // Índice da foto ampliada no visualizador (null = fechado)
  const [fotoAberta, setFotoAberta] = useState<number | null>(null);

  // Orçamento completo (admin)
  const [orcamentoDetalhe, setOrcamentoDetalhe] =
    useState<OrcamentoAdminDetalhe | null>(null);
  const [orcamentoLoading, setOrcamentoLoading] = useState(false);
  const [orcamentoErro, setOrcamentoErro] = useState<string | null>(null);

  const canEdit = user?.permissoes.includes("editar_obra") ?? false;
  const canAprovarAditivo =
    user?.permissoes.includes("aprovar_aditivo") ?? false;

  const carregar = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [obraRes, compRes] = await Promise.all([
        api.get<{ obra: Obra }>(`/obras/${id}`),
        api.get<Comparacao>(`/obras/${id}/comparacao`).catch(() => null),
      ]);
      setObra(obraRes.obra);
      setComparacao(compRes);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar obra");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Fetch orçamento completo when tab is selected
  useEffect(() => {
    if (aba !== "orcamento" || !obra?.orcamento?.id) return;
    let active = true;
    setOrcamentoLoading(true);
    setOrcamentoErro(null);
    obterOrcamentoAdminDetalhe(obra.orcamento.id)
      .then((d) => {
        if (active) setOrcamentoDetalhe(d);
      })
      .catch((e) => {
        if (active)
          setOrcamentoErro(
            e instanceof Error ? e.message : "Erro ao carregar orçamento",
          );
      })
      .finally(() => {
        if (active) setOrcamentoLoading(false);
      });
    return () => {
      active = false;
    };
  }, [aba, obra?.orcamento?.id]);

  function handleConcluir() {
    if (!obra) return;
    setErroAcao(null);
    setConfirmacao({
      mensagem: `Confirmar conclusão formal da ${obra.codigo}? Esta ação não pode ser desfeita.`,
      executar: async () => {
        setConcluindo(true);
        try {
          await api.post(`/obras/${id}/concluir`);
          await carregar();
        } finally {
          setConcluindo(false);
        }
      },
    });
  }

  function handleAprovarAditivo(aditivoId: number) {
    setErroAcao(null);
    setConfirmacao({
      mensagem: "Aprovar este aditivo? O valor contratado será incrementado.",
      executar: async () => {
        await api.post(`/obras/aditivos/${aditivoId}/aprovar`);
        await carregar();
      },
    });
  }

  function handleRecusarAditivo(aditivoId: number) {
    setErroAcao(null);
    setConfirmacao({
      mensagem: "Recusar este aditivo?",
      executar: async () => {
        await api.post(`/obras/aditivos/${aditivoId}/recusar`);
        await carregar();
      },
    });
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Carregando obra…</p>
        </div>
      </div>
    );
  }

  if (erro || !obra) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <p className="text-destructive text-sm">
          {erro ?? "Obra não encontrada"}
        </p>
        <Link to="/obras" className="text-primary text-sm hover:underline">
          ← Voltar para obras
        </Link>
      </div>
    );
  }

  const todasAtividades =
    obra.etapas
      ?.filter((e) => !e.inativo)
      .flatMap((e) => e.atividades)
      .filter((a) => !a.cancelada) ?? [];

  const totalAtividadesValidas = todasAtividades.length;
  const atividadesConcluidasCount = todasAtividades.filter((ativ) => {
    const execs = ativ.execucoes ?? [];
    return execs.length > 0 && execs.every((ex) => ex.status === "CONCLUIDA");
  }).length;

  const todasAtividadesConcluidas =
    totalAtividadesValidas > 0 &&
    atividadesConcluidasCount === totalAtividadesValidas;

  const podeConcluir =
    obra.status !== "CONCLUIDA" &&
    obra.status !== "CANCELADA" &&
    canEdit &&
    todasAtividadesConcluidas;

  const totalEtapas = obra.etapas?.length ?? 0;
  const totalAtividades = obra.etapas?.flatMap((e) => e.atividades).length ?? 0;
  const totalAditivos = obra.aditivos?.length ?? 0;

  // Custo por atividade (payload da obra) — alimenta a curva S financeira
  // da aba Cronograma; join por id com as datas do planejamento.
  const custosAtividades = custosPorAtividade(
    obra.etapas?.filter((e) => !e.inativo) ?? [],
  );

  // Fotos de referência: usa as cópias da obra; recorre ao orçamento quando a
  // obra ainda não tem imagens próprias (obras antigas/pré-aprovação).
  const fotosObra =
    (obra.imagens?.length ?? 0) > 0
      ? (obra.imagens ?? [])
      : (orcamentoDetalhe?.imagens ?? []);
  const fotosOrdenadas = [...fotosObra].sort((a, b) => a.ordem - b.ordem);
  const fotosLightbox: ImagemLightbox[] = fotosOrdenadas.map((f) => ({
    url: urlDaApi(f.url),
    alt: "Foto de referência da obra",
  }));

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 pb-8">
      {erroAcao && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {erroAcao}
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link to="/obras" className="hover:text-foreground transition-colors">
            Obras
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium">{obra.codigo}</span>
        </div>

        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              {/* Identidade */}
              <div className="space-y-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-bold font-serif tracking-tight">
                    {obra.codigo}
                  </h1>
                  <StatusBadge
                    status={obra.status}
                    labelOverride={
                      STATUS_OBRA_LABEL[obra.status] ?? obra.status
                    }
                  />
                  {obra.urgencia !== "NORMAL" && (
                    <StatusBadge
                      status={
                        obra.urgencia === "URGENTISSIMO"
                          ? "EM_ANDAMENTO"
                          : "PENDENTE"
                      }
                      labelOverride={
                        obra.urgencia === "URGENTISSIMO"
                          ? "🔴 Urgentíssimo"
                          : "🟡 Urgente"
                      }
                      size="sm"
                    />
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  Cliente:{" "}
                  <span className="font-medium text-foreground">
                    {obra.user?.nome ?? "—"}
                  </span>
                  {obra.orcamento && (
                    <>
                      {" "}
                      · Orçamento:{" "}
                      <span className="font-medium font-mono">
                        {obra.orcamento.codigo}
                      </span>
                    </>
                  )}
                </p>
              </div>

              {/* Ações */}
              <div className="flex items-center gap-2 flex-wrap">
                {podeConcluir && (
                  <Button
                    onClick={handleConcluir}
                    disabled={concluindo}
                    className="bg-success text-success-foreground hover:bg-success/90 gap-1.5"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-4 w-4"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {concluindo ? "Concluindo…" : "Concluir Obra"}
                  </Button>
                )}
              </div>
            </div>

            {/* Stats */}
            <div className="mt-5 pt-5 border-t border-border/60 grid grid-cols-2 sm:grid-cols-4 gap-5">
              <StatCard
                label="Valor Contratado"
                value={brl(obra.valorContratado)}
                sub={`Orç: ${brl(obra.orcamento?.valorTotal ?? 0)}`}
              />
              <StatCard
                label="Etapas"
                value={String(totalEtapas)}
                sub={`${totalAtividades} atividades`}
              />
              <StatCard
                label="Execuções"
                value={String(totalAtividades)}
                sub={`${atividadesConcluidasCount}/${totalAtividadesValidas} concluídas`}
              />
              <StatCard
                label="Aditivos"
                value={String(totalAditivos)}
                sub={`${obra.aditivos.filter((a) => a.status === "APROVADO").length} aprovados`}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fotos de referência (cópias da obra, vindas do orçamento) */}
      {fotosObra.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-muted-foreground">
              Fotos de Referência ({fotosObra.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {fotosOrdenadas.map((imagem, idx) => (
              <button
                key={imagem.id}
                type="button"
                onClick={() => setFotoAberta(idx)}
                title="Ampliar foto"
                aria-label={`Ampliar foto ${idx + 1} de ${fotosOrdenadas.length}`}
                className="block h-20 w-20 cursor-zoom-in overflow-hidden rounded-md border border-border bg-muted transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                <img
                  src={urlDaApi(imagem.url)}
                  alt={`Foto de referência da obra ${idx + 1}`}
                  className="h-full w-full object-cover transition-transform duration-200 hover:scale-105"
                  loading="lazy"
                />
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Visualizador de fotos em tamanho ampliado */}
      <Lightbox
        imagens={fotosLightbox}
        indice={fotoAberta}
        onFechar={() => setFotoAberta(null)}
        onNavegar={setFotoAberta}
        titulo="Fotos de referência"
      />

      {/* Alerta conclusão disponível */}
      {podeConcluir && (
        <div className="rounded-xl border border-success/40 bg-success/5 px-4 py-3 flex items-center gap-3 text-sm">
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-5 w-5 text-success shrink-0"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-muted-foreground">
            Você pode encerrar formalmente esta obra.
          </span>
        </div>
      )}

      {/* Abas */}
      <div className="flex gap-6 border-b border-border/60">
        {obra.orcamento && (
          <AbaBtn
            ativa={aba === "orcamento"}
            onClick={() => setAba("orcamento")}
          >
            💰 Orçamento
          </AbaBtn>
        )}
        <AbaBtn
          ativa={aba === "planejamento"}
          onClick={() => setAba("planejamento")}
        >
          📅 Planejamento da Execução
        </AbaBtn>
        <AbaBtn
          ativa={aba === "cronograma"}
          onClick={() => setAba("cronograma")}
        >
          📊 Cronograma
        </AbaBtn>
        <AbaBtn ativa={aba === "escopo"} onClick={() => setAba("escopo")}>
          Escopo & Etapas{" "}
          {totalEtapas > 0 && (
            <span className="ml-1 text-xs text-muted-foreground">
              ({totalEtapas})
            </span>
          )}
        </AbaBtn>
        <AbaBtn ativa={aba === "execucao"} onClick={() => setAba("execucao")}>
          Execução{" "}
          {totalAtividades > 0 && (
            <span className="ml-1 text-xs text-muted-foreground">
              ({totalAtividades})
            </span>
          )}
        </AbaBtn>
        <AbaBtn ativa={aba === "aditivos"} onClick={() => setAba("aditivos")}>
          Aditivos & Comparação{" "}
          {totalAditivos > 0 && (
            <span className="ml-1 text-xs text-muted-foreground">
              ({totalAditivos})
            </span>
          )}
        </AbaBtn>
      </div>

      {/* Conteúdo das abas */}
      {aba === "orcamento" && obra.orcamento && (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Orçamento da Obra</h2>
              <p className="text-sm text-muted-foreground">
                {obra.orcamento.codigo || "#" + obra.orcamento.id}
              </p>
            </div>
            <span className="text-lg font-mono font-bold">
              {brl(obra.orcamento.valorTotal)}
            </span>
          </div>

          {orcamentoLoading && (
            <p className="text-sm text-muted-foreground">
              Carregando orçamento…
            </p>
          )}

          {orcamentoErro && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {orcamentoErro}
            </p>
          )}

          {!orcamentoLoading && !orcamentoErro && orcamentoDetalhe && (
            <>
              {/* Resumo */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-normal text-muted-foreground">
                    Resumo
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>
                    <span className="text-muted-foreground">Valor total: </span>
                    <span className="font-semibold">
                      {brl(orcamentoDetalhe.valorTotal)}
                    </span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Validade: </span>
                    {formatarData(orcamentoDetalhe.validade)}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Urgência: </span>
                    {orcamentoDetalhe.urgencia ?? "—"}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Criado em: </span>
                    {new Date(orcamentoDetalhe.createdAt).toLocaleString(
                      "pt-BR",
                    )}
                  </p>
                  {orcamentoDetalhe.observacoes && (
                    <p>
                      <span className="text-muted-foreground">
                        Observações:{" "}
                      </span>
                      <span className="whitespace-pre-wrap">
                        {orcamentoDetalhe.observacoes}
                      </span>
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Ficha */}
              {orcamentoDetalhe.ficha && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-normal text-muted-foreground">
                      Ficha Técnica
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1.5 text-sm">
                    {orcamentoDetalhe.ficha.areaPisoM2 != null && (
                      <p>
                        <span className="text-muted-foreground">
                          Área piso:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.areaPisoM2} m²
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.areaParedeM2 != null && (
                      <p>
                        <span className="text-muted-foreground">
                          Área parede:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.areaParedeM2} m²
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.areaTetoM2 != null && (
                      <p>
                        <span className="text-muted-foreground">
                          Área teto:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.areaTetoM2} m²
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.perimetroM != null && (
                      <p>
                        <span className="text-muted-foreground">
                          Perímetro:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.perimetroM} m
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.acabamentoPiso && (
                      <p>
                        <span className="text-muted-foreground">
                          Acabamento piso:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.acabamentoPiso}
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.acabamentoParede && (
                      <p>
                        <span className="text-muted-foreground">
                          Acabamento parede:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.acabamentoParede}
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.tipoForro && (
                      <p>
                        <span className="text-muted-foreground">
                          Tipo forro:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.tipoForro}
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.tipoEsquadria && (
                      <p>
                        <span className="text-muted-foreground">
                          Tipo esquadria:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.tipoEsquadria}
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.padraoAcabamento && (
                      <p>
                        <span className="text-muted-foreground">
                          Padrão acabamento:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.padraoAcabamento}
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.caixasLuz != null && (
                      <p>
                        <span className="text-muted-foreground">
                          Caixas luz:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.caixasLuz}
                      </p>
                    )}
                    {orcamentoDetalhe.ficha.cuidados &&
                      orcamentoDetalhe.ficha.cuidados.length > 0 && (
                        <p>
                          <span className="text-muted-foreground">
                            Cuidados:{" "}
                          </span>
                          {orcamentoDetalhe.ficha.cuidados.join(", ")}
                        </p>
                      )}
                    {(orcamentoDetalhe.ficha.risco1 ||
                      orcamentoDetalhe.ficha.acao1) && (
                      <p className="border-t pt-1.5 mt-1.5">
                        <span className="text-muted-foreground">
                          Risco/Ação:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.risco1} →{" "}
                        {orcamentoDetalhe.ficha.acao1}
                      </p>
                    )}
                    {(orcamentoDetalhe.ficha.risco2 ||
                      orcamentoDetalhe.ficha.acao2) && (
                      <p>
                        <span className="text-muted-foreground">
                          Risco/Ação:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.risco2} →{" "}
                        {orcamentoDetalhe.ficha.acao2}
                      </p>
                    )}
                    {(orcamentoDetalhe.ficha.risco3 ||
                      orcamentoDetalhe.ficha.acao3) && (
                      <p>
                        <span className="text-muted-foreground">
                          Risco/Ação:{" "}
                        </span>
                        {orcamentoDetalhe.ficha.risco3} →{" "}
                        {orcamentoDetalhe.ficha.acao3}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Atividades */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Atividades ({orcamentoDetalhe.atividades.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="py-0">
                  {orcamentoDetalhe.atividades.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">
                      Nenhuma atividade.
                    </p>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {[...orcamentoDetalhe.atividades]
                        .sort((a, b) => a.ordem - b.ordem)
                        .map((ativ) => (
                          <div key={ativ.id} className="py-3 text-sm">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                {ativ.titulo ? (
                                  <div className="text-xs font-bold uppercase tracking-wide text-foreground mb-0.5">
                                    {ativ.titulo}
                                  </div>
                                ) : null}
                                <p className="font-medium text-foreground">
                                  {ativ.descricao}
                                </p>
                              </div>
                              <div className="text-right shrink-0 font-mono text-sm font-semibold">
                                {brl(
                                  Number(ativ.moValorHora || 0) *
                                    Number(ativ.moPessoas || 0) *
                                    Number(ativ.moHoras || 0) +
                                    (ativ.materiais?.reduce(
                                      (s, m) =>
                                        s +
                                        (Number(m.quantidade) || 0) *
                                          (Number(m.custoUnitario) || 0),
                                      0,
                                    ) ?? 0) +
                                    (ativ.epis?.reduce(
                                      (s, e) =>
                                        s +
                                        (Number(e.quantidade) || 0) *
                                          (Number(e.custoUnitario) || 0),
                                      0,
                                    ) ?? 0),
                                )}
                              </div>
                            </div>

                            {ativ.materiais?.length > 0 && (
                              <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                                {ativ.materiais.map((mat) => (
                                  <li key={mat.materialId}>
                                    • {mat.material?.nome ?? "Material"} —{" "}
                                    {Number(mat.quantidade)} un. ×{" "}
                                    {brl(Number(mat.custoUnitario) || 0)} ={" "}
                                    {brl(
                                      (Number(mat.quantidade) || 0) *
                                        (Number(mat.custoUnitario) || 0),
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}

                            {ativ.epis && ativ.epis.length > 0 && (
                              <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                                {ativ.epis.map((epi) => (
                                  <li key={epi.epiId}>
                                    • {epi.epi?.nome ?? "EPI"} —{" "}
                                    {Number(epi.quantidade)} un. ×{" "}
                                    {brl(Number(epi.custoUnitario) || 0)}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Despesas adicionais */}
              {orcamentoDetalhe.despesas &&
                orcamentoDetalhe.despesas.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">
                        Despesas Adicionais ({orcamentoDetalhe.despesas.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="py-0">
                      <div className="divide-y divide-border/60">
                        {[...orcamentoDetalhe.despesas]
                          .sort((a, b) => a.ordem - b.ordem)
                          .map((d) => (
                            <div
                              key={d.id}
                              className="py-2.5 text-sm flex items-start justify-between gap-4"
                            >
                              <div className="flex-1 min-w-0">
                                <span className="text-xs text-muted-foreground">
                                  {d.categoria}
                                </span>
                                <p className="font-medium text-foreground">
                                  {d.descricao}
                                </p>
                                <span className="text-xs text-muted-foreground">
                                  {Number(d.quantidade)} ×{" "}
                                  {brl(Number(d.valorUnitario) || 0)}
                                </span>
                              </div>
                              <div className="text-right shrink-0 font-mono text-sm font-semibold">
                                {brl(Number(d.valorTotal) || 0)}
                              </div>
                            </div>
                          ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
            </>
          )}
        </div>
      )}
      {aba === "planejamento" && (
        <PlanejamentoObra obraId={obra.id} onObraAtualizada={carregar} />
      )}
      {aba === "cronograma" && (
        <AbaCronograma obraId={obra.id} custos={custosAtividades} />
      )}
      {aba === "escopo" && <AbaEscopo etapas={obra.etapas} />}
      {aba === "execucao" && <AbaExecucao obraId={obra.id} />}
      {aba === "aditivos" && (
        <AbaAditivos
          obra={obra}
          comparacao={comparacao}
          onNovoAditivo={() => setModalAditivo(true)}
          onAprovar={
            canAprovarAditivo
              ? handleAprovarAditivo
              : () => setErroAcao("Sem permissão para aprovar aditivos.")
          }
          onRecusar={
            canAprovarAditivo
              ? handleRecusarAditivo
              : () => setErroAcao("Sem permissão para recusar aditivos.")
          }
        />
      )}

      {/* Modais */}
      {modalAditivo && (
        <ModalCriarAditivo
          obra={obra}
          onClose={() => setModalAditivo(false)}
          onSuccess={carregar}
        />
      )}

      <ConfirmDialog
        open={confirmacao !== null}
        onClose={() => {
          if (!confirmacaoCarregando) setConfirmacao(null);
        }}
        onConfirm={async () => {
          if (!confirmacao) return;
          setConfirmacaoCarregando(true);
          try {
            await confirmacao.executar();
            setConfirmacao(null);
          } catch (e) {
            setErroAcao(e instanceof Error ? e.message : "Erro na operação");
            setConfirmacao(null);
          } finally {
            setConfirmacaoCarregando(false);
          }
        }}
        title="Confirmar operação"
        description={confirmacao?.mensagem}
        confirmLabel="Confirmar"
        cancelLabel="Voltar"
        destructive
        loading={confirmacaoCarregando}
      />
    </div>
  );
}
