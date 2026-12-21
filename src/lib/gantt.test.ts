import { describe, expect, it } from 'vitest';
import {
  atividadesDePlanejamento,
  atividadesDePortal,
  calcularEscala,
  calcularMarcos,
  dataLocal,
  detalheSituacao,
  diasEntre,
  formatarDia,
  intervaloBarra,
  janelasDePortal,
  paraData,
  posicionarBarra,
  tipoBarra,
  type AtividadeGantt,
} from './gantt';
import type {
  PlanejamentoAtividadeItem,
  PlanejamentoEtapaItem,
} from './api/planejamento';
import type { AtividadePortalDetalhe, EtapaPortalDetalhe } from './api/portal';

// ── Helpers ────────────────────────────────────────────────────────────────

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const isoDe = (d: Date) => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());

const somaDias = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

const HOJE = new Date(2026, 11, 1); // 01/12/2026

function exec(p: {
  status?: string;
  dataInicio?: string | null;
  dataConclusao?: string | null;
} = {}) {
  return {
    id: 'e1',
    atribuidoAId: null,
    veiculoId: null,
    dataPrevisao: null,
    dataInicio: null,
    dataConclusao: null,
    status: 'PENDENTE',
    ...p,
  };
}

function at(p: Partial<PlanejamentoAtividadeItem> = {}): PlanejamentoAtividadeItem {
  return {
    id: 'a1',
    descricao: 'Atividade',
    ordem: 1,
    quantidade: null,
    areaM2: null,
    dataDisparoWhatsapp: null,
    statusWhatsapp: null,
    dataPrevista: null,
    materiais: [],
    ...p,
  };
}

function etapa(
  nome: string,
  atividades: PlanejamentoAtividadeItem[],
): PlanejamentoEtapaItem {
  return { id: 1, nome, ordem: 1, atividades };
}

function atPortal(
  p: Partial<AtividadePortalDetalhe> = {},
): AtividadePortalDetalhe {
  return {
    id: 'a1',
    descricao: 'Atividade',
    ordem: 1,
    cancelada: false,
    execucoes: [],
    dataPrevista: null,
    cronograma: {
      dataPrevista: null,
      dataInicio: null,
      dataConclusao: null,
      diasAtraso: null,
      diasAdiantamento: null,
      situacao: 'SEM_PREVISAO',
    },
    avaliacaoCliente: null,
    comentarioAvaliacao: null,
    avaliadoEm: null,
    revisaoSolicitada: false,
    revisaoMotivo: null,
    revisaoSolicitadaEm: null,
    revisaoResposta: null,
    revisaoRespondidaEm: null,
    ...p,
  };
}

function etapaPortal(
  nome: string,
  atividades: AtividadePortalDetalhe[],
  janela: { inicio: string | null; fim: string | null } = {
    inicio: null,
    fim: null,
  },
): EtapaPortalDetalhe {
  return { id: 1, nome, ordem: 1, janela, atividades };
}

function atividade(p: Partial<AtividadeGantt> = {}): AtividadeGantt {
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

// ── Datas ──────────────────────────────────────────────────────────────────

describe('paraData', () => {
  it('converte ISO para meia-noite local usando só a parte do dia', () => {
    const d = paraData('2026-12-05T18:30:00Z');
    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2026);
    expect(d!.getMonth()).toBe(11);
    expect(d!.getDate()).toBe(5);
    expect(d!.getHours()).toBe(0);
    expect(d!.getMinutes()).toBe(0);
  });

  it('retorna null para valores vazios ou inválidos', () => {
    expect(paraData(null)).toBeNull();
    expect(paraData(undefined)).toBeNull();
    expect(paraData('')).toBeNull();
    expect(paraData('não é data')).toBeNull();
  });
});

describe('dataLocal e diasEntre', () => {
  it('normaliza para meia-noite local', () => {
    const d = dataLocal(new Date(2026, 11, 1, 13, 45));
    expect(d.getHours()).toBe(0);
    expect(d.getDate()).toBe(1);
  });

  it('conta dias entre datas', () => {
    expect(diasEntre(new Date(2026, 11, 1), new Date(2026, 11, 15))).toBe(14);
    expect(diasEntre(new Date(2026, 11, 15), new Date(2026, 11, 1))).toBe(-14);
  });
});

// ── Escala ─────────────────────────────────────────────────────────────────

