const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: (token) => request('/auth/me', { token }),

  listProducts: (all, token) => request(`/products${all ? '?all=1' : ''}`, { token }),
  createProduct: (body, token) => request('/products', { method: 'POST', body, token }),
  updateProduct: (id, body, token) => request(`/products/${id}`, { method: 'PUT', body, token }),
  deleteProduct: (id, token) => request(`/products/${id}`, { method: 'DELETE', token }),

  placeOrder: (body, token) => request('/orders', { method: 'POST', body, token }),
  myOrders: (token) => request('/orders/my', { token }),
  allOrders: (token) => request('/orders', { token }),
  updateOrderStatus: (id, status, token) =>
    request(`/orders/${id}/status`, { method: 'PUT', body: { status }, token }),
};
