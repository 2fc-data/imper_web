// Espelho client-side de imper_api/src/orcamentos/orcamento-calculo.ts.
// As fórmulas DEVEM permanecer idênticas às do servidor (fonte de verdade do cálculo).

export type MOCampos = {
  moPessoas?: number | null;
  moHoras?: number | null;
  moValorHora?: number | null;
};

export type MateriaisLinha = {
  quantidade: number;
  custoUnitario: number;
};

export type EpiLinha = {
  quantidade: number;
  custoUnitario: number;
};

export type LinhaCalculo = MOCampos & {
  materiais: MateriaisLinha[];
  epis?: EpiLinha[];
  // desconto % do bloco (0 a 100); null/undefined = 0 (sem desconto)
  materiaisDescontoPct?: number | null;
  episDescontoPct?: number | null;
};

export type BasePrecos = {
  areaM2?: number | null;
  valorM2?: number | null;
};

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function moValorTotal(l: MOCampos): number {
  if (l.moPessoas == null || l.moHoras == null || l.moValorHora == null) {
    return 0;
  }
  return round2(l.moPessoas * l.moHoras * l.moValorHora);
}

// Desconto % de bloco (Materiais / EPIs). pct null/undefined/<=0 ⇒ bruto.
// Espelho obrigatório de imper_api/src/orcamentos/orcamento-calculo.ts.
export function valorComDesconto(
  bruto: number,
  descontoPct: number | null | undefined,
): number {
  const pct = descontoPct ?? 0;
  if (pct <= 0) return bruto;
  return round2(bruto * (1 - pct / 100));
}

export function materiaisValor(
  m: MateriaisLinha[],
  descontoPct?: number | null,
): number {
  const bruto = round2(
    m.reduce((acc, x) => acc + x.quantidade * x.custoUnitario, 0),
  );
  return valorComDesconto(bruto, descontoPct);
}

export function episValor(
  e: EpiLinha[],
  descontoPct?: number | null,
): number {
  const bruto = round2(
    e.reduce((acc, x) => acc + x.quantidade * x.custoUnitario, 0),
  );
  return valorComDesconto(bruto, descontoPct);
}

export function linhaValorTotal(
  l: MOCampos,
  mats: MateriaisLinha[],
  epis: EpiLinha[] = [],
  descontos?: { materiais?: number | null; epis?: number | null },
): number {
  return round2(
    moValorTotal(l) +
      materiaisValor(mats, descontos?.materiais) +
      episValor(epis, descontos?.epis),
  );
}

export function valorTotalOrcamento(p: {
  areaM2?: number | null;
  valorM2?: number | null;
  linhas: number[];
  despesas?: number[];
}): number {
  const base = p.areaM2 != null && p.valorM2 != null ? p.areaM2 * p.valorM2 : 0;
  const extras = (p.despesas ?? []).reduce((a, b) => a + b, 0);
  return round2(base + p.linhas.reduce((a, b) => a + b, 0) + extras);
}

export type DespesaCalculo = {
  quantidade: number;
  valorUnitario: number;
};

export function despesaValorTotal(d: DespesaCalculo): number {
  return round2(d.quantidade * d.valorUnitario);
}

export function despesasValor(d: DespesaCalculo[]): number {
  return round2(d.reduce((acc, x) => acc + despesaValorTotal(x), 0));
}

export type TotaisOrcamento = {
  valorMO: number;
  valorMateriais: number;
  valorEpis: number;
  valorDespesas: number;
  total: number;
};

export function calcularTotais(
  atividades: { linhas: LinhaCalculo[] }[],
  base?: BasePrecos,
  despesas: DespesaCalculo[] = [],
): TotaisOrcamento {
  const linhas = atividades.flatMap((a) => a.linhas);
  const valorMO = round2(
    linhas.reduce((acc, l) => acc + moValorTotal(l), 0),
  );
  const valorMateriais = round2(
    linhas.reduce(
      (acc, l) => acc + materiaisValor(l.materiais, l.materiaisDescontoPct),
      0,
    ),
  );
  const valorEpis = round2(
    linhas.reduce(
      (acc, l) => acc + episValor(l.epis ?? [], l.episDescontoPct),
      0,
    ),
  );
  const valorDespesas = despesasValor(despesas);
  const total = valorTotalOrcamento({
    areaM2: base?.areaM2 ?? null,
    valorM2: base?.valorM2 ?? null,
    linhas: linhas.map((l) =>
      linhaValorTotal(l, l.materiais, l.epis ?? [], {
        materiais: l.materiaisDescontoPct,
        epis: l.episDescontoPct,
      }),
    ),
    despesas: despesas.map(despesaValorTotal),
  });
  return { valorMO, valorMateriais, valorEpis, valorDespesas, total };
}
