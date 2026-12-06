import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
export const isDemoMode = !import.meta.env.VITE_API_BASE_URL;

const demoDashboardSummary = {
  total_projects: 2,
  total_scans: 3,
  total_vulnerabilities: 10,
  severity_counts: { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 3, INFO: 1 },
  scanner_counts: { Semgrep: 4, Trivy: 4, Gitleaks: 1, Checkov: 1 },
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('shieldstack_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
        localStorage.removeItem('shieldstack_token');
        localStorage.removeItem('shieldstack_user');
        window.dispatchEvent(new CustomEvent('shieldstack:unauthorized'));
      }
    }
    return Promise.reject(error);
  },
);

export function extractApiError(error, fallbackMessage = 'An unexpected error occurred.') {
  if (!error) return fallbackMessage;
  if (error.response) {
    const status = error.response.status;
    const data = error.response.data;
    if (status === 404 && typeof data?.detail === 'string' && data.detail === 'Not Found') {
      return `API endpoint not implemented yet (${error.config?.method?.toUpperCase()} ${error.config?.url} returned 404). Complete Phase 3 backend APIs to enable this action.`;
    }
    if (typeof data?.detail === 'string') return data.detail;
    if (Array.isArray(data?.detail)) {
      return data.detail.map((item) => item.msg || JSON.stringify(item)).join('; ');
    }
    if (typeof data?.message === 'string') return data.message;
    return `Request failed with status ${status}.`;
  }
  if (error.request) {
    return 'Unable to reach the ShieldStack backend API. Verify FastAPI is running on port 8000.';
  }
  return error.message || fallbackMessage;
}

export const healthApi = {
  check: () => apiClient.get('/health').then((r) => r.data),
};

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
};

export const dashboardApi = {
  getSummary: () =>
    isDemoMode
      ? Promise.resolve(demoDashboardSummary)
      : apiClient.get('/dashboard/summary').then((r) => r.data),
};

export const projectsApi = {
  list: () => apiClient.get('/projects').then((r) => r.data),
  get: (projectId) => apiClient.get(`/projects/${projectId}`).then((r) => r.data),
  create: (payload) => apiClient.post('/projects', payload).then((r) => r.data),
  remove: (projectId) => apiClient.delete(`/projects/${projectId}`).then((r) => r.data),
  startScan: (projectId) => apiClient.post(`/projects/${projectId}/scan`).then((r) => r.data),
  listScans: (projectId) => apiClient.get(`/projects/${projectId}/scans`).then((r) => r.data),
  listFindings: (projectId, params = {}) =>
    apiClient.get(`/projects/${projectId}/findings`, { params }).then((r) => r.data),
};

export const scansApi = {
  list: (params = {}) => apiClient.get('/scans', { params }).then((r) => r.data),
  get: (scanId) => apiClient.get(`/scans/${scanId}`).then((r) => r.data),
  getFindings: (scanId, params = {}) =>
    apiClient.get(`/scans/${scanId}/findings`, { params }).then((r) => r.data),
};

export const findingsApi = {
  list: (params = {}) => apiClient.get('/findings', { params }).then((r) => r.data),
  get: (findingId) => apiClient.get(`/findings/${findingId}`).then((r) => r.data),
};

export default apiClient;
