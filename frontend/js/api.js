window.API = (() => {
  const BASE_URL = 'https://scs-mms.onrender.com/api';

  async function request(path, options = {}) {
    const token = localStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
    } catch (error) {
      throw new Error('Unable to reach the server. Please try again.');
    }

    if (response.status === 401) {
      localStorage.clear();
      location.href = 'index.html';
      throw new Error('Your session has expired.');
    }
    if (response.status === 403) {
      alert('You do not have permission to perform this action.');
      throw new Error('Forbidden');
    }
    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        message = body.message || body.error || message;
      } catch (_) {}
      throw new Error(message);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  return {
    request,
    get: path => request(path),
    post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) }),
    put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) }),
    delete: path => request(path, { method: 'DELETE' })
  };
})();
