import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Users, Mail, Crown, Shield, User, Trash2, TrendingUp } from 'lucide-react';

const roleIcons = { owner: Crown, admin: Shield, member: User };
const roleColors = { owner: '#f59e0b', admin: '#6366f1', member: '#94a3b8' };

const PLANS = [
  { id: 'free', name: 'Free', price: '$0', features: ['5 Projects', '5 Members', 'Basic Analytics'] },
  { id: 'pro', name: 'Pro', price: '$12/mo', features: ['25 Projects', '25 Members', 'Advanced Analytics', 'Priority Support'] },
  { id: 'enterprise', name: 'Enterprise', price: '$49/mo', features: ['Unlimited Projects', 'Unlimited Members', 'Full Analytics', 'Dedicated Support'] },
];

export default function WorkspaceSettingsPage() {
  const { activeWorkspace, user, fetchMe } = useAuth();
  const queryClient = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [upgrading, setUpgrading] = useState(null);

  const { data: workspaceData, refetch } = useQuery({
    queryKey: ['workspace-detail', activeWorkspace?._id],
    queryFn: async () => {
      const { data } = await api.get(`/workspaces/${activeWorkspace._id}`);
      return data.data.workspace;
    },
    enabled: !!activeWorkspace?._id
  });

  const { data: subscriptionData } = useQuery({
    queryKey: ['subscription', activeWorkspace?._id],
    queryFn: async () => {
      const { data } = await api.get(`/subscriptions/${activeWorkspace._id}`);
      return data.data;
    },
    enabled: !!activeWorkspace?._id
  });

  const inviteMutation = useMutation({
    mutationFn: () => api.post(`/workspaces/${activeWorkspace._id}/invite`, {
      email: inviteEmail, role: inviteRole
    }),
    onSuccess: () => {
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail('');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to send invite')
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId) => api.delete(`/workspaces/${activeWorkspace._id}/members/${userId}`),
    onSuccess: () => { refetch(); toast.success('Member removed'); }
  });

  const handleUpgrade = async (plan) => {
    setUpgrading(plan);
    try {
      await api.post(`/subscriptions/${activeWorkspace._id}/upgrade`, { plan });
      toast.success(`Upgraded to ${plan} plan!`);
      queryClient.invalidateQueries(['subscription']);
      await fetchMe();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upgrade failed');
    } finally {
      setUpgrading(null);
    }
  };

  const workspace = workspaceData;
  const subscription = subscriptionData;
  const currentPlan = subscription?.plan || 'free';
  const myRole = workspace?.members?.find(m => m.user?._id === user?._id)?.role;
  const isOwner = myRole === 'owner';

  if (!workspace) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading...</div>;

  return (
    <div style={{ maxWidth: 700 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Workspace Settings</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 28 }}>{workspace.name}</p>

      {/* Members */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={18} color="var(--primary-light)" />
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>Members ({workspace.members?.length})</h2>
          </div>
        </div>

        {/* Member list */}
        <div style={{ marginBottom: 20 }}>
          {workspace.members?.map(member => {
            const RoleIcon = roleIcons[member.role] || User;
            return (
              <div key={member.user?._id} style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0',
                borderBottom: '1px solid var(--border)'
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: '50%', background: 'var(--primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0
                }}>
                  {member.user?.name?.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{member.user?.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{member.user?.email}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: roleColors[member.role] }}>
                  <RoleIcon size={13} />
                  <span style={{ fontSize: 12, fontWeight: 500 }}>{member.role}</span>
                </div>
                {isOwner && member.role !== 'owner' && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => removeMemberMutation.mutate(member.user?._id)}
                    style={{ padding: '4px 6px', color: 'var(--danger)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Invite */}
        {(isOwner || myRole === 'admin') && (
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Mail size={14} /> Invite Member
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com"
                style={{ flex: 1 }}
                onKeyDown={e => e.key === 'Enter' && inviteMutation.mutate()}
              />
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value)}
                style={{ width: 110 }}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button
                className="btn btn-primary"
                onClick={() => inviteMutation.mutate()}
                disabled={!inviteEmail || inviteMutation.isPending}
              >
                {inviteMutation.isPending ? 'Sending...' : 'Invite'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Subscription */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <TrendingUp size={18} color="var(--primary-light)" />
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Subscription</h2>
          <span className={`badge badge-${currentPlan}`}>{currentPlan}</span>
        </div>

        {/* Usage bars */}
        {subscription && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>Current Usage</div>
            {[
              { label: 'Projects', used: subscription.usage?.projectCount || 0, max: subscription.limits?.maxProjects },
              { label: 'Members', used: subscription.usage?.memberCount || 0, max: subscription.limits?.maxMembers },
            ].map(item => (
              <div key={item.label} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span>{item.label}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {item.used} / {item.max === Infinity ? '∞' : item.max}
                  </span>
                </div>
                {item.max !== Infinity && (
                  <div style={{ height: 6, background: 'var(--border)', borderRadius: 3 }}>
                    <div style={{
                      width: `${Math.min((item.used / item.max) * 100, 100)}%`,
                      height: '100%', background: 'var(--primary)', borderRadius: 3
                    }} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Plan cards */}
        {isOwner && (
          <div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>Available Plans</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {PLANS.map(plan => (
                <div key={plan.id} style={{
                  padding: '14px 16px', borderRadius: 10, border: '1px solid',
                  borderColor: currentPlan === plan.id ? 'var(--primary)' : 'var(--border)',
                  background: currentPlan === plan.id ? 'rgba(99,102,241,0.08)' : 'var(--bg)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, fontSize: 15 }}>{plan.name}</span>
                      <span style={{ fontSize: 13, color: 'var(--primary-light)', fontWeight: 600 }}>{plan.price}</span>
                      {currentPlan === plan.id && (
                        <span style={{ fontSize: 11, background: 'var(--primary)', color: 'white', padding: '1px 6px', borderRadius: 10 }}>
                          Current
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {plan.features.join(' · ')}
                    </div>
                  </div>
                  {currentPlan !== plan.id && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleUpgrade(plan.id)}
                      disabled={upgrading === plan.id}
                      style={{ flexShrink: 0 }}
                    >
                      {upgrading === plan.id ? 'Upgrading...' : 'Select'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
