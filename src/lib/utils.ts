import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Rótulo de unidade de medida para os selects: "NOME - descrição".
 * Sem descrição (ou vazia) devolve apenas o nome.
 */
export function rotuloUnidadeMedida(
  u: { nome: string; descricao?: string | null } | null | undefined,
): string {
  if (!u) return '';
  const descricao = u.descricao?.trim();
  return descricao ? `${u.nome} - ${descricao}` : u.nome;
}
