import { describe, expect, it } from 'vitest';
import {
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
