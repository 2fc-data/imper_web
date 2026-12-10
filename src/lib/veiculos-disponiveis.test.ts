import { describe, expect, it } from 'vitest';
import type { VeiculoOption } from './api/planejamento.js';
import {
  veiculoIndisponivelNaData,
  veiculosDisponiveis,
} from './veiculos-disponiveis.js';

const veiculo = (
  id: number,
  manutencoes?: VeiculoOption['manutencoes'],
): VeiculoOption => ({
  id,
  nome: `Veículo ${id}`,
  placa: `ABC-${id}000`,
  modelo: null,
  manutencoes,
});

describe('veiculoIndisponivelNaData', () => {
  it('não bloqueia quando não há data', () => {
    const manutencoes = [
      { data: '2026-11-10T00:00:00.000Z', dataSaida: null, status: 'EM_ANDAMENTO' },
    ];
    expect(veiculoIndisponivelNaData(manutencoes, null)).toBe(false);
    expect(veiculoIndisponivelNaData(manutencoes, '')).toBe(false);
  });

  it('não bloqueia quando não há manutenções', () => {
    expect(veiculoIndisponivelNaData([], '2026-11-10')).toBe(false);
    expect(veiculoIndisponivelNaData(undefined, '2026-11-10')).toBe(false);
  });

  it('bloqueia apenas dentro da janela data → dataSaida', () => {
    const manutencoes = [
      { data: '2026-11-10T00:00:00.000Z', dataSaida: '2026-11-13T00:00:00.000Z', status: 'PENDENTE' },
    ];
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-09')).toBe(false);
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-10')).toBe(true);
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-13')).toBe(true);
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-14')).toBe(false);
  });

  it('sem dataSaida bloqueia somente o dia da manutenção', () => {
    const manutencoes = [
      { data: '2026-11-10T00:00:00.000Z', dataSaida: null, status: 'PENDENTE' },
    ];
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-10')).toBe(true);
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-11')).toBe(false);
  });

  it('EM_ANDAMENTO sem dataSaida bloqueia até a conclusão', () => {
    const manutencoes = [
      { data: '2026-11-10T00:00:00.000Z', dataSaida: null, status: 'EM_ANDAMENTO' },
    ];
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-09')).toBe(false);
    expect(veiculoIndisponivelNaData(manutencoes, '2026-11-10')).toBe(true);
    expect(veiculoIndisponivelNaData(manutencoes, '2026-12-30')).toBe(true);
  });

  it('não bloqueia manutenções concluídas ou canceladas', () => {
    const concluida = [
      { data: '2026-11-10T00:00:00.000Z', dataSaida: '2026-11-12T00:00:00.000Z', status: 'CONCLUIDA' },
    ];
    const cancelada = [
      { data: '2026-11-10T00:00:00.000Z', dataSaida: null, status: 'CANCELADA' },
    ];
    expect(veiculoIndisponivelNaData(concluida, '2026-11-11')).toBe(false);
    expect(veiculoIndisponivelNaData(cancelada, '2026-11-10')).toBe(false);
  });
});

describe('veiculosDisponiveis', () => {
  const manutencaoNoDia = [
    { data: '2026-11-10T00:00:00.000Z', dataSaida: null, status: 'EM_ANDAMENTO' },
  ];

  it('sem data mostra todos os veículos', () => {
    const lista = [veiculo(1, manutencaoNoDia), veiculo(2)];
    expect(veiculosDisponiveis(lista, null, null).map((v) => v.id)).toEqual([1, 2]);
  });

  it('oculta o veículo em manutenção na data da atividade', () => {
    const lista = [veiculo(1, manutencaoNoDia), veiculo(2)];
    expect(
      veiculosDisponiveis(lista, '2026-11-10', null).map((v) => v.id),
    ).toEqual([2]);
  });

  it('mantém o veículo já selecionado, ainda que indisponível', () => {
    const lista = [veiculo(1, manutencaoNoDia), veiculo(2)];
    expect(
      veiculosDisponiveis(lista, '2026-11-10', 1).map((v) => v.id),
    ).toEqual([1, 2]);
  });

  it('não duplica o veículo já selecionado quando ele está disponível', () => {
    const lista = [veiculo(1, manutencaoNoDia), veiculo(2)];
    expect(
      veiculosDisponiveis(lista, '2026-11-10', 2).map((v) => v.id),
    ).toEqual([2]);
  });
});
