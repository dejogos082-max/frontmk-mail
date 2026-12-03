import type { MailAttachment, MailMessage, User } from '../types';

const DEFAULT_HEADERS: Record<string, string> = {
  accept: 'application/json',
  'content-type': 'application/json',
};

export function isJsonContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  return /\bapplication\/(?:[\w.+-]+\+)?json\b/i.test(contentType);
}

export async function parseApiResponse<T>(r: Response): Promise<T> {
  const contentType = r.headers.get('content-type');
  const isJson = isJsonContentType(contentType);

  if (!r.ok) {
    if (isJson) {
      try {
        const data = (await r.json()) as { error?: unknown };
        if (typeof data?.error === 'string' && data.error.trim()) {
          throw new Error(data.error);
        }
      } catch (err) {
        if (err instanceof Error && !(err instanceof SyntaxError)) {
          throw err;
        }
      }
      throw new Error(`Falha na solicitação (HTTP ${r.status}).`);
    }

    if (r.status === 404) {
      throw new Error('Serviço da API indisponível no momento (rota não encontrada).');
    }
    if (r.status >= 500) {
      throw new Error('Serviço temporariamente indisponível. Tente novamente em instantes.');
    }
    throw new Error(`O servidor retornou uma resposta inesperada (HTTP ${r.status}).`);
  }

  if (!isJson) {
    throw new Error(
      'Serviço de autenticação do FrontMK Mail indisponível neste ambiente. A resposta do servidor não está em formato JSON.'
    );
  }

  try {
    return (await r.json()) as T;
  } catch {
    throw new Error('Resposta inválida recebida do servidor do FrontMK Mail.');
  }
}

async function req<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      headers: { ...DEFAULT_HEADERS, ...init.headers },
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor do FrontMK Mail. Verifique sua conexão.');
  }
  return parseApiResponse<T>(response);
}

export interface MailDomain {
  domain: string;
}

export interface RegisterResult {
  ok: boolean;
  pending: boolean;
  email: string;
  secondaryEmail: string;
  code: string;
  verifyAddress: string;
  subject: string;
  expiresAt: number;
}

export interface VerifyResult {
  active: boolean;
  email: string;
}

export const api = {
  session: () => req<{ user: User | null }>('/api/session'),
  login: (email: string, password: string) =>
    req<{ user: User; accountSlot: string }>('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  accountSlot: () =>
    req<{ accountSlot: string }>('/api/account/slot', { method: 'POST', body: '{}' }),
  switchAccount: (accountSlot: string) =>
    req<{ user: User }>('/api/account/switch', { method: 'POST', body: JSON.stringify({ accountSlot }) }),
  markRead: (id: string) =>
    req<{ ok: boolean }>('/api/messages/' + encodeURIComponent(id) + '/read', { method: 'PATCH', body: '{}' }),
  logout: () =>
    req<{ ok: boolean }>('/api/logout', {
      method: 'POST',
      body: '{}',
    }),
  domains: () => req<{ domains: MailDomain[] }>('/api/domains'),
  register: (alias: string, domain: string, secondaryEmail: string, password: string) =>
    req<RegisterResult>('/api/register', {
      method: 'POST',
      body: JSON.stringify({ alias, domain, secondaryEmail, password }),
    }),
  verificationStatus: (email: string, password: string) =>
    req<VerifyResult>('/api/verification/status', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  resendVerification: (email: string, password: string) =>
    req<Pick<RegisterResult, 'code' | 'subject' | 'verifyAddress' | 'expiresAt'>>(
      '/api/verification/resend',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    ),
  messages: (folder: string, q: string) =>
    req<{ messages: MailMessage[] }>(
      '/api/messages?folder=' + encodeURIComponent(folder) + '&q=' + encodeURIComponent(q)
    ),
  read: (id: string, prefetch = false) =>
    req<{ message: MailMessage; body: string; bodyHtml?: string | null; attachments: MailAttachment[] }>(
      '/api/messages/' + encodeURIComponent(id) + (prefetch ? '?prefetch=1' : '')
    ),
  star: (id: string, starred: boolean) =>
    req<{ ok: boolean }>('/api/messages/' + encodeURIComponent(id) + '/star', {
      method: 'PATCH',
      body: JSON.stringify({ starred }),
    }),
  move: (id: string, mailbox: string) =>
    req<{ ok: boolean }>('/api/messages/' + encodeURIComponent(id) + '/move', {
      method: 'PATCH',
      body: JSON.stringify({ mailbox }),
    }),
  saveDraft: (id: string, to: string, subject: string, body: string) =>
    req<{ id: string }>('/api/drafts', {
      method: 'PUT',
      body: JSON.stringify({ id, to, subject, body }),
    }),
};