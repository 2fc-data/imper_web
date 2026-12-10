// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Lightbox, type ImagemLightbox } from './lightbox';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const IMAGENS: ImagemLightbox[] = [
  { url: '/api/obras/1/foto-1.jpg', alt: 'Primeira' },
  { url: '/api/obras/1/foto-2.jpg', alt: 'Segunda' },
];

describe('Lightbox', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.body.innerHTML = '';
  });

  it('não renderiza nada quando está fechado (índice null)', () => {
    act(() => {
      root.render(
        <Lightbox imagens={IMAGENS} indice={null} onFechar={() => {}} onNavegar={() => {}} />,
      );
    });

    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('exibe a imagem ampliada com contador quando aberto', () => {
    act(() => {
      root.render(
        <Lightbox imagens={IMAGENS} indice={0} onFechar={() => {}} onNavegar={() => {}} />,
      );
    });

    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();

    const img = dialogo?.querySelector('img');
    expect(img?.getAttribute('src')).toBe('/api/obras/1/foto-1.jpg');

    const titulo = dialogo?.textContent ?? '';
    expect(titulo).toContain('1/2');
  });

  it('navega para a próxima imagem com a seta da direita', () => {
    const handleNavegar = vi.fn();

    act(() => {
      root.render(
        <Lightbox imagens={IMAGENS} indice={0} onFechar={() => {}} onNavegar={handleNavegar} />,
      );
    });

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      );
    });

    expect(handleNavegar).toHaveBeenCalledWith(1);
  });

  it('fecha com a tecla Escape', () => {
    const handleFechar = vi.fn();

    act(() => {
      root.render(
        <Lightbox imagens={IMAGENS} indice={0} onFechar={handleFechar} onNavegar={() => {}} />,
      );
    });

    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(handleFechar).toHaveBeenCalledTimes(1);
  });

  it('trava e destrava o scroll do body enquanto aberto', () => {
    act(() => {
      root.render(
        <Lightbox imagens={IMAGENS} indice={0} onFechar={() => {}} onNavegar={() => {}} />,
      );
    });

    expect(document.body.style.overflow).toBe('hidden');

    act(() => {
      root.unmount();
    });

    expect(document.body.style.overflow).toBe('');
  });

  it('fecha ao clicar no botão ×', () => {
    const handleFechar = vi.fn();

    act(() => {
      root.render(
        <Lightbox imagens={IMAGENS} indice={1} onFechar={handleFechar} onNavegar={() => {}} />,
      );
    });

    const botaoFechar = document.querySelector(
      'button[aria-label="Fechar visualização"]',
    ) as HTMLButtonElement;
    expect(botaoFechar).not.toBeNull();

    act(() => {
      botaoFechar.click();
    });

    expect(handleFechar).toHaveBeenCalledTimes(1);
  });

  it('mantém as setas ocultas quando há apenas uma imagem', () => {
    act(() => {
      root.render(
        <Lightbox
          imagens={[IMAGENS[0]]}
          indice={0}
          onFechar={() => {}}
          onNavegar={() => {}}
        />,
      );
    });

    expect(document.querySelector('[aria-label="Imagem anterior"]')).toBeNull();
    expect(document.querySelector('[aria-label="Próxima imagem"]')).toBeNull();
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain('1/1');
  });
});
