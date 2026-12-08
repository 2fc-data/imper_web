import { describe, expect, it } from 'vitest';
import { calcularCurvaS, custosPorAtividade, type AtividadeCusto } from './curva-s';

const atividade = (sobre: Partial<AtividadeCusto> = {}): AtividadeCusto => ({
  id: 'a1',
  dataPrevista: null,
  dataInicio: null,
  dataConclusao: null,
  custo: 0,
  ...sobre,
});

describe('calcularCurvaS', () => {
  it('retorna vazio sem custos datados', () => {
    expect(calcularCurvaS([])).toEqual([]);
    expect(
      calcularCurvaS([atividade({ dataPrevista: '2026-03-10', custo: 0 })]),
    ).toEqual([]);
    expect(
      calcularCurvaS([atividade({ dataPrevista: null, custo: 5000 })]),
    ).toEqual([]);
  });

  it('distribui um custo de período único em um só mês', () => {
    const periodos = calcularCurvaS([
      atividade({ dataPrevista: '2026-03-10', dataConclusao: '2026-03-20', custo: 1100 }),
    ]);

    expect(periodos).toHaveLength(1);
    expect(periodos[0].chave).toBe('2026-03');
    expect(periodos[0].rotulo).toBe('03/26');
    expect(periodos[0].desembolso).toBeCloseTo(1100, 6);
    expect(periodos[0].acumulado).toBeCloseTo(1100, 6);
    expect(periodos[0].percentualAcumulado).toBeCloseTo(100, 6);
  });

  it('rateia o custo proporcionalmente aos dias em cada mês', () => {
    // 31/01 → 01/02 = 2 dias: 1 dia em jan, 1 dia em fev.
    const periodos = calcularCurvaS([
      atividade({ dataInicio: '2026-01-31', dataConclusao: '2026-02-01', custo: 2000 }),
    ]);

    expect(periodos.map((p) => p.chave)).toEqual(['2026-01', '2026-02']);
    expect(periodos[0].desembolso).toBeCloseTo(1000, 6);
    expect(periodos[1].desembolso).toBeCloseTo(1000, 6);
    expect(periodos[1].percentualAcumulado).toBeCloseTo(100, 6);
  });

  it('preenche meses intermediários zerados e acumula progressivamente', () => {
    const periodos = calcularCurvaS([
      atividade({ id: 'a', dataPrevista: '2026-01-05', dataConclusao: '2026-01-05', custo: 500 }),
      atividade({ id: 'b', dataPrevista: '2026-03-05', dataConclusao: '2026-03-05', custo: 1500 }),
    ]);

    expect(periodos.map((p) => p.chave)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(periodos[1].desembolso).toBe(0);
    expect(periodos[1].acumulado).toBe(500);
    expect(periodos[2].acumulado).toBeCloseTo(2000, 6);
    expect(periodos[2].percentualAcumulado).toBeCloseTo(100, 6);
  });

  it('usa apenas dataPrevista quando não há execução (custo todo naquele mês)', () => {
    const periodos = calcularCurvaS([atividade({ dataPrevista: '2026-05-15', custo: 900 })]);

    expect(periodos).toHaveLength(1);
    expect(periodos[0].chave).toBe('2026-05');
    expect(periodos[0].desembolso).toBeCloseTo(900, 6);
  });

  it('ordena atividades fora de ordem cronológica', () => {
    const periodos = calcularCurvaS([
      atividade({ id: 'tarde', dataPrevista: '2026-06-01', dataConclusao: '2026-06-01', custo: 300 }),
      atividade({ id: 'cedo', dataPrevista: '2026-02-01', dataConclusao: '2026-02-01', custo: 700 }),
    ]);

    expect(periodos.map((p) => p.chave)).toEqual([
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
    ]);
    expect(periodos[0].percentualAcumulado).toBeCloseTo(70, 6);
    expect(periodos[4].percentualAcumulado).toBeCloseTo(100, 6);
  });
});

describe('custosPorAtividade', () => {
  it('ignora canceladas, inativas e valores não positivos', () => {
    const custos = custosPorAtividade([
      {
        atividades: [
          { id: 'ok', linhaValorTotal: 1000 },
          { id: 'cancelada', linhaValorTotal: 500, cancelada: true },
          { id: 'zero', linhaValorTotal: 0 },
        ],
      },
      { atividades: [{ id: 'texto', linhaValorTotal: '250.5' }] },
    ]);

    expect(custos).toEqual({ ok: 1000, texto: 250.5 });
  });
});
