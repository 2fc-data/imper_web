import { useCallback, useEffect, useRef, useState } from 'react';
import {
  aprovarOrcamentoAdmin,
  criarOrcamentoAdmin,
  editarOrcamentoAdmin,
  enviarOrcamentoAdmin,
  listarEtapas,
  listarSubServicos,
  listarTermos,
  obterOrcamentoAdminDetalhe,
  recusarOrcamentoAdmin,
  type OrcamentoAdminItem,
  type PagamentoAprovacaoInput,
} from '../../lib/api';
import { AprovarOrcamentoModal } from './AprovarOrcamentoModal';
import { PassoClienteServico } from './PassoClienteServico';
import { PassoCobertura } from './PassoCobertura';
import { PassoFichaResumo } from './PassoFichaResumo';
import { PendenciasAprovacaoModal } from './PendenciasAprovacaoModal';
import { RecusaOrcamentoModal } from './RecusaOrcamentoModal';
import {
  acaoDeSalvar,
  estadoAutosaveInicial,
  formatarHora,
  reducerAutosave,
} from './autosave';
import {
  limparRascunho,
  salvarRascunho,
  type RascunhoLocal,
} from './rascunho';
import {
  PASSOS,
  btnPrimarioClasses,
  btnSecundarioClasses,
  cardClasses,
  estadoDeEdicao,
  estadoInicialWizard,
  montarInput,
  totaisDoEstado,
  validarAte,
  validarPasso,
  type AtualizarEstado,
  type PassoWizard,
  type ResolverEdicao,
  type WizardState,
} from './tipos';

interface Props {
  onSalvo: () => void;
  onCancel: () => void;
  orcamentoEdicao?: OrcamentoAdminItem;
  /** Atendimento fixado quando o wizard abre via agendamento ("Planejar orçamento"). */
  atendimentoTravado?: number | null;
  /**
   * Rascunho local (localStorage) mais recente que o servidor, quando a página
   * ofereceu a retomada. Em modo edição substitui a hidratação do servidor.
   */
  estadoInicialRascunho?: RascunhoLocal | null;
}

type ErroApi = Error & {
  status?: number;
  details?: unknown;
};

interface Detalhe409 {
  codigo?: string;
  pendencias?: string[];
  details?: { codigo?: string; pendencias?: string[] };
}

export function pendenciasDe409(err: unknown): string[] | null {
  const e = err as ErroApi | null;
  if (!e || typeof e !== 'object' || e.status !== 409) return null;
  const raw = e.details as Detalhe409 | null | undefined;
  if (!raw || typeof raw !== 'object') return null;
  const d =
    typeof raw.codigo === 'string'
      ? raw
      : raw.details && typeof raw.details === 'object'
        ? raw.details
        : null;
  if (d?.codigo === 'ANALISE_CRITICA' && Array.isArray(d.pendencias)) {
    return d.pendencias;
  }
  return null;
}

export function mensagemDeErro(err: unknown): string {
  const e = err as ErroApi | null;
  return e && typeof e === 'object' && e.message
    ? e.message
    : 'Erro inesperado. Tente novamente.';
}

