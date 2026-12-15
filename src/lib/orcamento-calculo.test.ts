import { describe, expect, it } from 'vitest';
import {
  calcularTotais,
  despesaValorTotal,
  despesasValor,
  episValor,
  linhaValorTotal,
  materiaisValor,
  moValorTotal,
  round2,
  valorComDesconto,
  valorTotalOrcamento,
} from './orcamento-calculo';

describe('round2', () => {
  it('corrige a imprecisão de ponto flutuante (0.1 + 0.2 → 0.3)', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });

  it('arredonda para 2 casas', () => {
    expect(round2(26.666666)).toBe(26.67);
    expect(round2(10)).toBe(10);
  });
});

describe('moValorTotal', () => {
  it('calcula pessoas × horas × valorHora', () => {
    expect(moValorTotal({ moPessoas: 2, moHoras: 3.5, moValorHora: 50 })).toBe(
      350,
    );
  });

  it('retorna 0 quando qualquer campo está null/undefined', () => {
    expect(
      moValorTotal({ moPessoas: null, moHoras: 3.5, moValorHora: 50 }),
    ).toBe(0);
    expect(moValorTotal({ moPessoas: 2, moHoras: null, moValorHora: 50 })).toBe(
      0,
    );
    expect(
      moValorTotal({ moPessoas: 2, moHoras: 3.5, moValorHora: null }),
    ).toBe(0);
    expect(moValorTotal({})).toBe(0);
  });

  it('arredonda o resultado em 2 casas', () => {
    expect(moValorTotal({ moPessoas: 1, moHoras: 0.1, moValorHora: 0.2 })).toBe(
      0.02,
    );
  });
});

describe('materiaisValor', () => {
  it('soma quantidade × custoUnitario com round2', () => {
    expect(
      materiaisValor([
        { quantidade: 2.5, custoUnitario: 10.4 },
        { quantidade: 1, custoUnitario: 3.3 },
      ]),
    ).toBe(29.3);
  });

  it('retorna 0 para lista vazia', () => {
    expect(materiaisValor([])).toBe(0);
  });
});

describe('episValor', () => {
  it('soma quantidade × custoUnitario com round2 (espelho do servidor)', () => {
    expect(
      episValor([
        { quantidade: 2, custoUnitario: 12.5 },
        { quantidade: 3, custoUnitario: 0.8 },
      ]),
    ).toBe(27.4);
  });

  it('retorna 0 para lista vazia', () => {
    expect(episValor([])).toBe(0);
  });
});

describe('linhaValorTotal', () => {
  it('soma mo + materiais', () => {
    const mo = { moPessoas: 2, moHoras: 3.5, moValorHora: 50 };
    const mats = [{ quantidade: 2.5, custoUnitario: 10.4 }];
    expect(linhaValorTotal(mo, mats)).toBe(round2(350 + 26));
  });

  it('soma mo + materiais + epis quando informado', () => {
    const mo = { moPessoas: 2, moHoras: 3.5, moValorHora: 50 };
    const mats = [{ quantidade: 2.5, custoUnitario: 10.4 }];
    const epis = [{ quantidade: 2, custoUnitario: 12.5 }];
    expect(linhaValorTotal(mo, mats, epis)).toBe(round2(350 + 26 + 25));
  });

  it('funciona com MO, materiais e epis vazios', () => {
    expect(linhaValorTotal({}, [])).toBe(0);
    expect(linhaValorTotal({}, [], [])).toBe(0);
  });
});

describe('valorTotalOrcamento', () => {
  it('área × valorM² + Σ linhas', () => {
    expect(
      valorTotalOrcamento({
        areaM2: 100,
        valorM2: 25.5,
        linhas: [350, 26, 74.5],
      }),
    ).toBe(round2(2550 + 450.5));
  });

  it('sem área/valorM² usa apenas Σ linhas', () => {
    expect(valorTotalOrcamento({ linhas: [10, 20.5] })).toBe(30.5);
    expect(
      valorTotalOrcamento({ areaM2: null, valorM2: 25.5, linhas: [1] }),
    ).toBe(1);
  });

  it('sem linhas usa apenas a base', () => {
    expect(valorTotalOrcamento({ areaM2: 100, valorM2: 25.5, linhas: [] })).toBe(
      2550,
    );
  });

  it('soma despesas adicionais quando presentes', () => {
    expect(
      valorTotalOrcamento({
        areaM2: 100,
        valorM2: 25.5,
        linhas: [100],
        despesas: [300, 135.5],
      }),
    ).toBe(round2(2550 + 100 + 435.5));
  });

  it('despesas ausente ou vazia mantém o total antigo', () => {
    expect(
      valorTotalOrcamento({ areaM2: 100, valorM2: 25.5, linhas: [100] }),
    ).toBe(2650);
    expect(
      valorTotalOrcamento({
        areaM2: 100,
        valorM2: 25.5,
        linhas: [100],
        despesas: [],
      }),
    ).toBe(2650);
  });
});

