import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { FolderOpen, Users, CheckSquare, TrendingUp, ArrowRight } from 'lucide-react';

const StatCard = ({ icon: Icon, label, value, max, color }) => (
  <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
    <div style={{
      width: 48, height: 48, borderRadius: 12,
      background: `rgba(${color},0.15)`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
    }}>
      <Icon size={22} color={`rgb(${color})`} />
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 24, fontWeight: 700 }}>{value}</div>
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
        {label} {max !== Infinity && <span style={{ color: 'var(--text-muted)' }}>/ {max}</span>}
      </div>
      {max && max !== Infinity && (
        <div style={{ marginTop: 6, height: 4, background: 'var(--border)', borderRadius: 2 }}>
          <div style={{
            width: `${Math.min((value / max) * 100, 100)}%`,
            height: '100%', background: `rgb(${color})`, borderRadius: 2, transition: 'width 0.5s'
          }} />
        </div>
      )}
    </div>
  </div>
);

export default function DashboardPage() {
  const { user, activeWorkspace } = useAuth();
  const navigate = useNavigate();

  const { data: stats } = useQuery({
    queryKey: ['workspace-stats', activeWorkspace?._id],
    queryFn: async () => {
      const { data } = await api.get(`/workspaces/${activeWorkspace._id}/stats`);
      return data.data;
    },
    enabled: !!activeWorkspace?._id,
    staleTime: 30000
  });

  const { data: projectsData } = useQuery({
    queryKey: ['recent-projects', activeWorkspace?._id],
    queryFn: async () => {
      const { data } = await api.get(`/projects?limit=5`);
      return data;
    },
    enabled: !!activeWorkspace?._id
  });

  const recentProjects = projectsData?.data || [];
  const usage = stats?.usage || {};
  const limits = stats?.planLimits || {};

  const statusColor = { planning: 'var(--text-muted)', active: 'var(--info)', completed: 'var(--success)', on_hold: 'var(--warning)' };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 4 }}>
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 15 }}>
          Here's what's happening in <strong style={{ color: 'var(--text)' }}>{activeWorkspace?.name}</strong>
        </p>
      </div>

      {/* Stats */}
      <div className="grid-3" style={{ marginBottom: 28 }}>
        <StatCard
          icon={FolderOpen}
          label="Projects"
          value={usage.projectCount || 0}
          max={limits.maxProjects}
          color="99,102,241"
        />
        <StatCard
          icon={Users}
          label="Members"
          value={usage.memberCount || 0}
          max={limits.maxMembers}
          color="16,185,129"
        />
        <StatCard
          icon={CheckSquare}
          label="Tasks"
          value={usage.taskCount || 0}
          max={limits.maxTasks}
          color="59,130,246"
        />
      </div>

      {/* Plan info */}
      {stats?.plan === 'free' && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(16,185,129,0.1))',
          border: '1px solid rgba(99,102,241,0.3)',
          borderRadius: 12, padding: '16px 20px', marginBottom: 28,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12
        }}>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 2 }}>You're on the Free plan</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Upgrade to Pro for 25 projects, 25 members, and advanced features.
            </div>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/workspace/settings')}
          >
            <TrendingUp size={16} /> Upgrade Plan
          </button>
        </div>
      )}

      {/* Recent Projects */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Recent Projects</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>
            View all <ArrowRight size={14} />
          </button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="empty-state">
            <FolderOpen size={48} />
            <h3>No projects yet</h3>
            <p>Create your first project to get started</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/projects')}>
              Create Project
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recentProjects.map(project => (
              <div
                key={project._id}
                className="card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px' }}
                onClick={() => navigate(`/projects/${project._id}`)}
              >
                <div style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: project.color || 'var(--primary)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0
                }}>
                  {project.icon || '📁'}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{project.name}</div>
                  {project.description && (
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                      {project.description.slice(0, 60)}{project.description.length > 60 ? '...' : ''}
                    </div>
                  )}
                </div>
                <span style={{
                  fontSize: 12, padding: '4px 10px', borderRadius: 20,
                  background: 'var(--bg)', color: statusColor[project.status] || 'var(--text-muted)'
                }}>
                  {project.status}
                </span>
                <ArrowRight size={16} color="var(--text-muted)" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
