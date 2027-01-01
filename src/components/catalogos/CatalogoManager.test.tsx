// @vitest-environment jsdom
// A barra de filtros por tipo de insumo ("Insumo: Todos / Materiais / ...")
// só faz sentido na listagem. No cadastro o tipo já é escolhido dentro do
// card "Cadastrar", então os chips não devem aparecer.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogoManager } from './CatalogoManager';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { listarCategorias, authState } = vi.hoisted(() => ({
  listarCategorias: vi.fn(),
  authState: {
    user: { permissoes: ['gerenciar_catalogo'] } as {
      permissoes: string[];
    } | null,
  },
}));

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({ user: authState.user }),
}));

vi.mock('../../lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../lib/api')>();
  const stub = {
    listar: listarCategorias,
    criar: vi.fn(),
    atualizar: vi.fn(),
    desativar: vi.fn(),
    remover: vi.fn(),
  };
  return {
    ...original,
    catalogos: {
      ...original.catalogos,
      categoriasApi: stub,
    },
  };
});

function texto(container: HTMLElement): string {
  return container.textContent ?? '';
}

describe('CatalogoManager — barra de filtro por tipo de insumo', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    authState.user = { permissoes: ['gerenciar_catalogo'] };
    listarCategorias.mockResolvedValue([]);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('exibe os chips de insumo na listagem', async () => {
    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="lista" />,
      );
    });

    const t = texto(container);
    expect(t).toContain('Insumo:');
    expect(t).toContain('Todos (0)');
  });

  it('não exibe os chips de insumo no cadastro', async () => {
    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="novo" />,
      );
    });

    const t = texto(container);
    expect(t).not.toContain('Insumo:');
    expect(t).not.toContain('Todos (0)');
    // o card de cadastro continua presente
    expect(t).toContain('Cadastrar');
  });

  it('mostra "Nome - descrição" na mesma linha do registro', async () => {
    listarCategorias.mockResolvedValue([
      { id: 1, nome: 'BD 12L', descricao: 'Balde 12 Litros', ativo: true, ordem: 0 },
    ]);

    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="lista" />,
      );
    });

    const t = texto(container);
    expect(t).toContain('BD 12L - Balde 12 Litros');
  });

  it('mostra só o nome quando não há descrição', async () => {
    listarCategorias.mockResolvedValue([
      { id: 2, nome: 'BARRICA', descricao: null, ativo: true, ordem: 0 },
    ]);

    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="lista" />,
      );
    });

    const t = texto(container);
    expect(t).toContain('BARRICA');
    expect(t).not.toContain('BARRICA -');
  });

  it('sem gerenciar_catalogo esconde cadastro, edição, remoção e ações da lista vazia', async () => {
    authState.user = { permissoes: [] };

    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="novo" />,
      );
    });
    expect(texto(container)).not.toContain('Cadastrar');

    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="lista" />,
      );
    });
    const t = texto(container);
    expect(t).not.toContain('Cadastrar Agora');
  });

  it('sem gerenciar_catalogo esconde edição e remoção dos registros', async () => {
    authState.user = { permissoes: [] };
    listarCategorias.mockResolvedValue([
      { id: 1, nome: 'BD 12L', descricao: 'Balde 12 Litros', ativo: true, ordem: 0 },
    ]);

    await act(async () => {
      root.render(
        <CatalogoManager recurso="categorias" viewAtiva="lista" />,
      );
    });

    const t = texto(container);
    expect(t).toContain('BD 12L - Balde 12 Litros');
    expect(t).not.toContain('Editar');
    expect(t).not.toContain('Remover');
  });
});
