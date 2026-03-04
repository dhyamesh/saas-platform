import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load user on mount
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      fetchMe();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchMe = async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
      setWorkspaces(data.data.workspaces);

      const lastWorkspaceId = data.data.user.lastActiveWorkspace;
      const ws = data.data.workspaces.find(w => w._id === lastWorkspaceId) || data.data.workspaces[0];
      if (ws) {
        setActiveWorkspace(ws);
        localStorage.setItem('activeWorkspaceId', ws._id);
      }
    } catch (error) {
      localStorage.removeItem('accessToken');
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('accessToken', data.data.accessToken);
    setUser(data.data.user);
    setWorkspaces(data.data.workspaces);

    const lastId = data.data.lastActiveWorkspace;
    const ws = data.data.workspaces.find(w => w._id === lastId) || data.data.workspaces[0];
    if (ws) {
      setActiveWorkspace(ws);
      localStorage.setItem('activeWorkspaceId', ws._id);
    }
    return data;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('accessToken', data.data.accessToken);
    setUser(data.data.user);
    setWorkspaces([data.data.workspace]);
    setActiveWorkspace(data.data.workspace);
    localStorage.setItem('activeWorkspaceId', data.data.workspace._id);
    return data;
  };

  const logout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    localStorage.clear();
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspace(null);
    window.location.href = '/login';
  };

  const switchWorkspace = useCallback(async (workspace) => {
    setActiveWorkspace(workspace);
    localStorage.setItem('activeWorkspaceId', workspace._id);
    await api.put('/users/last-workspace', { workspaceId: workspace._id }).catch(() => {});
  }, []);

  const addWorkspace = (workspace) => {
    setWorkspaces(prev => [...prev, workspace]);
    switchWorkspace(workspace);
  };

  return (
    <AuthContext.Provider value={{
      user, workspaces, activeWorkspace, loading,
      login, register, logout, switchWorkspace, addWorkspace, fetchMe
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
