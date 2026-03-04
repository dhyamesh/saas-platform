import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function InvitePage() {
  const { token } = useParams();
  const { user, fetchMe } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!user) {
      // Save token to sessionStorage and redirect to login
      sessionStorage.setItem('pendingInvite', token);
      navigate('/login');
      return;
    }
    acceptInvite();
  }, [user]);

  const acceptInvite = async () => {
    try {
      const { data } = await api.post(`/workspaces/join/${token}`);
      await fetchMe();
      setStatus('success');
      setMessage(`You've joined ${data.data.workspace.name}!`);
      setTimeout(() => navigate('/dashboard'), 2000);
    } catch (err) {
      setStatus('error');
      setMessage(err.response?.data?.message || 'Invalid or expired invitation');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        {status === 'loading' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⏳</div>
            <h2>Accepting invitation...</h2>
          </>
        )}
        {status === 'success' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
            <h2 style={{ color: 'var(--success)' }}>{message}</h2>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>Redirecting to dashboard...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
            <h2 style={{ color: 'var(--danger)' }}>Invitation Error</h2>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>{message}</p>
            <Link to="/dashboard" className="btn btn-primary" style={{ marginTop: 20, display: 'inline-flex' }}>
              Go to Dashboard
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
