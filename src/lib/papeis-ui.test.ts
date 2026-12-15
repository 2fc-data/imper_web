import { describe, expect, it } from 'vitest';
import { usuarioEhAdmin } from './papeis-ui';

describe('usuarioEhAdmin', () => {
  it('ADMINISTRATIVO em papeis ⇒ true', () => {
    expect(
      usuarioEhAdmin({ papel: 'ATENDIMENTO', papeis: ['ATENDIMENTO', 'ADMINISTRATIVO'] }),
    ).toBe(true);
  });

  it('legado ADMIN em papel ⇒ true', () => {
    expect(usuarioEhAdmin({ papel: 'ADMIN', papeis: ['ADMIN'] })).toBe(true);
  });

  it('normaliza espaços e caixa', () => {
    expect(usuarioEhAdmin({ papel: ' administrativo ', papeis: [] })).toBe(true);
  });

  it('outros perfis, vazio, null e undefined ⇒ false', () => {
    expect(usuarioEhAdmin({ papel: 'ATENDIMENTO', papeis: ['ATENDIMENTO'] })).toBe(false);
    expect(usuarioEhAdmin({ papel: 'CLIENTE', papeis: [] })).toBe(false);
    expect(usuarioEhAdmin(null)).toBe(false);
    expect(usuarioEhAdmin(undefined)).toBe(false);
  });
});
