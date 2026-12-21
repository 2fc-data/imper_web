import { useId } from 'react';
import type { FormaPagamento } from '../../lib/api';
import { brl } from '../../lib/format';
import {
  calcularPreviaParcelas,
  ehFormaAVista,
  estadoPreferencia,
  FORMAS_PAGAMENTO,
  hojeIso,
  type PreferenciaPagamentoFormulario,
  type SugestaoPagamento,
} from './pagamento-aprovacao';
import {
  btnSecundarioClasses,
  dataBr,
  inputClasses,
  labelClasses,
} from '../orcamentos/tipos';

interface Props {
  valorTotal: number;
  valor: PreferenciaPagamentoFormulario;
  onChange: (valor: PreferenciaPagamentoFormulario) => void;
  /**
   * Sugestões do orçamento (portal): havendo alguma, o cliente escolhe
   * apenas entre elas (aceite restritivo — decisão 2 da spec) — sem o
   * grid livre de formas, sem o grid de 12 parcelas e sem "Limpar
   * pagamento".
   */
  sugestoes?: SugestaoPagamento[];
  /** Trava os controles durante um envio em andamento (compras). */
  disabled?: boolean;
}

const baseBotao =
  'rounded-lg border px-3 py-2 text-sm shadow-sm transition-elegant focus-gold disabled:cursor-not-allowed disabled:opacity-60';
const botaoAtivo = 'border-primary bg-primary/10 font-medium';
const botaoInativo = 'border-input hover:bg-muted';

