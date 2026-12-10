// @vitest-environment jsdom
// Verifica o fluxo de "Novo Atendimento": ao escolher um usuário já
// cadastrado no autocomplete, os dados dele (inclusive CPF/CNPJ) precisam
// ser carregados nos campos do formulário.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AtendimentoList, NovoAtendimentoForm } from './AtendimentosAdminPage';
import {
  buscarUsuarios,
  listarServicos,
  type AtendimentoItem,
  type MeuUser,
} from '../lib/api';

vi.mock('../lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../lib/api')>();
  return {
    ...original,
    buscarUsuarios: vi.fn(),
    listarServicos: vi.fn(),
    criarAtendimento: vi.fn(),
  };
});

const usuarioExistente: MeuUser = {
  id: 129,
  nome: 'Renato Gonçalves Pereira',
  cpfCnpj: '08771070680',
  telefone: '(35) 99862-2933',
  email: 'renato.goncalves.pereira@imper.local',
};

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function digitar(input: HTMLInputElement, texto: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  setter?.call(input, texto);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  // debounce de 300ms da busca + resposta da promise
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 450));
  });
}

describe('NovoAtendimentoForm — carregar usuário existente', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.mocked(buscarUsuarios).mockResolvedValue([usuarioExistente]);
    vi.mocked(listarServicos).mockResolvedValue([]);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <NovoAtendimentoForm onSuccess={() => {}} onCancel={() => {}} />,
      );
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  it('preenche telefone, e-mail e CPF/CNPJ ao selecionar um usuário existente', async () => {
    const nome = container.querySelector<HTMLInputElement>(
      'input[placeholder="Nome do cliente"]',
    );
    expect(nome).not.toBeNull();

    await digitar(nome!, 'Renato');

    const sugestao = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Renato Gonçalves Pereira'),
    );
    expect(sugestao).toBeDefined();

    await act(async () => {
      sugestao!.click();
    });

    const cpf = container.querySelector<HTMLInputElement>(
      'input[placeholder="CPF ou CNPJ"]',
    );
    const telefone = container.querySelector<HTMLInputElement>(
      'input[type="tel"]',
    );

    expect(nome!.value).toBe('Renato Gonçalves Pereira');
    expect(telefone?.value).toBe('(35) 99862-2933');
    expect(cpf).not.toBeNull();
    expect(cpf!.value).toBe('087.710.706-80');
  });
});

describe('Atendimentos — lista sem kanban', () => {
  const atendimento: AtendimentoItem = {
    id: 42,
    canal: 'WHATSAPP',
    urgencia: 'URGENTE',
    status: 'NOVO',
    descricao: 'Vazamento na cozinha',
    userId: 7,
    user: { id: 7, nome: 'Maria Silva', telefone: '(11) 99999-0000' },
    atendenteId: null,
    visitaSolicitada: false,
    createdAt: '2026-01-05T10:00:00.000Z',
    updatedAt: '2026-01-05T10:00:00.000Z',
  };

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

  function renderLista(onSelecionar?: (item: AtendimentoItem) => void) {
    act(() => {
      root.render(
        <AtendimentoList
          atendimentos={[atendimento]}
          loading={false}
          onStatusChange={() => {}}
          onCarregarLogs={async () => []}
          onRegistrarLog={async () => {}}
          onSelecionar={onSelecionar}
        />,
      );
    });
  }

  it('renderiza a tabela e não exibe colunas do kanban', () => {
    renderLista();

    expect(container.querySelector('table')).not.toBeNull();
    expect(container.textContent).toContain('Maria Silva');
    // Colunas/cabeçalhos do antigo board (PipelineKanban)
    expect(container.textContent).not.toContain('Novos Leads');
    expect(container.textContent).not.toContain('Visita Agendada');
  });

  it('abre o modal de detalhes pelo botão «Detalhes» da linha', () => {
    const onSelecionar = vi.fn();
    renderLista(onSelecionar);

    const botao = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Detalhes'),
    );
    expect(botao).toBeDefined();

    act(() => {
      botao!.click();
    });

    expect(onSelecionar).toHaveBeenCalledTimes(1);
    expect(onSelecionar.mock.calls[0][0].id).toBe(42);
  });
});
