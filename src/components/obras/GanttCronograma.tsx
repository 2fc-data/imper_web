// Gantt/Timeline do cronograma das obras — somente leitura.
//
// Componente visual único usado pelo admin (ObraDetalhePage) e pelo portal
// (PortalObraDetalhePage): recebe `AtividadeGantt[]` pronto (ver lib/gantt.ts)
// e não sabe de onde os dados vieram. Estrutura: escala temporal no topo,
// linha "hoje", grupos de etapa com faixa de janela, barras por atividade,
// tooltip acessível por teclado e área "Sem previsões" no rodapé.
// Spec: docs/superpowers/specs/2026-12-01-gantt-cronograma-obras-design.md

import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { formatarData } from '../../lib/format';
import {
  calcularEscala,
  calcularMarcos,
  dataLocal,
  detalheSituacao,
  diasEntre,
  formatarDia,
  intervaloBarra,
  paraData,
  posicionarBarra,
  tipoBarra,
  type AtividadeGantt,
  type JanelaEtapa,
} from '../../lib/gantt';

export interface GanttCronogramaProps {
  atividades: AtividadeGantt[];
  /** Janelas previstas por etapa (portal). Sem elas, deriva de min/max. */
  janelasEtapa?: JanelaEtapa[];
  /** Mensagem exibida quando não há atividades. */
  vazio?: ReactNode;
}

interface Dica {
  x: number;
  y: number;
  atividade: AtividadeGantt;
}

const LARGURA_LABEL = 'hidden w-44 shrink-0 md:block'; // = md:left-44 da linha de hoje

function janelaDaEtapa(
  nome: string,
  lista: AtividadeGantt[],
  janelas: JanelaEtapa[] | undefined,
): { inicio: Date; fim: Date } | null {
  const fornecida = janelas?.find((j) => j.etapa === nome);
  const ini = paraData(fornecida?.inicio ?? null);
  const fim = paraData(fornecida?.fim ?? null);
  if (ini && fim && diasEntre(ini, fim) >= 0) return { inicio: ini, fim };

  const datas: Date[] = [];
  for (const a of lista) {
    const p = paraData(a.dataPrevista);
    const c = paraData(a.dataConclusao);
    if (p) datas.push(p);
    if (c) datas.push(c);
  }
  if (datas.length === 0) return null;
  return {
    inicio: datas.reduce((a, b) => (b < a ? b : a)),
    fim: datas.reduce((a, b) => (b > a ? b : a)),
  };
}