describe('despesaValorTotal / despesasValor', () => {
  it('calcula cada linha e o somatório com round2', () => {
    expect(despesaValorTotal({ quantidade: 2, valorUnitario: 150 })).toBe(300);
    expect(despesaValorTotal({ quantidade: 40, valorUnitario: 6.19 })).toBe(
      247.6,
    );
    expect(
      despesasValor([
        { quantidade: 2, valorUnitario: 150 },
        { quantidade: 3, valorUnitario: 45 },
        { quantidade: 40, valorUnitario: 6.19 },
      ]),
    ).toBe(round2(300 + 135 + 247.6));
    expect(despesasValor([])).toBe(0);
  });
});

describe('calcularTotais — despesas', () => {
  it('3º parâmetro opcional: default [] não altera os totais', () => {
    const atividades = [
      {
      linhas: [
        { moPessoas: 2, moHoras: 3.5, moValorHora: 50, materiais: [] },
      ],
    },
    ];
    const semDespesas = calcularTotais(atividades, {
      areaM2: 100,
      valorM2: 25.5,
    });
    const comVazio = calcularTotais(
      atividades,
      { areaM2: 100, valorM2: 25.5 },
      [],
    );
    expect(comVazio).toEqual(semDespesas);
    expect(semDespesas.valorDespesas).toBe(0);
  });

  it('inclui valorDespesas nos totais e no total geral', () => {
    const atividades = [
      {
      linhas: [
        { moPessoas: 2, moHoras: 3.5, moValorHora: 50, materiais: [] },
      ],
    },
    ];
    const t = calcularTotais(atividades, { areaM2: 100, valorM2: 25.5 }, [
      { quantidade: 2, valorUnitario: 150 },
      { quantidade: 1, valorUnitario: 80 },
    ]);
    expect(t.valorDespesas).toBe(380);
    // base 2550 + MO 350 + despesas 380
    expect(t.total).toBe(3280);
  });
});

describe('calcularTotais', () => {
  it('agrega MO, materiais e total geral fiel ao servidor', () => {
    const atividades = [
      {
        linhas: [
          {
            moPessoas: 2,
            moHoras: 3.5,
            moValorHora: 50,
            materiais: [{ quantidade: 2, custoUnitario: 10.4 }],
          },
          {
            moPessoas: 1,
            moHoras: 1,
            moValorHora: 100,
            materiais: [],
          },
        ],
      },
      {
        linhas: [
          {
            moPessoas: null,
            moHoras: 2,
            moValorHora: 30,
            materiais: [{ quantidade: 1, custoUnitario: 3.3 }],
          },
        ],
      },
    ];
    const totais = calcularTotais(atividades, { areaM2: 10, valorM2: 5 });
    expect(totais.valorMO).toBe(round2(350 + 100 + 0));
    expect(totais.valorMateriais).toBe(round2(20.8 + 3.3));
    expect(totais.total).toBe(round2(50 + 350 + 20.8 + 100 + 0 + 3.3));
  });

  it('agrega valorEpis e inclui EPIs no total', () => {
    const atividades = [
      {
        linhas: [
          {
            moPessoas: 1,
            moHoras: 1,
            moValorHora: 100,
            materiais: [{ quantidade: 1, custoUnitario: 50 }],
            epis: [{ quantidade: 2, custoUnitario: 12.5 }],
          },
          {
            moPessoas: null,
            moHoras: null,
            moValorHora: null,
            materiais: [],
            epis: [{ quantidade: 1, custoUnitario: 0.75 }],
          },
        ],
      },
    ];
    const totais = calcularTotais(atividades, { areaM2: 10, valorM2: 5 });
    expect(totais.valorEpis).toBe(round2(25 + 0.75));
    expect(totais.total).toBe(round2(50 + 100 + 50 + 25 + 0.75));
  });

  it('sem base (areaM2/valorM2) usa apenas a soma das linhas', () => {
    const atividades = [
      {
        linhas: [
          {
            moPessoas: 1,
            moHoras: 1,
            moValorHora: 100,
            materiais: [{ quantidade: 1, custoUnitario: 50 }],
          },
        ],
      },
    ];
    expect(calcularTotais(atividades).total).toBe(150);
    expect(calcularTotais(atividades, {}).total).toBe(150);
  });

  it('sem atividades/linhas usa apenas a base', () => {
    expect(calcularTotais([], { areaM2: 100, valorM2: 25.5 }).total).toBe(2550);
    expect(calcularTotais([]).total).toBe(0);
  });
});
// ---------- desconto % por bloco (espelho da API) ----------

