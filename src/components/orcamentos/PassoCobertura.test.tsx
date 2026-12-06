// Testes de renderização do card "4. Despesas adicionais" / "5. Total":
// a soma das despesas extras precisa aparecer no total, inclusive quando a
// descrição é deixada em branco (descrição é opcional).
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PassoCobertura } from './PassoCobertura';
import { estadoInicialWizard, type LinhaForm } from './tipos';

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
