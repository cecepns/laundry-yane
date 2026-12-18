export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    PROFILE: '/auth/profile',
  },
  DASHBOARD: {
    SUMMARY: '/dashboard',
  },
  CUSTOMERS: {
    LIST: '/customers',
    CREATE: '/customers',
    UPDATE: (id) => `/customers/${id}`,
    DELETE: (id) => `/customers/${id}`,
  },
  SERVICES: {
    LIST: '/services',
    CREATE: '/services',
    UPDATE: (id) => `/services/${id}`,
    DELETE: (id) => `/services/${id}`,
  },
  TRANSACTIONS: {
    LIST: '/transactions',
    DETAIL: (id) => `/transactions/${id}`,
    CREATE: '/transactions',
    UPDATE: (id) => `/transactions/${id}`,
    DELETE: (id) => `/transactions/${id}`,
    UPDATE_STATUS: (id) => `/transactions/${id}/status`,
  },
  PAYMENTS: {
    LIST: '/payments',
    CREATE: '/payments',
  },
  EXPENSES: {
    LIST: '/expenses',
    CREATE: '/expenses',
    UPDATE: (id) => `/expenses/${id}`,
    DELETE: (id) => `/expenses/${id}`,
  },
  REPORTS: {
    FINANCIAL: '/reports/financial',
  },
  USERS: {
    LIST: '/users',
    CREATE: '/users',
    UPDATE: (id) => `/users/${id}`,
    DELETE: (id) => `/users/${id}`,
  },
  SETTINGS: {
    GET: '/settings',
    UPDATE: '/settings',
  },
};