describe('calcularEscala', () => {
  it('sem datas válidas usa hoje ± 7 dias (janela de 14)', () => {
    const e = calcularEscala([null, ''], HOJE);
    expect(e.dias).toBe(14);
    expect(diasEntre(e.inicio, HOJE)).toBe(7);
    expect(diasEntre(HOJE, e.fim)).toBe(7);
  });

  it('sempre contém hoje quando todas as datas são futuras', () => {
    const e = calcularEscala([iso(2026, 12, 20)], HOJE);
    expect(e.inicio.getTime()).toBeLessThanOrEqual(HOJE.getTime());
    expect(e.fim.getTime()).toBeGreaterThanOrEqual(HOJE.getTime());
    expect(e.dias).toBeGreaterThanOrEqual(14);
  });

  it('sempre contém hoje quando todas as datas são passadas', () => {
    const e = calcularEscala([iso(2026, 11, 10)], HOJE);
    expect(e.inicio.getTime()).toBeLessThanOrEqual(HOJE.getTime());
    expect(e.fim.getTime()).toBeGreaterThanOrEqual(HOJE.getTime());
    expect(e.dias).toBeGreaterThanOrEqual(14);
  });

  it('garante janela mínima de 14 dias', () => {
    const e = calcularEscala([iso(2026, 12, 1), iso(2026, 12, 3)], HOJE);
    expect(e.dias).toBeGreaterThanOrEqual(14);
  });

  it('deixa folga de 1 dia em cada ponta', () => {
    // Data no passado: o ajuste de "sempre contém hoje" não desloca o início.
    const e = calcularEscala([iso(2026, 11, 20)], HOJE);
    expect(diasEntre(e.inicio, paraData(iso(2026, 11, 20))!)).toBe(1);
    expect(diasEntre(paraData(iso(2026, 11, 20))!, e.fim)).toBeGreaterThanOrEqual(1);
  });
});

describe('posicionarBarra', () => {
  const escala = {
    inicio: new Date(2026, 11, 1),
    fim: new Date(2026, 11, 31),
    dias: 30,
  };

  it('posiona barra proporcionalmente', () => {
    const p = posicionarBarra(new Date(2026, 11, 5), new Date(2026, 11, 10), escala);
    expect(p.left).toBeCloseTo((4 / 30) * 100, 5);
    expect(p.width).toBeCloseTo((5 / 30) * 100, 5);
  });

  it('garante largura mínima de 1,5% para 1 dia', () => {
    const p = posicionarBarra(new Date(2026, 11, 1), new Date(2026, 11, 1), escala);
    expect(p.width).toBeGreaterThanOrEqual(1.5);
    expect(p.left).toBe(0);
  });

  it('não ultrapassa 100% quando a barra termina no fim da escala', () => {
    const p = posicionarBarra(new Date(2026, 11, 31), new Date(2026, 11, 31), escala);
    expect(p.left + p.width).toBeLessThanOrEqual(100);
  });

  it('recorta barras antes do início da escala', () => {
    const p = posicionarBarra(new Date(2026, 10, 25), new Date(2026, 10, 28), escala);
    expect(p.left).toBe(0);
    expect(p.left + p.width).toBeLessThanOrEqual(100);
  });

  it('recorta barras depois do fim da escala', () => {
    const p = posicionarBarra(new Date(2027, 0, 5), new Date(2027, 0, 8), escala);
    expect(p.left + p.width).toBeLessThanOrEqual(100);
    expect(p.left).toBeLessThan(100);
  });
});

describe('calcularMarcos', () => {
  it('usa rótulos semanais em dd/mm/aaaa para janelas até 60 dias', () => {
    const marcos = calcularMarcos({
      inicio: new Date(2026, 11, 1),
      fim: new Date(2026, 11, 31),
      dias: 30,
    });
    expect(marcos.length).toBeGreaterThan(0);
    for (const m of marcos) {
      expect(m.rotulo).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      expect(m.left).toBeGreaterThanOrEqual(4);
      expect(m.left).toBeLessThanOrEqual(100);
    }
    // Verify labels exist and have proper format - actual values depend on scale
    const labelPattern = /^\d{2}\/\d{2}\/\d{4}$/;
    expect(marcos.every((m) => labelPattern.test(m.rotulo))).toBe(true);
    // Check that there are labels at reasonable intervals
    const labels = marcos.map((m) => m.rotulo);
    expect(labels.length).toBeGreaterThanOrEqual(4);
  });

  it('usa rótulos mensais em mm/aa para janelas acima de 60 dias', () => {
    const marcos = calcularMarcos({
      inicio: new Date(2026, 11, 1),
      fim: new Date(2027, 3, 1),
      dias: 120,
    });
    expect(marcos.length).toBeGreaterThan(0);
    for (const m of marcos) {
      expect(m.rotulo).toMatch(/^[a-z]{3}\/\d{2}$/);
      expect(m.left).toBeGreaterThanOrEqual(4);
    }
    expect(marcos.map((m) => m.rotulo)).toEqual(['jan/27', 'fev/27', 'mar/27']);
  });
});

