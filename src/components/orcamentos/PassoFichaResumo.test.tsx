// Seção "Condições de pagamento" do relatório A4 (passo 3):
// aparece apenas com sugestões, entre o Total e a Análise crítica de riscos.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PassoFichaResumo } from './PassoFichaResumo';
import { estadoInicialWizard, type LinhaForm } from './tipos';

const fichaRisco = {
  risco1: 'Queda de objetos',
  acao1: 'Isolar a área de trabalho',
};

function render(parcial: Parameters<typeof estadoInicialWizard>[0]) {
  return renderToStaticMarkup(
    <PassoFichaResumo
      state={estadoInicialWizard({ passo: 3, ...parcial })}
      set={() => {}}
      codigo={null}
    />,
  );
}

describe('PassoFichaResumo — Condições de pagamento', () => {
  it('com sugestões: seção aparece entre Total e Análise crítica de riscos', () => {
    const html = render({
      ficha: fichaRisco,
      sugestoesPagamento: [
        { forma: 'PIX', parcelas: 1, observacao: '5% de desconto' },
        { forma: 'CARTAO_CREDITO', parcelas: 6, observacao: '' },
      ],
    });
    expect(html).toContain('Condições de pagamento');
    expect(html.indexOf('Condições de pagamento')).toBeGreaterThan(
      html.indexOf('Total'),
    );
    // a forma de edição tem um h3 "Análise crítica"; o relatório tem o h4
    expect(html.indexOf('Condições de pagamento')).toBeLessThan(
      html.indexOf('Análise crítica de riscos</h4>'),
    );
    expect(html).toContain('Pix — à vista — 5% de desconto');
    expect(html).toContain('Cartão de Crédito — até 6x');
  });

  it('sem sugestões: a seção não aparece', () => {
    const html = render({ ficha: fichaRisco });
    expect(html).not.toContain('Condições de pagamento');
    expect(html).toContain('Análise crítica de riscos</h4>'); // relatório
  });

  it('sem sugestões e sem riscos: nem a seção nem a análise do relatório aparecem', () => {
    const html = render({});
    expect(html).not.toContain('Condições de pagamento');
    expect(html).not.toContain('Análise crítica de riscos</h4>');
  });
});

describe('PassoFichaResumo — desconto % por bloco no relatório', () => {
  const linhaBase: LinhaForm = {
    verboId: 1,
    objetoId: 1,
    localId: null,
    caracteristicaId: null,
    verboNome: 'Aplicar',
    objetoNome: 'Manta',
    localNome: null,
    caracteristicaNome: null,
    descricao: 'Impermeabilizar manta',
    unidadeId: null,
    quantidade: 1,
    areaM2: null,
    areaUnidade: null,
    moValorHora: null,
    moPessoas: null,
    moHoras: null,
    materiais: [
      { materialId: 1, nome: 'Manta', quantidade: 1, custoUnitario: 100 },
    ],
    epis: [],
  };

  function renderLinha(linha: LinhaForm): string {
    return render({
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
    }).replace(/\u00a0/g, ' ');
  }

  it('com desconto: célula Materiais mostra o líquido e a nota do desconto', () => {
    const html = renderLinha({ ...linhaBase, materiaisDescontoPct: 10 });
    expect(html).toContain('R$ 90,00');
    expect(html).toContain('Desconto 10% (−R$ 10,00)');
    expect(html).toContain('Desconto de 10% aplicado');
  });

  it('sem desconto: mostra o valor cheio, sem nota de desconto', () => {
    const html = renderLinha(linhaBase);
    expect(html).toContain('R$ 100,00');
    expect(html).not.toContain('Desconto 10%');
    expect(html).not.toContain('Desconto de');
  });

  it('pcts diferentes entre blocos: notas nas células, sem nota uniforme no resumo', () => {
    const html = renderLinha({
      ...linhaBase,
      materiaisDescontoPct: 10,
      episDescontoPct: 20,
      epis: [
        { epiId: 1, nome: 'Luva', quantidade: 1, custoUnitario: 50 },
      ],
    });
    expect(html).toContain('Desconto 10% (−R$ 10,00)');
    expect(html).toContain('Desconto 20% (−R$ 10,00)');
    expect(html).not.toContain('Desconto de');
  });
});
