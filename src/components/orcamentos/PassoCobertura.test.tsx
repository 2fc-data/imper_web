// @vitest-environment jsdom
// Testes de renderização do card "4. Despesas adicionais" / "5. Total":
// a soma das despesas extras precisa aparecer no total, inclusive quando a
// descrição é deixada em branco (descrição é opcional).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PassoCobertura, SubtotalBlocoDesconto } from './PassoCobertura';
import {
  estadoInicialWizard,
  type AtualizarEstado,
  type LinhaForm,
  type WizardState,
} from './tipos';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const linha: LinhaForm = {
  verboId: 1,
  objetoId: 1,
  localId: null,
  caracteristicaId: null,
  verboNome: 'Aplicar',
  objetoNome: 'Manta',
  localNome: null,
  caracteristicaNome: null,
  descricao: '',
  unidadeId: null,
  quantidade: null,
  areaM2: null,
  areaUnidade: null,
  moValorHora: 50,
  moPessoas: 2,
  moHoras: 8,
  materiais: [],
  epis: [],
};

describe('PassoCobertura — despesas adicionais no total', () => {
  it('sem descrição: header, subtotal da categoria e total mostram o mesmo valor', () => {
    const html = renderToStaticMarkup(
      <PassoCobertura
        state={estadoInicialWizard({
          passo: 2,
          atividades: [
            {
              etapaId: 1,
              subServicoId: 2,
              etapaNome: 'Etapa A',
              etapaOrdem: 1,
              subServicoNome: 'Serviço B',
              linhas: [linha],
            },
          ],
          despesas: [
            { categoria: 'HOSPEDAGEM', descricao: '', quantidade: 2, valorUnitario: 150 },
          ],
        })}
        set={() => {}}
        onSalvar={() => {}}
      />,
    ).replace(/\u00a0/g, ' ');
    expect(html).toContain('1 despesa · R$ 300,00'); // header do card 4
    expect(html).toContain('R$ 300,00'); // subtotal da categoria + linha
    expect(html).toContain('R$ 300,00</span>'); // card 5 — despesas
    // card 5 — total geral = MO 800 + despesas 300
    expect(html).toContain('R$ 1.100,00');
  });
});

describe('PassoCobertura — sugestões de pagamento (card 5)', () => {
  const sugestoes = [
    { forma: 'PIX' as const, parcelas: 1, observacao: '5% de desconto' },
    { forma: 'CARTAO_CREDITO' as const, parcelas: 6, observacao: '' },
  ];

  function render(parcial: Parameters<typeof estadoInicialWizard>[0], props: Record<string, unknown> = {}) {
    return renderToStaticMarkup(
      <PassoCobertura
        state={estadoInicialWizard({ passo: 2, ...parcial })}
        set={() => {}}
        {...props}
      />,
    );
  }

  it('sem sugestões: mostra o botão "+ Adicionar forma" e a mensagem de liberdade', () => {
    const html = render({}, { podeSugerirPagamento: true });
    expect(html).toContain('Formas de pagamento sugeridas');
    expect(html).toContain('+ Adicionar forma');
    expect(html).toContain('o cliente poderá escolher livremente');
    expect(html).not.toContain('>Remover<');
  });

  it('com sugestões: lista forma, parcelas e observação', () => {
    const html = render({ sugestoesPagamento: sugestoes });
    expect(html).toContain('Formas de pagamento sugeridas');
    expect(html).toContain('5% de desconto');
    expect(html).toContain('>Remover<');
    expect(html).toContain('value="CARTAO_CREDITO"');
  });

  it('podeSugerirPagamento=false: sem adicionar/remover e selects desabilitados', () => {
    const html = render(
      { sugestoesPagamento: sugestoes },
      { podeSugerirPagamento: false },
    );
    expect(html).not.toContain('+ Adicionar forma');
    expect(html).not.toContain('>Remover<');
    expect(html).toContain('disabled=""');
    // as sugestões continuam visíveis (somente leitura)
    expect(html).toContain('Formas de pagamento sugeridas');
    expect(html).toContain('5% de desconto');
  });

  it('limite: com 5 sugestões o botão adicionar some', () => {
    const cinco = Array.from({ length: 5 }, (_, i) => ({
      forma: 'PIX' as const,
      parcelas: 1,
      observacao: `s${i}`,
    }));
    const html = render(
      { sugestoesPagamento: cinco },
      { podeSugerirPagamento: true },
    );
    expect(html).not.toContain('+ Adicionar forma');
    expect(html).toContain('>Remover<');
  });

  it('forma à vista força o select de parcelas em 1x e desabilitado', () => {
    const html = render({
      sugestoesPagamento: [
        { forma: 'DINHEIRO' as const, parcelas: 1, observacao: '' },
      ],
    });
    expect(html).toContain('1x (à vista)');
    // select de parcelas da forma à vista vem desabilitado
    expect(html).toMatch(/<select[^>]*disabled=""[^>]*>[\s\S]*?1x \(à vista\)/);
  });
});

