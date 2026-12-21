/* =====================================================================
   LAW-LINKER — Client Authentication Helper
   ===================================================================== */
(function () {
  const cfg = window.LAW_LINKER_CONFIG;
  const api = window.LawLinkerAPI;

  function saveSession(token, user) {
    localStorage.setItem(cfg.TOKEN_STORAGE_KEY, token);
    localStorage.setItem(cfg.USER_STORAGE_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(cfg.TOKEN_STORAGE_KEY);
    localStorage.removeItem(cfg.USER_STORAGE_KEY);
  }

  function getToken() {
    return localStorage.getItem(cfg.TOKEN_STORAGE_KEY);
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(cfg.USER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function isLoggedIn() {
    return Boolean(getToken());
  }

  function logout(redirectTo = 'index.html') {
    clearSession();
    if (redirectTo) {
      window.location.href = redirectTo;
    }
  }

  function requireAuth(returnPath) {
    if (!isLoggedIn()) {
      const target = returnPath || `${window.location.pathname.split('/').pop() || 'dashboard.html'}${window.location.search}`;
      window.location.href = `login.html?next=${encodeURIComponent(target)}`;
      return false;
    }
    return true;
  }

  async function refreshCurrentUser() {
    if (!isLoggedIn()) return null;
    try {
      const res = await api.apiRequest('/auth/me');
      if (res.user) {
        localStorage.setItem(cfg.USER_STORAGE_KEY, JSON.stringify(res.user));
        return res.user;
      }
      return null;
    } catch (err) {
      if (err.status === 401) {
        clearSession();
      }
      return null;
    }
  }

  window.LawLinkerAuth = {
    saveSession,
    clearSession,
    getToken,
    getCurrentUser,
    isLoggedIn,
    logout,
    requireAuth,
    refreshCurrentUser,
  };
})();
