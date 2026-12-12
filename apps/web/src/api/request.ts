export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function request<T>(url: string, init: RequestInit, csrf: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (csrf) headers.set('x-csrf-token', csrf);
  const response = await fetch('/api' + url, {
    ...init,
    credentials: 'include',
    headers,
  });
  const data = await response.json().catch(() => {
    throw new ApiError('Máy chủ chưa phản hồi.', response.ok ? 502 : response.status);
  });
  if (!response.ok) {
    throw new ApiError(data?.message || 'Không thực hiện được thao tác.', response.status);
  }
  return data;
}
