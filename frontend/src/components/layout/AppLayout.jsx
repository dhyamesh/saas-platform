import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, FolderOpen, Settings, LogOut,
  ChevronDown, Plus, Building2, Menu, X
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const PlanBadge = ({ plan }) => (
  <span className={`badge badge-${plan}`}>{plan}</span>
);

export default function AppLayout() {
  const { user, workspaces, activeWorkspace, logout, switchWorkspace, addWorkspace } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workspaceSwitcher, setWorkspaceSwitcher] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const navigate = useNavigate();

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim()) return;
    try {
      const { data } = await api.post('/workspaces', { name: newWsName });
      addWorkspace(data.data.workspace);
      setNewWsName('');
      setCreating(false);
      setWorkspaceSwitcher(false);
      toast.success('Workspace created!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create workspace');
    }
  };

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/projects', icon: FolderOpen, label: 'Projects' },
    { to: '/workspace/settings', icon: Building2, label: 'Workspace' },
    { to: '/settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }}
        />
      )}

      {/* Sidebar */}
      <aside style={{
        width: 240, background: 'var(--bg-card)', borderRight: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', flexShrink: 0,
        position: 'fixed', top: 0, left: sidebarOpen ? 0 : '-240px',
        height: '100vh', zIndex: 50, transition: 'left 0.3s',
        ...(window.innerWidth >= 768 ? { position: 'relative', left: 0 } : {})
      }}>
        {/* Workspace switcher */}
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border)' }}>
          <button
            onClick={() => setWorkspaceSwitcher(!workspaceSwitcher)}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 10,
              background: 'var(--bg-hover)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', padding: '10px 12px', cursor: 'pointer', color: 'var(--text)'
            }}
          >
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: 'var(--primary)', display: 'flex', alignItems: 'center',
              justifyContent: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0
            }}>
              {activeWorkspace?.name?.charAt(0).toUpperCase() || 'W'}
            </div>
            <div style={{ flex: 1, textAlign: 'left', overflow: 'hidden' }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeWorkspace?.name || 'Select Workspace'}
              </div>
              {activeWorkspace && <PlanBadge plan={activeWorkspace.subscription?.plan || 'free'} />}
            </div>
            <ChevronDown size={16} color="var(--text-muted)" />
          </button>

          {/* Workspace dropdown */}
          {workspaceSwitcher && (
            <div style={{
              marginTop: 8, background: 'var(--bg)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', overflow: 'hidden'
            }}>
              {workspaces.map(ws => (
                <button
                  key={ws._id}
                  onClick={() => { switchWorkspace(ws); setWorkspaceSwitcher(false); }}
                  style={{
                    width: '100%', padding: '10px 12px', textAlign: 'left',
                    background: activeWorkspace?._id === ws._id ? 'var(--bg-hover)' : 'transparent',
                    border: 'none', color: 'var(--text)', cursor: 'pointer', fontSize: 13
                  }}
                >
                  {ws.name}
                </button>
              ))}
              {creating ? (
                <div style={{ padding: '8px 12px', display: 'flex', gap: 8 }}>
                  <input
                    value={newWsName}
                    onChange={e => setNewWsName(e.target.value)}
                    placeholder="Workspace name"
                    style={{ flex: 1, padding: '6px 10px', fontSize: 13 }}
                    onKeyDown={e => e.key === 'Enter' && handleCreateWorkspace()}
                    autoFocus
                  />
                  <button className="btn btn-primary btn-sm" onClick={handleCreateWorkspace}>
                    <Plus size={14} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  style={{
                    width: '100%', padding: '10px 12px', textAlign: 'left',
                    background: 'transparent', border: 'none', color: 'var(--primary-light)',
                    cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8
                  }}
                >
                  <Plus size={14} /> New Workspace
                </button>
              )}
            </div>
          )}
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 8px' }}>
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                borderRadius: 'var(--radius)', marginBottom: 2, textDecoration: 'none',
                color: isActive ? 'var(--primary-light)' : 'var(--text-muted)',
                background: isActive ? 'rgba(99,102,241,0.1)' : 'transparent',
                fontWeight: isActive ? 600 : 400, fontSize: 14, transition: 'all 0.15s'
              })}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div style={{ padding: 12, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px' }}>
            <div style={{
              width: 34, height: 34, borderRadius: '50%', background: 'var(--primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 700, fontSize: 13, flexShrink: 0
            }}>
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.name}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.email}
              </div>
            </div>
            <button
              onClick={logout}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        {/* Mobile header */}
        <div style={{
          display: 'flex', alignItems: 'center', padding: '12px 16px',
          borderBottom: '1px solid var(--border)', background: 'var(--bg-card)'
        }}>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text)', marginRight: 16 }}
          >
            <Menu size={20} />
          </button>
          <span style={{ fontWeight: 600, fontSize: 16 }}>
            {activeWorkspace?.name || 'SaaS Platform'}
          </span>
        </div>

        <div style={{ flex: 1, padding: '24px', overflow: 'auto' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
