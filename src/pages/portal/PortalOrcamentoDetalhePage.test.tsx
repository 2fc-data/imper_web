// @vitest-environment jsdom
// Portal do cliente: exibir as formas de pagamento sugeridas e restringir a
// aprovação a elas (spec 3.6) — nunca "Aprovar sem pagamento" havendo sugestões.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PortalOrcamentoDetalhePage from './PortalOrcamentoDetalhePage';
import {
  obterOrcamentoPortal,
  type OrcamentoAdminDetalhe,
} from '../../lib/api';

vi.mock('../../lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...original,
    obterOrcamentoPortal: vi.fn(),
    aprovarOrcamentoPortal: vi.fn(),
    recusarOrcamentoPortal: vi.fn(),
  };
});

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const base = {
  id: 7,
  codigo: 'ORC-0007',
  atendimentoId: 1,
  agendamentoId: null,
  urgencia: 'NORMAL',
  status: 'ENVIADO',
  valorTotal: '1200.00',
  validade: '2026-01-14',
  observacoes: null,
  areaM2: null,
  valorM2: null,
  motivoRejeicao: null,
  criadoPorId: 1,
  aprovadoPorId: null,
  aprovadoEm: null,
  confirmadoPorUser: false,
  dataConfirmacao: null,
  formaPagamento: null,
  numeroParcelas: null,
  dataPrimeiraParcela: null,
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
  atendimento: { id: 1, user: { id: 2, nome: 'Cliente' } },
  visitaId: null,
  enderecoId: null,
  servicoMarketingId: null,
  ficha: null,
  atividades: [],
} satisfies Partial<OrcamentoAdminDetalhe> as OrcamentoAdminDetalhe;

function montar(orcamento: OrcamentoAdminDetalhe) {
  vi.mocked(obterOrcamentoPortal).mockResolvedValue(orcamento);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/portal/orcamentos/7']}>
        <Routes>
          <Route
            path="/portal/orcamentos/:id"
            element={<PortalOrcamentoDetalhePage />}
          />
        </Routes>
      </MemoryRouter>,
    );
  });
  return { container, root };
}

describe('PortalOrcamentoDetalhePage — sugestões de pagamento', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) act(() => root!.unmount());
    container?.remove();
    container = null;
    root = null;
    vi.clearAllMocks();
  });

  async function aguardarCarregamento() {
    // flush dos microtasks do .then do obterOrcamentoPortal
    for (let i = 0; i < 10; i++) {
      await act(async () => {
        await Promise.resolve();
      });
      if (container!.querySelector('h1')) return;
    }
  }

  async function abrirAprovacao() {
    await aguardarCarregamento();
    const botaoAprovar = Array.from(
      container!.querySelectorAll('button'),
    ).find((b) => b.textContent === 'Aprovar');
    expect(botaoAprovar).toBeTruthy();
    act(() => botaoAprovar!.click());
  }

  it('exibe o card de sugestões quando há sugestões', async () => {
    const r = montar({
      ...base,
      sugestoesPagamento: [
        { forma: 'PIX', parcelas: 1, observacao: '5% de desconto' },
        { forma: 'CARTAO_CREDITO', parcelas: 6, observacao: '' },
      ],
    });
    container = r.container;
    root = r.root;
    await aguardarCarregamento();
    expect(container.textContent).toContain('Formas de pagamento sugeridas');
    expect(container.textContent).toContain('Pix — à vista — 5% de desconto');
    expect(container.textContent).toContain('Cartão de Crédito — até 6x');
  });

  it('sem sugestões: o card não aparece', async () => {
    const r = montar({ ...base, sugestoesPagamento: null });
    container = r.container;
    root = r.root;
    await aguardarCarregamento();
    expect(container.textContent).not.toContain(
      'Formas de pagamento sugeridas',
    );
  });

  it('com sugestões: botão sempre "Confirmar aprovação", desabilitado sem pagamento', async () => {
    const r = montar({
      ...base,
      sugestoesPagamento: [
        { forma: 'PIX', parcelas: 1, observacao: '' },
      ],
    });
    container = r.container;
    root = r.root;
    await abrirAprovacao();

    expect(container.textContent).toContain('Escolha uma das formas de pagamento sugeridas.');
    const confirmar = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Confirmar aprovação'),
    );
    expect(confirmar).toBeTruthy();
    expect((confirmar as HTMLButtonElement).disabled).toBe(true);
    expect(container.textContent).not.toContain('Aprovar sem pagamento');
  });

  it('sem sugestões: "Aprovar sem pagamento" continua disponível', async () => {
    const r = montar({ ...base, sugestoesPagamento: null });
    container = r.container;
    root = r.root;
    await abrirAprovacao();

    const semPagamento = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Aprovar sem pagamento',
    );
    expect(semPagamento).toBeTruthy();
    // estado 'vazio' (nada informado) não é 'parcial' → habilitado
    expect((semPagamento as HTMLButtonElement).disabled).toBe(false);
  });
});
