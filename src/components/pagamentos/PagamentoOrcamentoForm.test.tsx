// @vitest-environment jsdom
// Modo restrito do PagamentoOrcamentoForm (portal): havendo sugestões, o
// cliente só escolhe entre elas — sem o grid livre de formas, sem o grid de
// 12 parcelas e sem "Limpar pagamento".
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PagamentoOrcamentoForm } from './PagamentoOrcamentoForm';
import {
  PREFERENCIA_VAZIA,
  type PreferenciaPagamentoFormulario,
} from './pagamento-aprovacao';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const sugestoes = [
  { forma: 'PIX' as const, parcelas: 1, observacao: '5% de desconto' },
  { forma: 'CARTAO_CREDITO' as const, parcelas: 6, observacao: '' },
];

describe('PagamentoOrcamentoForm — modo restrito', () => {
  let container: HTMLDivElement;
  let root: Root;
  let valor: PreferenciaPagamentoFormulario;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    valor = { ...PREFERENCIA_VAZIA };
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function montar(
    extra: { sugestoes?: typeof sugestoes; valor?: PreferenciaPagamentoFormulario } = {},
  ) {
    const onChange = (v: PreferenciaPagamentoFormulario) => {
      valor = v;
      act(() => root.render(<PagamentoOrcamentoForm valorTotal={1200} valor={valor} onChange={onChange} sugestoes={extra.sugestoes} />));
    };
    act(() =>
      root.render(
        <PagamentoOrcamentoForm
          valorTotal={1200}
          valor={extra.valor ?? valor}
          onChange={onChange}
          sugestoes={extra.sugestoes}
        />,
      ),
    );
    return onChange;
  }

  function texto() {
    return container.textContent ?? '';
  }

  it('renderiza só as sugestões como botões (sem o grid livre de 6 formas)', () => {
    montar({ sugestoes });
    expect(texto()).toContain('Pix — 1x (5% de desconto)');
    expect(texto()).toContain('Cartão de Crédito — 6x');
    // formas que não foram sugeridas não aparecem
    expect(texto()).not.toContain('Boleto');
    expect(texto()).not.toContain('Dinheiro');
  });

  it('não renderiza "Limpar pagamento" no modo restrito', () => {
    montar({
      sugestoes,
      valor: { formaPagamento: 'PIX', numeroParcelas: 1, dataPrimeiraParcela: '2026-12-20' },
    });
    expect(texto()).not.toContain('Limpar pagamento');
    // com pagamento escolhido, chip fixo no lugar do grid de 12 parcelas
    // (PIX não é "à vista" neste sistema → chip "sugerido")
    expect(texto()).toContain('1x (sugerido)');
    expect(texto()).not.toContain('12x');
  });

  it('clicar numa sugestão pré-preenche forma e parcelas', () => {
    montar({ sugestoes });
    const botoes = Array.from(container.querySelectorAll('button'));
    const botaoCartao = botoes.find((b) => b.textContent?.includes('Cartão de Crédito — 6x'));
    expect(botaoCartao).toBeTruthy();
    act(() => botaoCartao!.click());
    expect(valor.formaPagamento).toBe('CARTAO_CREDITO');
    expect(valor.numeroParcelas).toBe(6);
    expect(valor.dataPrimeiraParcela).toBe('');
    // chip fixo com a parcela sugerida
    expect(texto()).toContain('6x (sugerido)');
  });

  it('sem sugestões: modo livre inalterado (6 formas + limpar)', () => {
    montar({
      valor: {
        formaPagamento: 'CARTAO_CREDITO',
        numeroParcelas: 3,
        dataPrimeiraParcela: '',
      },
    });
    expect(texto()).toContain('Dinheiro');
    expect(texto()).toContain('Boleto');
    expect(texto()).toContain('Transferência');
    expect(texto()).toContain('Limpar pagamento');
    // grid de 12 parcelas livre permanece
    expect(texto()).toContain('12x');
  });
});
