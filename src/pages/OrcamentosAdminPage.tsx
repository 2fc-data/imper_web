import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { SearchInput } from "../components/ui/search-input";
import { Button } from "../components/ui/button";
import { ConfirmDialog, Dialog } from "../components/ui/dialog";
import { useAuth } from "../auth/AuthContext";
import {
  aprovarOrcamentoAdmin,
  enviarOrcamentoAdmin,
  excluirOrcamentoAdmin,
  listarOrcamentosAdmin,
  rascunhoParaRetomar,
  recusarOrcamentoAdmin,
  type OrcamentoAdminItem,
  type PagamentoAprovacaoInput,
} from "../lib/api";
import {
  mensagemDeErro,
  NovoOrcamentoWizard,
  pendenciasDe409,
} from "../components/orcamentos/NovoOrcamentoWizard";
import { AprovarOrcamentoModal } from "../components/orcamentos/AprovarOrcamentoModal";
import { PendenciasAprovacaoModal } from "../components/orcamentos/PendenciasAprovacaoModal";
import { RecusaOrcamentoModal } from "../components/orcamentos/RecusaOrcamentoModal";
import { rotuloFormaPagamento } from "../components/orcamentos/pagamento-aprovacao";
import { dataBr } from "../components/orcamentos/tipos";
import {
  carregarRascunho,
  limparRascunho,
  rascunhoLocalMaisRecente,
  type RascunhoLocal,
} from "../components/orcamentos/rascunho";
import {
  calcularEvolucaoOrcamento,
  EvolucaoOrcamento,
} from "../components/orcamentos/EvolucaoOrcamento";

import { OrcamentosAnalyticsDashboard } from "../components/analytics/OrcamentosAnalyticsDashboard";

interface OrcamentosAnalisesProps {
  orcamentos: OrcamentoAdminItem[];
}

export function OrcamentosAnalises({ orcamentos }: OrcamentosAnalisesProps) {
  return <OrcamentosAnalyticsDashboard orcamentos={orcamentos} />;
}

interface OrcamentoListProps {
  orcamentos: OrcamentoAdminItem[];
  loading: boolean;
  busca: string;
  onBuscaChange: (v: string) => void;
  statusFiltro: string;
  onStatusFiltroChange: (v: string) => void;
  onEnviar: (id: number) => void;
  onEditar: (orcamento: OrcamentoAdminItem) => void;
  onAprovar: (orcamento: OrcamentoAdminItem) => void;
  onRecusar: (orcamento: OrcamentoAdminItem) => void;
  onExcluir: (orcamento: OrcamentoAdminItem) => void;
  onVisualizar: (orcamento: OrcamentoAdminItem) => void;
}

