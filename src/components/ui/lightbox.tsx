import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';

export interface ImagemLightbox {
  /** Caminho/URL da imagem (já convertido por `urlDaApi` se preciso). */
  url: string;
  alt?: string;
}

interface LightboxProps {
  imagens: ImagemLightbox[];
  /** Índice da imagem aberta; `null` fecha o visualizador. */
  indice: number | null;
  onFechar: () => void;
  onNavegar: (indice: number) => void;
  titulo?: string;
}

const BOTAO_CLASSE =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-2xl leading-none text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70';

/**
 * Visualizador de imagens em tela cheia: miniatura → clique → imagem ampliada.
 * Fecha com Esc, clicando fora ou no botão de fechar; navega com as setas.
 */
export function Lightbox({
  imagens,
  indice,
  onFechar,
  onNavegar,
  titulo = 'Visualizar imagem',
}: LightboxProps) {
  const painelRef = useRef<HTMLDivElement>(null);
  const fechado = indice == null || imagens.length === 0;
  const posicao = indice ?? 0;
  const imagem = fechado ? null : imagens[Math.min(posicao, imagens.length - 1)];

  useEffect(() => {
    if (fechado) return;

    const elementoAnterior = document.activeElement as HTMLElement | null;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    painelRef.current?.focus();

    const aoTeclar = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onFechar();
        return;
      }
      if (imagens.length < 2) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNavegar((posicao + 1) % imagens.length);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onNavegar((posicao - 1 + imagens.length) % imagens.length);
      }
    };

    document.addEventListener('keydown', aoTeclar, true);
    return () => {
      document.removeEventListener('keydown', aoTeclar, true);
      document.body.style.overflow = overflowAnterior;
      elementoAnterior?.focus?.();
    };
  }, [fechado, imagens.length, posicao, onFechar, onNavegar]);

  if (fechado || !imagem) return null;

  return createPortal(
    <div
      ref={painelRef}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 outline-none motion-safe:animate-[fade-in_150ms_ease-out]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onFechar();
      }}
    >
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <span className="truncate text-sm text-white/85">
          {titulo}
          {imagens.length > 1 ? ` · ${posicao + 1}/${imagens.length}` : ''}
        </span>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar visualização"
          className={cn(BOTAO_CLASSE, 'h-9 w-9 text-lg')}
        >
          ×
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-2 px-2 sm:gap-4 sm:px-4">
        {imagens.length > 1 ? (
          <button
            type="button"
            onClick={() =>
              onNavegar((posicao - 1 + imagens.length) % imagens.length)
            }
            aria-label="Imagem anterior"
            className={BOTAO_CLASSE}
          >
            ‹
          </button>
        ) : null}

        <img
          src={imagem.url}
          alt={imagem.alt ?? titulo}
          className="max-h-full min-h-0 max-w-full rounded-lg object-contain shadow-2xl"
        />

        {imagens.length > 1 ? (
          <button
            type="button"
            onClick={() => onNavegar((posicao + 1) % imagens.length)}
            aria-label="Próxima imagem"
            className={BOTAO_CLASSE}
          >
            ›
          </button>
        ) : null}
      </div>

      <div className="flex items-center justify-center gap-4 px-4 pb-5 pt-3">
        <a
          href={imagem.url}
          target="_blank"
          rel="noreferrer"
          className="text-xs text-white/70 underline underline-offset-4 hover:text-white"
        >
          Abrir tamanho original
        </a>
      </div>
    </div>,
    document.body,
  );
}
