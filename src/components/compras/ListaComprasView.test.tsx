// @vitest-environment jsdom
// Regra de negócio: "Salvar" e "Enviar para aprovação" só funcionam quando a
// lista tem ao menos um item do catálogo. Sem item, os dois botões ficam
// desabilitados e a API de envio recusa (400) — ver listas-compras.service.ts.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListaComprasView } from './ListaComprasView';
import {
  listarPreListaEstoqueMinimo,
  obterListaCompras,
  salvarItensListaCompras,
  type ListaCompraDto,
} from '../../lib/api';

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      nome: 'Teste',
      email: 'teste@imper.local',
      papel: 'ADMIN',
      papeis: ['ADMIN'],
      permissoes: ['criar_lista_compras'],
    },
    loading: false,
    login: vi.fn(),
    cadastrar: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock('../../lib/export/lista-compras-pdf', () => ({
  gerarPdfListaCompras: vi.fn(),
}));

vi.mock('../../lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...original,
    obterListaCompras: vi.fn(),
    obterListaComprasPorId: vi.fn(),
    listarRodadasListaCompras: vi.fn().mockResolvedValue([]),
    listarPreListaEstoqueMinimo: vi.fn().mockResolvedValue([]),
    listarTiposDespesas: vi.fn().mockResolvedValue([]),
    listarMateriais: vi.fn().mockResolvedValue([]),
    listarEpis: vi.fn().mockResolvedValue([]),
    listarEquipamentos: vi.fn().mockResolvedValue([]),
    salvarItensListaCompras: vi.fn(),
    enviarListaCompras: vi.fn(),
    catalogos: {
      ...original.catalogos,
      revendedoresApi: { listar: vi.fn().mockResolvedValue([]) },
    },
  };
});

function baseLista(itens: ListaCompraDto['itens']): ListaCompraDto {
  return {
    id: 10,
    tipo: 'MATERIAL',
    setor: 'LOJA',
    mes: new Date().getMonth() + 1,
    ano: new Date().getFullYear(),
    status: 'ABERTA',
    motivoRecusa: null,
    enviadoEm: null,
    aprovadoEm: null,
    createdAt: '2026-01-05T10:00:00.000Z',
    itens,
  };
}

function itemDoCatalogo(id: number, nome: string): ListaCompraDto['itens'][number] {
  return {
    id: id * 100,
    quantidade: 2,
    valorUnitario: 10,
    custoReal: null,
    dataCompra: null,
    status: 'PENDENTE',
    material: { id, nome },
  };
}

describe('ListaComprasView — Salvar/Enviar exigem item do catálogo', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  async function renderizar(lista: ListaCompraDto | null) {
    vi.mocked(obterListaCompras).mockResolvedValue(lista);
    await act(async () => {
      root.render(<ListaComprasView tipo="MATERIAL" titulo="Compras" />);
    });
  }

  function botao(texto: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === texto,
    );
  }

  it('mantém Salvar e Enviar desabilitados quando a lista não tem itens', async () => {
    await renderizar(baseLista([]));

    expect(botao('Salvar')).toBeDefined();
    expect(botao('Salvar')!.disabled).toBe(true);
    expect(botao('Enviar para aprovação')!.disabled).toBe(true);
    expect(container.textContent).toContain(
      'Adicione ao menos um item do catálogo para salvar ou enviar.',
    );
    expect(salvarItensListaCompras).not.toHaveBeenCalled();
  });

  it('libera Salvar e Enviar quando há ao menos um item do catálogo', async () => {
    await renderizar(baseLista([itemDoCatalogo(7, 'Cimento')]));

    expect(botao('Salvar')!.disabled).toBe(false);
    expect(botao('Enviar para aprovação')!.disabled).toBe(false);
    expect(container.textContent).not.toContain(
      'Adicione ao menos um item do catálogo para salvar ou enviar.',
    );
  });

  it('abre o editor direto quando não existe lista no mês (nunca cria lista vazia)', async () => {
    await renderizar(null);

    // Em vez do placeholder "Nenhuma lista para este mês", o editor é exibido
    // e a linha só nasce no primeiro "Salvar" com itens.
    expect(container.textContent).toContain('Itens da lista');
    expect(botao('Criar lista do mês')).toBeUndefined();
    expect(botao('Nova compra')).toBeUndefined();
    expect(botao('Salvar')!.disabled).toBe(true);
    expect(botao('Enviar para aprovação')!.disabled).toBe(true);
    expect(salvarItensListaCompras).not.toHaveBeenCalled();
  });

  it('chama a API de salvar quando há itens (caminho feliz continua funcionando)', async () => {
    vi.mocked(salvarItensListaCompras).mockResolvedValue(
      baseLista([itemDoCatalogo(7, 'Cimento')]),
    );
    await renderizar(baseLista([itemDoCatalogo(7, 'Cimento')]));

    await act(async () => {
      botao('Salvar')!.click();
    });

    expect(salvarItensListaCompras).toHaveBeenCalledTimes(1);
  });

  it('permite iniciar uma nova compra a qualquer momento mesmo após lista comprada', async () => {
    const comprada: ListaCompraDto = {
      ...baseLista([itemDoCatalogo(7, 'Cimento')]),
      status: 'COMPRADA',
    };
    await renderizar(comprada);

    const btnNova = botao('+ Nova compra');
    expect(btnNova).toBeDefined();

    await act(async () => {
      btnNova!.click();
    });

    expect(botao('Salvar')).toBeDefined();
    expect(botao('Enviar para aprovação')).toBeDefined();
  });

  it('exibe a pré-lista de estoque mínimo e permite incluir item no rascunho', async () => {
    vi.mocked(listarPreListaEstoqueMinimo).mockResolvedValueOnce([
      {
        id: 99,
        nome: 'ALSAN',
        unidadeNome: 'BD 18L',
        fornecedorId: 2,
        fornecedorNome: 'Mercantil',
        custoUnitario: 80,
        quantidadeMinima: 6,
        estoqueAtual: 6,
        quantidadeSugerida: 1,
      },
    ]);
    await renderizar(null);

    expect(container.textContent).toContain('Pré-lista · Itens no Estoque Mínimo (1)');
    expect(container.textContent).toContain('ALSAN');

    await act(async () => {
      botao('+ Incluir')!.click();
    });

    expect(container.textContent).toContain('Na lista');
    expect(botao('Salvar')!.disabled).toBe(false);
  });
});
