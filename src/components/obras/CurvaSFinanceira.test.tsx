// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CurvaSFinanceira } from './CurvaSFinanceira';
import type { AtividadeGantt } from '../../lib/gantt';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function atividade(p: Partial<AtividadeGantt> = {}): AtividadeGantt {
  return {
    id: 'a1',
    descricao: 'Atividade',
    etapa: 'Etapa',
    dataPrevista: '2026-03-10',
    dataInicio: null,
    dataConclusao: '2026-03-20',
    situacao: 'EM_DIA',
    diasAtraso: null,
    diasAdiantamento: null,
    ...p,
  };
}

describe('CurvaSFinanceira', () => {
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
  });

  it('avisa quando não há custos por atividade', () => {
    act(() => {
      root.render(<CurvaSFinanceira atividades={[atividade()]} custos={{}} />);
    });
    expect(container.textContent).toContain('Sem dados de custo por atividade');
  });

  it('avisa quando há custos mas nenhuma data de cronograma', () => {
    act(() => {
      root.render(
        <CurvaSFinanceira
          atividades={[atividade({ dataPrevista: null, dataInicio: null, dataConclusao: null })]}
          custos={{ a1: 1000 }}
        />,
      );
    });
    expect(container.textContent).toContain('Nenhuma data de cronograma');
  });

  it('exibe título, total e legenda quando há curva para montar', () => {
    act(() => {
      root.render(<CurvaSFinanceira atividades={[atividade()]} custos={{ a1: 1200 }} />);
    });
    expect(container.textContent).toContain('Curva S');
    expect(container.textContent).toContain('Total distribuído');
    expect(container.textContent).toMatch(/R\$\s1\.200,00/); // NBSP do locale pt-BR
    expect(container.textContent).toContain('Desembolso mensal');
    expect(container.textContent).toContain('% acumulado');
  });

  it('honra a mensagem de vazio customizada', () => {
    act(() => {
      root.render(
        <CurvaSFinanceira atividades={[]} custos={{}} vazio="Nada a graficar." />,
      );
    });
    expect(container.textContent).toContain('Nada a graficar.');
  });
});
