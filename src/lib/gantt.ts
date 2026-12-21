// Lógica pura do Gantt/Timeline do cronograma das obras.
//
// Nada aqui depende de React: é tudo funções de data/posicionamento, testáveis
// isoladamente no vitest. Os dois formatos de payload (admin `planejamento` e
// portal) se mapeiam para o tipo único `AtividadeGantt`.
//
// Regras de escala (spec 2026-12-01-gantt-cronograma-obras-design.md):
// - janela mínima de 14 dias, sempre contém "hoje", folga de 1 dia nas pontas;
// - `left`/`width` em porcentagem, largura mínima de 1,5% para 1 dia;
// - `left + width` nunca ultrapassa 100;
// - marcos semanais até 60 dias, mensais acima; rótulo colado na borda
//   esquerda (left < 4%) é omitido.

import type { PlanejamentoEtapaItem } from './api/planejamento';
import type { EtapaPortalDetalhe } from './api/portal';

const MS_POR_DIA = 86_400_000;
const LARGURA_MINIMA_BARRA = 1.5;
const MARGEM_MINIMA_MARCO = 4; // % — rótulos antes disso são omitidos
const JANELA_MINIMA_DIAS = 14;

export type SituacaoGantt =
  | 'SEM_PREVISAO'
  | 'CONCLUIDA_NO_PRAZO'
  | 'CONCLUIDA_ADIANTADA'
  | 'CONCLUIDA_ATRASADA'
  | 'EM_DIA'
  | 'ATRASADA'
  | 'PENDENTE';

export interface AtividadeGantt {
  id: string;
  descricao: string;
  etapa: string;
  dataPrevista: string | null;
  dataInicio: string | null;
  dataConclusao: string | null;
  situacao: SituacaoGantt;
  diasAtraso: number | null;
  diasAdiantamento: number | null;
}

export interface JanelaEtapa {
  etapa: string;
  inicio: string | null;
  fim: string | null;
}

export interface EscalaGantt {
  inicio: Date;
  fim: Date;
  dias: number;
}

export interface MarcoGantt {
  data: Date;
  rotulo: string;
  left: number;
}

// ── Datas ──────────────────────────────────────────────────────────────────