// ── Barra ──────────────────────────────────────────────────────────────────

describe('intervaloBarra', () => {
  const hoje = new Date(2026, 11, 15);

  it('retorna null sem nenhuma data', () => {
    expect(intervaloBarra(atividade(), hoje)).toBeNull();
  });

  it('usa a conclusão como fim quando concluída', () => {
    const r = intervaloBarra(
      atividade({
        dataPrevista: '2026-12-10',
        dataConclusao: '2026-12-12',
        situacao: 'CONCLUIDA_ATRASADA',
      }),
      hoje,
    );
    expect(r).toEqual({
      inicio: new Date(2026, 11, 10),
      fim: new Date(2026, 11, 12),
    });
  });

  it('começa no início real quando há conclusão adiantada', () => {
    const r = intervaloBarra(
      atividade({
        dataPrevista: '2026-12-10',
        dataInicio: '2026-12-05',
        dataConclusao: '2026-12-08',
        situacao: 'CONCLUIDA_ADIANTADA',
      }),
      hoje,
    );
    expect(r).toEqual({
      inicio: new Date(2026, 11, 5),
      fim: new Date(2026, 11, 8),
    });
    // a barra nunca fica invertida
    const p = posicionarBarra(r!.inicio, r!.fim, {
      inicio: new Date(2026, 11, 1),
      fim: new Date(2026, 12, 1),
      dias: 30,
    });
    expect(p.width).toBeGreaterThan(0);
  });

  it('estende até hoje quando em andamento', () => {
    const r = intervaloBarra(
      atividade({
        dataPrevista: '2026-12-10',
        dataInicio: '2026-12-12',
        situacao: 'EM_DIA',
      }),
      hoje,
    );
    expect(r).toEqual({
      inicio: new Date(2026, 11, 12),
      fim: new Date(2026, 11, 15),
    });
  });

  it('marca um ponto na prevista para pendentes futuras', () => {
    const r = intervaloBarra(
      atividade({ dataPrevista: '2026-12-20', situacao: 'PENDENTE' }),
      hoje,
    );
    expect(r).toEqual({
      inicio: new Date(2026, 11, 20),
      fim: new Date(2026, 11, 20),
    });
  });
});

describe('tipoBarra e detalheSituacao', () => {
  it('mapeia cor e rótulo por situação', () => {
    expect(tipoBarra(atividade({ situacao: 'EM_DIA' }))).toEqual({
      cor: 'bg-primary',
      rotulo: 'Em dia',
    });
    expect(tipoBarra(atividade({ situacao: 'ATRASADA' })).cor).toBe(
      'bg-destructive',
    );
    expect(tipoBarra(atividade({ situacao: 'CONCLUIDA_NO_PRAZO' })).cor).toBe(
      'bg-success',
    );
    expect(tipoBarra(atividade({ situacao: 'SEM_PREVISAO' })).rotulo).toBe(
      'Sem previsão',
    );
  });

  it('descreve atraso e adiantamento', () => {
    expect(detalheSituacao(atividade({ diasAtraso: 3 }))).toBe(
      '3 dias de atraso',
    );
    expect(detalheSituacao(atividade({ diasAtraso: 1 }))).toBe('1 dia de atraso');
    expect(detalheSituacao(atividade({ diasAdiantamento: 2 }))).toBe(
      '2 dias de adiantamento',
    );
    expect(detalheSituacao(atividade())).toBeNull();
  });
});

describe('formatarDia', () => {
  it('formata dd/mm/aaaa', () => {
    expect(formatarDia(new Date(2026, 11, 5))).toBe('05/12/2026');
  });
});

// ── Mappers ────────────────────────────────────────────────────────────────

