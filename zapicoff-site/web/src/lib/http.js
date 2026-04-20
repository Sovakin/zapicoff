import { API_BASE } from '../config/constants';

export class ApiError extends Error {
  constructor(message, { status, payload } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status ?? 0;
    this.payload = payload ?? null;
  }
}

const parseResponse = async (response) => {
  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { error: text };
    }
  }
  if (!response.ok) {
    throw new ApiError(payload.error || `Request failed with status ${response.status}`, {
      status: response.status,
      payload
    });
  }
  return payload;
};

export const apiRequest = async (pathname, options = {}) => {
  const { token, method = 'GET', body, isForm = false, signal } = options;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isForm && body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_BASE}${pathname}`, {
    method,
    headers,
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    signal
  });
  return parseResponse(response);
};
