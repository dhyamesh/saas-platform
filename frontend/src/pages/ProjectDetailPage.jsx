import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, CheckSquare } from 'lucide-react';

const COLUMNS = [
  { id: 'todo', label: '📋 Todo', color: '#94a3b8' },
  { id: 'in_progress', label: '⚡ In Progress', color: '#3b82f6' },
  { id: 'in_review', label: '👀 In Review', color: '#f59e0b' },
  { id: 'done', label: '✅ Done', color: '#10b981' },
];

const priorityColors = {
  low: '#10b981', medium: '#f59e0b', high: '#f97316', urgent: '#ef4444'
};

function CreateTaskModal({ projectId, defaultStatus, onClose, onCreated }) {
  const [form, setForm] = useState({
    title: '', description: '', status: defaultStatus, priority: 'medium', dueDate: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/tasks', { ...form, projectId });
      onCreated();
      toast.success('Task created!');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create task');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Create Task</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Title *</label>
            <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
              placeholder="What needs to be done?" required autoFocus />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Add more details..." rows={3} style={{ resize: 'vertical' }} />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Status</label>
              <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                <option value="todo">Todo</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Priority</label>
              <select value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label>Due Date</label>
            <input type="date" value={form.dueDate} onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TaskCard({ task, onUpdate, onDelete }) {
  const [updating, setUpdating] = useState(false);

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      await api.put(`/tasks/${task._id}`, { status: newStatus });
      onUpdate();
    } catch {
      toast.error('Failed to update task');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="card" style={{ padding: '12px 14px', marginBottom: 8, opacity: updating ? 0.6 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 4, lineHeight: 1.4 }}>
            {task.title}
          </div>
          {task.description && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, lineHeight: 1.4 }}>
              {task.description.slice(0, 80)}{task.description.length > 80 ? '...' : ''}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 11, padding: '2px 6px', borderRadius: 4,
              background: `rgba(${priorityColors[task.priority] ? '255,255,255' : '255,255,255'},0.05)`,
              color: priorityColors[task.priority] || 'var(--text-muted)',
              border: `1px solid ${priorityColors[task.priority] || 'var(--border)'}33`
            }}>
              {task.priority}
            </span>
            {task.dueDate && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                📅 {new Date(task.dueDate).toLocaleDateString()}
              </span>
            )}
            {task.assignee && (
              <span style={{
                fontSize: 11, background: 'var(--bg)', padding: '2px 6px', borderRadius: 4,
                color: 'var(--text-muted)'
              }}>
                👤 {task.assignee.name}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={() => {
            if (window.confirm('Delete this task?')) onDelete(task._id);
          }}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2, flexShrink: 0 }}
        >
          ✕
        </button>
      </div>

      {/* Quick status change */}
      <select
        value={task.status}
        onChange={e => handleStatusChange(e.target.value)}
        style={{ marginTop: 10, fontSize: 12, padding: '4px 8px', cursor: 'pointer' }}
      >
        <option value="todo">Todo</option>
        <option value="in_progress">In Progress</option>
        <option value="in_review">In Review</option>
        <option value="done">Done</option>
      </select>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(null); // { status: 'todo' }

  const { data: projectData } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${projectId}`);
      return data.data.project;
    }
  });

  const { data: tasksData, refetch } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: async () => {
      const { data } = await api.get(`/tasks?projectId=${projectId}&limit=200`);
      return data.data || [];
    },
    enabled: !!projectId
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries(['workspace-stats']);
      toast.success('Task deleted');
    }
  });

  const tasks = tasksData || [];
  const project = projectData;

  const getTasksByStatus = (status) => tasks.filter(t => t.status === status);

  if (!project) return (
    <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading project...</div>
  );

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>
          <ArrowLeft size={16} />
        </button>
        <div style={{
          width: 40, height: 40, borderRadius: 10, background: project.color,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20
        }}>
          {project.icon}
        </div>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>{project.name}</h1>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {tasks.length} task{tasks.length !== 1 ? 's' : ''} · {project.status}
          </div>
        </div>
        <button className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}
          onClick={() => setModal({ status: 'todo' })}>
          <Plus size={14} /> Add Task
        </button>
      </div>

      {/* Kanban Board */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, overflowX: 'auto' }}>
        {COLUMNS.map(col => {
          const colTasks = getTasksByStatus(col.id);
          return (
            <div key={col.id}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{col.label}</span>
                  <span style={{
                    fontSize: 11, padding: '1px 7px', borderRadius: 20,
                    background: `${col.color}22`, color: col.color
                  }}>
                    {colTasks.length}
                  </span>
                </div>
                <button
                  onClick={() => setModal({ status: col.id })}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <Plus size={14} />
                </button>
              </div>

              <div style={{ minHeight: 100 }}>
                {colTasks.length === 0 ? (
                  <div style={{
                    border: '2px dashed var(--border)', borderRadius: 8, padding: '20px 12px',
                    textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer'
                  }}
                    onClick={() => setModal({ status: col.id })}>
                    + Add task
                  </div>
                ) : (
                  colTasks.map(task => (
                    <TaskCard
                      key={task._id}
                      task={task}
                      onUpdate={refetch}
                      onDelete={(id) => deleteMutation.mutate(id)}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modal && (
        <CreateTaskModal
          projectId={projectId}
          defaultStatus={modal.status}
          onClose={() => setModal(null)}
          onCreated={() => {
            refetch();
            queryClient.invalidateQueries(['workspace-stats']);
          }}
        />
      )}
    </div>
  );
}
