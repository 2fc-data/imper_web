import { useEffect, useState } from 'react';
import type { AtendimentoItem, FichaInput } from '../../lib/api';
import { obterAtendimento } from '../../lib/api';
import logoImper from '../../assets/logo_imper.webp';
import { EMPRESA, empresaContatoLinha } from '../../lib/empresa';
import { brl, formatarEnderecoCompleto, telefoneWhatsApp } from '../../lib/format';
import {
  atualizarFicha,
  atividadesEmOrdemDeAdicao,
  btnPrimarioClasses,
  btnSecundarioClasses,
  cardClasses,
  dataBr,
  diasDeValidade,
  inputClasses,
  labelClasses,
  OPCOES_VALIDADE,
  selectClasses,
  subtotalLinha,
  textareaClasses,
  totaisDoEstado,
  validadeDiasParaData,
  type AtualizarEstado,
  type WizardState,
} from './tipos';
import { rotuloFormaPagamento } from '../pagamentos/pagamento-aprovacao';
import { round2, valorComDesconto } from '../../lib/orcamento-calculo';

/** Formata o pct no padrão BR ("12,5"), como no editor do passo 2. */
function pctFmt(pct: number): string {
  return String(pct).replace('.', ',');
}

interface Props {
  state: WizardState;
  set: AtualizarEstado;
  /** Nº do orçamento (código); vazio em orçamento novo. */
  codigo?: string | null;
}

