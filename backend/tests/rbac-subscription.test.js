const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Workspace = require('../src/models/Workspace.model');

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/saas_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await new Promise(resolve => setTimeout(resolve, 500));
});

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

describe('RBAC — Role Based Access Control', () => {
  let owner, workspaceId;

  beforeAll(async () => {
    owner = await registerUser('Owner User', `rbac.owner.${Date.now()}@test.com`);
    workspaceId = owner.workspaceId;
  });

  test('Owner can create a project', async () => {
    const res = await createProject(owner.token, workspaceId, 'Owner Project');
    expect(res.statusCode).toBe(201);
  });

  test('Non-member cannot access another workspace', async () => {
    const outsider = await registerUser('Outsider', `outsider.${Date.now()}@test.com`);
    const res = await request(app)
      .get(`/api/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(res.statusCode).toBe(403);
  });

  test('Non-member cannot create project in another workspace', async () => {
    const outsider = await registerUser('Outsider2', `outsider2.${Date.now()}@test.com`);
    const res = await createProject(outsider.token, workspaceId, 'Hack attempt');
    expect(res.statusCode).toBe(403);
  });

  test('Non-member cannot invite users to workspace', async () => {
    const outsider = await registerUser('Outsider3', `outsider3.${Date.now()}@test.com`);
    const res = await request(app)
      .post(`/api/workspaces/${workspaceId}/invite`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ email: 'someone@test.com', role: 'member' });
    expect(res.statusCode).toBe(403);
  });
});

describe('Subscription — Feature Gating', () => {
  let token, workspaceId;

  beforeAll(async () => {
    const user = await registerUser('Plan User', `plan.${Date.now()}@test.com`);
    token = user.token;
    workspaceId = user.workspaceId;
  });

  test('Free plan: blocked when usage.projectCount is at limit', async () => {
    // Set usage directly to free plan limit (5)
    await Workspace.findByIdAndUpdate(
      new mongoose.Types.ObjectId(workspaceId),
      { $set: { 'usage.projectCount': 5 } }
    );
    await new Promise(resolve => setTimeout(resolve, 200));

    const res = await createProject(token, workspaceId, 'Should be blocked');
    expect(res.statusCode).toBe(402);
  });

  test('Upgrade to Pro plan works', async () => {
    const res = await request(app)
      .post(`/api/subscriptions/${workspaceId}/upgrade`)
      .set('Authorization', `Bearer ${token}`)
      .send({ plan: 'pro' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.plan).toBe('pro');
  });

  test('After Pro upgrade: project creation allowed', async () => {
    const res = await createProject(token, workspaceId, 'After upgrade project');
    expect(res.statusCode).toBe(201);
  });

  test('Workspace stats return correct plan', async () => {
    const res = await request(app)
      .get(`/api/workspaces/${workspaceId}/stats`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.plan).toBe('pro');
  });
});

describe('Tenant Isolation — Data Security', () => {
  let tenant1, tenant2, tenant1ProjectId;

  beforeAll(async () => {
    tenant1 = await registerUser('Tenant One', `t1.${Date.now()}@test.com`);
    tenant2 = await registerUser('Tenant Two', `t2.${Date.now()}@test.com`);
    const res = await createProject(tenant1.token, tenant1.workspaceId, 'Secret Project');
    tenant1ProjectId = res.body.data.project._id;
  });

  test('Tenant 2 cannot see Tenant 1 projects', async () => {
    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${tenant2.token}`)
      .set('x-workspace-id', tenant2.workspaceId);
    expect(res.statusCode).toBe(200);
    const ids = res.body.data.map(p => p._id);
    expect(ids).not.toContain(tenant1ProjectId);
  });

  test('Tenant 2 cannot access Tenant 1 project by ID', async () => {
    const res = await request(app)
      .get(`/api/projects/${tenant1ProjectId}`)
      .set('Authorization', `Bearer ${tenant2.token}`)
      .set('x-workspace-id', tenant2.workspaceId);
    expect([403, 404]).toContain(res.statusCode);
  });

  test('Tenant 2 cannot delete Tenant 1 project', async () => {
    const res = await request(app)
      .delete(`/api/projects/${tenant1ProjectId}`)
      .set('Authorization', `Bearer ${tenant2.token}`)
      .set('x-workspace-id', tenant2.workspaceId);
    expect([403, 404]).toContain(res.statusCode);
  });

  test('Tenant 1 project is safe after attack attempts', async () => {
    const res = await request(app)
      .get(`/api/projects/${tenant1ProjectId}`)
      .set('Authorization', `Bearer ${tenant1.token}`)
      .set('x-workspace-id', tenant1.workspaceId);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.project.name).toBe('Secret Project');
  });
});
