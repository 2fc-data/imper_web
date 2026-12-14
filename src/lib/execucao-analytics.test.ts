import { describe, expect, it } from 'vitest';
import type { ExecucaoAtividadeItem } from './api/execucao';
import {
  agregarComposicaoCustos,
  agregarExecucaoPorColaborador,
  agregarExecucaoPorObra,
  gerarNotasGraficosExecucao,
  gerarStorytellingExecucao,
  resumirExecucaoGeral,
} from './execucao-analytics';

function mkExec(
  id: string,
  atividadeId: string,
  obraId: number,
  codigo: string,
  colab: { id: number; nome: string } | null,
  status: ExecucaoAtividadeItem['status'] = 'PENDENTE',
  valores = { mo: 400, mat: 500, linha: 1000 },
): ExecucaoAtividadeItem {
  return {
    id,
    atividadeId,
    status,
    criadoEm: '2026-12-01T10:00:00.000Z',
    dataPrevisao: '2026-12-10T10:00:00.000Z',
    atribuidoAId: colab?.id ?? null,
    atribuidoA: colab,
    atividade: {
      id: atividadeId,
      descricao: `Atividade ${atividadeId}`,
      moValorTotal: valores.mo,
      materiaisValor: valores.mat,
      linhaValorTotal: valores.linha,
      obraEtapa: {
        id: 1,
        nome: 'Início',
        obraId,
        obra: {
          id: obraId,
          codigo,
          user: { nome: `Cliente ${codigo}` },
        },
      },
    },
  };
}

describe('execucao-analytics', () => {
  const execucoes: ExecucaoAtividadeItem[] = [
    // Dupla na mesma atividade: rateia R$1000 (MO 400, Mat 500, EPI 100) entre Ana e Bruno
    mkExec('e1', 'at-1', 10, 'OBR-010', { id: 1, nome: 'Ana Silva' }, 'CONCLUIDA'),
    mkExec('e2', 'at-1', 10, 'OBR-010', { id: 2, nome: 'Bruno Costa' }, 'CONCLUIDA'),
    // Outra obra apenas com Ana
    mkExec('e3', 'at-2', 11, 'OBR-011', { id: 1, nome: 'Ana Silva' }, 'PENDENTE', {
      mo: 200,
      mat: 250,
      linha: 500,
    }),
    // Atividade sem responsável
    mkExec('e4', 'at-3', 11, 'OBR-011', null, 'REFAZER', {
      mo: 100,
      mat: 100,
      linha: 250,
    }),
  ];

  it('agrega por colaborador com rateio proporcional e contagem distinta de obras', () => {
    const res = agregarExecucaoPorColaborador(execucoes);
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      colaboradorId: 1,
      atividades: 2,
      obras: 2,
      concluidas: 1,
      pendentes: 1,
      vlrAtividade: 1000, // 500 + 500
      vlrMaoDeObra: 400, // 200 + 200
      vlrMateriais: 500, // 250 + 250
      vlrEpis: 100, // 50 + 50
    });
    expect(res[1]).toMatchObject({
      colaboradorId: 2,
      atividades: 1,
      obras: 1,
      vlrAtividade: 500,
    });
  });

  it('agrega por obra sem duplicar valores de atividades com 2 colaboradores', () => {
    const obras = agregarExecucaoPorObra(execucoes);
    expect(obras).toHaveLength(2);
    expect(obras[0]).toMatchObject({
      obraId: 10,
      codigo: 'OBR-010',
      atividades: 1,
      colaboradores: 2,
      vlrAtividade: 1000,
      vlrMaoDeObra: 400,
      vlrMateriais: 500,
      vlrEpis: 100,
    });
  });

  it('gera resumo geral, composição de custos, storytelling e notas dos gráficos', () => {
    const resumo = resumirExecucaoGeral(execucoes, new Date('2026-12-14T12:00:00.000Z'));
    expect(resumo.totalAtividades).toBe(3);
    expect(resumo.semResponsavel).toBe(1);
    expect(resumo.refazer).toBe(1);
    expect(resumo.vlrTotal).toBe(1750);

    const comp = agregarComposicaoCustos(resumo);
    expect(comp).toHaveLength(3);

    const colabs = agregarExecucaoPorColaborador(execucoes);
    const obras = agregarExecucaoPorObra(execucoes);
    const story = gerarStorytellingExecucao(resumo, colabs, obras);
    expect(story.statusGeral).toBe('critico');
    expect(story.cenario.length).toBeGreaterThan(0);

    const notas = gerarNotasGraficosExecucao(resumo, colabs, obras);
    expect(notas.notaColaboradores.oQueAconteceu).toContain('Ana Silva');
    expect(notas.notaObras.oQueAconteceu).toContain('OBR-010');
  });
});
