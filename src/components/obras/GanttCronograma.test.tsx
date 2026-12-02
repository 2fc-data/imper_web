// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GanttCronograma } from './GanttCronograma';
import type { AtividadeGantt } from '../../lib/gantt';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const somaDias = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

function atividade(p: Partial<AtividadeGantt>): AtividadeGantt {
  return {
    id: 'a1',
    descricao: 'Atividade',
    etapa: 'Etapa',
    dataPrevista: null,
    dataInicio: null,
    dataConclusao: null,
    situacao: 'PENDENTE',
    diasAtraso: null,
    diasAdiantamento: null,
    ...p,
  };
}

describe('GanttCronograma', () => {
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

  it('exibe a mensagem de vazio quando não há atividades', () => {
    act(() => {
      root.render(<GanttCronograma atividades={[]} vazio="Sem cronograma." />);
    });
    expect(container.textContent).toContain('Sem cronograma.');
  });

  it('renderiza etapas, barras acessíveis e a linha de hoje', () => {
    act(() => {
      root.render(
        <GanttCronograma
          atividades={[
            atividade({
              id: 'a1',
              descricao: 'Fundação',
              etapa: 'Estrutura',
              dataPrevista: iso(somaDias(2)),
              situacao: 'PENDENTE',
            }),
            atividade({
              id: 'a2',
              descricao: 'Alvenaria',
              etapa: 'Estrutura',
              dataPrevista: iso(somaDias(5)),
              situacao: 'EM_DIA',
            }),
            atividade({
              id: 'a3',
              descricao: 'Pintura',
              etapa: 'Acabamento',
              dataPrevista: iso(somaDias(8)),
              situacao: 'EM_DIA',
            }),
          ]}
        />,
      );
    });

    expect(container.textContent).toContain('Estrutura');
    expect(container.textContent).toContain('Acabamento');
    expect(container.textContent).toContain('Hoje');

    const barras = container.querySelectorAll('button[aria-label]');
    expect(barras.length).toBe(3);
    const labels = Array.from(barras).map((b) => b.getAttribute('aria-label'));
    expect(labels.some((l) => l?.includes('Fundação'))).toBe(true);
    expect(labels.some((l) => l?.includes('Prevista'))).toBe(true);
    expect(labels.some((l) => l?.includes('Em dia'))).toBe(true);
  });

  it('lista as atividades sem data na área "Sem previsões"', () => {
    act(() => {
      root.render(
        <GanttCronograma
          atividades={[
            atividade({ id: 'a1', descricao: 'Definir layout', situacao: 'SEM_PREVISAO' }),
            atividade({
              id: 'a2',
              descricao: 'Comprar revestimento',
              etapa: 'Acabamento',
              dataPrevista: iso(somaDias(3)),
              situacao: 'PENDENTE',
            }),
          ]}
        />,
      );
    });

    const texto = container.textContent ?? '';
    expect(texto).toContain('Sem previsões');
    expect(texto).toContain('Definir layout');
    // a atividade com previsão continua no gráfico, fora da área de exceções
    const secoes = Array.from(container.querySelectorAll('section h4')).map(
      (h) => h.textContent,
    );
    expect(secoes).toContain('Etapa');
    expect(secoes).not.toContain('Sem previsões');
  });

  it('mantém a barra e a etapa para atividade com previsão concluída', () => {
    act(() => {
      root.render(
        <GanttCronograma
          atividades={[
            atividade({
              id: 'a1',
              descricao: 'Fundações',
              etapa: 'Estrutura',
              dataPrevista: iso(somaDias(-5)),
              dataInicio: iso(somaDias(-6)),
              dataConclusao: iso(somaDias(-4)),
              situacao: 'CONCLUIDA_ADIANTADA',
              diasAdiantamento: 1,
            }),
          ]}
        />,
      );
    });

    const barra = container.querySelector('button[aria-label]');
    expect(barra).not.toBeNull();
    expect(barra?.getAttribute('aria-label')).toContain('Concluída adiantada');
    expect(barra?.getAttribute('aria-label')).toContain('1 dia de adiantamento');
  });
});
