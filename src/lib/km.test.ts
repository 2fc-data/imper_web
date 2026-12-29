import { describe, expect, it } from 'vitest';
import { resumoKmRecentePorVeiculo, serieKmDiarioPorVeiculo } from './km';

describe('resumoKmRecentePorVeiculo', () => {
  const ref = new Date(2026, 11, 29, 10, 0, 0); // 2026-12-29

  it('ordena veículos alfabeticamente e calcula KM(D-1) - KM(D-2)', () => {
    const veiculos = [
      { id: 1, nome: 'Uno Branco', placa: 'ZZZ-9999' },
      { id: 2, nome: 'Fiorino Prata', placa: 'AAA-1111' },
    ];
    const registros = [
      { id: 10, veiculoId: 2, data: '2026-12-27T18:00:00.000Z', odometro: 10000 },
      { id: 11, veiculoId: 2, data: '2026-12-28T18:00:00.000Z', odometro: 10085 },
      { id: 12, veiculoId: 1, data: '2026-12-27T18:00:00.000Z', odometro: 5000 },
      { id: 13, veiculoId: 1, data: '2026-12-28T18:00:00.000Z', odometro: 5042 },
    ];

    const res = resumoKmRecentePorVeiculo(veiculos, registros, ref);

    expect(res.map((r) => r.nome)).toEqual(['Fiorino Prata', 'Uno Branco']);
    expect(res[0]?.kmPercorrido).toBe(85);
    expect(res[0]?.usouFallback).toBe(false);
    expect(res[1]?.kmPercorrido).toBe(42);
    expect(res[1]?.usouFallback).toBe(false);
  });

  it('usa as duas últimas leituras quando faltar lançamento em D-1 ou D-2', () => {
    const veiculos = [{ id: 1, nome: 'Saveiro', placa: 'BBB-2222' }];
    const registros = [
      { id: 1, veiculoId: 1, data: '2026-12-20T18:00:00.000Z', odometro: 2000 },
      { id: 2, veiculoId: 1, data: '2026-12-24T18:00:00.000Z', odometro: 2130 },
    ];

    const res = resumoKmRecentePorVeiculo(veiculos, registros, ref);

    expect(res[0]?.kmPercorrido).toBe(130);
    expect(res[0]?.usouFallback).toBe(true);
  });

  it('retorna null quando houver menos de 2 registros', () => {
    const veiculos = [{ id: 1, nome: 'Kombi', placa: 'CCC-3333' }];
    const registros = [
      { id: 1, veiculoId: 1, data: '2026-12-28T18:00:00.000Z', odometro: 900 },
    ];

    const res = resumoKmRecentePorVeiculo(veiculos, registros, ref);

    expect(res[0]?.kmPercorrido).toBeNull();
  });
});

describe('serieKmDiarioPorVeiculo', () => {
  it('agrupa km diário por veículo em ordem alfabética e preenche dias sem registro com 0', () => {
    const veiculos = [
      { id: 1, nome: 'Uno', placa: 'ZZZ-9999' },
      { id: 2, nome: 'Fiorino', placa: 'AAA-1111' },
    ];
    const registros = [
      { veiculoId: 2, data: '2026-12-27T18:00:00.000Z', kmPercorrido: 60 },
      { veiculoId: 1, data: '2026-12-28T18:00:00.000Z', kmPercorrido: 95 },
    ];

    const res = serieKmDiarioPorVeiculo(veiculos, registros);

    expect(res.veiculosSeries.map((v) => v.nome)).toEqual(['Fiorino', 'Uno']);
    expect(res.pontos).toHaveLength(2);
    expect(res.pontos[0]).toMatchObject({
      data: '27/12',
      v_2: 60,
      v_1: 0,
    });
    expect(res.pontos[1]).toMatchObject({
      data: '28/12',
      v_2: 0,
      v_1: 95,
    });
    expect(res.picoDiario).toEqual({
      rotulo: 'Uno (ZZZ-9999)',
      dataLabel: '28/12/2026',
      km: 95,
    });
  });
});
