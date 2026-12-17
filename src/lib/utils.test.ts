import { describe, expect, it } from 'vitest';
import { rotuloUnidadeMedida } from './utils';

describe('rotuloUnidadeMedida', () => {
  it('exibe "NOME - descrição" quando há descrição', () => {
    expect(rotuloUnidadeMedida({ nome: 'BALDE 18L', descricao: 'Balde plástico 18 litros' })).toBe(
      'BALDE 18L - Balde plástico 18 litros',
    );
  });

  it('devolve só o nome quando a descrição é vazia ou ausente', () => {
    expect(rotuloUnidadeMedida({ nome: 'KG', descricao: '' })).toBe('KG');
    expect(rotuloUnidadeMedida({ nome: 'KG', descricao: null })).toBe('KG');
    expect(rotuloUnidadeMedida({ nome: 'KG' })).toBe('KG');
  });

  it('ignora espaços em volta da descrição', () => {
    expect(rotuloUnidadeMedida({ nome: 'METRO', descricao: '  100 cm  ' })).toBe('METRO - 100 cm');
  });

  it('devolve string vazia para unidade nula/undefined', () => {
    expect(rotuloUnidadeMedida(null)).toBe('');
    expect(rotuloUnidadeMedida(undefined)).toBe('');
  });
});
