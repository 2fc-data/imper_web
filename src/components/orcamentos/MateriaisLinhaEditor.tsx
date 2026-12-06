import { useEffect, useRef, useState } from 'react';
import { listarMateriais, type MaterialItem } from '../../lib/api';
import { InputDecimal } from './InputDecimal';
import { InputMoeda } from '../ui/input-moeda';
import { inputClasses, labelClasses, type MaterialLinhaForm } from './tipos';

interface Props {
  materiais: MaterialLinhaForm[];
  onChange: (m: MaterialLinhaForm[]) => void;
}

function custoDe(m: MaterialItem): number | null {
  if (m.custoUnitario == null || m.custoUnitario === '') return null;
  const n = Number(m.custoUnitario);
  return Number.isFinite(n) ? n : null;
}

/** Busca com debounce (300ms) + lista de materiais adicionados na linha. */
export function MateriaisLinhaEditor({ materiais, onChange }: Props) {
  const [q, setQ] = useState('');
  const [resultados, setResultados] = useState<MaterialItem[]>([]);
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
      listarMateriais({ q: termo })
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

  const adicionar = (m: MaterialItem) => {
    if (materiais.some((x) => x.materialId === m.id)) return;
    onChange([
      ...materiais,
      { materialId: m.id, nome: m.nome, quantidade: 1, custoUnitario: custoDe(m) },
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
      const m = resultados[sel];
      if (m) adicionar(m);
    }
  };

  const atualizar = (idx: number, patch: Partial<MaterialLinhaForm>) => {
    onChange(materiais.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const remover = (idx: number) => {
    onChange(materiais.filter((_, i) => i !== idx));
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className={labelClasses}>Adicionar material</span>
        <input
          className={inputClasses}
          type="search"
          placeholder="Buscar material (mín. 2 letras)…"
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
              Nenhum material encontrado.
            </p>
          ) : (
            <ul>
              {resultados.map((m, i) => (
                <li key={m.id}>
                  <button
                    ref={i === sel ? selRef : undefined}
                    type="button"
                    className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-sm hover:bg-accent ${
                      i === sel ? 'bg-accent' : ''
                    }`}
                    onClick={() => adicionar(m)}
                  >
                    <span className="min-w-0 break-words">{m.nome}</span>
                    <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                      {custoDe(m) == null ? '—' : `R$ ${custoDe(m)}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {materiais.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {materiais
            .map((m, idx) => ({ m, idx }))
            // exibição: último material adicionado no topo (ordem salva preservada)
            .sort((x, y) => y.idx - x.idx)
            .map(({ m, idx }) => (
            <li
              key={m.materialId}
              className="grid grid-cols-2 items-end gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,1fr)_auto_5.5rem_auto_auto]"
            >
              <span className="col-span-2 self-center break-words text-sm sm:col-span-1">
                {m.nome}
              </span>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-muted-foreground">Qtd</span>
                <InputDecimal
                  value={m.quantidade}
                  onChange={(v) => atualizar(idx, { quantidade: v })}
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-muted-foreground">
                  Unit. (R$)
                </span>
                <InputMoeda
                  id={`mat-custo-${idx}`}
                  value={m.custoUnitario ?? undefined}
                  onChange={(v) =>
                    atualizar(idx, { custoUnitario: v !== undefined ? v : null })
                  }
                />
              </label>
              <span className="self-center text-xs text-muted-foreground sm:pb-1.5">
                {m.custoUnitario == null
                  ? 'custo n/d'
                  : `R$ ${(m.quantidade * m.custoUnitario).toFixed(2)}`}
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