export function GanttCronograma({ atividades, janelasEtapa, vazio }: GanttCronogramaProps) {
  const [dica, setDica] = useState<Dica | null>(null);
  const hoje = new Date();

  if (atividades.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        {vazio ?? 'Nenhuma atividade para exibir.'}
      </div>
    );
  }

  // Agrupa preservando a ordem de chegada das etapas.
  const grupos = new Map<string, AtividadeGantt[]>();
  for (const a of atividades) {
    const g = grupos.get(a.etapa);
    if (g) g.push(a);
    else grupos.set(a.etapa, [a]);
  }

  const datas: Array<string | null> = [];
  for (const a of atividades) datas.push(a.dataPrevista, a.dataInicio, a.dataConclusao);
  for (const j of janelasEtapa ?? []) datas.push(j.inicio, j.fim);
  const escala = calcularEscala(datas, hoje);

  const marcos = calcularMarcos(escala);
  const hojePct = Math.min(
    Math.max((diasEntre(escala.inicio, dataLocal(hoje)) / Math.max(escala.dias, 1)) * 100, 0),
    100,
  );
  const semPrevisao = atividades.filter((a) => !a.dataPrevista);

  function mostrarDica(e: SyntheticEvent<HTMLElement>, atividade: AtividadeGantt) {
    const r = e.currentTarget.getBoundingClientRect();
    setDica({ x: r.left + r.width / 2, y: r.top, atividade });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px]">
          {/* Escala temporal */}
          <div className="flex h-6 items-end border-b border-border/60">
            <div className={LARGURA_LABEL} />
            <div className="relative h-6 flex-1">
              {marcos.map((m) => (
                <span
                  key={m.data.toISOString()}
                  className="absolute bottom-0.5 -translate-x-1/2 text-[10px] text-muted-foreground"
                  style={{ left: `${m.left}%` }}
                >
                  {m.rotulo}
                </span>
              ))}
              <span
                className="absolute bottom-0.5 -translate-x-1/2 text-[10px] font-semibold text-primary"
                style={{ left: `${hojePct}%` }}
              >
                Hoje
              </span>
            </div>
          </div>

          {/* Corpo: grupos + linha de hoje */}
          <div className="relative pt-2">
            {[...grupos.entries()].map(([nome, lista]) => {
              const janela = janelaDaEtapa(nome, lista, janelasEtapa);
              return (
                <section key={nome} className="mb-2">
                  <div className="mb-1 flex items-baseline gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                      {nome}
                    </h4>
                    {janela && (
                      <span className="text-[10px] text-muted-foreground">
                        {formatarDia(janela.inicio)} a {formatarDia(janela.fim)}
                      </span>
                    )}
                  </div>

                  {lista.map((a) => {
                    const estilo = tipoBarra(a);
                    const intervalo = intervaloBarra(a, hoje);
                    const pos = intervalo
                      ? posicionarBarra(intervalo.inicio, intervalo.fim, escala)
                      : null;
                    const detalhe = detalheSituacao(a);
                    return (
                      <div key={a.id} className="flex h-7 items-center">
                        <div
                          className={`${LARGURA_LABEL} truncate pr-3 text-xs text-muted-foreground`}
                          title={a.descricao}
                        >
                          {a.descricao}
                        </div>
                        <div className="relative h-7 flex-1">
                          {pos && (
                            <button
                              type="button"
                              className={`absolute top-1.5 bottom-1.5 rounded-full ${estilo.cor} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
                              style={{ left: `${pos.left}%`, width: `${pos.width}%` }}
                              aria-label={`${a.descricao} — ${estilo.rotulo}${detalhe ? `, ${detalhe}` : ''}, prevista em ${formatarData(a.dataPrevista)}`}
                              onMouseEnter={(e) => mostrarDica(e, a)}
                              onMouseLeave={() => setDica(null)}
                              onFocus={(e) => mostrarDica(e, a)}
                              onBlur={() => setDica(null)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') setDica(null);
                              }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </section>
              );
            })}

            {/* Linha de hoje (corta todas as etapas) */}
            <div className="pointer-events-none absolute inset-y-0 left-0 right-0 md:left-44">
              <div
                className="absolute inset-y-0 border-l border-dashed border-primary/70"
                style={{ left: `${hojePct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Área "Sem previsões" */}
      {semPrevisao.length > 0 && (
        <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sem previsões
          </h4>
          <ul className="space-y-1.5">
            {semPrevisao.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-foreground">{a.descricao}</span>
                <span className="shrink-0 text-muted-foreground">
                  {a.etapa} · {tipoBarra(a).rotulo}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tooltip (hover e foco de teclado; Esc fecha) */}
      {dica && (
        <div
          role="tooltip"
          className="fixed z-50 w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-background p-3 text-xs shadow-lg"
          style={{ left: dica.x, top: dica.y - 8 }}
        >
          <p className="font-semibold text-foreground">{dica.atividade.descricao}</p>
          <p className="text-muted-foreground">Etapa: {dica.atividade.etapa}</p>
          <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-muted-foreground">
            <dt>Prevista:</dt>
            <dd className="text-foreground">{formatarData(dica.atividade.dataPrevista)}</dd>
            {dica.atividade.dataInicio && (
              <>
                <dt>Início:</dt>
                <dd className="text-foreground">{formatarData(dica.atividade.dataInicio)}</dd>
              </>
            )}
            {dica.atividade.dataConclusao && (
              <>
                <dt>Concluída:</dt>
                <dd className="text-foreground">{formatarData(dica.atividade.dataConclusao)}</dd>
              </>
            )}
          </dl>
          <p className="mt-1.5 font-medium text-foreground">
            {tipoBarra(dica.atividade).rotulo}
            {detalheSituacao(dica.atividade)
              ? ` · ${detalheSituacao(dica.atividade)}`
              : ''}
          </p>
        </div>
      )}
    </div>
  );
}
