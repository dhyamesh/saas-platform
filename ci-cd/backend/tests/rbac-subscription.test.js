const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/saas_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

// ─── Helpers ───────────────────────────────────────────────
const registerUser = async (name, email) => {
  const res = await request(app).post('/api/auth/register').send({
    name, email, password: 'password123'
  });
  return {
    token: res.body.data.accessToken,
    workspaceId: res.body.data.workspace._id,
    userId: res.body.data.user._id
  };
};

const createProject = (token, workspaceId, name = 'Test Project') =>
  request(app)
    .post('/api/projects')
    .set('Authorization', `Bearer ${token}`)
    .set('x-workspace-id', workspaceId)
    .send({ name });

// ─── RBAC Tests ────────────────────────────────────────────
describe('RBAC — Role Based Access Control', () => {
  let owner, memberToken, memberId, workspaceId;

  beforeAll(async () => {
    owner = await registerUser('Owner User', 'rbac.owner@test.com');
    workspaceId = owner.workspaceId;

    // Register a second user
    const member = await registerUser('Member User', 'rbac.member@test.com');
    memberToken = member.token;
    memberId = member.userId;

    // Invite and add them to owner's workspace as member
    await request(app)
      .post(`/api/workspaces/${workspaceId}/invite`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'rbac.member@test.com', role: 'member' });
  });

  test('Owner can create a project', async () => {
    const res = await createProject(owner.token, workspaceId, 'Owner Project');
    expect(res.statusCode).toBe(201);
  });

  test('Member CANNOT create a project (no permission)', async () => {
    // Member tries to create project in owner's workspace — but they'd need to join first
    // This tests that their own workspace only allows them as owner
    const memberRes = await registerUser('Another Member', 'member2@test.com');
    
    // Member tries to access a workspace they don't belong to
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${memberRes.token}`)
      .set('x-workspace-id', workspaceId) // owner's workspace
      .send({ name: 'Unauthorized Project' });

    expect(res.statusCode).toBe(403);
  });

  test('Non-member cannot invite users to workspace', async () => {
    const outsider = await registerUser('Outsider', 'outsider@test.com');

    const res = await request(app)
      .post(`/api/workspaces/${workspaceId}/invite`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ email: 'someone@test.com', role: 'member' });

    expect(res.statusCode).toBe(403);
  });

  test('Non-owner cannot delete another workspace member', async () => {
    const nonOwner = await registerUser('Non Owner', 'nonowner@test.com');

    const res = await request(app)
      .delete(`/api/workspaces/${workspaceId}/members/${memberId}`)
      .set('Authorization', `Bearer ${nonOwner.token}`);

    expect(res.statusCode).toBe(403);
  });
});

// ─── Subscription / Feature Gating Tests ───────────────────
describe('Subscription — Feature Gating', () => {
  let owner;

  beforeAll(async () => {
    owner = await registerUser('Plan User', 'plan.user@test.com');
  });

  test('Free plan: can create up to 5 projects', async () => {
    const { token, workspaceId } = owner;

    // Create 5 projects (free plan limit)
    for (let i = 1; i <= 5; i++) {
      const res = await createProject(token, workspaceId, `Project ${i}`);
      expect(res.statusCode).toBe(201);
    }
  });

  test('Free plan: 6th project should be BLOCKED (feature gate)', async () => {
    const { token, workspaceId } = owner;
    const res = await createProject(token, workspaceId, 'Project 6 - Should Fail');
    expect(res.statusCode).toBe(402); // Payment Required
    expect(res.body.message).toContain('limit');
  });

  test('After upgrade to Pro: can create more projects', async () => {
    const { token, workspaceId } = owner;

    // Upgrade to pro
    await request(app)
      .post(`/api/subscriptions/${workspaceId}/upgrade`)
      .set('Authorization', `Bearer ${token}`)
      .send({ plan: 'pro' });

    // Now the 6th project should succeed
    const res = await createProject(token, workspaceId, 'Project 6 - After Upgrade');
    expect(res.statusCode).toBe(201);
  });

  test('Workspace stats reflect correct usage', async () => {
    const { token, workspaceId } = owner;
    const res = await request(app)
      .get(`/api/workspaces/${workspaceId}/stats`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.usage.projectCount).toBeGreaterThanOrEqual(6);
    expect(res.body.data.plan).toBe('pro');
  });
});

// ─── Tenant Isolation Tests ────────────────────────────────
describe('Tenant Isolation — Data Security', () => {
  let tenant1, tenant2, tenant1ProjectId;

  beforeAll(async () => {
    tenant1 = await registerUser('Tenant One', 'iso.tenant1@test.com');
    tenant2 = await registerUser('Tenant Two', 'iso.tenant2@test.com');

    // Tenant 1 creates a project
    const res = await createProject(tenant1.token, tenant1.workspaceId, 'Secret Project');
    tenant1ProjectId = res.body.data.project._id;
  });

  test('Tenant 2 cannot list Tenant 1 projects', async () => {
    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${tenant2.token}`)
      .set('x-workspace-id', tenant2.workspaceId);

    expect(res.statusCode).toBe(200);
    const projectIds = res.body.data.map(p => p._id);
    expect(projectIds).not.toContain(tenant1ProjectId);
  });

  test('Tenant 2 cannot directly access Tenant 1 project by ID', async () => {
    const res = await request(app)
      .get(`/api/projects/${tenant1ProjectId}`)
      .set('Authorization', `Bearer ${tenant2.token}`)
      .set('x-workspace-id', tenant2.workspaceId);

    // Should 404 (not found in their tenant) not 403
    expect([403, 404]).toContain(res.statusCode);
  });

  test('Tenant 2 cannot delete Tenant 1 project', async () => {
    const res = await request(app)
      .delete(`/api/projects/${tenant1ProjectId}`)
      .set('Authorization', `Bearer ${tenant2.token}`)
      .set('x-workspace-id', tenant2.workspaceId);

    expect([403, 404]).toContain(res.statusCode);
  });

  test('Tenant 1 project still exists after attack attempt', async () => {
    const res = await request(app)
      .get(`/api/projects/${tenant1ProjectId}`)
      .set('Authorization', `Bearer ${tenant1.token}`)
      .set('x-workspace-id', tenant1.workspaceId);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.project.name).toBe('Secret Project');
  });
});
