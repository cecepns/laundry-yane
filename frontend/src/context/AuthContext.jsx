import React, { createContext, useContext, useState, useEffect } from 'react';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('laundry_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('laundry_token');
    if (token && !user) {
      request
        .get(API_ENDPOINTS.AUTH.PROFILE)
        .then((res) => {
          setUser(res.data);
          localStorage.setItem('laundry_user', JSON.stringify(res.data));
        })
        .catch(() => {
          localStorage.removeItem('laundry_token');
          localStorage.removeItem('laundry_user');
          setUser(null);
        });
    }
  }, [user]);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const res = await request.post(API_ENDPOINTS.AUTH.LOGIN, { username, password });
      localStorage.setItem('laundry_token', res.data.token);
      localStorage.setItem('laundry_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      return res.data.user;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('laundry_token');
    localStorage.removeItem('laundry_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