/** Passo 3: validade + análise crítica de riscos + relatório somente-leitura. */
export function PassoFichaResumo({ state, set, codigo }: Props) {
  const [atendimento, setAtendimento] = useState<AtendimentoItem | null>(null);
  const totais = totaisDoEstado(state);
  const ficha = state.ficha;
  const f = (patch: Partial<FichaInput>) =>
    set((s) => atualizarFicha(s, patch));

  useEffect(() => {
    if (state.atendimentoId == null) {
      setAtendimento(null);
      return;
    }
    let cancelado = false;
    obterAtendimento(state.atendimentoId)
      .then((a) => {
        if (!cancelado) setAtendimento(a);
      })
      .catch(() => {
        if (!cancelado) setAtendimento(null);
      });
    return () => {
      cancelado = true;
    };
  }, [state.atendimentoId]);

  const diasSelecionados = diasDeValidade(state.validade);
  const agendamento =
    atendimento?.agendamentos?.find((ag) => ag.id === state.agendamentoId) ??
    atendimento?.agendamentos?.find((ag) => ag.endereco) ??
    null;
  const enderecoTexto = formatarEnderecoCompleto(agendamento?.endereco ?? null);
  const clienteNome = atendimento?.user?.nome ?? '—';
  const clienteTel = atendimento?.user?.telefone ?? null;
  const clienteEmail = atendimento?.user?.email ?? null;

  const linhas = ([1, 2, 3] as const).map((n) => {
    const risco = (ficha[`risco${n}`] as string | null) ?? '';
    const acao = (ficha[`acao${n}`] as string | null) ?? '';
    return {
      n,
      risco,
      acao,
      preenchido: Boolean(risco.trim() || acao.trim()),
      completo: Boolean(risco.trim() && acao.trim()),
    };
  });
  const totalPares = linhas.filter((l) => l.completo).length;
  const algumPreenchido = linhas.some((l) => l.preenchido);
  const algumVazio = linhas.some((l) => !l.preenchido);
  // slots editáveis: todos até 3 pares; esconde vazios após o último preenchido
  const slotsVisiveis = linhas.filter((l, i) => {
    if (l.preenchido) return true;
    return linhas.slice(0, i).some((p) => p.preenchido) || !algumPreenchido;
  });

  // Nota do resumo: só faz sentido citar um único % quando todos os blocos
  // com desconto compartilham o mesmo pct.
  const pctsComDesconto = state.atividades.flatMap((a) =>
    a.linhas.flatMap((l) => [l.materiaisDescontoPct, l.episDescontoPct]),
  ).filter((p): p is number => p != null && p > 0);
  const pctDescontoUniforme =
    pctsComDesconto.length > 0 &&
    pctsComDesconto.every((p) => p === pctsComDesconto[0])
      ? pctsComDesconto[0]
      : null;

  const textoResumo = [
    `Olá! Segue o orçamento${codigo ? ` nº ${codigo}` : ''} da Imper.`,
    clienteNome !== '—' ? `Cliente: ${clienteNome}` : null,
    enderecoTexto ? `Endereço: ${enderecoTexto}` : null,
    `Validade: ${dataBr(state.validade)}`,
    `Mão de obra: ${brl(totais.valorMO)}`,
    `Materiais: ${brl(totais.valorMateriais)}`,
    `EPIs: ${brl(totais.valorEpis)}`,
    totais.valorDespesas > 0
      ? `Despesas adicionais: ${brl(totais.valorDespesas)}`
      : null,
    `Total: ${brl(totais.total)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const wa = telefoneWhatsApp(clienteTel);
  const mailtoHref =
    clienteEmail != null && clienteEmail !== ''
      ? `mailto:${encodeURIComponent(clienteEmail)}?subject=${encodeURIComponent(
        `Orçamento ${codigo ?? ''} — Imper`.trim(),
      )}&body=${encodeURIComponent(textoResumo)}`
      : null;

  const baixarPdf = async () => {
    const { gerarPdfOrcamento } = await import('../../lib/export/orcamento-pdf');
    const { materiaisValor, episValor, moValorTotal } = await import(
      '../../lib/orcamento-calculo'
    );
    const ordemAdicao = atividadesEmOrdemDeAdicao(state.atividades);
    const linhasPdf = ordemAdicao.flatMap((a) =>
      a.linhas.map((l, li) => {
        return {
          etapa: li === 0 ? a.etapaNome : '',
          subServico: li === 0 ? a.subServicoNome : '',
          descricao: l.titulo
            ? l.descricao
              ? `${l.titulo} — ${l.descricao}`
              : l.titulo
            : l.descricao || l.objetoNome,
          quantidade: l.quantidade != null ? String(l.quantidade) : '—',
          mo: moValorTotal(l),
          materiais: materiaisValor(
            l.materiais.map((m) => ({
              quantidade: m.quantidade,
              custoUnitario: m.custoUnitario ?? 0,
            })),
            l.materiaisDescontoPct,
          ),
          materiaisDescontoPct: l.materiaisDescontoPct ?? null,
          epis: episValor(
            (l.epis ?? []).map((e) => ({
              quantidade: e.quantidade,
              custoUnitario: e.custoUnitario ?? 0,
            })),
            l.episDescontoPct,
          ),
          episDescontoPct: l.episDescontoPct ?? null,
          subtotal: subtotalLinha(l),
        };
      }),
    );
    await gerarPdfOrcamento({
      codigo,
      clienteNome,
      clienteTelefone: clienteTel,
      clienteEmail,
      endereco: enderecoTexto,
      urgencia: state.urgencia,
      validade: state.validade,
      observacoes: state.observacoes,
      linhas: linhasPdf,
      totais,
      riscos: linhas.filter((l) => l.completo).map((l) => ({
        risco: String(ficha[`risco${l.n}`] ?? ''),
        acao: String(ficha[`acao${l.n}`] ?? ''),
      })),
      cuidados: (ficha.cuidados ?? []).filter(Boolean),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Validade */}
      <section className={cardClasses}>
        <h3 className="mb-3 text-sm font-semibold">Validade da proposta</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className={labelClasses}>
              Validade <span className="text-destructive font-bold">*</span>
            </span>
            <select
              className={selectClasses}
              value={diasSelecionados ?? ''}
              onChange={(e) => {
                const dias = e.target.value ? Number(e.target.value) : null;
                set((s) => ({
                  ...s,
                  validade: dias != null ? validadeDiasParaData(dias) : '',
                }));
              }}
            >
              <option value="">—</option>
              {OPCOES_VALIDADE.map((d) => (
                <option key={d} value={d}>
                  {d} dias
                </option>
              ))}
              {diasSelecionados == null && state.validade ? (
                <option value={state.validade} hidden>
                  {dataBr(state.validade)} (custom)
                </option>
              ) : null}
            </select>
          </label>
          <div className="flex flex-col justify-end pb-1 text-sm text-muted-foreground">
            Válida até <strong className="text-foreground">{dataBr(state.validade)}</strong>
          </div>
        </div>
      </section>

      {/* Análise crítica de riscos (editável) */}
      <section className={cardClasses}>
        <h3 className="mb-1 text-sm font-semibold">Análise crítica de riscos</h3>
        <p className="mb-3 text-xs text-muted-foreground">
          Cada risco deve ter a ação correspondente (pareados). Máximo de 3.
        </p>
        <div className="flex flex-col gap-3">
          {slotsVisiveis.map(({ n, risco, acao }) => (
            <div key={n} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <label className="flex flex-col gap-1">
                <span className={labelClasses}>Risco {n}</span>
                <input
                  className={inputClasses}
                  type="text"
                  value={risco}
                  onChange={(e) =>
                    f({ [`risco${n}`]: e.target.value || null } as Partial<FichaInput>)
                  }
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelClasses}>Ação {n}</span>
                <input
                  className={inputClasses}
                  type="text"
                  value={acao}
                  onChange={(e) =>
                    f({ [`acao${n}`]: e.target.value || null } as Partial<FichaInput>)
                  }
                />
              </label>
              <button
                type="button"
                className="self-end pb-2 text-xs text-destructive hover:underline"
                onClick={() =>
                  f({
                    [`risco${n}`]: null,
                    [`acao${n}`]: null,
                  } as Partial<FichaInput>)
                }
                aria-label={`Remover risco ${n}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        {totalPares < 3 && algumPreenchido && algumVazio ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Preencha o próximo par risco/ação abaixo (máx. 3).
          </p>
        ) : null}
        <label className="mt-4 flex flex-col gap-1">
          <span className={labelClasses}>Cuidados (um por linha)</span>
          <textarea
            className={`${textareaClasses} min-h-20`}
            placeholder={'Ex.:\nProteger o piso antes de iniciar\nVentilar o ambiente'}
            value={(ficha.cuidados ?? []).join('\n')}
            onChange={(e) =>
              f({
                cuidados: e.target.value === '' ? undefined : e.target.value.split('\n'),
              })
            }
          />
        </label>
      </section>

      {/* Botões de envio */}
      <section className={`${cardClasses} print:hidden`}>
        <h3 className="mb-3 text-sm font-semibold">Enviar</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btnPrimarioClasses}
            onClick={() => window.print()}
          >
            Imprimir / PDF
          </button>
          <button
            type="button"
            className={btnSecundarioClasses}
            onClick={() => void baixarPdf()}
          >
            Baixar PDF
          </button>
          {wa ? (
            <a
              className={`${btnSecundarioClasses} inline-flex items-center`}
              href={`https://wa.me/${wa}?text=${encodeURIComponent(textoResumo)}`}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
          ) : null}
          {mailtoHref ? (
            <a
              className={`${btnSecundarioClasses} inline-flex items-center`}
              href={mailtoHref}
            >
              E-mail
            </a>
          ) : null}
        </div>
      </section>

      {/* Relatório somente-leitura — folha A4 (idêntica ao PDF) */}
      <section
        className="relatorio-print mx-auto w-[210mm] max-w-full bg-white p-[15mm] text-sm text-black shadow"
        aria-label="Relatório do orçamento"
      >
        <header className="mb-3 flex items-start justify-between gap-4 border-b border-neutral-300 pb-3">
          <div className="flex min-w-0 items-start gap-3">
            <img
              src={logoImper}
              alt={EMPRESA.nome}
              className="h-27 w-auto shrink-0 no-print-hide"
            />
            <div className="min-w-0 text-[11px] leading-snug text-neutral-700">
              <p className="text-sm font-semibold text-black">{EMPRESA.nome}</p>
              <p>{EMPRESA.tagline}</p>
              <p>CNPJ {EMPRESA.cnpj}</p>
              <p>
                {EMPRESA.endereco} — {EMPRESA.cidade}
              </p>
              <p className="text-[10px]">{empresaContatoLinha()}</p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] uppercase tracking-wide text-neutral-500">
              Proposta de orçamento
            </p>
            <p className="text-base font-semibold text-black">
              {codigo ? `Nº ${codigo}` : 'Nº — (novo)'}
            </p>
            <p className="mt-1 text-[10px] text-neutral-500">
              Emitido em {dataBr(new Date().toISOString().slice(0, 10))}
            </p>
            <p className="text-[10px] text-neutral-500">
              Válida até{' '}
              <strong className="text-black">{dataBr(state.validade)}</strong>
            </p>
          </div>
        </header>

        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
              Cliente
            </p>
            <p>{clienteNome}</p>
            {clienteTel ? <p className="text-neutral-600">{clienteTel}</p> : null}
            {clienteEmail ? (
              <p className="text-neutral-600">{clienteEmail}</p>
            ) : null}
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
              Endereço
            </p>
            <p>{enderecoTexto || '—'}</p>
            <p className="mt-1 text-[11px] text-neutral-600">
              Urgência: <strong className="text-black">{state.urgencia}</strong>
            </p>
          </div>
        </div>

        {state.observacoes.trim() ? (
          <div className="mb-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
              Observações
            </p>
            <p className="whitespace-pre-wrap">{state.observacoes}</p>
          </div>
        ) : null}

        <h4 className="mb-2 text-sm font-semibold">Atividades</h4>
        <div className="mb-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-400 text-neutral-600">
                <th className="py-1 pr-2 font-semibold">Etapa › Serviço</th>
                <th className="py-1 pr-2 font-semibold">Descrição</th>
                <th className="py-1 pr-2 text-right font-semibold">Qtd.</th>
                <th className="py-1 pr-2 text-right font-semibold">MO</th>
                <th className="py-1 pr-2 text-right font-semibold">Materiais</th>
                <th className="py-1 pr-2 text-right font-semibold">EPIs</th>
                <th className="py-1 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {atividadesEmOrdemDeAdicao(state.atividades).flatMap((a, ai) =>
                a.linhas.map((l, li) => {
                  const matsBruto = l.materiais.reduce(
                    (acc, m) => acc + m.quantidade * (m.custoUnitario ?? 0),
                    0,
                  );
                  const episBruto = (l.epis ?? []).reduce(
                    (acc, e) => acc + e.quantidade * (e.custoUnitario ?? 0),
                    0,
                  );
                  const matsPct = l.materiaisDescontoPct ?? 0;
                  const episPct = l.episDescontoPct ?? 0;
                  const mats = valorComDesconto(matsBruto, matsPct);
                  const epis = valorComDesconto(episBruto, episPct);
                  const matsDesc = round2(matsBruto - mats);
                  const episDesc = round2(episBruto - epis);
                  const mo =
                    l.moPessoas != null && l.moHoras != null && l.moValorHora != null
                      ? l.moPessoas * l.moHoras * l.moValorHora
                      : 0;
                  return (
                    <tr key={`${ai}-${li}`} className="border-b align-top">
                      <td className="py-1.5 pr-2">
                        {li === 0 ? (
                          <span className="font-medium">
                            {a.etapaNome} › {a.subServicoNome}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-1.5 pr-2">
                        {l.titulo ? (
                          <div className="text-xs font-semibold uppercase tracking-wide text-foreground">
                            {l.titulo}
                          </div>
                        ) : null}
                        <div>{l.descricao || l.objetoNome}</div>
                      </td>
                      <td className="py-1.5 pr-2 text-right">
                        {l.quantidade ?? '—'}
                      </td>
                      <td className="py-1.5 pr-2 text-right">{brl(mo)}</td>
                      <td className="py-1.5 pr-2 text-right">
                        <div>{brl(mats)}</div>
                        {matsPct > 0 ? (
                          <div className="text-[10px] font-normal text-neutral-500">
                            Desconto {pctFmt(matsPct)}% (−{brl(matsDesc)})
                          </div>
                        ) : null}
                      </td>
                      <td className="py-1.5 pr-2 text-right">
                        <div>{brl(epis)}</div>
                        {episPct > 0 ? (
                          <div className="text-[10px] font-normal text-neutral-500">
                            Desconto {pctFmt(episPct)}% (−{brl(episDesc)})
                          </div>
                        ) : null}
                      </td>
                      <td className="py-1.5 text-right font-medium">
                        {brl(subtotalLinha(l))}
                      </td>
                    </tr>
                  );
                }),
              )}
              {state.atividades.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-3 text-center text-neutral-500">
                    Nenhuma atividade.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="mb-4 ml-auto max-w-xs text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-600">Mão de obra</span>
            <span>{brl(totais.valorMO)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-600">Materiais</span>
            <span>{brl(totais.valorMateriais)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-600">EPIs</span>
            <span>{brl(totais.valorEpis)}</span>
          </div>
          {totais.valorDespesas > 0 ? (
            <div className="flex justify-between">
              <span className="text-neutral-600">Despesas adicionais</span>
              <span>{brl(totais.valorDespesas)}</span>
            </div>
          ) : null}
          <div className="mt-1 flex justify-between border-t border-neutral-400 pt-1 text-base font-semibold">
            <span>Total</span>
            <span>{brl(totais.total)}</span>
          </div>
          {pctDescontoUniforme != null ? (
            <p className="mt-1 text-right text-xs italic text-neutral-500">
              Desconto de {pctFmt(pctDescontoUniforme)}% aplicado
            </p>
          ) : null}
        </div>

        {state.sugestoesPagamento.length > 0 ? (
          <div className="mb-4 border-t border-neutral-300 pt-3">
            <h4 className="mb-1 text-sm font-semibold">Condições de pagamento</h4>
            <ul className="flex list-disc flex-col gap-1 pl-4 text-xs">
              {state.sugestoesPagamento.map((sg, i) => (
                <li key={i}>
                  {rotuloFormaPagamento(sg.forma)} —{' '}
                  {sg.parcelas === 1 ? 'à vista' : `até ${sg.parcelas}x`}
                  {sg.observacao ? ` — ${sg.observacao}` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {totalPares > 0 ? (
          <div className="border-t border-neutral-300 pt-3">
            <h4 className="mb-1 text-sm font-semibold">Análise crítica de riscos</h4>
            <ul className="flex list-disc flex-col gap-1 pl-4 text-xs">
              {linhas
                .filter((l) => l.completo)
                .map((l) => (
                  <li key={l.n}>
                    <strong>{ficha[`risco${l.n}`]}</strong> → {ficha[`acao${l.n}`]}
                  </li>
                ))}
            </ul>
          </div>
        ) : null}

        {(ficha.cuidados ?? []).filter(Boolean).length > 0 ? (
          <div className="mt-3 border-t border-neutral-300 pt-3">
            <h4 className="mb-1 text-sm font-semibold">Cuidados</h4>
            <ul className="flex list-disc flex-col gap-1 pl-4 text-xs">
              {(ficha.cuidados ?? []).filter(Boolean).map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
