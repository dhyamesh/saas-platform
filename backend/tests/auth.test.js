const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');

// Use a separate test database
beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/saas_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

describe('Auth API', () => {
  let accessToken;
  let workspaceId;

  test('POST /api/auth/register - should register a new user', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.workspace).toBeDefined();

    accessToken = res.body.data.accessToken;
    workspaceId = res.body.data.workspace._id;
  });

  test('POST /api/auth/login - should login user', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'password123'
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
  });

  test('POST /api/auth/login - wrong password should fail', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrongpassword'
    });
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/auth/me - should return current user', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.email).toBe('test@example.com');
  });
});

describe('Tenant Isolation', () => {
  let user1Token, user2Token;
  let workspace1Id, workspace2Id;
  let project1Id;

  beforeAll(async () => {
    // Register two separate users (tenants)
    const res1 = await request(app).post('/api/auth/register').send({
      name: 'Tenant One',
      email: 'tenant1@example.com',
      password: 'password123'
    });
    user1Token = res1.body.data.accessToken;
    workspace1Id = res1.body.data.workspace._id;

    const res2 = await request(app).post('/api/auth/register').send({
      name: 'Tenant Two',
      email: 'tenant2@example.com',
      password: 'password123'
    });
    user2Token = res2.body.data.accessToken;
    workspace2Id = res2.body.data.workspace._id;
  });

  test('Tenant 1 should create a project in their workspace', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .set('x-workspace-id', workspace1Id)
      .send({ name: 'Secret Project', description: 'Private to Tenant 1' });

    expect(res.statusCode).toBe(201);
    project1Id = res.body.data.project._id;
  });

  test('Tenant 2 should NOT see Tenant 1 projects', async () => {
    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${user2Token}`)
      .set('x-workspace-id', workspace2Id);

    expect(res.statusCode).toBe(200);
    // Tenant 2 should have 0 projects
    expect(res.body.data.length).toBe(0);
  });

  test('Tenant 2 should NOT access Tenant 1 workspace', async () => {
    const res = await request(app)
      .get(`/api/workspaces/${workspace1Id}`)
      .set('Authorization', `Bearer ${user2Token}`);

    expect(res.statusCode).toBe(403);
  });
});
