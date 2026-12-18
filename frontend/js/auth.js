window.Auth = (() => {
  function guard(allowedRoles) {
    const token = localStorage.getItem('token');
    const role = (localStorage.getItem('role') || '').toUpperCase();
    if (!token) {
      location.href = 'index.html';
      return false;
    }
    if (allowedRoles && !allowedRoles.includes(role)) {
      location.href = role === 'ADMIN' ? 'admin.html' :
        role === 'TECHNICIAN' ? 'technician.html' : 'user.html';
      return false;
    }
    return true;
  }

  function logout() {
    localStorage.clear();
    location.href = 'index.html';
  }

  return { guard, logout };
})();
