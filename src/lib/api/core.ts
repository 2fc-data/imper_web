export interface LoginResponse {
  token?: string;
  user: {
    id: number;
    nome: string;
    email: string;
    papel: string;
    papeis: string[];
    permissoes: string[];
  };
}

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ??
  '/api';

// Origem do backend sem o sufixo /api — usada por arquivos servidos em
// /uploads (ex.: fotos de orçamento/obra).
const API_ORIGIN = API_BASE.replace(/\/api$/, '');

/** Resolve um caminho de upload para a origem da API (suporta URLs absolutas). */
export function urlDaApi(caminho: string): string {
  if (!caminho) return caminho;
  if (/^(?:https?:)?\/\//.test(caminho) || caminho.startsWith('data:')) {
    return caminho;
  }
  if (caminho.startsWith('/uploads/')) return `${API_ORIGIN}${caminho}`;
  return caminho;
}

export function getCsrfToken(): string | null {
  return (
    document.cookie
      .split('; ')
      .find((cookie) => cookie.startsWith('imper_csrf='))
      ?.split('=')[1] ?? null
  );
}

export async function initializeCsrf(): Promise<void> {
  await fetch(`${API_BASE}/auth/csrf`, {
    credentials: 'include',
  });
}

interface RequestOptions extends RequestInit {
  /** Tempo máximo em ms antes de abortar (padrão: 10s). */
  timeoutMs?: number;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { timeoutMs = 10_000, ...init } = options;
  const headers = new Headers(init.headers);
  if (init.method && init.method !== 'GET') {
    const csrf = getCsrfToken();
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
      credentials: 'include',
    });

    if (!res.ok) {
      let message = res.statusText || 'Erro inesperado';
      let details: unknown;
      try {
        const body = await res.json();
        if (typeof body?.message === 'string') message = body.message;
        // Backends que devolvem o payload direto (ex.: HttpException com
        // {codigo, pendencias}) não trazem `details`; usa o corpo inteiro.
        details =
          body?.details ??
          (typeof body === 'object' && body !== null ? body : undefined);
      } catch {
        /* corpo não-JSON */
      }
      const err = new Error(message) as Error & {
        status?: number;
        details?: unknown;
      };
      err.status = res.status;
      err.details = details;
      throw err;
    }

    if (res.status === 204) return undefined as T;
    const text = await res.text();
    if (!text || text.trim() === '') return undefined as T;
    const contentType = res.headers.get('content-type');
    if (contentType && !contentType.includes('application/json')) {
      throw new Error(
        `Resposta inválida do servidor (${res.status}): esperava JSON mas recebeu ${contentType}`,
      );
    }
    return JSON.parse(text) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

function montarQuery(params?: QueryParams): string {
  if (!params) return '';
  const sp = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null) continue;
    sp.set(chave, String(valor));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  get: <T>(path: string, params?: QueryParams) =>
    request<T>(`${path}${montarQuery(params)}`),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'PUT',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Tempo estendido para envios com fotos (base64 WebP no corpo). */
export const UPLOAD_TIMEOUT_MS = 60_000;
