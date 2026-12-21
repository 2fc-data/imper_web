import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PhoneInput } from "../components/ui/phone-input";
import { EmailInput } from "../components/ui/email-input";
import { CpfCnpjInput } from "../components/ui/cpf-cnpj-input";
import {
  inputClasses as campoInput,
  labelClasses as campoLabel,
} from "../components/ui/form-classes";
import {
  AgendarVisita,
  type AgendarDados,
  type AgendarVisitaHandle,
  type TipoAtendimento,
} from "../components/agendamento/AgendarVisita";
import { useAuth } from "../auth/AuthContext";
import { usuarioEhAdmin } from "../lib/papeis-ui";
import { CORES_STATUS, ROTULOS_STATUS } from "../lib/atendimento-status";
import {
  acaoPresente,
  montarAcoesAtendimento,
  type AcaoUI,
} from "../lib/proximas-acoes";
import { ProcessDetailModal } from "../components/atendimento-flow/ProcessDetailModal";
import { ProcessFilters } from "../components/ui/ProcessFilters";
import {
  type AtendimentoItem,
  type AtendimentoLogItem,
  adicionarItemAtendimento,
  atualizarAtendimento,
  atualizarStatusAgendamento,
  atualizarStatusAtendimento,
  atualizarVisita,
  buscarUsuarios,
  type CanalAtendimento,
  criarAgendamento,
  criarAtendimento,
  encaminharParaOrcamento,
  listarAtendimentos,
  listarLogsAtendimento,
  listarServicos,
  listarVisitas,
  type MeuUser,
  removerItemAtendimento,
  registrarLogAtendimento,
  type ServicoMarketing,
  type StatusAtendimento,
  type Urgencia,
} from "../lib/api";

import { formatarData } from "../lib/format";

import { AtendimentosAnalyticsDashboard } from "../components/analytics/AtendimentosAnalyticsDashboard";

interface AtendimentosAnalisesProps {
  atendimentos: AtendimentoItem[];
}

export function AtendimentosAnalises({
  atendimentos,
}: AtendimentosAnalisesProps) {
  return <AtendimentosAnalyticsDashboard atendimentos={atendimentos} />;
}

interface AtendimentoListProps {
  atendimentos: AtendimentoItem[];
  loading: boolean;
  onStatusChange: (
    id: number,
    status: StatusAtendimento,
  ) => Promise<void> | void;
  onCarregarLogs: (id: number) => Promise<AtendimentoLogItem[]>;
  onRegistrarLog: (id: number, descricao: string) => Promise<void>;
  onAgendarVisita?: (
    atendimentoId: number,
    dados: AgendarDados,
  ) => Promise<void>;
  onEncaminhar?: (id: number) => Promise<void> | void;
  onToggleVisitaSolicitada?: (
    id: number,
    visitaSolicitada: boolean,
  ) => Promise<void> | void;
  onCriarOrcamento?: (id: number) => void;
  /** Abre o modal de detalhes (gestor de itens, logs e agendamento). */
  onSelecionar?: (item: AtendimentoItem) => void;
}

