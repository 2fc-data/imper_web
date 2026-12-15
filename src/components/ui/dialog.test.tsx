// @vitest-environment jsdom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './dialog';

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Reproduz o ModalEditarUsuario: campos controlados pelo pai e `onClose`
 * inline capturando estado que muda a cada tecla (no app real esse modal
 * não é memoizado pelo React Compiler, então `onClose` ganha uma nova
 * identidade a cada renderização — inclusive ao digitar no CPF/CNPJ).
 * O Dialog não pode reaplicar o foco inicial (Nome) nessas renderizações.
 */
function SimulacaoEdicaoUsuario({
  nome,
  cpfCnpj,
  onCloseSpy,
}: {
  nome: string;
  cpfCnpj: string;
  onCloseSpy: () => void;
}) {
  const nomeRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog
      open
      onClose={() => {
        void cpfCnpj;
        onCloseSpy();
      }}
      title="Editar Usuário"
      initialFocusRef={nomeRef}
    >
      <input id="edit-nome" ref={nomeRef} value={nome} readOnly />
      <input id="edit-cpfCnpj" value={cpfCnpj} readOnly />
    </Dialog>
  );
}

describe('Dialog — foco inicial não deve ser reaplicado a cada render', () => {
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

  function renderizar(cpfCnpj: string, onCloseSpy: () => void = () => {}) {
    act(() => {
      root.render(
        <SimulacaoEdicaoUsuario
          nome="Cliente Teste 33744-13"
          cpfCnpj={cpfCnpj}
          onCloseSpy={onCloseSpy}
        />,
      );
    });
  }

  it('foca o campo inicial (Nome) ao abrir', () => {
    renderizar('');

    const nome = document.querySelector('#edit-nome');
    expect(nome).not.toBeNull();
    expect(document.activeElement).toBe(nome);
  });

  it('mantém o foco no CPF/CNPJ ao digitar (nova identidade de onClose por tecla)', () => {
    renderizar('');

    const cpf = document.querySelector('#edit-cpfCnpj') as HTMLInputElement;
    expect(cpf).not.toBeNull();

    act(() => {
      cpf.focus();
    });
    expect(document.activeElement).toBe(cpf);

    // 1º dígito: pai re-renderiza com cpfCnpj="0" e um novo `onClose`.
    renderizar('0');
    expect(cpf.value).toBe('0');
    expect(document.activeElement).toBe(cpf);

    // Dígito seguinte não pode roubar o foco de volta para o Nome.
    renderizar('01');
    expect(cpf.value).toBe('01');
    expect(document.activeElement).toBe(cpf);
  });

  it('Escape chama o onClose mais recente mesmo após re-renders', () => {
    const primeiro = vi.fn();
    const segundo = vi.fn();

    renderizar('', primeiro);
    renderizar('0', segundo);

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    });

    expect(segundo).toHaveBeenCalledTimes(1);
    expect(primeiro).not.toHaveBeenCalled();
  });
});