export function OrcamentoList({
  orcamentos,
  loading,
  busca,
  onBuscaChange,
  statusFiltro,
  onStatusFiltroChange,
  onEnviar,
  onEditar,
  onAprovar,
  onRecusar,
  onExcluir,
  onVisualizar,
}: OrcamentoListProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const podeAprovar = user?.permissoes.includes("aprovar_orcamento") ?? false;
  const podePlanejar = Boolean(
    user?.papeis?.some((p) => {
      const nome =
        typeof p === "string"
          ? p.toLowerCase()
          : (p as { nome?: string })?.nome?.toLowerCase();
      return (
        nome?.includes("admin") ||
        nome?.includes("supervisor") ||
        nome?.includes("obras")
      );
    }) ||
    user?.permissoes?.includes("editar_obra") ||
    user?.permissoes?.includes("ver_obras"),
  );

  const acaoClasses = (
    tom: "neutro" | "info" | "sucesso" | "perigo" | "destaque",
  ) =>
    tom === "destaque"
      ? "rounded-md border border-primary/50 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20 hover:border-primary transition-colors shadow-sm"
      : tom === "info"
        ? "rounded-md border border-info/30 bg-info/10 px-2.5 py-1 text-xs font-medium text-info hover:bg-info/20 transition-colors"
        : tom === "sucesso"
          ? "rounded-md border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success hover:bg-success/20 transition-colors"
          : tom === "perigo"
            ? "rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 transition-colors"
            : "rounded-md border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary transition-colors";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            Lista de Orçamentos
          </h2>
          <p className="text-sm text-muted-foreground">
            Gerencie os orçamentos da empresa e seus status.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput
          placeholder="Buscar por código ou atendimento..."
          value={busca}
          onChange={(e) => onBuscaChange(e.target.value)}
        />
        <select
          value={statusFiltro}
          onChange={(e) => onStatusFiltroChange(e.target.value)}
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">Todos os status</option>
          <option value="RASCUNHO">Rascunho</option>
          <option value="ENVIADO">Enviado</option>
          <option value="APROVADO">Aprovado</option>
          <option value="RECUSADO">Recusado</option>
          <option value="EXPIRADO">Expirado</option>
          <option value="CANCELADO">Cancelado</option>
        </select>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3">Atendimento</th>
              <th className="px-4 py-3">Valor Total</th>
              <th className="px-4 py-3">Atividades</th>
              <th className="px-4 py-3">Evolução</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Validade</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Carregando orçamentos...
                </td>
              </tr>
            ) : orcamentos.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Nenhum orçamento encontrado.
                </td>
              </tr>
            ) : (
              orcamentos.map((item) => {
                const editavel =
                  item.status === "RASCUNHO" || item.status === "ENVIADO";
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-primary/10 transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {item.codigo}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        {item.atendimento?.user?.nome ||
                          item.user?.nome ||
                          "N/A"}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      R${" "}
                      {Number(item.valorTotal).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {item._count?.atividades ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <EvolucaoOrcamento
                        evolucao={calcularEvolucaoOrcamento({
                          atividades: item._count?.atividades,
                          valorTotal: item.valorTotal,
                          ficha: item.ficha,
                          observacoes: item.observacoes,
                        })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        title={
                          item.status === "RECUSADO" && item.motivoRejeicao
                            ? item.motivoRejeicao
                            : undefined
                        }
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          item.status === "RASCUNHO"
                            ? "bg-muted text-muted-foreground"
                            : item.status === "ENVIADO"
                              ? "bg-info/15 text-info dark:bg-info/20 dark:text-info"
                              : item.status === "APROVADO"
                                ? "bg-success/15 text-success dark:bg-success/20 dark:text-success"
                                : item.status === "RECUSADO" ||
                                    item.status === "CANCELADO"
                                  ? "bg-destructive/15 text-destructive dark:bg-destructive/20 dark:text-destructive"
                                  : "bg-warning/15 text-warning dark:bg-warning/20 dark:text-warning"
                        }`}
                      >
                        {rotuloStatusOrcamento(item.status)}
                      </span>
                      {item.status === "RECUSADO" && item.motivoRejeicao ? (
                        <p
                          className="mt-1 max-w-[16rem] truncate text-xs text-muted-foreground"
                          title={item.motivoRejeicao}
                        >
                          {item.motivoRejeicao}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(item.validade).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {item.obra?.id ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/obras/${item.obra!.id}?aba=planejamento`,
                              )
                            }
                            className={acaoClasses("neutro")}
                            title="Visualizar planejamento da obra"
                          >
                            Visualizar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onVisualizar(item)}
                            className={acaoClasses("neutro")}
                          >
                            Visualizar
                          </button>
                        )}
                        {item.status === "APROVADO" &&
                        podePlanejar &&
                        item.obra?.id ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/obras/${item.obra!.id}?aba=planejamento`,
                              )
                            }
                            className={acaoClasses("destaque")}
                            title="Planejar execução das atividades da obra"
                          >
                            {item.obra.dataInicioPrevista
                              ? "Ver Planejamento"
                              : "Planejar Execução"}
                          </button>
                        ) : null}
                        {editavel ? (
                          <button
                            type="button"
                            onClick={() => onEditar(item)}
                            className={acaoClasses("neutro")}
                          >
                            Editar
                          </button>
                        ) : null}
                        {item.status === "RASCUNHO" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onEnviar(item.id)}
                              className={acaoClasses("info")}
                            >
                              Enviar
                            </button>
                            <button
                              type="button"
                              onClick={() => onExcluir(item)}
                              className={acaoClasses("perigo")}
                            >
                              Excluir
                            </button>
                          </>
                        ) : null}
                        {editavel && podeAprovar ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onAprovar(item)}
                              className={acaoClasses("sucesso")}
                            >
                              Aprovar
                            </button>
                            <button
                              type="button"
                              onClick={() => onRecusar(item)}
                              className={acaoClasses("perigo")}
                            >
                              Recusar
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const ROTULO_STATUS_ORCAMENTO: Record<string, string> = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
  EXPIRADO: "Expirado",
  CANCELADO: "Cancelado",
};

function rotuloStatusOrcamento(status: string): string {
  return ROTULO_STATUS_ORCAMENTO[status] ?? status;
}

interface OrcamentosAdminPageProps {
  initialView?: "analises" | "lista" | "novo";
  onNavegar?: (view: "analises" | "lista" | "novo") => void;
  atendimentoInicial?: number | null;
}

export function OrcamentosAdminPage({
  initialView = "lista",
  onNavegar,
  atendimentoInicial = null,
}: OrcamentosAdminPageProps) {
  const [orcamentos, setOrcamentos] = useState<OrcamentoAdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("");
  const [orcamentoSelecionado, setOrcamentoSelecionado] =
    useState<OrcamentoAdminItem | null>(null);
  const [orcamentoEdicao, setOrcamentoEdicao] =
    useState<OrcamentoAdminItem | null>(null);
  const [recusaAlvo, setRecusaAlvo] = useState<OrcamentoAdminItem | null>(null);
  const [aprovacaoAlvo, setAprovacaoAlvo] = useState<OrcamentoAdminItem | null>(
    null,
  );
  const [pendencias, setPendencias] = useState<string[] | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<OrcamentoAdminItem | null>(null);
  const [excluindoCarregando, setExcluindoCarregando] = useState(false);
  // Oferta de retomada de rascunho local (substitui o window.confirm nativo):
  // a decisão (retomar/descartar) fica pendente até o usuário responder.
  const [pendenciaRascunho, setPendenciaRascunho] = useState<{
    mensagem: string;
    confirmar: () => void;
    cancelar: () => void;
  } | null>(null);

  // Ao abrir o wizard via ?view=novo&atendimentoId=X, procura um rascunho
  // editável (RASCUNHO/ENVIADO) desse atendimento e retoma em vez de abrir
  // um orçamento em branco. Uma única tentativa por montagem.
  const [retomandoRascunho, setRetomandoRascunho] = useState(
    initialView === "novo" && atendimentoInicial != null,
  );
  const retomacaoFeita = useRef(false);
  // Rascunho local aceito na retomada (localStorage): snapshot mais novo que o
  // servidor, oferecido via confirm ao abrir o wizard.
  const [rascunhoLocal, setRascunhoLocal] = useState<RascunhoLocal | null>(
    null,
  );

  useEffect(() => {
    if (retomacaoFeita.current) return;
    retomacaoFeita.current = true;
    if (initialView !== "novo" || atendimentoInicial == null) {
      setRetomandoRascunho(false);
      return;
    }
    (async () => {
      try {
        const lista = await listarOrcamentosAdmin({
          atendimentoId: atendimentoInicial,
        });
        const existente = rascunhoParaRetomar(lista);

        // Rascunho local do "novo": só vale se bater o atendimento e for mais
        // recente que o rascunho do servidor (se houver). Confirmar antes de
        // sobrescrever o que já foi gravado.
        const local = carregarRascunho(window.localStorage, null);
        const localDoAtendimento =
          local && local.estado.atendimentoId === atendimentoInicial
            ? local
            : null;
        if (
          localDoAtendimento &&
          rascunhoLocalMaisRecente(localDoAtendimento, existente?.updatedAt)
        ) {
          const hora = new Date(localDoAtendimento.salvoEm).toLocaleString(
            "pt-BR",
            { dateStyle: "short", timeStyle: "short" },
          );
          setPendenciaRascunho({
            mensagem: `Encontramos um rascunho local não sincronizado (${hora}). Deseja retomá-lo?`,
            confirmar: () => setRascunhoLocal(localDoAtendimento),
            cancelar: () => limparRascunho(window.localStorage, null),
          });
        }

        if (existente) setOrcamentoEdicao(existente);
      } catch (err) {
        console.error("Erro ao buscar rascunho do atendimento:", err);
      } finally {
        setRetomandoRascunho(false);
      }
    })();
  }, [initialView, atendimentoInicial]);

  const mudarView = useCallback(
    (novaView: "analises" | "lista" | "novo") => {
      if (onNavegar) onNavegar(novaView);
    },
    [onNavegar],
  );

  // View "novo" sem atendimento (URL órfã — o botão de sidebar foi removido)
  // ou em edição não aplicável: volta para a lista em vez de abrir o wizard vazio.
  useEffect(() => {
    if (
      initialView === "novo" &&
      atendimentoInicial == null &&
      orcamentoEdicao == null
    ) {
      mudarView("lista");
    }
  }, [initialView, atendimentoInicial, orcamentoEdicao, mudarView]);

  const carregarOrcamentos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listarOrcamentosAdmin({
        status: statusFiltro || undefined,
        q: busca || undefined,
      });
      setOrcamentos(data);
    } catch (err) {
      console.error("Erro ao listar orçamentos:", err);
    } finally {
      setLoading(false);
    }
  }, [busca, statusFiltro]);

  useEffect(() => {
    carregarOrcamentos();
  }, [carregarOrcamentos]);

  const tratarErroAcao = (err: unknown, prefixo: string) => {
    const p = pendenciasDe409(err);
    if (p) {
      setPendencias(p);
      return;
    }
    setErroAcao(`${prefixo}: ${mensagemDeErro(err)}`);
  };

  const handleEnviar = async (id: number) => {
    try {
      await enviarOrcamentoAdmin(id);
      await carregarOrcamentos();
    } catch (err) {
      tratarErroAcao(err, "Falha ao enviar");
    }
  };

  const handleAprovar = async (pagamento?: PagamentoAprovacaoInput) => {
    if (!aprovacaoAlvo) return;
    const alvo = aprovacaoAlvo;
    setAprovacaoAlvo(null);
    try {
      await aprovarOrcamentoAdmin(alvo.id, pagamento);
      await carregarOrcamentos();
    } catch (err) {
      tratarErroAcao(err, "Falha ao aprovar");
    }
  };

  const handleRecusar = async (motivo: string) => {
    if (!recusaAlvo) return;
    const alvo = recusaAlvo;
    setRecusaAlvo(null);
    try {
      await recusarOrcamentoAdmin(alvo.id, motivo);
      await carregarOrcamentos();
    } catch (err) {
      tratarErroAcao(err, "Falha ao recusar");
    }
  };

  const handleExcluir = (orcamento: OrcamentoAdminItem) => {
    setExcluindo(orcamento);
  };

  const confirmarExclusao = async () => {
    if (!excluindo) return;
    const alvo = excluindo;
    setExcluindoCarregando(true);
    try {
      await excluirOrcamentoAdmin(alvo.id);
      setExcluindo(null);
      await carregarOrcamentos();
    } catch (err) {
      setExcluindo(null);
      tratarErroAcao(err, "Falha ao excluir");
    } finally {
      setExcluindoCarregando(false);
    }
  };

  const handleEditar = (orcamento: OrcamentoAdminItem) => {
    setErroAcao(null);
    setRascunhoLocal(null);
    // Rascunho local desta edição: se mais novo que o servidor, confirmar
    // a retomada; se mais antigo (ou recusado), descartar para não reoferecer.
    const local = carregarRascunho(window.localStorage, orcamento.id);
    const abrirWizard = () => {
      setOrcamentoEdicao(orcamento);
      mudarView("novo");
    };
    if (local && rascunhoLocalMaisRecente(local, orcamento.updatedAt)) {
      const hora = new Date(local.salvoEm).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      });
      setPendenciaRascunho({
        mensagem: `Encontramos um rascunho local não sincronizado (${hora}). Deseja retomá-lo?`,
        confirmar: () => {
          setRascunhoLocal(local);
          abrirWizard();
        },
        cancelar: () => {
          limparRascunho(window.localStorage, orcamento.id);
          abrirWizard();
        },
      });
      return;
    }
    if (local) {
      limparRascunho(window.localStorage, orcamento.id);
    }
    abrirWizard();
  };

  const fecharWizard = () => {
    setOrcamentoEdicao(null);
    setRascunhoLocal(null);
    setErroAcao(null);
    mudarView("lista");
  };

  return (
    <div className="p-6">
      {erroAcao ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {erroAcao}
        </div>
      ) : null}

      {initialView === "analises" && (
        <OrcamentosAnalises orcamentos={orcamentos} />
      )}
      {initialView === "lista" && (
        <OrcamentoList
          orcamentos={orcamentos}
          loading={loading}
          busca={busca}
          onBuscaChange={setBusca}
          statusFiltro={statusFiltro}
          onStatusFiltroChange={setStatusFiltro}
          onEnviar={handleEnviar}
          onEditar={handleEditar}
          onAprovar={(o) => setAprovacaoAlvo(o)}
          onRecusar={(o) => setRecusaAlvo(o)}
          onExcluir={handleExcluir}
          onVisualizar={(orcamento) => setOrcamentoSelecionado(orcamento)}
        />
      )}
      {initialView === "novo" && (
        <div className="w-full max-w-5xl space-y-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              {orcamentoEdicao
                ? `Editar Orçamento #${orcamentoEdicao.codigo}`
                : "Novo Orçamento"}
            </h2>
            <Link
              to="/agendamentos"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              ← Voltar para agendamentos
            </Link>
            <p className="text-sm text-muted-foreground">
              {orcamentoEdicao
                ? "Ajuste as etapas do orçamento e use as ações do passo final para salvar e transicionar."
                : "Preencha cliente, cobertura e ficha para gerar a proposta."}
            </p>
          </div>
          {retomandoRascunho ? (
            <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
              Verificando rascunho existente deste atendimento…
            </div>
          ) : (
            <NovoOrcamentoWizard
              orcamentoEdicao={orcamentoEdicao ?? undefined}
              atendimentoTravado={orcamentoEdicao ? null : atendimentoInicial}
              estadoInicialRascunho={rascunhoLocal}
              onSalvo={() => {
                fecharWizard();
                carregarOrcamentos();
              }}
              onCancel={() => {
                fecharWizard();
                // O autosave pode ter criado um rascunho; reflete na lista ao sair.
                void carregarOrcamentos();
              }}
            />
          )}
        </div>
      )}

      {/* Modal de Visualização */}
      {orcamentoSelecionado && (
        <Dialog
          open
          onClose={() => setOrcamentoSelecionado(null)}
          title={`Orçamento #${orcamentoSelecionado.codigo}`}
          size="xl"
          footer={
            <Button
              type="button"
              variant="outline"
              onClick={() => setOrcamentoSelecionado(null)}
            >
              Fechar
            </Button>
          }
        >
          <div className="text-sm space-y-2 text-muted-foreground">
            <p>
              <strong className="text-foreground">Atendimento:</strong>{" "}
              {orcamentoSelecionado.atendimento?.user?.nome ||
                orcamentoSelecionado.user?.nome ||
                "N/A"}
            </p>
            <p>
              <strong className="text-foreground">Status:</strong>{" "}
              {rotuloStatusOrcamento(orcamentoSelecionado.status)}
            </p>
            {orcamentoSelecionado.status === "RECUSADO" &&
            orcamentoSelecionado.motivoRejeicao ? (
              <p>
                <strong className="text-foreground">Motivo da recusa:</strong>{" "}
                {orcamentoSelecionado.motivoRejeicao}
              </p>
            ) : null}
            <p>
              <strong className="text-foreground">Valor Total:</strong> R${" "}
              {Number(orcamentoSelecionado.valorTotal).toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
              })}
            </p>
            {orcamentoSelecionado.formaPagamento ? (
              <p>
                <strong className="text-foreground">Pagamento:</strong>{" "}
                {rotuloFormaPagamento(orcamentoSelecionado.formaPagamento)}
                {orcamentoSelecionado.numeroParcelas
                  ? ` em ${orcamentoSelecionado.numeroParcelas}x`
                  : ""}
                {orcamentoSelecionado.dataPrimeiraParcela
                  ? ` — 1ª parcela em ${dataBr(orcamentoSelecionado.dataPrimeiraParcela)}`
                  : ""}
              </p>
            ) : null}
            {orcamentoSelecionado.sugestoesPagamento &&
            orcamentoSelecionado.sugestoesPagamento.length > 0 ? (
              <div>
                <strong className="text-foreground">
                  Sugestões de pagamento:
                </strong>
                <ul className="mt-1 list-disc pl-5">
                  {orcamentoSelecionado.sugestoesPagamento.map((sg, i) => (
                    <li key={i}>
                      {rotuloFormaPagamento(sg.forma)} —{" "}
                      {sg.parcelas === 1 ? "à vista" : `até ${sg.parcelas}x`}
                      {sg.observacao ? ` — ${sg.observacao}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p>
              <strong className="text-foreground">Validade:</strong>{" "}
              {new Date(orcamentoSelecionado.validade).toLocaleDateString(
                "pt-BR",
              )}
            </p>
            <p>
              <strong className="text-foreground">Atividades:</strong>{" "}
              {orcamentoSelecionado._count?.atividades ?? "—"}
            </p>
            <p>
              <strong className="text-foreground">Observações:</strong>{" "}
              {orcamentoSelecionado.observacoes ||
                "Nenhuma observação registrada."}
            </p>
          </div>
        </Dialog>
      )}

      <PendenciasAprovacaoModal
        aberto={pendencias !== null}
        pendencias={pendencias ?? undefined}
        onFechar={() => setPendencias(null)}
      />
      <ConfirmDialog
        open={excluindo !== null}
        onClose={() => {
          if (!excluindoCarregando) setExcluindo(null);
        }}
        onConfirm={() => void confirmarExclusao()}
        title="Excluir orçamento"
        description={
          excluindo
            ? `Excluir o orçamento ${excluindo.codigo}? Esta ação não pode ser desfeita.`
            : undefined
        }
        confirmLabel="Excluir"
        cancelLabel="Voltar"
        destructive
        loading={excluindoCarregando}
      />
      <ConfirmDialog
        open={pendenciaRascunho !== null}
        onClose={() => {
          pendenciaRascunho?.cancelar();
          setPendenciaRascunho(null);
        }}
        onConfirm={() => {
          pendenciaRascunho?.confirmar();
          setPendenciaRascunho(null);
        }}
        title="Retomar rascunho local"
        description={pendenciaRascunho?.mensagem}
        confirmLabel="Retomar rascunho"
        cancelLabel="Descartar"
      />
      <RecusaOrcamentoModal
        aberto={recusaAlvo !== null}
        onConfirmar={handleRecusar}
        onFechar={() => setRecusaAlvo(null)}
      />
      <AprovarOrcamentoModal
        aberto={aprovacaoAlvo !== null}
        valorTotal={Number(aprovacaoAlvo?.valorTotal ?? 0)}
        onConfirmar={handleAprovar}
        onFechar={() => setAprovacaoAlvo(null)}
      />
    </div>
  );
}