describe('valorComDesconto', () => {
  it('pct 0 / null / undefined devolve o bruto', () => {
    expect(valorComDesconto(100, 0)).toBe(100);
    expect(valorComDesconto(100, null)).toBe(100);
    expect(valorComDesconto(100, undefined)).toBe(100);
    expect(valorComDesconto(0, 10)).toBe(0);
  });

  it('aplica o percentual com round2', () => {
    expect(valorComDesconto(100, 10)).toBe(90);
    expect(valorComDesconto(126, 10)).toBe(113.4);
    expect(valorComDesconto(99.99, 10)).toBe(89.99);
    expect(valorComDesconto(33.33, 33.33)).toBe(22.22);
  });

  it('pct 100 zera o valor', () => {
    expect(valorComDesconto(100, 100)).toBe(0);
    expect(valorComDesconto(126, 100)).toBe(0);
  });

  it('pct negativo é tratado como 0 (sem desconto)', () => {
    expect(valorComDesconto(100, -5)).toBe(100);
  });
});

describe('materiaisValor / episValor com desconto', () => {
  const mats = [
    { quantidade: 2, custoUnitario: 50 },
    { quantidade: 1, custoUnitario: 26 },
  ];
  const epis = [{ quantidade: 1, custoUnitario: 25 }];

  it('sem pct mantém o valor cheio', () => {
    expect(materiaisValor(mats)).toBe(126);
    expect(materiaisValor(mats, null)).toBe(126);
    expect(episValor(epis)).toBe(25);
    expect(episValor(epis, null)).toBe(25);
  });

  it('com pct devolve o líquido arredondado', () => {
    expect(materiaisValor(mats, 10)).toBe(113.4);
    expect(materiaisValor(mats, 100)).toBe(0);
    expect(episValor(epis, 20)).toBe(20);
  });
});

describe('linhaValorTotal com descontos por bloco', () => {
  const mo = { moPessoas: 2, moHoras: 1, moValorHora: 10 }; // 20
  const mats = [
    { quantidade: 2, custoUnitario: 50 },
    { quantidade: 1, custoUnitario: 26 },
  ]; // 126
  const epis = [{ quantidade: 1, custoUnitario: 25 }]; // 25

  it('sem descontos mantém MO + materiais + EPIs (regressão)', () => {
    expect(linhaValorTotal(mo, mats, epis)).toBe(20 + 126 + 25);
    expect(linhaValorTotal(mo, mats, epis, {})).toBe(20 + 126 + 25);
    expect(linhaValorTotal(mo, mats, epis, undefined)).toBe(20 + 126 + 25);
  });

  it('MO intacta; blocos descontados separadamente', () => {
    expect(
      linhaValorTotal(mo, mats, epis, { materiais: 10, epis: 20 }),
    ).toBe(round2(20 + 113.4 + 20));
  });

  it('pct 100 zera o bloco sem afetar a MO', () => {
    expect(linhaValorTotal(mo, mats, epis, { materiais: 100 })).toBe(
      round2(20 + 0 + 25),
    );
  });
});

describe('calcularTotais com desconto % por bloco', () => {
  const atividades = [
    {
      linhas: [
        {
          moPessoas: 2,
          moHoras: 1,
          moValorHora: 10,
          materiais: [
            { quantidade: 2, custoUnitario: 50 },
            { quantidade: 1, custoUnitario: 26 },
          ], // 126
          epis: [{ quantidade: 1, custoUnitario: 25 }], // 25
          materiaisDescontoPct: 10,
          episDescontoPct: 20,
        },
      ],
    },
  ];

  it('totais de bloco e total geral já líquidos', () => {
    const t = calcularTotais(atividades);
    expect(t.valorMO).toBe(20);
    expect(t.valorMateriais).toBe(113.4);
    expect(t.valorEpis).toBe(20);
    expect(t.total).toBe(round2(20 + 113.4 + 20));
  });

  it('sem pcts nas linhas mantém o comportamento atual', () => {
    const t = calcularTotais([
      {
        linhas: [
          {
            moPessoas: 2,
            moHoras: 1,
            moValorHora: 10,
            materiais: [
              { quantidade: 2, custoUnitario: 50 },
              { quantidade: 1, custoUnitario: 26 },
            ],
            epis: [{ quantidade: 1, custoUnitario: 25 }],
          },
        ],
      },
    ]);
    expect(t.valorMateriais).toBe(126);
    expect(t.valorEpis).toBe(25);
    expect(t.total).toBe(20 + 126 + 25);
  });
});
