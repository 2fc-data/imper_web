import { useEffect, useState } from 'react';
import {
  listarAtendimentos,
  listarServicos,
  listarVisitas,
  obterAtendimento,
  type AtendimentoItem,
  type ServicoMarketing,
} from '../../lib/api';
import { formatarEnderecoCompleto } from '../../lib/format';
import type { Urgencia } from '../../schemas';
import {
  labelClasses,
  mapearItensParaAtividades,
  selectClasses,
  textareaClasses,
  type AtualizarEstado,
  type WizardState,
} from './tipos';

interface Props {
  state: WizardState;
  set: AtualizarEstado;
  /** Informa ao wizard que não há opções disponíveis (agendamento não realizado). */
  onListaVaziaChange?: (vazio: boolean) => void;
  /** Em edição a hidratação própria define visita/agendamento — não ligar aqui. */
  edicao?: boolean;
}

const URGENCIAS: { valor: Urgencia; rotulo: string }[] = [
  { valor: 'NORMAL', rotulo: 'Normal' },
  { valor: 'URGENTE', rotulo: 'Urgente' },
  { valor: 'URGENTISSIMO', rotulo: 'Urgentíssimo' },
];

/** Passo 1: atendimento, serviço de marketing, urgência e observações. */
export function PassoClienteServico({
  state,
  set,
  onListaVaziaChange,
  edicao,
}: Props) {
  const [atendimentos, setAtendimentos] = useState<AtendimentoItem[]>([]);
  const [servicos, setServicos] = useState<ServicoMarketing[]>([]);
  const [carregando, setCarregando] = useState(true);

  // Apenas atendimentos em ORCAMENTAMENTO: o gate 4 do backend exige esse
  // status para criar orçamento. (O parâmetro de filtro legado de agendamento
  // não existia na API e era ignorado — removido no T10.)
  useEffect(() => {
    let vivo = true;
    listarAtendimentos({ status: 'ORCAMENTAMENTO' })
      .then((r) => {
        if (vivo) setAtendimentos(r);
      })
      .catch(() => {})
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    listarServicos()
      .then((r) => {
        if (vivo) setServicos(r);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  // Em edição / abertura travada o atendimento atual pode não passar no filtro:
  // carrega separadamente para o <select> não exibir valor em branco.
  useEffect(() => {
    let vivo = true;
    const id = state.atendimentoId;
    if (carregando || id == null || atendimentos.some((a) => a.id === id))
      return;
    obterAtendimento(id)
      .then((item) => {
        if (vivo)
          setAtendimentos((lista) =>
            lista.some((a) => a.id === item.id) ? lista : [...lista, item],
          );
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [state.atendimentoId, atendimentos, carregando]);

  const listaVazia = !carregando && atendimentos.length === 0;
  useEffect(() => {
    onListaVaziaChange?.(listaVazia);
  }, [listaVazia, onListaVaziaChange]);

  // Wiring best-effort (T13): anexa a visita REALIZADA + agendamento do
  // atendimento escolhido. O gate 4 do backend exige essa coerência quando a
  // flag visitaSolicitada está true; sem visita realizada, limpa para null.
  useEffect(() => {
    if (edicao) return;
    const id = state.atendimentoId;
    if (!id) return;
    let cancelado = false;
    void Promise.all([obterAtendimento(id), listarVisitas({ atendimentoId: id })])
      .then(([item, visitas]) => {
        if (cancelado) return;
        const realizada = visitas.find(
          (v) => v.status === 'REALIZADA' && v.agendamentoId != null,
        );
        const proximaVisita = item.visitaSolicitada && realizada ? realizada.id : null;
        const proximoAgendamento =
          item.visitaSolicitada && realizada ? realizada.agendamentoId : null;
        const servicoDoAtendimento = item.servicoMarketingId ?? item.servicoMarketing?.id ?? null;
        
        // Se houver visita com itens ou atendimento com itens, e o wizard ainda não tiver atividades
        const itensDaVisita = realizada?.itens || [];
        const itensParaHerdar = itensDaVisita.length > 0 ? itensDaVisita : (item.itens || []);

        set((s) => {
          const mudarVisita =
            s.visitaId !== proximaVisita || s.agendamentoId !== proximoAgendamento;
          const mudarServico =
            s.servicoMarketingId == null && servicoDoAtendimento != null;
          const herdarAtividades =
            s.atividades.length === 0 && itensParaHerdar.length > 0;

          if (!mudarVisita && !mudarServico && !herdarAtividades) return s;
          return {
            ...s,
            ...(mudarVisita && {
              visitaId: proximaVisita,
              agendamentoId: proximoAgendamento,
            }),
            ...(mudarServico && { servicoMarketingId: servicoDoAtendimento }),
            ...(herdarAtividades && {
              atividades: mapearItensParaAtividades(itensParaHerdar),
            }),
          };
        });
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [state.atendimentoId, edicao, set]);

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className={labelClasses}>
          Atendimento <span className="text-destructive font-bold">*</span>
        </span>
        <select
          className={selectClasses}
          value={state.atendimentoId ?? ''}
          onChange={(e) => {
            const id = e.target.value ? Number(e.target.value) : null;
            const atendimento = atendimentos.find((a) => a.id === id);
            set((s) => {
              const novasObservacoes = atendimento?.descricao
                ? s.observacoes
                  ? `${s.observacoes}\n${atendimento.descricao}`
                  : atendimento.descricao
                : s.observacoes;
              return {
                ...s,
                atendimentoId: id,
                observacoes: novasObservacoes,
              };
            });
          }}
        >
          <option value="">
            {listaVazia
              ? 'Nenhum atendimento disponível…'
              : 'Selecione o atendimento…'}
          </option>
          {atendimentos.map((a) => (
            <option key={a.id} value={a.id}>
              {a.user?.nome ?? '—'} - {formatarEnderecoCompleto(a.agendamentos?.[0]?.endereco ?? null) || 'Sem endereço'}
            </option>
          ))}
        </select>
        {listaVazia && (
          <span className="text-xs text-destructive">
            Nenhum atendimento em orçamento disponível. Conduza o atendimento
            até a etapa de orçamento (após a visita realizada) para liberar a
            criação.
          </span>
        )}
      </label>

      <label className="flex flex-col gap-1">
        <span className={labelClasses}>Serviço de marketing (opcional)</span>
        <select
          className={selectClasses}
          value={state.servicoMarketingId ?? ''}
          onChange={(e) =>
            set((s) => ({
              ...s,
              servicoMarketingId: e.target.value
                ? Number(e.target.value)
                : null,
            }))
          }
        >
          <option value="">Nenhum</option>
          {servicos
            .filter((s) => s.ativo)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.titulo}
              </option>
            ))}
        </select>
      </label>

      <fieldset className="flex flex-col gap-1">
        <legend className={labelClasses}>Urgência</legend>
        <div className="flex gap-4">
          {URGENCIAS.map((u) => (
            <label
              key={u.valor}
              className="flex cursor-pointer items-center gap-1.5 text-sm"
            >
              <input
                type="radio"
                name="urgencia"
                value={u.valor}
                checked={state.urgencia === u.valor}
                onChange={() =>
                  set((s) => ({ ...s, urgencia: u.valor }))
                }
              />
              {u.rotulo}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className={labelClasses}>Observações</span>
        <textarea
          className={`${textareaClasses} min-h-24`}
          maxLength={2000}
          placeholder="Observações do orçamento…"
          value={state.observacoes}
          onChange={(e) =>
            set((s) => ({ ...s, observacoes: e.target.value }))
          }
        />
        <span className="text-right text-[10px] text-muted-foreground">
          {state.observacoes.length}/2000
        </span>
      </label>
    </div>
  );
}
