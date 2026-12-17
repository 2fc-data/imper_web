// SYNC: Keep in sync with imper_api/src/schemas/common.ts
// This file contains only the types used by the web frontend.
export interface BaseLookup {
  id: number;
  nome: string;
  ativo: boolean;
}

export interface UnidadeMedida extends BaseLookup {
  /** Texto exibido nos selects como "Nome - descrição" (opcional). */
  descricao?: string | null;
  ordem: number;
}

export interface DadosEndereco {
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
}