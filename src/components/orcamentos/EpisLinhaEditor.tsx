import { useEffect, useRef, useState } from 'react';
import { listarEpis, type EpiItem } from '../../lib/api';
import { InputDecimal } from './InputDecimal';
import { InputMoeda } from '../ui/input-moeda';
import { inputClasses, labelClasses, type EpiLinhaForm } from './tipos';

interface Props {
  epis: EpiLinhaForm[];
  onChange: (e: EpiLinhaForm[]) => void;
}

function custoDe(e: EpiItem): number | null {
  if (e.custoUnitario == null || e.custoUnitario === '') return null;
  const n = Number(e.custoUnitario);
  return Number.isFinite(n) ? n : null;
}

/** Busca com debounce (300ms) + lista de EPIs adicionados na linha. */
export function EpisLinhaEditor({ epis, onChange }: Props) {
  const [q, setQ] = useState('');
  const [resultados, setResultados] = useState<EpiItem[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [sel, setSel] = useState(0);
  const seq = useRef(0);
  const selRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const termo = q.trim();
    if (termo.length < 2) {
      setResultados([]);
      return;
    }
    const id = ++seq.current;
    setCarregando(true);
    const t = window.setTimeout(() => {
      listarEpis({ q: termo })
        .then((r) => {
          if (seq.current === id) {
            setResultados(r.slice(0, 8));
            setSel(0);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (seq.current === id) setCarregando(false);
        });
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  useEffect(() => {
    selRef.current?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  const adicionar = (e: EpiItem) => {
    if (epis.some((x) => x.epiId === e.id)) return;
    onChange([
      ...epis,
      {
        epiId: e.id,
        nome: e.nome,
        codigo: e.codigo,
        numeroPatrimonio: e.numeroPatrimonio,
        quantidade: 1,
        custoUnitario: custoDe(e),
      },
    ]);
    setQ('');
    setResultados([]);
  };

  const teclado = (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (resultados.length === 0) return;
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setSel((s) => Math.min(s + 1, resultados.length - 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const e = resultados[sel];
      if (e) adicionar(e);
    }
  };

  const atualizar = (idx: number, patch: Partial<EpiLinhaForm>) => {
    onChange(epis.map((e, i) => (i === idx ? { ...e, ...patch } : e)));
  };

  const remover = (idx: number) => {
    onChange(epis.filter((_, i) => i !== idx));
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className={labelClasses}>Adicionar EPI</span>
        <input
          className={inputClasses}
          type="search"
          placeholder="Buscar EPI (mín. 2 letras)…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={teclado}
        />
      </label>

      {q.trim().length >= 2 ? (
        <div className="rounded-lg border bg-popover">
          {carregando ? (
            <p className="p-2 text-xs text-muted-foreground">Buscando…</p>
          ) : resultados.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">
              Nenhum EPI encontrado.
            </p>
          ) : (
            <ul>
              {resultados.map((e, i) => (
                <li key={e.id}>
                  <button
                    ref={i === sel ? selRef : undefined}
                    type="button"
                    className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-sm hover:bg-accent ${
                      i === sel ? 'bg-accent' : ''
                    }`}
                    onClick={() => adicionar(e)}
                  >
                    <span className="min-w-0 break-words">
                      {e.nome}
                      {e.numeroPatrimonio ? ` — Patr. ${e.numeroPatrimonio}` : ''}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                      {custoDe(e) == null ? 'preço não cadastrado' : `R$ ${custoDe(e)}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {epis.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {epis
            .map((e, idx) => ({ e, idx }))
            // exibição: último EPI adicionado no topo (ordem salva preservada)
            .sort((x, y) => y.idx - x.idx)
            .map(({ e, idx }) => (
            <li
              key={e.epiId}
              className="grid grid-cols-2 items-end gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_auto_auto]"
            >
              <span className="col-span-2 self-center break-words text-sm sm:col-span-1">
                {e.nome}
                {e.numeroPatrimonio ? ` — Patr. ${e.numeroPatrimonio}` : ''}
              </span>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-muted-foreground">Qtd</span>
                <InputDecimal
                  value={e.quantidade}
                  onChange={(ev) => atualizar(idx, { quantidade: ev })}
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-muted-foreground">
                  Unit. (R$)
                </span>
                <InputMoeda
                  id={`epi-custo-${idx}`}
                  value={e.custoUnitario ?? undefined}
                  onChange={(ev) =>
                    atualizar(idx, { custoUnitario: ev !== undefined ? ev : null })
                  }
                />
              </label>
              <span className="self-center text-xs text-muted-foreground sm:pb-1.5">
                {e.custoUnitario == null
                  ? 'preço não cadastrado'
                  : `R$ ${(e.quantidade * e.custoUnitario).toFixed(2)}`}
              </span>
              <button
                type="button"
                className="justify-self-end text-xs text-destructive hover:underline sm:justify-self-auto sm:pb-1.5"
                onClick={() => remover(idx)}
              >
                remover
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
