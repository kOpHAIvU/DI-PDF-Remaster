import { ENV } from '~/config/env';
import { getToken } from '~/utils/authToken';

/** Backend envelope: every endpoint answers `{ message, data }`. */
export interface ApiResponse<T> {
  message: string;
  data: T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type QueryValue = string | number | boolean | null | undefined;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Send the `Authorization: Bearer` header (default true). */
  auth?: boolean;
  signal?: AbortSignal;
}

const buildUrl = (path: string, query?: Record<string, QueryValue>) => {
  const url = new URL(`${ENV.BE_URI}${path}`, window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  });
  return url.toString();
};

const parseJson = async (res: Response): Promise<unknown> => {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

export const getErrorMessage = (error: unknown): string | undefined =>
  error instanceof Error ? error.message : undefined;

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { method = 'GET', body, query, auth = true, signal } = options;
  const headers: Record<string, string> = {};
  const token = getToken();

  if (auth && token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  const payload = await parseJson(res);

  if (!res.ok) {
    const message = (payload as Partial<ApiResponse<unknown>> | null)?.message ?? `Request failed (${res.status})`;
    throw new ApiError(message, res.status, payload);
  }

  return payload as ApiResponse<T>;
}