/** Preferência de pagamento da aprovação (controlado; estado vive no pai). */
export function PagamentoOrcamentoForm({
  valorTotal,
  valor,
  onChange,
  sugestoes,
  disabled,
}: Props) {
  const dataId = useId().replace(/:/g, '');
  const estado = estadoPreferencia(valor);
  const avista = valor.formaPagamento ? ehFormaAVista(valor.formaPagamento) : false;

  // Defensivo: nunca calcular prévia com parcelas fora de 1..12 inteiras
  // (um valor enorme digitado não pode travar o render).
  const preview =
    valor.formaPagamento &&
    Number.isInteger(valor.numeroParcelas) &&
    valor.numeroParcelas >= 1 &&
    valor.numeroParcelas <= 12
      ? calcularPreviaParcelas(
          valorTotal,
          valor.numeroParcelas,
          valor.dataPrimeiraParcela,
        )
      : [];

  function escolherForma(forma: FormaPagamento) {
    if (forma === valor.formaPagamento) return;
    onChange({
      formaPagamento: forma,
      numeroParcelas: 1,
      dataPrimeiraParcela: valor.dataPrimeiraParcela,
    });
  }

  /** Restrito: aceita exatamente uma sugestão (forma + parcelas sugeridas). */
  function escolherSugestao(sg: SugestaoPagamento) {
    onChange({
      formaPagamento: sg.forma,
      numeroParcelas: sg.parcelas,
      dataPrimeiraParcela: '',
    });
  }

  const restrito = (sugestoes?.length ?? 0) > 0;

  function limpar() {
    onChange({
      formaPagamento: null,
      numeroParcelas: 1,
      dataPrimeiraParcela: '',
    });
  }

  let hintLimpar = 'Informe a data ou limpe o pagamento';
  if (estado === 'valido') {
    hintLimpar = 'Pagamento informado — limpe para aprovar sem pagamento';
  } else if (!valor.formaPagamento && valor.dataPrimeiraParcela) {
    hintLimpar = 'Escolha a forma de pagamento ou limpe o pagamento';
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-1.5">
        <legend className={labelClasses}>Forma de pagamento</legend>
        <div className="flex flex-wrap gap-1.5">
          {(restrito ? sugestoes! : FORMAS_PAGAMENTO).map((item) => {
            // No modo restrito cada item é uma SugestaoPagamento; no livre, uma forma.
            const forma = restrito
              ? (item as SugestaoPagamento).forma
              : (item as { valor: FormaPagamento }).valor;
            const rotulo = restrito
              ? FORMAS_PAGAMENTO.find((f) => f.valor === forma)?.rotulo ?? forma
              : (item as { rotulo: string }).rotulo;
            const observacao = restrito
              ? (item as SugestaoPagamento).observacao
              : '';
            const parcelas = restrito
              ? (item as SugestaoPagamento).parcelas
              : 1;
            const ativa = valor.formaPagamento === forma;
            return (
              <button
                key={restrito ? `${forma}-${parcelas}` : forma}
                type="button"
                className={`${baseBotao} ${ativa ? botaoAtivo : botaoInativo}`}
                disabled={disabled}
                onClick={() =>
                  restrito
                    ? escolherSugestao(item as SugestaoPagamento)
                    : escolherForma(forma)
                }
              >
                {rotulo}
                {restrito ? ` — ${parcelas}x` : ''}
                {observacao ? ` (${observacao})` : ''}
              </button>
            );
          })}
        </div>
        {restrito ? (
          <p className="text-xs text-muted-foreground">
            Escolha uma das formas de pagamento sugeridas.
          </p>
        ) : null}
      </fieldset>

      {valor.formaPagamento ? (
        <>
          <fieldset className="flex flex-col gap-1.5">
            <legend className={labelClasses}>Número de parcelas</legend>
            {restrito ? (
              <span className="inline-flex w-fit rounded-lg border border-input bg-muted px-3 py-2 text-sm font-medium">
                {avista
                  ? '1x (à vista)'
                  : `${valor.numeroParcelas}x (sugerido)`}
              </span>
            ) : avista ? (
              <span className="inline-flex w-fit rounded-lg border border-input bg-muted px-3 py-2 text-sm font-medium">
                1x (à vista)
              </span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                  const ativa = valor.numeroParcelas === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      className={`${baseBotao} ${ativa ? botaoAtivo : botaoInativo}`}
                      disabled={disabled}
                      onClick={() =>
                        onChange({ ...valor, numeroParcelas: n })
                      }
                    >
                      {n}x
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>

          <label className="flex flex-col gap-1" htmlFor={dataId}>
            <span className={labelClasses}>
              {valor.numeroParcelas > 1
                ? 'Data da 1ª parcela'
                : 'Data do pagamento'}
            </span>
            <input
              id={dataId}
              type="date"
              className={`${inputClasses} disabled:cursor-not-allowed disabled:opacity-60`}
              min={hojeIso()}
              disabled={disabled}
              value={valor.dataPrimeiraParcela}
              onChange={(e) =>
                onChange({ ...valor, dataPrimeiraParcela: e.target.value })
              }
            />
          </label>

          {preview.length > 0 ? (
            <div
              aria-live="polite"
              className="rounded-lg border bg-muted/40 px-3 py-2"
            >
              <p className="text-xs font-semibold">Prévia das parcelas</p>
              <ul className="mt-1 flex flex-col gap-0.5 text-sm">
                {preview.map((p) => (
                  <li key={p.numero} className="flex justify-between gap-2">
                    <span>
                      {p.numero}ª parcela
                      {p.vencimento ? ` — ${dataBr(p.vencimento)}` : ''}
                    </span>
                    <span>{brl(p.valor)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Total: {brl(valorTotal)} · Pré-visualização — sem juros ou
                taxas; valor = total ÷ parcelas (última pode diferir por
                centavos).
              </p>
            </div>
          ) : null}
        </>
      ) : null}

      {!restrito && estado !== 'vazio' ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{hintLimpar}</p>
          <button
            type="button"
            className={`${btnSecundarioClasses} disabled:cursor-not-allowed disabled:opacity-60`}
            disabled={disabled}
            onClick={limpar}
          >
            Limpar pagamento
          </button>
        </div>
      ) : null}
    </div>
  );
}
