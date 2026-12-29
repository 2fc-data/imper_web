/**
 * Formata um valor de km para exibição pt-BR (ex.: 280607 -> "280.607").
 * Aceita number ou string (Prisma Decimal serializa como string no JSON).
 */
export function formatarKm(valor: number | string | null | undefined): string {
  const n = typeof valor === 'string' ? Number(valor) : valor;
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(n);
}

/**
 * Converte o texto digitado (aceita "280.607", "280,6" ou "280607") em número.
 * Ponto é tratado como separador de milhar; vírgula como decimal.
 */
export function parseKm(texto: string): number | undefined {
  const limpo = texto.replace(/\./g, '').replace(/,/g, '.').trim();
  if (!limpo) return undefined;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : undefined;
}

export interface ResumoKmVeiculoGridItem {
  veiculoId: number;
  nome: string;
  placa: string;
  kmPercorrido: number | null;
  dataAnterior: string | null;
  dataRecente: string | null;
  usouFallback: boolean;
}

function chaveDataLocal(isoOuData: string | Date): string {
  if (isoOuData instanceof Date) {
    const ano = isoOuData.getFullYear();
    const mes = String(isoOuData.getMonth() + 1).padStart(2, '0');
    const dia = String(isoOuData.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }
  const s = isoOuData.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return s.slice(0, 10);
}

function deslocarDias(referencia: Date, deltaDias: number): string {
  const d = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate() + deltaDias);
  return chaveDataLocal(d);
}

/**
 * Calcula, para cada veículo (ordenado alfabeticamente por nome), a diferença
 * entre o odômetro de ontem (D-1) e o de 2 dias atrás (D-2). Quando algum dos
 * dois dias não possui lançamento, usa as duas últimas leituras registradas.
 */
export function resumoKmRecentePorVeiculo(
  veiculos: Array<{ id: number; nome: string; placa: string }>,
  registros: Array<{ id: number; veiculoId: number; data: string; odometro: number | string }>,
  referencia: Date = new Date(),
): ResumoKmVeiculoGridItem[] {
  const d1 = deslocarDias(referencia, -1);
  const d2 = deslocarDias(referencia, -2);

  const porVeiculo = new Map<number, typeof registros>();
  for (const r of registros) {
    const lista = porVeiculo.get(r.veiculoId) ?? [];
    lista.push(r);
    porVeiculo.set(r.veiculoId, lista);
  }

  return [...veiculos]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }))
    .map((v) => {
      const lista = [...(porVeiculo.get(v.id) ?? [])].sort((a, b) => {
        const cmp = chaveDataLocal(b.data).localeCompare(chaveDataLocal(a.data));
        return cmp !== 0 ? cmp : b.id - a.id;
      });

      const regD1 = lista.find((r) => chaveDataLocal(r.data) === d1);
      const regD2 = lista.find((r) => chaveDataLocal(r.data) === d2);

      if (regD1 && regD2) {
        return {
          veiculoId: v.id,
          nome: v.nome,
          placa: v.placa,
          kmPercorrido: Number(regD1.odometro) - Number(regD2.odometro),
          dataAnterior: regD2.data,
          dataRecente: regD1.data,
          usouFallback: false,
        };
      }

      if (lista.length >= 2) {
        const recente = lista[0]!;
        const anterior = lista[1]!;
        return {
          veiculoId: v.id,
          nome: v.nome,
          placa: v.placa,
          kmPercorrido: Number(recente.odometro) - Number(anterior.odometro),
          dataAnterior: anterior.data,
          dataRecente: recente.data,
          usouFallback: true,
        };
      }

      return {
        veiculoId: v.id,
        nome: v.nome,
        placa: v.placa,
        kmPercorrido: null,
        dataAnterior: null,
        dataRecente: null,
        usouFallback: false,
      };
    });
}

export interface SerieKmDiarioPorVeiculoResult {
  veiculosSeries: Array<{
    key: string;
    veiculoId: number;
    nome: string;
    placa: string;
    rotulo: string;
  }>;
  pontos: Array<Record<string, string | number>>;
  picoDiario: {
    rotulo: string;
    dataLabel: string;
    km: number;
  } | null;
}

/**
 * Monta a série temporal diária de KM percorrido por veículo (em ordem alfabética),
 * preenchendo com 0 km os dias da série em que um veículo não teve apontamento.
 */
export function serieKmDiarioPorVeiculo(
  veiculos: Array<{ id: number; nome: string; placa: string }>,
  registros: Array<{
    veiculoId: number;
    data: string;
    kmPercorrido: number | string;
  }>,
): SerieKmDiarioPorVeiculoResult {
  const veiculosOrdenados = [...veiculos].sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }),
  );

  const veiculosSeries = veiculosOrdenados.map((v) => ({
    key: `v_${v.id}`,
    veiculoId: v.id,
    nome: v.nome,
    placa: v.placa,
    rotulo: `${v.nome} (${v.placa})`,
  }));

  const diasMap = new Map<string, Record<string, string | number>>();
  for (const r of registros) {
    const chave = chaveDataLocal(r.data);
    if (!diasMap.has(chave)) {
      const [ano, mes, dia] = chave.split('-');
      const ponto: Record<string, string | number> = {
        dataIso: chave,
        data: dia && mes ? `${dia}/${mes}` : chave,
        dataCompleta: dia && mes && ano ? `${dia}/${mes}/${ano}` : chave,
      };
      for (const vs of veiculosSeries) {
        ponto[vs.key] = 0;
      }
      diasMap.set(chave, ponto);
    }
    const ponto = diasMap.get(chave)!;
    const key = `v_${r.veiculoId}`;
    if (key in ponto) {
      ponto[key] = Number(ponto[key] || 0) + Number(r.kmPercorrido || 0);
    }
  }

  const pontos = Array.from(diasMap.values()).sort((a, b) =>
    String(a.dataIso).localeCompare(String(b.dataIso)),
  );

  let picoDiario: SerieKmDiarioPorVeiculoResult['picoDiario'] = null;
  for (const p of pontos) {
    for (const vs of veiculosSeries) {
      const km = Number(p[vs.key] || 0);
      if (km > 0 && (!picoDiario || km > picoDiario.km)) {
        picoDiario = {
          rotulo: vs.rotulo,
          dataLabel: String(p.dataCompleta),
          km,
        };
      }
    }
  }

  return { veiculosSeries, pontos, picoDiario };
}
