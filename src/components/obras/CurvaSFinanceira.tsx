// Cronograma financeiro — Curva S (somente leitura).
//
// Composição clássica de cronograma físico-financeiro: barras = desembolso
// mensal (R$) e linha = % acumulado no eixo direito. Os custos vêm por
// atividade (payload da obra, admin) e são distribuídos por mês pela
// lógica pura de `lib/curva-s.ts` (skill cronograma-obra, Etapa 5).
// Usado na aba "Cronograma" de ObraDetalhePage, abaixo do Gantt.

import { useMemo, type ReactNode } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { brl } from '../../lib/format';
import { calcularCurvaS, type AtividadeCusto } from '../../lib/curva-s';
import type { AtividadeGantt } from '../../lib/gantt';
import { formatarMoedaCompacta } from '../../lib/obras-analytics';

export interface CurvaSFinanceiraProps {
  /** Atividades do Gantt (datas). */
  atividades: AtividadeGantt[];
  /** Mapa `atividadeId → valor (R$)` (payload da obra, admin). */
  custos: Record<string, number>;
  /** Mensagem exibida quando não há nada para graficar. */
  vazio?: ReactNode;
}

const percentualBR = (v: number) => `${v.toFixed(1).replace('.', ',')}%`;

function Estatistica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="text-right">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{rotulo}</p>
      <p className="font-mono text-sm font-semibold text-foreground">{valor}</p>
    </div>
  );
}

export function CurvaSFinanceira({ atividades, custos, vazio }: CurvaSFinanceiraProps) {
  const comCusto = useMemo(
    () => atividades.filter((a) => (custos[a.id] ?? 0) > 0),
    [atividades, custos],
  );

  const periodos = useMemo(() => {
    const itens: AtividadeCusto[] = comCusto.map((a) => ({
      id: a.id,
      dataPrevista: a.dataPrevista,
      dataInicio: a.dataInicio,
      dataConclusao: a.dataConclusao,
      custo: custos[a.id],
    }));
    return calcularCurvaS(itens);
  }, [comCusto, custos]);

  if (periodos.length === 0) {
    const semCustos = comCusto.length === 0;
    return (
      <div className="rounded-lg border border-border/60 bg-muted/20 px-4 py-6 text-center text-sm text-muted-foreground">
        {vazio ??
          (semCustos
            ? 'Sem dados de custo por atividade para montar a curva S financeira.'
            : 'Nenhuma data de cronograma para distribuir os custos.')}
      </div>
    );
  }

  const total = periodos[periodos.length - 1].acumulado;
  const pico = periodos.reduce((max, p) => (p.desembolso > max.desembolso ? p : max), periodos[0]);

  return (
    <Card>
      <CardHeader className="pb-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">Cronograma financeiro — Curva S</CardTitle>
            <p className="text-xs text-muted-foreground">
              Desembolso mensal e avanço financeiro acumulado
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <Estatistica rotulo="Total distribuído" valor={brl(total)} />
            <Estatistica rotulo="Pico de desembolso" valor={`${pico.rotulo} · ${brl(pico.desembolso)}`} />
          </div>
        </div>

        {/* Legenda (spans — as únicas barras de ação do bloco são do Gantt) */}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-[2px] bg-primary" aria-hidden />
            Desembolso mensal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-success" aria-hidden />
            % acumulado
          </span>
        </div>
      </CardHeader>

      <CardContent>
        <div aria-label="Curva S financeira" role="img">
          <ResponsiveContainer height={280} width="100%">
            <ComposedChart data={periodos} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="rotulo" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                tickFormatter={(v: number) => formatarMoedaCompacta(v)}
                tickLine={false}
                width={72}
                yAxisId="rs"
              />
              <YAxis
                axisLine={false}
                domain={[0, 100]}
                orientation="right"
                tick={{ fontSize: 11 }}
                tickFormatter={(v: number) => `${v}%`}
                tickLine={false}
                width={44}
                yAxisId="pct"
              />
              <Tooltip
                formatter={(valor: unknown, nome: unknown) =>
                  nome === '% acumulado'
                    ? [percentualBR(Number(valor)), '% acumulado']
                    : [brl(Number(valor)), 'Desembolso mensal']
                }
                labelFormatter={(rotulo: unknown) => `Mês: ${String(rotulo)}`}
              />
              <Bar
                dataKey="desembolso"
                fill="var(--primary)"
                maxBarSize={48}
                name="Desembolso mensal"
                radius={[3, 3, 0, 0]}
                yAxisId="rs"
              />
              <Line
                activeDot={{ r: 4 }}
                dataKey="percentualAcumulado"
                dot={false}
                name="% acumulado"
                stroke="var(--success)"
                strokeWidth={2}
                yAxisId="pct"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Custo de cada atividade distribuído proporcionalmente à duração da sua janela
          prevista/executada.
        </p>
      </CardContent>
    </Card>
  );
}
