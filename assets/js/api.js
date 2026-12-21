/* =====================================================================
   LAW-LINKER — API Client & UI Helpers
   ===================================================================== */
(function () {
  const cfg = window.LAW_LINKER_CONFIG;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    const num = Number(amount) || 0;
    return `₹${num.toLocaleString('en-IN')}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const str = String(dateStr);
    const d = new Date(str.includes('T') ? str : `${str}T00:00:00`);
    if (Number.isNaN(d.getTime())) return str;
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function getInitials(name) {
    const cleaned = String(name || 'L')
      .replace(/^Adv\.?\s+/i, '')
      .replace(/\(Demo\)/i, '')
      .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'L';
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getQueryParam(key) {
    return new URLSearchParams(window.location.search).get(key);
  }

  function getToken() {
    try {
      return localStorage.getItem(cfg.TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  async function apiRequest(endpoint, options = {}) {
    const url = `${cfg.API_BASE_URL}${endpoint}`;
    const headers = { ...(options.headers || {}) };
    const isFormData = options.body instanceof FormData;

    if (!isFormData && options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const token = getToken();
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }

    const fetchOptions = {
      method: options.method || 'GET',
      headers,
    };

    if (options.body !== undefined) {
      fetchOptions.body = isFormData ? options.body : JSON.stringify(options.body);
    }

    let response;
    try {
      response = await fetch(url, fetchOptions);
    } catch {
      const networkError = new Error(
        'Cannot reach the Law-Linker server at http://localhost:5001. Please make sure the backend is running.'
      );
      networkError.isNetworkError = true;
      throw networkError;
    }

    let data = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = {};
      }
    }

    if (!response.ok) {
      const err = new Error(data.message || `Request failed with status ${response.status}.`);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  function setButtonLoading(button, isLoading, loadingText = 'Please wait...') {
    if (!button) return;
    if (isLoading) {
      if (!button.dataset.originalHtml) {
        button.dataset.originalHtml = button.innerHTML;
      }
      button.disabled = true;
      button.innerHTML = `<span class="spinner-sm"></span> ${escapeHtml(loadingText)}`;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
      }
    }
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('ll-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'll-toast-container';
      container.className = 'll-toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `ll-toast ll-toast-${type}`;
    const icon =
      type === 'success'
        ? 'fa-circle-check'
        : type === 'error'
        ? 'fa-circle-exclamation'
        : type === 'warning'
        ? 'fa-triangle-exclamation'
        : 'fa-circle-info';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 4000);
  }

  function showAlertBox(container, message, type = 'danger') {
    if (!container) return;
    if (!message) {
      container.className = 'hidden';
      container.innerHTML = '';
      return;
    }
    const icon =
      type === 'success'
        ? 'fa-circle-check'
        : type === 'warning'
        ? 'fa-triangle-exclamation'
        : type === 'info'
        ? 'fa-circle-info'
        : 'fa-circle-exclamation';
    container.className = `alert alert-${type}`;
    container.innerHTML = `<i class="fa-solid ${icon}"></i><div>${escapeHtml(message)}</div>`;
  }

  function renderStatusBadge(status) {
    const map = {
      confirmed: { cls: 'badge-success', label: 'Confirmed' },
      completed: { cls: 'badge-navy', label: 'Completed' },
      pending: { cls: 'badge-warning', label: 'Pending Payment' },
      cancelled: { cls: 'badge-danger', label: 'Cancelled' },
      demo_paid: { cls: 'badge-success', label: 'Demo Paid' },
      unpaid: { cls: 'badge-warning', label: 'Unpaid' },
      demo_refunded: { cls: 'badge-info', label: 'Demo Refunded' },
      demo_verified: { cls: 'badge-gold', label: 'Demo Verified' },
      pending_review: { cls: 'badge-warning', label: 'Pending Review' },
    };
    const item = map[status] || { cls: 'badge-navy', label: status || 'Unknown' };
    return `<span class="badge ${item.cls}">${escapeHtml(item.label)}</span>`;
  }

  window.LawLinkerAPI = {
    escapeHtml,
    formatCurrency,
    formatDate,
    getInitials,
    getQueryParam,
    getToken,
    apiRequest,
    setButtonLoading,
    showToast,
    showAlertBox,
    renderStatusBadge,
  };
})();