/** Wizard de 3 passos para criar/editar orçamentos (T14/T15). */
export function NovoOrcamentoWizard({
  onSalvo,
  onCancel,
  orcamentoEdicao,
  atendimentoTravado,
  estadoInicialRascunho,
}: Props) {
  const [state, setState] = useState<WizardState>(() => {
    if (estadoInicialRascunho?.estado) {
      // Merge sobre os defaults: preenche campos ausentes em snapshots de
      // versões anteriores do payload.
      return estadoInicialWizard(estadoInicialRascunho.estado);
    }
    return estadoInicialWizard(
      atendimentoTravado != null && !orcamentoEdicao
        ? { atendimentoId: atendimentoTravado }
        : undefined,
    );
  });
  const [listaAtendimentosVazia, setListaAtendimentosVazia] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [autosave, setAutosave] = useState(estadoAutosaveInicial);
  const [pendencias, setPendencias] = useState<string[] | null>(null);
  const [recusaAberta, setRecusaAberta] = useState(false);
  const [aprovacaoAberta, setAprovacaoAberta] = useState(false);

  // Espelhos para o autosave não depender de closures obsoletas: o id criado
  // na primeira gravação e o estado corrente (usado pelo "Tentar novamente").
  const salvoIdRef = useRef<number | null>(
    orcamentoEdicao?.id ?? estadoInicialRascunho?.orcamentoId ?? null,
  );
  const estadoRef = useRef<WizardState>(state);
  const filaAutosaveRef = useRef<Promise<void>>(Promise.resolve());
  const seqAutosaveRef = useRef(0);

  useEffect(() => {
    estadoRef.current = state;
  }, [state]);

  // Rascunho local: rede de segurança quando o autosave server falha (ex.:
  // 409 de FK stale). Grava um snapshot debounced a cada mutação; quando o
  // autosave cria o id, o snapshot sob a chave "novo" é removido para não
  // deixar cópia órfã.
  const idRascunhoRef = useRef<number | null>(salvoIdRef.current);
  useEffect(() => {
    if (carregando) return;
    const timer = setTimeout(() => {
      const id = salvoIdRef.current;
      if (idRascunhoRef.current !== id) {
        limparRascunho(window.localStorage, idRascunhoRef.current);
        idRascunhoRef.current = id;
      }
      salvarRascunho(window.localStorage, id, estadoRef.current, Date.now());
    }, 400);
    return () => clearTimeout(timer);
  }, [state, carregando]);

  const set: AtualizarEstado = useCallback(
    (fn) => setState((s) => fn(s)),
    [],
  );

  const aoMudarListaVazia = useCallback((vazio: boolean) => {
    setListaAtendimentosVazia(vazio);
  }, []);

  // Sem agendamento realizado não há opções de atendimento para escolher.
  const erroSemAtendimento = () =>
    state.passo === 1 && listaAtendimentosVazia
      ? 'Nenhum atendimento disponível. Atualize o status do agendamento para "Realizado" (checkbox Planejar orçamento) para liberar a criação do orçamento.'
      : null;

  const status = orcamentoEdicao?.status ?? null;
  const podeEditar = status === null || status === 'RASCUNHO' || status === 'ENVIADO';
  const podeEnviar = status === null || status === 'RASCUNHO';
  const podeAprovar =
    status === null || status === 'RASCUNHO' || status === 'ENVIADO';
  const podeRecusar = status === 'RASCUNHO' || status === 'ENVIADO';

  // ---- hidratação em modo edição ------------------------------------------
  useEffect(() => {
    if (!orcamentoEdicao) return;
    // Rascunho local aceito na retomada: o estado já veio do snapshot e é
    // mais novo que o servidor — não sobrescrever com a hidratação.
    if (estadoInicialRascunho?.estado) {
      salvoIdRef.current = orcamentoEdicao.id;
      // Se o snapshot veio da chave "novo" (orcamentoId nulo), ele já foi
      // adotado — remove a entrada órfã. Próximas gravações usam a chave
      // por id.
      if (estadoInicialRascunho.orcamentoId === null) {
        limparRascunho(window.localStorage, null);
        idRascunhoRef.current = orcamentoEdicao.id;
      }
      setCarregando(false);
      return;
    }
    let vivo = true;
    setCarregando(true);
    (async () => {
      try {
        const [
          det,
          etapas,
          verbos,
          objetos,
          locais,
          caracteristicas,
        ] = await Promise.all([
          obterOrcamentoAdminDetalhe(orcamentoEdicao.id),
          listarEtapas(),
          listarTermos('verbos'),
          listarTermos('objetos'),
          listarTermos('locais'),
          listarTermos('caracteristicas'),
        ]);

        const eids = [...new Set(det.atividades.map((a) => a.etapaId))];
        const subsPorEtapas = await Promise.all(
          eids.map((eid) =>
            listarSubServicos(eid, true).catch(() => []),
          ),
        );

        if (!vivo) return;

        const etapaNome = new Map(etapas.map((e) => [e.id, e.nome]));
        const etapaOrdem = new Map(etapas.map((e) => [e.id, e.ordem]));
        const subNome = new Map<number, string>();
        subsPorEtapas.flat().forEach((s) => subNome.set(s.id, s.nome));
        const termoNome = (
          dim: 'verbos' | 'objetos' | 'locais' | 'caracteristicas',
          id: number,
        ) => {
          const lista =
            dim === 'verbos'
              ? verbos
              : dim === 'objetos'
                ? objetos
                : dim === 'locais'
                  ? locais
                  : caracteristicas;
          return lista.find((t) => t.id === id)?.nome;
        };

        const resolver: ResolverEdicao = {
          etapaNome: (id) => etapaNome.get(id),
          etapaOrdem: (id) => etapaOrdem.get(id),
          subServicoNome: (id) => subNome.get(id),
          termoNome: (dim, id) => termoNome(dim, id),
        };

        setState(estadoDeEdicao(det, resolver));
        salvoIdRef.current = det.id;
      } catch (err) {
        if (vivo) setErro(mensagemDeErro(err));
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orcamentoEdicao?.id]);

  // ---- autosave ----------------------------------------------------------
  // Serializa todas as gravações (autosave e salvar manual): um request por
  // vez, para um PATCH atrasado não sobrescrever o mais recente.
  function naFila<T>(tarefa: () => Promise<T>): Promise<T> {
    const rodar = filaAutosaveRef.current.catch(() => undefined).then(tarefa);
    filaAutosaveRef.current = rodar.then(
      () => undefined,
      () => undefined,
    );
    return rodar;
  }

  // Grava um snapshot do estado. A validação do avanço (validarAte) já foi
  // feita em "Próximo"; aqui só o passo 3 completo é exigido no salvar manual.
  const salvarEstado = async (s: WizardState): Promise<number> => {
    const input = montarInput(s);
    const acao = acaoDeSalvar(salvoIdRef.current);
    const salvo =
      acao.tipo === 'criar'
        ? await criarOrcamentoAdmin(input)
        : await editarOrcamentoAdmin(acao.id, input);
    salvoIdRef.current = salvo.id;

    // Troca as data URLs WebP enviadas pelas URLs persistidas pelo servidor:
    // evita reenviar a imagem inteira a cada autosave e libera o rascunho
    // local (localStorage) do peso dos base64.
    const urlsPersistidas = salvo.imagens ?? [];
    if (urlsPersistidas.length > 0) {
      setState((atual) => {
        // Só aplica quando o prefixo do estado atual ainda é o snapshot
        // enviado (nenhuma imagem removida/alterada durante o request).
        const prefixoIntacto = s.imagens.every(
          (imagem, i) => atual.imagens[i] === imagem,
        );
        if (!prefixoIntacto) return atual;
        const proximas = [...atual.imagens];
        s.imagens.forEach((imagem, i) => {
          const url = urlsPersistidas[i]?.url;
          if (url && imagem.startsWith('data:')) proximas[i] = url;
        });
        return { ...atual, imagens: proximas };
      });
    }

    return salvo.id;
  };

  // Falha não bloqueia a navegação — vira indicador no stepper e o próximo
  // "Próximo" (ou o retry) tenta de novo com o estado corrente.
  const enfileirarAutosave = (snapshot: WizardState) => {
    if (carregando) return;
    const seq = ++seqAutosaveRef.current;
    setAutosave((e) => reducerAutosave(e, { tipo: 'iniciar' }));
    naFila(() => salvarEstado(snapshot))
      .then(() => {
        if (seqAutosaveRef.current !== seq) return;
        setAutosave((e) =>
          reducerAutosave(e, { tipo: 'sucesso', em: Date.now() }),
        );
      })
      .catch((err: unknown) => {
        if (seqAutosaveRef.current !== seq) return;
        setAutosave((e) =>
          reducerAutosave(e, { tipo: 'falha', mensagem: mensagemDeErro(err) }),
        );
      });
  };

  const tentarAutosaveNovamente = () =>
    enfileirarAutosave(estadoRef.current);

  // ---- navegação ----------------------------------------------------------
  const irPara = (destino: PassoWizard) => {
    if (destino <= state.passo) {
      setState((s) => ({ ...s, passo: destino }));
      return;
    }
    const erroBloqueio = erroSemAtendimento();
    if (erroBloqueio) {
      setErro(erroBloqueio);
      return;
    }
    const erroAte = validarAte(state, destino);
    if (erroAte) {
      setErro(erroAte);
      return;
    }
    setErro(null);
    const proximoEstado = { ...state, passo: destino };
    setState(proximoEstado);
    enfileirarAutosave(proximoEstado);
  };

  const proximo = () => {
    const erroBloqueio = erroSemAtendimento();
    if (erroBloqueio) {
      setErro(erroBloqueio);
      return;
    }
    const destino = (state.passo + 1) as PassoWizard;
    const erroAte = validarAte(state, destino);
    if (erroAte) {
      setErro(erroAte);
      return;
    }
    setErro(null);
    const proximoEstado = { ...state, passo: destino };
    setState(proximoEstado);
    enfileirarAutosave(proximoEstado);
  };

  // ---- ações --------------------------------------------------------------
  const salvar = async (): Promise<number> => {
    const erroValidacao = validarAte(state, 3) ?? validarPasso(state, 3);
    if (erroValidacao) {
      setErro(erroValidacao);
      throw new Error(erroValidacao);
    }
    setSalvando(true);
    setErro(null);
    try {
      return await naFila(() => salvarEstado(state));
    } catch (err) {
      const msg = mensagemDeErro(err);
      setErro(msg);
      throw err;
    } finally {
      setSalvando(false);
    }
  };

  const comSalvo = async (fn: (id: number) => Promise<unknown>) => {
    try {
      // Sempre grava o estado corrente antes da transição: um id já criado
      // pelo autosave vira PATCH, e não um segundo rascunho.
      const id = await salvar();
      await fn(id);
      // Servidor confirmou (envio/aprovação/recusa): o rascunho local cumpriu
      // seu papel. Limpa as duas chaves possíveis ("novo" e por id).
      limparRascunho(window.localStorage, id);
      limparRascunho(window.localStorage, null);
      idRascunhoRef.current = null;
      onSalvo();
    } catch {
      // erro já tratado em salvar()/abaixo
    }
  };

  const acaoSalvar = async () => {
    try {
      await salvar();
    } catch {
      /* tratado em salvar */
    }
  };

  const salvarRascunhoAtividade = async () => {
    const erroAtePasso2 = validarAte(state, 2);
    if (erroAtePasso2) {
      setErro(erroAtePasso2);
      return;
    }
    // Salva imediatamente no localStorage
    const id = salvoIdRef.current;
    salvarRascunho(window.localStorage, id, estadoRef.current, Date.now());

    // Se tiver atendimento preenchido, dispara persistência no backend via fila
    setSalvando(true);
    setErro(null);
    try {
      await naFila(() => salvarEstado(state));
      setAutosave((e) => reducerAutosave(e, { tipo: 'sucesso', em: Date.now() }));
    } catch (err) {
      const msg = mensagemDeErro(err);
      setErro(msg);
      setAutosave((e) => reducerAutosave(e, { tipo: 'falha', mensagem: msg }));
    } finally {
      setSalvando(false);
    }
  };

  const acaoEnviar = () => comSalvo((id) => enviarOrcamentoAdmin(id));

  const acaoAprovar = (pagamento?: PagamentoAprovacaoInput) =>
    comSalvo(async (id) => {
      try {
        await aprovarOrcamentoAdmin(id, pagamento);
      } catch (err) {
        const p = pendenciasDe409(err);
        if (p) {
          setPendencias(p);
          return;
        }
        throw err;
      }
    });

  const confirmarAprovacao = (pagamento?: PagamentoAprovacaoInput) => {
    setAprovacaoAberta(false);
    void acaoAprovar(pagamento);
  };

  const confirmarRecusa = (motivo: string) => {
    setRecusaAberta(false);
    void comSalvo((id) => recusarOrcamentoAdmin(id, motivo));
  };

  // ---- render -------------------------------------------------------------
  if (carregando) {
    return (
      <div className={cardClasses}>
        <p className="text-sm text-muted-foreground">Carregando orçamento…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* stepper + status do autosave */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ol className="flex flex-wrap gap-2">
          {PASSOS.map((p) => {
            const ativo = p.passo === state.passo;
            const feito = p.passo < state.passo;
            return (
              <li key={p.passo}>
                <button
                  type="button"
                  onClick={() => irPara(p.passo)}
                  aria-current={ativo ? 'step' : undefined}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    ativo
                      ? 'border-primary bg-primary text-primary-foreground'
                      : feito
                        ? 'border-input bg-muted text-foreground hover:bg-muted/70'
                        : 'border-input bg-background text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {feito ? '✓ ' : ''}
                  {p.passo}. {p.titulo}
                </button>
              </li>
            );
          })}
        </ol>

        {autosave.status !== 'ocioso' ? (
          <p
            role="status"
            aria-live="polite"
            className={`flex flex-wrap items-center gap-2 text-xs font-medium ${
              autosave.status === 'erro'
                ? 'text-destructive'
                : 'text-muted-foreground'
            }`}
          >
            {autosave.status === 'salvando' ? (
              <>
                <span
                  aria-hidden="true"
                  className="inline-block size-3 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                Salvando rascunho…
              </>
            ) : null}
            {autosave.status === 'salvo' ? (
              <>
                <span aria-hidden="true">✓</span>
                Rascunho salvo às {formatarHora(autosave.ultimaSalvoEm)}
              </>
            ) : null}
            {autosave.status === 'erro' ? (
              <>
                <span aria-hidden="true">⚠</span>
                Rascunho não salvo: {autosave.erro}
                <button
                  type="button"
                  className="underline underline-offset-2 hover:no-underline"
                  onClick={tentarAutosaveNovamente}
                >
                  Tentar novamente
                </button>
              </>
            ) : null}
          </p>
        ) : null}
      </div>

      {/* passo ativo */}
      <div>
        {state.passo === 1 ? (
          <PassoClienteServico
            state={state}
            set={set}
            onListaVaziaChange={aoMudarListaVazia}
            edicao={orcamentoEdicao != null}
          />
        ) : null}
        {state.passo === 2 ? (
          <PassoCobertura
            state={state}
            set={set}
            onSalvar={salvarRascunhoAtividade}
            salvando={salvando}
            erroGlobal={erro}
            podeSugerirPagamento={status === null || status === 'RASCUNHO'}
          />
        ) : null}
        {state.passo === 3 ? (
          <PassoFichaResumo
            state={state}
            set={set}
            codigo={orcamentoEdicao?.codigo ?? null}
          />
        ) : null}
      </div>

      {erro ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      ) : null}

      {/* navegação */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            className={btnSecundarioClasses}
            onClick={onCancel}
            disabled={salvando}
          >
            Cancelar
          </button>
          {state.passo > 1 ? (
            <button
              type="button"
              className={btnSecundarioClasses}
              onClick={() =>
                setState((s) => ({ ...s, passo: (s.passo - 1) as PassoWizard }))
              }
              disabled={salvando}
            >
              Anterior
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {state.passo < 3 ? (
            <button
              type="button"
              className={btnPrimarioClasses}
              onClick={proximo}
              disabled={salvando}
            >
              Próximo
            </button>
          ) : (
            <>
              {podeEditar ? (
                <button
                  type="button"
                  className={btnSecundarioClasses}
                  onClick={acaoSalvar}
                  disabled={salvando}
                >
                  {salvando ? 'Salvando…' : orcamentoEdicao ? 'Salvar' : 'Salvar rascunho'}
                </button>
              ) : null}
              {podeEnviar ? (
                <button
                  type="button"
                  className={btnPrimarioClasses}
                  onClick={acaoEnviar}
                  disabled={salvando}
                >
                  Enviar
                </button>
              ) : null}
              {podeAprovar ? (
                <button
                  type="button"
                  className={btnPrimarioClasses}
                  onClick={() => setAprovacaoAberta(true)}
                  disabled={salvando}
                >
                  Aprovar
                </button>
              ) : null}
              {podeRecusar ? (
                <button
                  type="button"
                  className="rounded-lg border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive shadow-sm transition-colors hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-50"
                  onClick={() => setRecusaAberta(true)}
                  disabled={salvando}
                >
                  Recusar
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      <PendenciasAprovacaoModal
        aberto={pendencias !== null}
        pendencias={pendencias ?? undefined}
        onFechar={() => setPendencias(null)}
      />
      <RecusaOrcamentoModal
        aberto={recusaAberta}
        onConfirmar={confirmarRecusa}
        onFechar={() => setRecusaAberta(false)}
      />
      <AprovarOrcamentoModal
        aberto={aprovacaoAberta}
        valorTotal={totaisDoEstado(state).total}
        processando={salvando}
        onConfirmar={confirmarAprovacao}
        onFechar={() => setAprovacaoAberta(false)}
      />
    </div>
  );
}
