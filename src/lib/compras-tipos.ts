import type { TipoListaCompra } from '../schemas';

export interface ComprasTipoDef {
  /** Slug usado na URL: /compras/:slug */
  slug: string;
  /** Tipo aceito por ListaComprasView */
  tipo: TipoListaCompra;
  /** Rótulo curto (barra superior da página de Compras) */
  label: string;
  /** Título exibido na página */
  titulo: string;
  /** Permissões que concedem acesso (qualquer uma) */
  permissoes: string[];
  /** Path SVG do ícone */
  icone: string;
}

export const COMPRAS_TIPOS: ComprasTipoDef[] = [
  {
    slug: 'despesas-extras',
    tipo: 'DESPESAS_EXTRAS',
    label: 'Despesas Extras',
    titulo: 'Despesas Extras',
    permissoes: ['gerenciar_estoque', 'criar_lista_compras'],
    icone:
      'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.3 2.3c-.6.6-.2 1.7.7 1.7H17m0 4a1 1 0 110 2 1 1 0 010-2zm-8 0a1 1 0 110 2 1 1 0 010-2z',
  },
  {
    slug: 'epis',
    tipo: 'EPI',
    label: 'EPIs',
    titulo: 'EPIs',
    permissoes: ['gerenciar_epis', 'gerenciar_estoque', 'criar_lista_compras'],
    icone: 'M16 11a1 1 0 01-1 1H9a1 1 0 01-1-1V8a1 1 0 011-1h6a1 1 0 011 1v3z',
  },
  {
    slug: 'equipamentos',
    tipo: 'EQUIPAMENTO',
    label: 'Equipamentos',
    titulo: 'Equipamentos',
    permissoes: [
      'gerenciar_estoque',
      'gerenciar_equipamentos',
      'criar_lista_compras',
    ],
    icone: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10',
  },
  {
    slug: 'materiais',
    tipo: 'MATERIAL',
    label: 'Materiais',
    titulo: 'Materiais',
    permissoes: [
      'gerenciar_estoque',
      'criar_material',
      'entrada_estoque',
      'criar_lista_compras',
    ],
    icone: 'M4 7h16M4 7v13h16V7M9 11h6',
  },
];

export const COMPRAS_SLUG_PADRAO = 'despesas-extras';

/** União das permissões de todos os tipos — quem tem qualquer uma vê "Compras" no menu. */
export const COMPRAS_PERMISSOES: string[] = [
  ...new Set(COMPRAS_TIPOS.flatMap((tipo) => tipo.permissoes)),
];

export function comprasTipoPorSlug(slug: string | undefined): ComprasTipoDef | undefined {
  return COMPRAS_TIPOS.find((item) => item.slug === slug);
}
