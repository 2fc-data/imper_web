import { useState } from 'react';
import type { PreListaEstoqueMinimoItem } from '../../lib/api';
import { brl } from '../../lib/format';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface PreListaEstoqueMinimoProps {
  itens: PreListaEstoqueMinimoItem[];
  idsJaNaLista: Set<number>;
  ocupado?: boolean;
  onIncluir: (itens: Array<{ item: PreListaEstoqueMinimoItem; quantidade: number }>) => void;
}

export function PreListaEstoqueMinimo({
  itens,
  idsJaNaLista,
  ocupado = false,
  onIncluir,
}: PreListaEstoqueMinimoProps) {
  const [aberta, setAberta] = useState(true);
  const [quantidades, setQuantidades] = useState<Record<number, string>>({});

  if (itens.length === 0) return null;

  const pendentes = itens.filter((i) => !idsJaNaLista.has(i.id));

  function qtdDe(item: PreListaEstoqueMinimoItem): number {
    const raw = quantidades[item.id];
    if (raw === undefined) return item.quantidadeSugerida;
    const n = Number(raw.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : item.quantidadeSugerida;
  }

  return (
    <Card className="border-amber-500/40 bg-amber-500/5">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAberta((v) => !v)}
            className="flex items-center gap-2 text-left"
          >
            <CardTitle className="text-sm font-semibold text-foreground">
              Pré-lista · Itens no Estoque Mínimo ({itens.length})
            </CardTitle>
            <span className="text-xs text-muted-foreground">
              {aberta ? '▲ Ocultar' : '▼ Exibir'}
            </span>
          </button>

          {pendentes.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={ocupado}
              onClick={() =>
                onIncluir(
                  pendentes.map((item) => ({ item, quantidade: qtdDe(item) })),
                )
              }
            >
              Incluir todos ({pendentes.length})
            </Button>
          )}
        </div>
      </CardHeader>

      {aberta && (
        <CardContent className="space-y-2 pt-1">
          <p className="text-xs text-muted-foreground">
            Itens ativos com Estoque Atual menor ou igual ao Mínimo. Inclua na lista abaixo e clique em{' '}
            <strong>Salvar</strong> ou <strong>Enviar para aprovação</strong>.
          </p>
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {itens.map((item) => {
              const jaNaLista = idsJaNaLista.has(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-background px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">
                      {item.nome}
                    </div>
                    <div className="text-muted-foreground">
                      {item.unidadeNome} · Mínimo: {item.quantidadeMinima} ·{' '}
                      <span className="font-semibold text-destructive">
                        Estoque Atual: {item.estoqueAtual}
                      </span>
                      {item.custoUnitario != null && ` · ${brl(item.custoUnitario)}`}
                      {item.fornecedorNome && ` · ${item.fornecedorNome}`}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      aria-label={`Quantidade para ${item.nome}`}
                      value={quantidades[item.id] ?? String(item.quantidadeSugerida)}
                      onChange={(e) =>
                        setQuantidades((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      disabled={ocupado || jaNaLista}
                      className="h-7 w-16 rounded border border-input bg-background px-2 text-right text-xs"
                    />
                    {jaNaLista ? (
                      <span className="rounded bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        Na lista
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={ocupado}
                        onClick={() =>
                          onIncluir([{ item, quantidade: qtdDe(item) }])
                        }
                      >
                        + Incluir
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