describe('SubtotalBlocoDesconto', () => {
  function textoDe(html: string): string {
    return html.replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' ');
  }

  it('sem desconto: exibe só o total cheio', () => {
    const texto = textoDe(
      renderToStaticMarkup(<SubtotalBlocoDesconto bruto={100} descontoPct={0} />),
    );
    expect(texto).toBe('Total: R$ 100,00');
    expect(texto).not.toContain('%');
    expect(texto).not.toContain('−');
  });

  it('com desconto: exibe cheio − desconto (pct%) = líquido', () => {
    const texto = textoDe(
      renderToStaticMarkup(<SubtotalBlocoDesconto bruto={100} descontoPct={10} />),
    );
    expect(texto).toBe('Total: R$ 100,00 − R$ 10,00 (10%) = R$ 90,00');
  });

  it('pct null/undefined equivale a sem desconto', () => {
    const texto = textoDe(
      renderToStaticMarkup(<SubtotalBlocoDesconto bruto={50} descontoPct={null} />),
    );
    expect(texto).toBe('Total: R$ 50,00');
    expect(texto).not.toContain('%');
  });
});

describe('PassoCobertura — desconto % por bloco (interativo)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let estado: WizardState;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const setEstado: AtualizarEstado = (fn) => {
    estado = fn(estado);
  };

  function renderizar() {
    act(() =>
      root.render(
        <PassoCobertura state={estado} set={setEstado} onSalvar={() => {}} />,
      ),
    );
  }

  function montar(linhaInicial: LinhaForm) {
    estado = estadoInicialWizard({
      passo: 2,
      atividades: [
        {
          etapaId: 1,
          subServicoId: 2,
          etapaNome: 'Etapa A',
          etapaOrdem: 1,
          subServicoNome: 'Serviço B',
          linhas: [linhaInicial],
        },
      ],
    });
    renderizar();
    // abre o acordeão da atividade (cabeçalho com "Etapa A › Serviço B")
    const btn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Etapa A'),
    );
    act(() =>
      btn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })),
    );
    renderizar();
  }

  function inputsDesconto(): HTMLInputElement[] {
    return [...container.querySelectorAll('label')]
      .filter((l) => l.textContent?.includes('Desconto (%)'))
      .map((l) => l.querySelector('input'))
      .filter((i): i is HTMLInputElement => i != null);
  }

  function digitar(input: HTMLInputElement, valor: string) {
    const desc = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    );
    act(() => {
      desc?.set?.call(input, valor);
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    renderizar();
  }

  function texto() {
    return (container.textContent ?? '').replace(/\u00a0/g, ' ');
  }

  it('renderiza dois campos "Desconto (%)" (Produtos e EPIs)', () => {
    montar(linha);
    expect(inputsDesconto()).toHaveLength(2);
  });

  it('com materiaisDescontoPct 10 e bruto 100, exibe cheio − desconto = líquido', () => {
    montar({
      ...linha,
      materiaisDescontoPct: 10,
      materiais: [
        { materialId: 1, nome: 'Manta', quantidade: 1, custoUnitario: 100 },
      ],
    });
    expect(texto()).toContain('Total: R$ 100,00 − R$ 10,00 (10%)');
    expect(texto()).toContain('= R$ 90,00');
  });

  it('digitar 150 é clampado para 100 no estado', () => {
    montar(linha);
    const [inputMateriais] = inputsDesconto();
    digitar(inputMateriais, '150');
    expect(estado.atividades[0].linhas[0].materiaisDescontoPct).toBe(100);
  });
});
