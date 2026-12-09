import { ENV } from '~/config/env';
import { getToken } from '~/utils/authToken';

import { ApiResponse, QueryValue, RequestOptions } from './types';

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

export const buildUrl = (path: string, query?: Record<string, QueryValue>) => {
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
  const { method = 'GET', body, query, auth = true, signal, keepalive } = options;
  const headers: Record<string, string> = { ...options.headers };
  const token = getToken();

  if (auth && token) headers.Authorization = `Bearer ${token}`;
  // FormData sets its own multipart Content-Type (with the boundary); everything else is sent as JSON.
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let requestBody: BodyInit | undefined;
  if (isForm) requestBody = body;
  else if (body !== undefined) requestBody = JSON.stringify(body);

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: requestBody,
    signal,
    keepalive,
  });
  const payload = await parseJson(res);

  if (!res.ok) {
    const message = (payload as Partial<ApiResponse<unknown>> | null)?.message ?? `Request failed (${res.status})`;
    throw new ApiError(message, res.status, payload);
  }

  return payload as ApiResponse<T>;
}

/** GET raw bytes (no JSON wrapper), with the same auth and errors as `apiRequest`. */
export async function apiRequestBytes(path: string, options: Pick<RequestOptions, 'query' | 'signal'> = {}) {
  const token = getToken();
  const res = await fetch(buildUrl(path, options.query), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: options.signal,
  });
  if (!res.ok) {
    const payload = await parseJson(res);
    const message = (payload as Partial<ApiResponse<unknown>> | null)?.message ?? `Request failed (${res.status})`;
    throw new ApiError(message, res.status, payload);
  }
  return new Uint8Array(await res.arrayBuffer());
}