/** ISO → Date local à meia-noite usando só a parte do dia (evita fuso). */
export function paraData(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Normaliza um Date para meia-noite local. */
export function dataLocal(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function diasEntre(de: Date, ate: Date): number {
  return Math.round((ate.getTime() - de.getTime()) / MS_POR_DIA);
}

function somaDias(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function menor(datas: Date[]): Date {
  return datas.reduce((a, b) => (b < a ? b : a));
}

function maior(datas: Date[]): Date {
  return datas.reduce((a, b) => (b > a ? b : a));
}

/** Data local formatada dd/mm/aaaa (para janelas de etapa). */
export function formatarDia(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

// ── Escala ─────────────────────────────────────────────────────────────────

/**
 * Intervalo min→max das datas fornecidas, com folga de 1 dia em cada ponta,
 * sempre contendo `hoje` e com janela mínima de 14 dias. Sem datas válidas,
 * usa `hoje ± 7 dias`.
 */
export function calcularEscala(dates: Array<string | null>, hoje: Date): EscalaGantt {
  const base = dataLocal(hoje);
  const datas = dates.map(paraData).filter((d): d is Date => d !== null);

  let inicio: Date;
  let fim: Date;
  if (datas.length === 0) {
    inicio = somaDias(base, -7);
    fim = somaDias(base, 7);
  } else {
    inicio = somaDias(menor(datas), -1);
    fim = somaDias(maior(datas), 1);
    if (diasEntre(base, inicio) > 0) inicio = base; // todas as datas são futuras
    if (diasEntre(base, fim) < 0) fim = base; // todas as datas são passadas
  }

  if (diasEntre(inicio, fim) < JANELA_MINIMA_DIAS) {
    fim = somaDias(inicio, JANELA_MINIMA_DIAS);
  }

  return { inicio, fim, dias: diasEntre(inicio, fim) };
}

/** Posição da barra em % dentro da escala. `left + width` ≤ 100. */
export function posicionarBarra(
  inicio: Date,
  fim: Date,
  escala: EscalaGantt,
): { left: number; width: number } {
  const total = Math.max(escala.dias, 1);
  const i = Math.min(Math.max(diasEntre(escala.inicio, inicio), 0), total);
  const f = Math.min(Math.max(diasEntre(escala.inicio, fim), i), total);

  let left = (i / total) * 100;
  let width = Math.max(((f - i) / total) * 100, LARGURA_MINIMA_BARRA);
  if (width > 100) width = 100;
  if (left + width > 100) left = Math.max(0, 100 - width);
  return { left, width };
}

const MESES = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
];

/**
 * Rótulos da escala: semanais (passo 7 dias) até 60 dias, mensais acima.
 * Marcos a menos de 4% da borda esquerda são omitidos (rótulo não cola).
 */
export function calcularMarcos(escala: EscalaGantt): MarcoGantt[] {
  const total = Math.max(escala.dias, 1);
  const marcos: MarcoGantt[] = [];

  const push = (d: Date) => {
    const left = (diasEntre(escala.inicio, d) / total) * 100;
    if (left < MARGEM_MINIMA_MARCO || left > 100) return;
    const rotulo =
      escala.dias <= 60
        ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
        : `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`;
    marcos.push({ data: new Date(d), rotulo, left });
  };

  if (escala.dias <= 60) {
    let d = escala.inicio;
    while (diasEntre(escala.inicio, d) <= total) {
      push(d);
      d = somaDias(d, 7);
    }
  } else {
    let d = new Date(escala.inicio.getFullYear(), escala.inicio.getMonth() + 1, 1);
    while (diasEntre(escala.inicio, d) <= total) {
      push(d);
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    }
  }

  return marcos;
}

// ── Barra de uma atividade ─────────────────────────────────────────────────

/**
 * Intervalo exibido da barra: começa no início real (`dataInicio`) ou, na
 * ausência, na prevista; termina na conclusão, ou em `hoje` para atividades
 * em andamento/atrasadas. Atividade sem nenhuma data não tem barra.
 */
export function intervaloBarra(
  a: AtividadeGantt,
  hoje: Date,
): { inicio: Date; fim: Date } | null {
  const prev = paraData(a.dataPrevista);
  const ini = paraData(a.dataInicio);
  const inicio = ini ?? prev;
  if (!inicio) return null;

  const conclusao = paraData(a.dataConclusao);
  if (conclusao) return { inicio, fim: conclusao };

  if (a.situacao === 'EM_DIA' || a.situacao === 'ATRASADA') {
    const base = dataLocal(hoje);
    return { inicio, fim: diasEntre(inicio, base) > 0 ? base : inicio };
  }
  return { inicio, fim: inicio };
}

export interface EstiloBarra {
  cor: string;
  rotulo: string;
}

const ESTILOS: Record<SituacaoGantt, EstiloBarra> = {
  SEM_PREVISAO: {
    cor: 'bg-muted-foreground/20 border border-dashed border-muted-foreground/60',
    rotulo: 'Sem previsão',
  },
  CONCLUIDA_NO_PRAZO: { cor: 'bg-success', rotulo: 'Concluída no prazo' },
  CONCLUIDA_ADIANTADA: { cor: 'bg-success', rotulo: 'Concluída adiantada' },
  CONCLUIDA_ATRASADA: { cor: 'bg-destructive', rotulo: 'Concluída com atraso' },
  EM_DIA: { cor: 'bg-primary', rotulo: 'Em dia' },
  ATRASADA: { cor: 'bg-destructive', rotulo: 'Atrasada' },
  PENDENTE: { cor: 'bg-muted-foreground/45 border border-border', rotulo: 'Prevista' },
};

/** Estilo (cor + rótulo) de uma situação — usado na legenda e no Gantt. */
export function estiloSituacao(s: SituacaoGantt): EstiloBarra {
  return ESTILOS[s];
}

export function tipoBarra(a: AtividadeGantt): EstiloBarra {
  return ESTILOS[a.situacao];
}

export function detalheSituacao(a: AtividadeGantt): string | null {
  if (a.diasAtraso && a.diasAtraso > 0) {
    return `${a.diasAtraso} dia${a.diasAtraso > 1 ? 's' : ''} de atraso`;
  }
  if (a.diasAdiantamento && a.diasAdiantamento > 0) {
    return `${a.diasAdiantamento} dia${a.diasAdiantamento > 1 ? 's' : ''} de adiantamento`;
  }
  return null;
}

// ── Mappers ────────────────────────────────────────────────────────────────

/**
 * Payload do admin (`obterPlanejamentoObra`). A situação é derivada aqui:
 * concluída comparando `dataConclusao` com `dataPrevista`; atrasada quando a
 * prevista passou sem conclusão; em dia quando há execução em andamento;
 * pendente quando ainda não começou.
 */
export function atividadesDePlanejamento(etapas: PlanejamentoEtapaItem[]): AtividadeGantt[] {
  const hoje = dataLocal(new Date());
  const out: AtividadeGantt[] = [];

  for (const etapa of etapas) {
    for (const at of etapa.atividades) {
      const execucoes = at.execucoes ?? [];
      const concluida = execucoes.find((e) => e.status === 'CONCLUIDA');
      const iniciada = execucoes.some((e) => e.status === 'EM_ANDAMENTO');
      const prev = paraData(at.dataPrevista);
      const conc = paraData(concluida?.dataConclusao ?? null);

      let situacao: SituacaoGantt;
      let diasAtraso: number | null = null;
      let diasAdiantamento: number | null = null;

      if (!prev) {
        situacao = 'SEM_PREVISAO';
      } else if (concluida && !conc) {
        situacao = 'CONCLUIDA_NO_PRAZO';
      } else if (conc) {
        const d = diasEntre(prev, conc);
        if (d > 0) {
          situacao = 'CONCLUIDA_ATRASADA';
          diasAtraso = d;
        } else if (d < 0) {
          situacao = 'CONCLUIDA_ADIANTADA';
          diasAdiantamento = -d;
        } else {
          situacao = 'CONCLUIDA_NO_PRAZO';
        }
      } else {
        const d = diasEntre(prev, hoje);
        if (d > 0) {
          situacao = 'ATRASADA';
          diasAtraso = d;
        } else if (iniciada) {
          situacao = 'EM_DIA';
        } else {
          situacao = 'PENDENTE';
        }
      }

      const primeiraInicio = execucoes
        .map((e) => e.dataInicio)
        .find((d): d is string => Boolean(d));

      out.push({
        id: at.id,
        descricao: at.descricao,
        etapa: etapa.nome,
        dataPrevista: at.dataPrevista,
        dataInicio: primeiraInicio ?? null,
        dataConclusao: concluida?.dataConclusao ?? null,
        situacao,
        diasAtraso,
        diasAdiantamento,
      });
    }
  }

  return out;
}

/**
 * Payload do portal (`obterObraPortal`). Situação/atraso/adiantamento vêm
 * prontos do backend (mesmo cálculo de `CronogramaInfo`). Atividades
 * canceladas ficam de fora do Gantt.
 */
export function atividadesDePortal(etapas: EtapaPortalDetalhe[]): AtividadeGantt[] {
  const out: AtividadeGantt[] = [];

  for (const etapa of etapas) {
    for (const at of etapa.atividades) {
      if (at.cancelada) continue;
      out.push({
        id: at.id,
        descricao: at.descricao,
        etapa: etapa.nome,
        dataPrevista: at.cronograma.dataPrevista,
        dataInicio: at.cronograma.dataInicio,
        dataConclusao: at.cronograma.dataConclusao,
        situacao: at.cronograma.situacao,
        diasAtraso: at.cronograma.diasAtraso,
        diasAdiantamento: at.cronograma.diasAdiantamento,
      });
    }
  }

  return out;
}

/** Janelas previstas por etapa vindas do portal (`etapa.janela`). */
export function janelasDePortal(etapas: EtapaPortalDetalhe[]): JanelaEtapa[] {
  return etapas.map((e) => ({
    etapa: e.nome,
    inicio: e.janela?.inicio ?? null,
    fim: e.janela?.fim ?? null,
  }));
}