export function AtendimentoList({
  atendimentos,
  loading,
  onStatusChange,
  onCarregarLogs,
  onRegistrarLog,
  onAgendarVisita,
  onEncaminhar,
  onToggleVisitaSolicitada,
  onCriarOrcamento,
  onSelecionar,
}: AtendimentoListProps) {
  const [expandidoId, setExpandidoId] = useState<number | null>(null);
  const [logs, setLogs] = useState<AtendimentoLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [descricaoDraft, setDescricaoDraft] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const agendarRef = useRef<AgendarVisitaHandle>(null);

  const classesBotaoAcao = (tone: AcaoUI["tone"]) =>
    ({
      primary: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
      outline: "border text-foreground hover:bg-primary/10 hover:text-primary",
      success: "bg-success text-success-foreground hover:bg-success/90",
      destructive:
        "border border-destructive/40 text-destructive hover:bg-destructive/10",
      muted: "border text-muted-foreground hover:bg-primary/10",
    })[tone];

  const executarAcao = async (item: AtendimentoItem, acao: AcaoUI) => {
    if (acao.nota) return;
    setErroSalvar(null);
    try {
      if (acao.status) {
        await onStatusChange(item.id, acao.status);
      } else if (acao.encaminhar) {
        await onEncaminhar?.(item.id);
      } else if (acao.criarOrcamento) {
        onCriarOrcamento?.(item.id);
      }
    } catch (err) {
      console.error("Erro ao executar ação do atendimento:", err);
      setErroSalvar(
        err instanceof Error ? err.message : "Erro ao executar ação.",
      );
    }
  };

  const alternarExpandido = async (id: number) => {
    setErroSalvar(null);
    if (expandidoId === id) {
      setExpandidoId(null);
      setLogs([]);
      setDescricaoDraft("");
      return;
    }
    setExpandidoId(id);
    setDescricaoDraft("");
    setLogsLoading(true);
    setLogs([]);
    try {
      setLogs(await onCarregarLogs(id));
    } catch (err) {
      console.error("Erro ao carregar logs do atendimento:", err);
    } finally {
      setLogsLoading(false);
    }
  };

  const salvarLog = async (atendimento: AtendimentoItem) => {
    setErroSalvar(null);
    const isAgendar = agendarRef.current?.isAgendar() ?? false;

    if (isAgendar) {
      const agendarOk = agendarRef.current?.tentarValidar() ?? false;
      if (!agendarOk) {
        setErroSalvar(
          "Informe um CEP válido e selecione um horário disponível.",
        );
        return;
      }
    }

    const isValid = agendarRef.current?.isValid() ?? false;
    if (!descricaoDraft.trim() && !isValid) return;

    setSalvando(true);
    try {
      if (descricaoDraft.trim()) {
        await onRegistrarLog(atendimento.id, descricaoDraft.trim());
      }
      const agendarDados = agendarRef.current?.getDados();
      if (agendarDados && onAgendarVisita) {
        await onAgendarVisita(atendimento.id, agendarDados);
      }
      setLogs(await onCarregarLogs(atendimento.id));
      setDescricaoDraft("");
      fecharExpandido();
    } catch (err) {
      console.error("Erro ao registrar atendimento:", err);
      setErroSalvar(
        err instanceof Error ? err.message : "Erro ao salvar atendimento.",
      );
    } finally {
      setSalvando(false);
    }
  };

  const fecharExpandido = () => {
    setExpandidoId(null);
    setLogs([]);
    setDescricaoDraft("");
    setErroSalvar(null);
  };

  return (
    <div className="space-y-4">
      {/* Tabela de atendimentos */}
      <div className="rounded-xl border bg-card shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Telefone</th>
              <th className="px-4 py-3">Prioridade</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  role="status"
                  aria-live="polite"
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Carregando atendimentos...
                </td>
              </tr>
            ) : atendimentos.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Nenhum atendimento encontrado.
                </td>
              </tr>
            ) : (
              atendimentos.map((item) => (
                <Fragment key={item.id}>
                  <tr className="hover:bg-primary/10 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        {item.user?.nome ?? `Atendimento #${item.id}`}
                      </div>
                      {item.atendente && (
                        <div className="text-xs text-muted-foreground">
                          Atendente: {item.atendente.nome}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {item.user?.telefone ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                          item.urgencia === "URGENTISSIMO"
                            ? "bg-destructive/15 text-destructive"
                            : item.urgencia === "URGENTE"
                              ? "bg-warning/15 text-warning"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {item.urgencia ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${CORES_STATUS[item.status] ?? CORES_STATUS.INATIVO}`}
                      >
                        {ROTULOS_STATUS[item.status] ?? item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatarData(item.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {onSelecionar && (
                          <button
                            type="button"
                            onClick={() => onSelecionar(item)}
                            className="rounded-md border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                          >
                            ▸ Detalhes
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => alternarExpandido(item.id)}
                          className="rounded-md border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                        >
                          {expandidoId === item.id
                            ? "▾ Fechar"
                            : "▸ Atendimento"}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandidoId === item.id && (
                    <tr className="bg-primary/10">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="space-y-3">
                          {item.descricao && (
                            <div className="rounded-md border bg-background p-2.5 text-xs">
                              <span className="font-semibold text-foreground">
                                Descrição:
                              </span>{" "}
                              <span className="text-muted-foreground whitespace-pre-wrap">
                                {item.descricao}
                              </span>
                            </div>
                          )}
                          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.visitaSolicitada}
                              disabled={salvando}
                              onChange={(e) => {
                                const novo = e.target.checked;
                                setErroSalvar(null);
                                Promise.resolve(
                                  onToggleVisitaSolicitada?.(item.id, novo),
                                ).catch((err: unknown) => {
                                  console.error(
                                    "Erro ao atualizar visita solicitada:",
                                    err,
                                  );
                                  setErroSalvar(
                                    err instanceof Error
                                      ? err.message
                                      : "Erro ao atualizar visita solicitada.",
                                  );
                                });
                              }}
                              className="h-3.5 w-3.5 rounded border-input"
                            />
                            Visita solicitada
                          </label>
                          <div className="text-sm font-semibold text-foreground">
                            Histórico de Atendimento
                          </div>
                          {logsLoading ? (
                            <p
                              role="status"
                              aria-live="polite"
                              className="text-xs text-muted-foreground"
                            >
                              Carregando histórico...
                            </p>
                          ) : logs.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Nenhum registro ainda.
                            </p>
                          ) : (
                            <ul className="space-y-2">
                              {logs.map((l) => (
                                <li
                                  key={l.id}
                                  className="rounded-md border bg-background p-2.5 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-foreground">
                                      {l.tipo === "STATUS" ? (
                                        <>
                                          Status: {l.statusDe} → {l.statusPara}
                                        </>
                                      ) : (
                                        "Atendimento"
                                      )}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {new Date(l.createdAt).toLocaleString(
                                        "pt-BR",
                                      )}
                                    </span>
                                  </div>
                                  {l.tipo === "TEXTO" && l.descricao && (
                                    <p className="text-muted-foreground whitespace-pre-wrap">
                                      {l.descricao}
                                    </p>
                                  )}
                                  <div className="text-muted-foreground">
                                    por {l.atendente?.nome ?? "Sistema"}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className="space-y-1.5">
                            <label
                              className="text-xs font-semibold text-foreground"
                              htmlFor="hist-nota"
                            >
                              Registrar atendimento
                            </label>
                            <textarea
                              id="hist-nota"
                              rows={3}
                              maxLength={1000}
                              value={descricaoDraft}
                              onChange={(e) =>
                                setDescricaoDraft(e.target.value)
                              }
                              placeholder="Descreva o atendimento realizado..."
                              className={campoInput}
                            />
                            {acaoPresente(item, "CRIAR_AGENDAMENTO") &&
                              onAgendarVisita && (
                                <AgendarVisita
                                  ref={agendarRef}
                                  disabled={salvando}
                                  titulo="Horários Disponíveis"
                                  onOpcaoChange={(opcao) => {
                                    if (opcao === "ORCAMENTO") {
                                      void executarAcao(item, {
                                        label: "Orçamento sem agendamento",
                                        criarOrcamento: true,
                                        tone: "outline",
                                      });
                                    }
                                  }}
                                />
                              )}
                            {erroSalvar && (
                              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                                {erroSalvar}
                              </div>
                            )}
                            <div className="space-y-1.5">
                              <span
                                id="proximas-acoes"
                                className="text-xs font-semibold text-foreground"
                              >
                                Próximas ações
                              </span>
                              <div
                                role="group"
                                aria-labelledby="proximas-acoes"
                                className="flex flex-wrap gap-2"
                              >
                                {montarAcoesAtendimento(item).map((acao) => (
                                  <button
                                    key={acao.label}
                                    type="button"
                                    disabled={acao.nota || salvando}
                                    title={
                                      acao.nota
                                        ? "Registrar visita a partir do agendamento"
                                        : undefined
                                    }
                                    onClick={() =>
                                      void executarAcao(item, acao)
                                    }
                                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${classesBotaoAcao(acao.tone)}`}
                                  >
                                    {acao.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => salvarLog(item)}
                                disabled={salvando}
                                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
                              >
                                {salvando ? "Salvando..." : "Salvar"}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface NovoAtendimentoFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  /** Quando o operador escolhe "Orçamento sem agendamento", dispara ao salvar. */
  onIniciarOrcamento?: (atendimentoId: number) => Promise<void> | void;
}

export function NovoAtendimentoForm({
  onSuccess,
  onCancel,
  onIniciarOrcamento,
}: NovoAtendimentoFormProps) {
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [descricao, setDescricao] = useState("");
  const [canal, setCanal] = useState<CanalAtendimento | "">("LOJA");
  const [urgencia, setUrgencia] = useState<Urgencia | "">("NORMAL");
  const [servicosMarketing, setServicosMarketing] = useState<
    ServicoMarketing[]
  >([]);
  const [servicoMarketingId, setServicoMarketingId] = useState<number | null>(
    null,
  );
  const [tipoAtendimento, setTipoAtendimento] =
    useState<TipoAtendimento>("ATENDIMENTO");
  const agendarFormRef = useRef<AgendarVisitaHandle>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    listarServicos()
      .then((res) => {
        if (ativo) setServicosMarketing(res.filter((s) => s.ativo));
      })
      .catch((e) => console.error("Erro ao listar servicos de marketing:", e));
    return () => {
      ativo = false;
    };
  }, []);

  const [sugestoes, setSugestoes] = useState<MeuUser[]>([]);
  const [buscandoUsuarios, setBuscandoUsuarios] = useState(false);
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [userIdSelecionado, setUserIdSelecionado] = useState<number | null>(
    null,
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nomeContainerRef = useRef<HTMLDivElement | null>(null);

  async function buscarUsuariosPorNome(valor: string) {
    const q = valor.trim();
    if (q.length < 3) {
      setDropdownAberto(false);
      setSugestoes([]);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setBuscandoUsuarios(true);
      setDropdownAberto(true);
      try {
        const data = await buscarUsuarios(q);
        setSugestoes(data);
      } catch (err) {
        console.error("Erro ao buscar usuarios:", err);
        setSugestoes([]);
      } finally {
        setBuscandoUsuarios(false);
      }
    }, 300);
  }

  function selecionarUsuario(usuario: MeuUser) {
    setUserIdSelecionado(usuario.id);
    setNome(usuario.nome ?? "");
    setTelefone(usuario.telefone ?? "");
    setEmail(usuario.email ?? "");
    setCpf(usuario.cpfCnpj ?? "");
    setDropdownAberto(false);
    setSugestoes([]);
  }

  useEffect(() => {
    function fecharFora(event: MouseEvent) {
      if (
        nomeContainerRef.current &&
        !nomeContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownAberto(false);
      }
    }
    document.addEventListener("mousedown", fecharFora);
    return () => {
      document.removeEventListener("mousedown", fecharFora);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canal || !urgencia) {
      setErro("Preencha Canal e Prioridade.");
      return;
    }
    setLoading(true);
    setErro(null);
    try {
      const agendarDados = agendarFormRef.current?.getDados();
      const atendimentoCriado = await criarAtendimento({
        userId: userIdSelecionado ?? undefined,
        userName: nome,
        userTelefone: telefone,
        userEmail: email || undefined,
        userCpfCnpj: cpf || undefined,
        descricao: descricao || undefined,
        canal,
        urgencia,
        servicoMarketingId: servicoMarketingId ?? undefined,
        visitaSolicitada: agendarDados != null,
      });

      if (agendarDados) {
        await criarAgendamento({
          userId: atendimentoCriado.user?.id ?? userIdSelecionado ?? 0,
          atendimentoId: atendimentoCriado.id,
          tipo: "VISITA" as const,
          dataPrevista: new Date(agendarDados.slotIso).toISOString(),
          enderecoNovo: {
            logradouro: agendarDados.endereco || undefined,
            numero: agendarDados.numero || undefined,
            complemento: agendarDados.complemento || undefined,
            bairro: agendarDados.bairro || undefined,
            cidade: agendarDados.cidade || undefined,
            estado: agendarDados.estado || undefined,
            cep: agendarDados.cep || undefined,
          },
        });
      }

      if (tipoAtendimento === "ORCAMENTO" && onIniciarOrcamento) {
        // Sem visita agendada: conclui o cadastro e segue direto para o orçamento.
        await onIniciarOrcamento(atendimentoCriado.id);
        return;
      }

      onSuccess();
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : "Falha ao cadastrar atendimento",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-5xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Novo Atendimento</h2>
        <p className="text-sm text-muted-foreground">
          Registre uma nova interação ou atendimento a um cliente.
        </p>
      </div>

      {erro && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-3 text-sm text-destructive">
          {erro}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className={campoLabel} htmlFor="at-nome">
              Nome *
            </label>
            <div className="relative" ref={nomeContainerRef}>
              <input
                type="text"
                id="at-nome"
                required
                value={nome}
                onChange={(e) => {
                  setNome(e.target.value);
                  setUserIdSelecionado(null);
                  buscarUsuariosPorNome(e.target.value);
                }}
                className={campoInput}
                placeholder="Nome do cliente"
              />
              {dropdownAberto && (
                <div className="absolute z-20 mt-1 w-full rounded-lg border bg-background shadow-md">
                  {buscandoUsuarios ? (
                    <p className="px-3 py-2 text-sm text-muted-foreground">
                      Buscando...
                    </p>
                  ) : sugestoes.length === 0 ? (
                    <div className="px-3 py-2.5 text-sm text-muted-foreground">
                      <p>
                        Nenhum cliente encontrado. Preencha os campos abaixo
                        para cadastrar.
                      </p>
                    </div>
                  ) : (
                    <ul className="py-1">
                      {sugestoes.map((usuario) => (
                        <li key={usuario.id}>
                          <button
                            type="button"
                            onClick={() => selecionarUsuario(usuario)}
                            className="w-full px-3 py-2 text-left text-sm hover:bg-primary/10 hover:text-primary transition-colors"
                          >
                            <div className="font-medium">{usuario.nome}</div>
                            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2">
                              {usuario.telefone && (
                                <span>Tel: {usuario.telefone}</span>
                              )}
                              {usuario.email && (
                                <span>Email: {usuario.email}</span>
                              )}
                              {usuario.cpfCnpj && (
                                <span>Doc: {usuario.cpfCnpj}</span>
                              )}
                              {!usuario.telefone &&
                                !usuario.email &&
                                !usuario.cpfCnpj && (
                                  <span>Sem contato cadastrado</span>
                                )}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Digite 3 letras para buscar um cliente cadastrado e preencher
              automaticamente.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className={campoLabel} htmlFor="at-telefone">
              Telefone *
            </label>
            <PhoneInput
              id="at-telefone"
              required
              value={telefone}
              onChange={setTelefone}
              className={campoInput}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className={campoLabel} htmlFor="at-email">
              E-mail
            </label>
            <EmailInput
              id="at-email"
              value={email}
              onChange={setEmail}
              className={campoInput}
            />
          </div>
          <div className="space-y-1.5">
            <label className={campoLabel} htmlFor="at-cpf">
              CPF/CNPJ
            </label>
            <CpfCnpjInput id="at-cpf" value={cpf} onChange={setCpf} />
          </div>
        </div>

        {/* Serviço de Marketing / Especialidade */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span id="servico-marketing" className={campoLabel}>
              Serviço de Marketing / Especialidade Solicitada
            </span>
            {servicoMarketingId && (
              <button
                type="button"
                onClick={() => setServicoMarketingId(null)}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                Limpar seleção
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Selecione a especialidade solicitada pelo cliente. Isso guiará e
            pré-filtrará as atividades na Etapa 2 do Orçamento.
          </p>

          <div
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
            role="group"
            aria-labelledby="servico-marketing"
          >
            {servicosMarketing.map((s) => {
              const selecionado = servicoMarketingId === s.id;
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() =>
                    setServicoMarketingId(selecionado ? null : s.id)
                  }
                  className={`group relative flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all duration-200 ${
                    selecionado
                      ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary"
                      : "border-border/80 bg-card/60 hover:border-primary/50 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                        selecionado
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                      }`}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d={s.icone} />
                      </svg>
                    </div>
                    {selecionado && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground shadow">
                        ✓
                      </span>
                    )}
                  </div>
                  <div>
                    <h4
                      className={`text-sm font-semibold leading-tight transition-colors ${
                        selecionado ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {s.titulo}
                    </h4>
                    {s.descricao && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {s.descricao}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className={campoLabel} htmlFor="at-canal">
              Canal *
            </label>
            <select
              id="at-canal"
              value={canal}
              onChange={(e) =>
                setCanal(e.target.value as CanalAtendimento | "")
              }
              required
              className={campoInput}
            >
              <option value="FORMULARIO">FORMULÁRIO</option>
              <option value="LOJA">LOJA</option>
              <option value="TELEFONE">TELEFONE</option>
              <option value="WHATSAPP">WHATSAPP</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={campoLabel} htmlFor="at-prioridade">
              Prioridade *
            </label>
            <select
              id="at-prioridade"
              value={urgencia}
              onChange={(e) => setUrgencia(e.target.value as Urgencia | "")}
              required
              className={campoInput}
            >
              <option value="">Selecione...</option>
              <option value="NORMAL">NORMAL</option>
              <option value="URGENTE">URGENTE</option>
              <option value="URGENTISSIMO">URGENTÍSSIMO</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className={campoLabel} htmlFor="at-descricao">
            Descrição
          </label>
          <textarea
            id="at-descricao"
            rows={3}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={campoInput}
            placeholder="Detalhes da solicitação..."
          />
        </div>

        <div className="pt-1">
          <AgendarVisita
            ref={agendarFormRef}
            disabled={loading}
            onOpcaoChange={setTipoAtendimento}
          />
        </div>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-primary/10 hover:text-primary transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {loading ? "Salvando..." : "Salvar Atendimento"}
          </button>
        </div>
      </form>
    </div>
  );
}

interface AtendimentosAdminPageProps {
  initialView?: "analises" | "lista" | "novo";
  onNavegar?: (view: "analises" | "lista" | "novo") => void;
}

export function AtendimentosAdminPage({
  initialView = "lista",
  onNavegar,
}: AtendimentosAdminPageProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const ehAdmin = usuarioEhAdmin(user);
  const [atendimentos, setAtendimentos] = useState<AtendimentoItem[]>([]);
  const [atendimentosTodos, setAtendimentosTodos] = useState<AtendimentoItem[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("");
  const [criadoDe, setCriadoDe] = useState("");
  const [criadoAte, setCriadoAte] = useState("");
  const [itemSelecionadoModal, setItemSelecionadoModal] =
    useState<AtendimentoItem | null>(null);
  const [logsModal, setLogsModal] = useState<AtendimentoLogItem[]>([]);
  const [logsModalLoading, setLogsModalLoading] = useState(false);

  const mudarView = (novaView: "analises" | "lista" | "novo") => {
    if (onNavegar) onNavegar(novaView);
  };

  const carregarAtendimentos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listarAtendimentos({
        status: statusFiltro || undefined,
        q: busca || undefined,
        criadoDe: criadoDe || undefined,
        criadoAte: criadoAte || undefined,
      });
      setAtendimentos(data);
    } catch (err) {
      console.error("Erro ao listar atendimentos:", err);
    } finally {
      setLoading(false);
    }
  }, [busca, statusFiltro, criadoDe, criadoAte]);

  const carregarTodosAtendimentos = useCallback(async () => {
    try {
      const data = await listarAtendimentos();
      setAtendimentosTodos(data);
    } catch (err) {
      console.error("Erro ao listar todos os atendimentos:", err);
    }
  }, []);

  useEffect(() => {
    carregarAtendimentos();
  }, [carregarAtendimentos]);

  useEffect(() => {
    carregarTodosAtendimentos();
  }, [carregarTodosAtendimentos]);

  const handleStatusInline = async (id: number, status: StatusAtendimento) => {
    try {
      await atualizarStatusAtendimento(id, status);
      await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
    } catch (err) {
      console.error("Erro ao atualizar status do atendimento:", err);
      throw err;
    }
  };

  const handleEncaminhar = async (id: number) => {
    await encaminharParaOrcamento(id);
    await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
  };

  const handleToggleVisita = async (id: number, visitaSolicitada: boolean) => {
    await atualizarAtendimento(id, { visitaSolicitada });
    await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
  };

  const handleCriarOrcamento = async (id: number) => {
    try {
      const visitas = await listarVisitas({ atendimentoId: id });
      let visitaRealizada = visitas.some((v) => v.status === "REALIZADA");

      if (!visitaRealizada) {
        const pendente = visitas.find((v) => v.status === "AGENDADA");
        if (pendente) {
          await atualizarVisita(pendente.id, { status: "REALIZADA" });
          visitaRealizada = true;
        }
      }

      if (!visitaRealizada) {
        await atualizarAtendimento(id, { visitaSolicitada: false });
      }

      await encaminharParaOrcamento(id);
      await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
      navigate(`/orcamentos?view=novo&atendimentoId=${id}`);
    } catch (err) {
      console.error("Erro ao iniciar orçamento:", err);
      throw err;
    }
  };

  const handleCarregarLogs = (id: number) => listarLogsAtendimento(id);

  const handleRegistrarLog = async (id: number, descricao: string) => {
    await registrarLogAtendimento(id, descricao);
    await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
    if (itemSelecionadoModal?.id === id) {
      try {
        const logsData = await listarLogsAtendimento(id);
        setLogsModal(logsData);
      } catch (refreshErr) {
        console.error("Erro ao atualizar logs do modal:", refreshErr);
      }
    }
  };

  const handleAgendarVisita = async (
    atendimentoId: number,
    dados: AgendarDados,
  ) => {
    const atendimento = atendimentos.find((a) => a.id === atendimentoId);
    const userId = atendimento?.user?.id ?? atendimento?.userId;
    if (!userId) {
      throw new Error(
        "Atendimento sem cliente vinculado. Não é possível agendar.",
      );
    }
    try {
      if (!atendimento?.visitaSolicitada) {
        await atualizarAtendimento(atendimentoId, { visitaSolicitada: true });
      }
      const payload = {
        userId,
        atendimentoId,
        tipo: "VISITA" as const,
        dataPrevista: new Date(dados.slotIso).toISOString(),
        enderecoNovo: {
          logradouro: dados.endereco || undefined,
          numero: dados.numero || undefined,
          complemento: dados.complemento || undefined,
          bairro: dados.bairro || undefined,
          cidade: dados.cidade || undefined,
          estado: dados.estado || undefined,
          cep: dados.cep || undefined,
        },
      };
      await criarAgendamento(payload);
      await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
      if (itemSelecionadoModal?.id === atendimentoId) {
        try {
          const fresco = await listarAtendimentos();
          const atualizado = fresco.find((a) => a.id === atendimentoId);
          if (atualizado) setItemSelecionadoModal(atualizado);
          const logsData = await listarLogsAtendimento(atendimentoId);
          setLogsModal(logsData);
        } catch (refreshErr) {
          console.error("Erro ao atualizar dados do modal:", refreshErr);
        }
      }
    } catch (err: unknown) {
      console.error("[handleAgendarVisita] error:", err);
      if (err instanceof Error) throw err;
      throw new Error("Erro ao agendar visita técnica.", { cause: err });
    }
  };

  const handleCancelarAgendamento = async (agendamentoId: number) => {
    await atualizarStatusAgendamento(agendamentoId, "CANCELADO");
  };

  const handleAdicionarItem = async (
    atendimentoId: number,
    item: import("../components/atendimento-flow/GestorItensVocabulario.js").NovoItemVocabularioInput,
  ) => {
    const atualizado = await adicionarItemAtendimento(atendimentoId, item);
    setItemSelecionadoModal(atualizado);
    await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
  };

  const handleRemoverItem = async (atendimentoId: number, itemId: number) => {
    const atualizado = await removerItemAtendimento(atendimentoId, itemId);
    setItemSelecionadoModal(atualizado);
    await Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
  };

  const handleAbrirModal = async (item: AtendimentoItem) => {
    setItemSelecionadoModal(item);
    setLogsModalLoading(true);
    try {
      const logsData = await handleCarregarLogs(item.id);
      setLogsModal(logsData);
    } catch (err) {
      console.error("Erro ao carregar logs:", err);
    } finally {
      setLogsModalLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {initialView === "analises" && (
        <AtendimentosAnalises atendimentos={atendimentosTodos} />
      )}
      {initialView === "lista" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight">
                Funil Operacional de Atendimento
              </h2>
              <p className="text-sm text-muted-foreground">
                Gerenciamento unificado de leads, visitas, orçamentos e obras.
              </p>
            </div>
          </div>

          <ProcessFilters
            busca={busca}
            onBuscaChange={setBusca}
            statusFiltro={statusFiltro}
            onStatusFiltroChange={setStatusFiltro}
            opcoesStatus={[
              { value: "NOVO", label: "NOVO" },
              { value: "EM_ANDAMENTO", label: "EM ANDAMENTO" },
              { value: "ORCAMENTAMENTO", label: "EM ORÇAMENTO" },
              { value: "CONCLUIDO", label: "CONCLUÍDO" },
              { value: "INATIVO", label: "INATIVO" },
            ]}
            dataDe={criadoDe}
            onDataDeChange={setCriadoDe}
            dataAte={criadoAte}
            onDataAteChange={setCriadoAte}
          />

          <AtendimentoList
            atendimentos={atendimentos}
            loading={loading}
            onStatusChange={handleStatusInline}
            onCarregarLogs={handleCarregarLogs}
            onRegistrarLog={handleRegistrarLog}
            onAgendarVisita={handleAgendarVisita}
            onEncaminhar={handleEncaminhar}
            onToggleVisitaSolicitada={handleToggleVisita}
            onCriarOrcamento={handleCriarOrcamento}
            onSelecionar={handleAbrirModal}
          />
        </div>
      )}
      {initialView === "novo" && (
        <NovoAtendimentoForm
          onSuccess={() => {
            mudarView("lista");
            Promise.all([carregarAtendimentos(), carregarTodosAtendimentos()]);
          }}
          onCancel={() => mudarView("lista")}
          onIniciarOrcamento={handleCriarOrcamento}
        />
      )}

      {itemSelecionadoModal && (
        <ProcessDetailModal
          item={itemSelecionadoModal}
          logs={logsModal}
          logsLoading={logsModalLoading}
          onClose={() => setItemSelecionadoModal(null)}
          onStatusChange={handleStatusInline}
          onRegistrarLog={handleRegistrarLog}
          onAgendarVisita={handleAgendarVisita}
          onCancelarAgendamento={handleCancelarAgendamento}
          ehAdmin={ehAdmin}
          onCriarOrcamento={handleCriarOrcamento}
          onAdicionarItem={handleAdicionarItem}
          onRemoverItem={handleRemoverItem}
        />
      )}
    </div>
  );
}
