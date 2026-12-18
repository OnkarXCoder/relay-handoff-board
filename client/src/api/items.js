class ApiError extends Error {
  constructor(message, fields) {
    super(message);
    this.fields = fields;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api/items${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Could not reach Relay. Check the connection and try again.');
  }

  if (response.status === 204) return;
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || !Object.hasOwn(payload, 'data')) {
    throw new ApiError(payload?.error?.message ?? 'Relay returned an unexpected response.', payload?.error?.fields);
  }
  return payload.data;
}

export const itemsApi = {
  list: (signal) => request('', { signal }),
  create: (body) => request('', { method: 'POST', body }),
  update: (id, body) => request(`/${id}`, { method: 'PATCH', body }),
  remove: (id) => request(`/${id}`, { method: 'DELETE' }),
};
