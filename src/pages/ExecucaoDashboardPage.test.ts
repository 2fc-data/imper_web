import { describe, expect, it } from 'vitest';
import {
  calcularValoresAtividade,
  classificarPrazoAtividade,
  formatarNomeCompletoObra,
} from './ExecucaoDashboardPage';

describe('formatarNomeCompletoObra', () => {
  it('formata código, nome do cliente e endereço completo', () => {
    expect(
      formatarNomeCompletoObra({
        id: 7,
        codigo: 'OBR-007',
        user: { nome: 'Maria Silva' },
        endereco: {
          logradouro: 'Rua das Flores',
          numero: '120',
          bairro: 'Centro',
          cidade: 'Campinas',
        },
      }),
    ).toBe('OBR-007 — Maria Silva · Rua das Flores, 120 — Centro — Campinas');
  });

  it('usa fallback quando obra não é informada', () => {
    expect(formatarNomeCompletoObra(null, 7)).toBe('Obra #7');
    expect(formatarNomeCompletoObra(null, null)).toBe('Obra —');
  });
});

describe('classificarPrazoAtividade', () => {
  const agora = new Date(2026, 11, 6, 12, 0, 0); // 06/12/2026 12:00

  it('classifica sem data, atrasada, hoje, semana e fora da janela', () => {
    expect(classificarPrazoAtividade(null, agora)).toBe('SEM_DATA');
    expect(classificarPrazoAtividade('2026-12-05T10:00:00', agora)).toBe(
      'ATRASADA',
    );
    expect(classificarPrazoAtividade('2026-12-06T18:00:00', agora)).toBe(
      'HOJE',
    );
    expect(classificarPrazoAtividade('2026-12-10T10:00:00', agora)).toBe(
      'SEMANA',
    );
    expect(classificarPrazoAtividade('2026-12-20T10:00:00', agora)).toBeNull();
  });
});

describe('calcularValoresAtividade', () => {
  it('rateia atividade, materiais, EPIs e mão de obra entre os colaboradores', () => {
    // linha = MO 60 + materiais 50 + EPIs 9,80 = 119,80
    expect(calcularValoresAtividade(60, 50, 119.8, 1)).toEqual({
      vlrAtividade: 119.8,
      vlrMateriais: 50,
      vlrEpis: 9.8,
      valorColaborador: 60,
    });

    const trio = calcularValoresAtividade(60, 50, 119.8, 3);
    expect(trio.vlrAtividade).toBeCloseTo(119.8 / 3, 2);
    expect(trio.vlrMateriais).toBeCloseTo(50 / 3, 2);
    expect(trio.vlrEpis).toBeCloseTo(9.8 / 3, 2);
    expect(trio.valorColaborador).toBeCloseTo(60 / 3, 2);
  });

  it('trata zero colaboradores como um só', () => {
    expect(calcularValoresAtividade(60, 50, 119.8, 0)).toEqual({
      vlrAtividade: 119.8,
      vlrMateriais: 50,
      vlrEpis: 9.8,
      valorColaborador: 60,
    });
  });

  it('zera EPIs quando a linha não tem folga e nunca retorna negativo', () => {
    expect(calcularValoresAtividade(60, 50, 110, 1).vlrEpis).toBe(0);
    expect(calcularValoresAtividade(400, 0, 300, 1).vlrEpis).toBe(0);
  });
});
