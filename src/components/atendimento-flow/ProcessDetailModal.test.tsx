// @vitest-environment jsdom
// Admin pode alterar o Status no modal "Detalhes do Atendimento": select no
// cabeçalho com os 5 status; casos sensíveis (CONCLUIDO/INATIVO/reabrir)
// exigem confirmação. Sem ehAdmin, o badge continua só leitura.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessDetailModal } from './ProcessDetailModal';
import { getRotaAgendamento, type AtendimentoItem, type StatusAtendimento } from '../../lib/api';

vi.mock('../../lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...original,
    getRotaAgendamento: vi.fn(),
  };
});

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function atendimento(status: StatusAtendimento): AtendimentoItem {
  return {
    id: 42,
    canal: 'WHATSAPP',
    urgencia: 'URGENTE',
    status,
    descricao: 'Vazamento na cozinha',
    userId: 7,
    user: { id: 7, nome: 'Maria Silva', telefone: '(11) 99999-0000', email: null },
    atendenteId: null,
    visitaSolicitada: false,
    proximasAcoes:
      status === 'NOVO'
        ? ['MUDAR_STATUS:EM_ANDAMENTO', 'ENCERRAR']
        : [],
    createdAt: '2026-01-05T10:00:00.000Z',
    updatedAt: '2026-01-05T10:00:00.000Z',
  };
}

describe('ProcessDetailModal — status editável para Admin', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onStatusChange: ReturnType<
    typeof vi.fn<(id: number, status: StatusAtendimento) => Promise<void>>
  >;

  beforeEach(() => {
    vi.mocked(getRotaAgendamento).mockResolvedValue({
      disponivel: false,
      distanciaM: null,
      duracaoSeg: null,
    } as never);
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

  function renderModal(
    item: AtendimentoItem,
    ehAdmin?: boolean,
  ) {
    onStatusChange = vi.fn<(id: number, status: StatusAtendimento) => Promise<void>>(
      async () => {},
    );
    act(() => {
      root.render(
        <ProcessDetailModal
          item={item}
          logs={[]}
          logsLoading={false}
          onClose={() => {}}
          onStatusChange={onStatusChange}
          onRegistrarLog={async () => {}}
          ehAdmin={ehAdmin}
        />,
      );
    });
  }

  function selectStatus(): HTMLSelectElement {
    const select = document.body.querySelector<HTMLSelectElement>(
      'select[aria-label="Status do atendimento"]',
    );
    expect(select).not.toBeNull();
    return select!;
  }

  async function trocarStatus(select: HTMLSelectElement, valor: string) {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    )?.set;
    setter?.call(select, valor);
    await act(async () => {
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function botaoPorTexto(texto: string): HTMLButtonElement {
    const botao = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === texto,
    );
    expect(botao).toBeDefined();
    return botao!;
  }

  it('sem ehAdmin: não há select e o badge continua só leitura', () => {
    renderModal(atendimento('NOVO'));
    expect(
      document.body.querySelector('select[aria-label="Status do atendimento"]'),
    ).toBeNull();
    expect(document.body.textContent).toContain('Novo Lead');
  });

  it('com ehAdmin: select com os 5 status; troca entre abertos aplica direto', async () => {
    renderModal(atendimento('NOVO'), true);
    const select = selectStatus();
    expect(
      Array.from(select.options).map((o) => o.value),
    ).toEqual(['NOVO', 'EM_ANDAMENTO', 'ORCAMENTAMENTO', 'CONCLUIDO', 'INATIVO']);

    await trocarStatus(select, 'EM_ANDAMENTO');

    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith(42, 'EM_ANDAMENTO');
    expect(document.body.textContent).not.toContain(
      'Alterar status do atendimento?',
    );
  });

  it('com ehAdmin: mudar para CONCLUIDO exige confirmação', async () => {
    renderModal(atendimento('EM_ANDAMENTO'), true);
    const select = selectStatus();

    await trocarStatus(select, 'CONCLUIDO');

    expect(onStatusChange).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(
      'Alterar status do atendimento?',
    );
    // Enquanto pendente, o select continua no status atual.
    expect(select.value).toBe('EM_ANDAMENTO');

    await act(async () => {
      botaoPorTexto('Alterar status').click();
    });

    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith(42, 'CONCLUIDO');
  });

  it('com ehAdmin: reabrir INATIVO exige confirmação; cancelar não aplica', async () => {
    renderModal(atendimento('INATIVO'), true);
    const select = selectStatus();

    await trocarStatus(select, 'EM_ANDAMENTO');

    expect(onStatusChange).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(
      'Alterar status do atendimento?',
    );

    await act(async () => {
      botaoPorTexto('Cancelar').click();
    });

    expect(onStatusChange).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain(
      'Alterar status do atendimento?',
    );
    expect(selectStatus().value).toBe('INATIVO');
  });
});

describe('ProcessDetailModal — "Tipo de atendimento" bloqueado quando Concluído', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.mocked(getRotaAgendamento).mockResolvedValue({
      disponivel: false,
      distanciaM: null,
      duracaoSeg: null,
    } as never);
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

  function renderModal(status: StatusAtendimento) {
    const item: AtendimentoItem = {
      id: 42,
      canal: 'WHATSAPP',
      urgencia: 'URGENTE',
      status,
      descricao: 'Vazamento na cozinha',
      userId: 7,
      user: { id: 7, nome: 'Maria Silva', telefone: '(11) 99999-0000', email: null },
      atendenteId: null,
      visitaSolicitada: false,
      proximasAcoes: [],
      createdAt: '2026-01-05T10:00:00.000Z',
      updatedAt: '2026-01-05T10:00:00.000Z',
    };
    act(() => {
      root.render(
        <ProcessDetailModal
          item={item}
          logs={[]}
          logsLoading={false}
          onClose={() => {}}
          onStatusChange={async () => {}}
          onRegistrarLog={async () => {}}
        />,
      );
    });
  }

  function abrirAbaAgendamento() {
    const aba = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Visita / Agendamento',
    );
    expect(aba).toBeDefined();
    act(() => {
      aba!.click();
    });
    return Array.from(
      document.body.querySelectorAll<HTMLInputElement>(
        'input[type="radio"][name$="-tipo-atendimento"]',
      ),
    );
  }

  it('status CONCLUIDO: os rádios ficam desabilitados', () => {
    renderModal('CONCLUIDO');
    const radios = abrirAbaAgendamento();
    expect(radios).toHaveLength(3);
    expect(radios.every((r) => r.disabled)).toBe(true);
  });

  it('status aberto: os rádios continuam habilitados', () => {
    renderModal('EM_ANDAMENTO');
    const radios = abrirAbaAgendamento();
    expect(radios).toHaveLength(3);
    expect(radios.every((r) => !r.disabled)).toBe(true);
  });
});
