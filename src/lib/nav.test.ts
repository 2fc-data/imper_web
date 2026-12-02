import { describe, expect, it } from 'vitest';
import { homeFor, NAV_ITEMS } from './nav';

const cliente = { papeis: ['CLIENTE'], permissoes: ['ver_obras'] };
const staff = { papeis: ['TECNICO'], permissoes: ['criar_execucao'] };
const misto = {
  papeis: ['CLIENTE', 'TECNICO'],
  permissoes: ['ver_obras', 'criar_execucao'],
};

describe('homeFor', () => {
  it('somente CLIENTE → /portal mesmo com permissões do papel', () => {
    expect(homeFor(cliente)).toBe('/portal');
  });

  it('somente staff → /painel', () => {
    expect(homeFor(staff)).toBe('/painel');
  });

  it('CLIENTE + outro perfil → /painel', () => {
    expect(homeFor(misto)).toBe('/painel');
  });

  it('sem papéis → /portal', () => {
    expect(homeFor({ papeis: [] })).toBe('/portal');
  });

  it('chave antiga de preferência no localStorage é ignorada', () => {
    localStorage.setItem('imper_v02:perfil-ultimo', '/portal');
    expect(homeFor(misto)).toBe('/painel');
    expect(homeFor(cliente)).toBe('/portal');
  });
});

describe('NAV_ITEMS', () => {
  it('Agendamentos fica como submenu de Configuração e não de Atendimento', () => {
    const config = NAV_ITEMS.find((item) => item.label === 'Configuração');
    const atendimento = NAV_ITEMS.find((item) => item.label === 'Atendimento');

    expect(config?.children?.some((c) => c.to === '/agendamentos')).toBe(true);
    expect(atendimento?.children?.some((c) => c.to === '/agendamentos')).toBe(false);
  });
});
