import { describe, expect, it } from 'vitest';
import {
  calcularPreviaParcelas,
  ehFormaAVista,
  estadoPreferencia,
  hojeIso,
  PREFERENCIA_VAZIA,
  rotuloFormaPagamento,
} from './pagamento-aprovacao';

describe('calcularPreviaParcelas', () => {
  it('divide 100 em 3x com resto na última parcela', () => {
    const parcelas = calcularPreviaParcelas(100, 3, '2027-01-10');
    expect(parcelas.map((p) => p.valor)).toEqual([33.33, 33.33, 33.34]);
    expect(parcelas.map((p) => p.numero)).toEqual([1, 2, 3]);
  });

  it('clampa o dia ao último dia do mês (bissexto) sem drift', () => {
    const parcelas = calcularPreviaParcelas(300, 3, '2028-01-31');
    expect(parcelas.map((p) => p.vencimento)).toEqual([
      '2028-01-31',
      '2028-02-29',
      '2028-03-31',
    ]);
  });

  it('sem data → vencimentos null', () => {
    const parcelas = calcularPreviaParcelas(100, 2, '');
    expect(parcelas.map((p) => p.vencimento)).toEqual([null, null]);
    expect(parcelas.map((p) => p.valor)).toEqual([50, 50]);
  });

  it('1x → uma parcela com valor igual ao total', () => {
    const parcelas = calcularPreviaParcelas(75.5, 1, '2027-01-10');
    expect(parcelas).toHaveLength(1);
    expect(parcelas[0].valor).toBe(75.5);
  });

  it('12x → 12 parcelas somando o total', () => {
    const total = 100;
    const parcelas = calcularPreviaParcelas(total, 12, '2027-01-10');
    expect(parcelas).toHaveLength(12);
    const soma = parcelas.reduce((acc, p) => acc + p.valor, 0);
    expect(soma).toBeCloseTo(total, 2);
  });

  it('2.5 parcelas trunca para 2 parcelas somando o total', () => {
    const parcelas = calcularPreviaParcelas(100, 2.5, '2027-01-10');
    expect(parcelas.map((p) => p.valor)).toEqual([50, 50]);
  });

  it('0 parcelas → []', () => {
    expect(calcularPreviaParcelas(100, 0, '2027-01-10')).toEqual([]);
  });

  it('NaN parcelas → []', () => {
    expect(calcularPreviaParcelas(100, NaN, '2027-01-10')).toEqual([]);
  });

  it('virada de dezembro para janeiro avança o ano', () => {
    const parcelas = calcularPreviaParcelas(200, 2, '2027-12-31');
    expect(parcelas.map((p) => p.vencimento)).toEqual([
      '2027-12-31',
      '2028-01-31',
    ]);
  });
});

describe('estadoPreferencia', () => {
  it('PREFERENCIA_VAZIA → vazio', () => {
    expect(estadoPreferencia(PREFERENCIA_VAZIA)).toBe('vazio');
  });

  it('forma sem data → parcial', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'PIX',
        numeroParcelas: 1,
        dataPrimeiraParcela: '',
      }),
    ).toBe('parcial');
  });

  it('DINHEIRO 3x com data → parcial (à vista parcelado)', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'DINHEIRO',
        numeroParcelas: 3,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });

  it('PIX 12x com data → valido', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'PIX',
        numeroParcelas: 12,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('valido');
  });

  it('DINHEIRO 1x com data → valido', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'DINHEIRO',
        numeroParcelas: 1,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('valido');
  });

  it('PIX 2.5x com data → parcial (parcelas não inteiras)', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'PIX',
        numeroParcelas: 2.5,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });

  it('PIX NaN parcelas com data → parcial', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'PIX',
        numeroParcelas: NaN,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });

  it('PIX 0 parcelas com data → parcial', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'PIX',
        numeroParcelas: 0,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });

  it('PIX 13x com data → parcial', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'PIX',
        numeroParcelas: 13,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });

  it('data sem forma → parcial', () => {
    expect(
      estadoPreferencia({
        formaPagamento: null,
        numeroParcelas: 1,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });

  it('CARTAO_DEBITO 2x com data → parcial (à vista parcelado)', () => {
    expect(
      estadoPreferencia({
        formaPagamento: 'CARTAO_DEBITO',
        numeroParcelas: 2,
        dataPrimeiraParcela: '2027-01-10',
      }),
    ).toBe('parcial');
  });
});

describe('hojeIso', () => {
  it('retorna a data local (construção ao meio-dia local independente de TZ)', () => {
    expect(hojeIso(new Date(2027, 0, 15, 12, 0, 0))).toBe('2027-01-15');
  });
});

describe('ehFormaAVista / rotuloFormaPagamento', () => {
  it('reconhece formas à vista', () => {
    expect(ehFormaAVista('DINHEIRO')).toBe(true);
    expect(ehFormaAVista('CARTAO_DEBITO')).toBe(true);
    expect(ehFormaAVista('TRANSFERENCIA')).toBe(true);
    expect(ehFormaAVista('PIX')).toBe(false);
    expect(ehFormaAVista('BOLETO')).toBe(false);
    expect(ehFormaAVista('CARTAO_CREDITO')).toBe(false);
  });

  it('retorna rótulos em português', () => {
    expect(rotuloFormaPagamento('DINHEIRO')).toBe('Dinheiro');
    expect(rotuloFormaPagamento('PIX')).toBe('Pix');
    expect(rotuloFormaPagamento('CARTAO_CREDITO')).toBe('Cartão de Crédito');
  });
});
