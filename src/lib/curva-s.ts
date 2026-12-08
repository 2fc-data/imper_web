// Lógica pura do cronograma financeiro — Curva S (skill
// `imper_api/.agents/skills/cronograma-obra`, Etapa 5).
//
// Cada atividade tem um custo (do orçamento) e uma janela de execução:
// `dataInicio → dataConclusao` quando executada, ou `dataPrevista` como
// ancora quando ainda não terminou. O custo é distribuído uniformemente
// por dia dentro da janela e agregado em períodos mensais, resultando em
// desembolso mensal + acumulado + % acumulado.
//
// Nada aqui depende de React: testável isoladamente no vitest.

import { dataLocal, diasEntre, paraData } from './gantt';

export interface AtividadeCusto {
  id: string;
  dataPrevista: string | null;
  dataInicio: string | null;
  dataConclusao: string | null;
  custo: number;
}

export interface PeriodoCurvaS {
  /** Chave canônica do mês ('YYYY-MM') — usada para ordenação/testes. */
  chave: string;
  /** Rótulo curto exibido no eixo X ('mm/aa'). */
  rotulo: string;
  /** Desembolso do mês (R$). */
  desembolso: number;
  /** Soma acumulada até o fim do mês (R$). */
  acumulado: number;
  /** `acumulado` em % do total distribuído (0–100). */
  percentualAcumulado: number;
}

function somaDias(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function chaveMes(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function rotuloMes(chave: string): string {
  const [ano, mes] = chave.split('-');
  return `${mes}/${ano.slice(2)}`;
}

/** Gera todas as chaves mensais de `primeira` até `ultima`, inclusivas. */
function mesesEntre(primeira: string, ultima: string): string[] {
  const [anoIni, mesIni] = primeira.split('-').map(Number);
  const [anoFim, mesFim] = ultima.split('-').map(Number);
  const chaves: string[] = [];
  let ano = anoIni;
  let mes = mesIni;
  while (ano < anoFim || (ano === anoFim && mes <= mesFim)) {
    chaves.push(`${ano}-${String(mes).padStart(2, '0')}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
  return chaves;
}

/**
 * Distribui o custo das atividades ao longo do tempo e agrega por mês.
 *
 * Regras:
 * - janela da atividade = `dataInicio ?? dataPrevista` →
 *   `dataConclusao ?? max(dataPrevista, início)` (custo cai todo no início
 *   quando não há fim previsto);
 * - sem nenhuma data ou com custo ≤ 0, a atividade fica fora da curva;
 * - meses sem desembolso entre o primeiro e o último são mantidos com 0
 *   (a linha do acumulado não "pula" meses).
 *
 * Retorna `[]` quando não há nenhum custo datado para distribuir.
 */
export function calcularCurvaS(atividades: AtividadeCusto[]): PeriodoCurvaS[] {
  const porMes = new Map<string, number>();

  for (const a of atividades) {
    if (!Number.isFinite(a.custo) || a.custo <= 0) continue;

    const prev = paraData(a.dataPrevista);
    const ini = paraData(a.dataInicio);
    const conc = paraData(a.dataConclusao);
    const inicio = ini ?? prev;
    if (!inicio) continue;

    const fim = conc ?? (prev && prev.getTime() > inicio.getTime() ? prev : inicio);
    const dias = Math.max(diasEntre(inicio, fim), 0) + 1;
    const fatia = a.custo / dias;

    for (let i = 0; i < dias; i++) {
      const chave = chaveMes(dataLocal(somaDias(inicio, i)));
      porMes.set(chave, (porMes.get(chave) ?? 0) + fatia);
    }
  }

  if (porMes.size === 0) return [];

  const chaves = [...porMes.keys()].sort();
  const completas = mesesEntre(chaves[0], chaves[chaves.length - 1]);
  const total = completas.reduce((s, c) => s + (porMes.get(c) ?? 0), 0);
  if (total <= 0) return [];

  let acumulado = 0;
  return completas.map((chave) => {
    const desembolso = porMes.get(chave) ?? 0;
    acumulado += desembolso;
    return {
      chave,
      rotulo: rotuloMes(chave),
      desembolso,
      acumulado,
      percentualAcumulado: (acumulado / total) * 100,
    };
  });
}

// ── Custos por atividade (payload da obra, admin) ───────────────────────────

interface AtividadeComCusto {
  id: string;
  cancelada?: boolean;
  linhaValorTotal: number | string;
}

/**
 * Mapa `atividadeId → valor (R$)` a partir das etapas do payload da obra
 * (`/obras/:id`). Atividades canceladas ou sem valor são ignoradas; o
 * resultado só contém ids com custo positivo (o join com o planejamento é
 * feito por id — mesma entidade nos dois payloads).
 */
export function custosPorAtividade(
  etapas: Array<{ atividades: AtividadeComCusto[] }>,
): Record<string, number> {
  const custos: Record<string, number> = {};
  for (const etapa of etapas) {
    for (const a of etapa.atividades) {
      if (a.cancelada) continue;
      const valor = Number(a.linhaValorTotal);
      if (Number.isFinite(valor) && valor > 0) custos[a.id] = valor;
    }
  }
  return custos;
}