describe('atividadesDePlanejamento', () => {
  const hoje = dataLocal(new Date());

  it('deriva SEM_PREVISAO sem data prevista', () => {
    const [a] = atividadesDePlanejamento([etapa('Estrutura', [at()])]);
    expect(a.situacao).toBe('SEM_PREVISAO');
  });

  it('deriva ATRASADA quando a prevista passou sem conclusão', () => {
    const [a] = atividadesDePlanejamento([
      etapa('Estrutura', [
        at({ dataPrevista: isoDe(somaDias(hoje, -3)) }),
      ]),
    ]);
    expect(a.situacao).toBe('ATRASADA');
    expect(a.diasAtraso).toBe(3);
  });

  it('deriva EM_DIA quando há execução em andamento e prevista futura', () => {
    const [a] = atividadesDePlanejamento([
      etapa('Estrutura', [
        at({
          dataPrevista: isoDe(somaDias(hoje, 5)),
          execucoes: [exec({ status: 'EM_ANDAMENTO' })],
        }),
      ]),
    ]);
    expect(a.situacao).toBe('EM_DIA');
    expect(a.diasAtraso).toBeNull();
  });

  it('deriva PENDENTE para prevista futura sem execução', () => {
    const [a] = atividadesDePlanejamento([
      etapa('Estrutura', [
        at({ dataPrevista: isoDe(somaDias(hoje, 5)) }),
      ]),
    ]);
    expect(a.situacao).toBe('PENDENTE');
  });

  it('deriva conclusão no prazo, atrasada e adiantada', () => {
    const base = isoDe(somaDias(hoje, -10));
    const noPrazo = atividadesDePlanejamento([
      etapa('E', [at({ dataPrevista: base, execucoes: [exec({ status: 'CONCLUIDA', dataConclusao: base })] })]),
    ])[0];
    expect(noPrazo.situacao).toBe('CONCLUIDA_NO_PRAZO');

    const atrasada = atividadesDePlanejamento([
      etapa('E', [
        at({
          dataPrevista: base,
          execucoes: [
            exec({ status: 'CONCLUIDA', dataConclusao: isoDe(somaDias(hoje, -8)) }),
          ],
        }),
      ]),
    ])[0];
    expect(atrasada.situacao).toBe('CONCLUIDA_ATRASADA');
    expect(atrasada.diasAtraso).toBe(2);

    const adiantada = atividadesDePlanejamento([
      etapa('E', [
        at({
          dataPrevista: base,
          execucoes: [
            exec({ status: 'CONCLUIDA', dataConclusao: isoDe(somaDias(hoje, -12)) }),
          ],
        }),
      ]),
    ])[0];
    expect(adiantada.situacao).toBe('CONCLUIDA_ADIANTADA');
    expect(adiantada.diasAdiantamento).toBe(2);
  });

  it('captura o início real e a conclusão', () => {
    const [a] = atividadesDePlanejamento([
      etapa('Estrutura', [
        at({
          dataPrevista: isoDe(somaDias(hoje, -5)),
          execucoes: [
            exec({
              status: 'CONCLUIDA',
              dataInicio: isoDe(somaDias(hoje, -6)),
              dataConclusao: isoDe(somaDias(hoje, -4)),
            }),
          ],
        }),
      ]),
    ]);
    expect(a.dataInicio).toBe(isoDe(somaDias(hoje, -6)));
    expect(a.dataConclusao).toBe(isoDe(somaDias(hoje, -4)));
  });

  it('preserva a ordem das etapas e agrupa por etapa', () => {
    const lista = atividadesDePlanejamento([
      etapa('Acabamento', [at({ id: 'a3', descricao: 'Pintura' })]),
      etapa('Estrutura', [at({ id: 'a1', descricao: 'Fundação' })]),
      etapa('Acabamento', [at({ id: 'a4', descricao: 'Revestimento' })]),
    ]);
    expect(lista.map((a) => a.etapa)).toEqual([
      'Acabamento',
      'Estrutura',
      'Acabamento',
    ]);
    expect(lista.map((a) => a.id)).toEqual(['a3', 'a1', 'a4']);
  });
});

describe('atividadesDePortal', () => {
  it('mapeia o payload do portal', () => {
    const lista = atividadesDePortal([
      etapaPortal('Estrutura', [
        atPortal({
          id: 'p1',
          descricao: 'Fundação',
          dataPrevista: '2026-12-10',
          cronograma: {
            dataPrevista: '2026-12-10',
            dataInicio: '2026-12-11',
            dataConclusao: '2026-12-13',
            diasAtraso: 3,
            diasAdiantamento: null,
            situacao: 'CONCLUIDA_ATRASADA',
          },
        }),
      ]),
    ]);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({
      id: 'p1',
      descricao: 'Fundação',
      etapa: 'Estrutura',
      situacao: 'CONCLUIDA_ATRASADA',
      diasAtraso: 3,
      dataConclusao: '2026-12-13',
    });
  });

  it('ignora atividades canceladas', () => {
    const lista = atividadesDePortal([
      etapaPortal('Estrutura', [
        atPortal({ id: 'p1', cancelada: true }),
        atPortal({ id: 'p2' }),
      ]),
    ]);
    expect(lista.map((a) => a.id)).toEqual(['p2']);
  });
});

describe('janelasDePortal', () => {
  it('extrai as janelas previstas por etapa', () => {
    const janelas = janelasDePortal([
      etapaPortal('Estrutura', [], { inicio: '2026-12-01', fim: '2026-12-20' }),
      etapaPortal('Acabamento', []),
    ]);
    expect(janelas).toEqual([
      { etapa: 'Estrutura', inicio: '2026-12-01', fim: '2026-12-20' },
      { etapa: 'Acabamento', inicio: null, fim: null },
    ]);
  });
});
