# 🚀 Multi-Tenant SaaS Platform — Setup Guide

## Prerequisites (Install These First)

1. **Node.js** (v18+): https://nodejs.org
2. **MongoDB Community**: https://www.mongodb.com/try/download/community
3. **Git**: https://git-scm.com

That's it. Redis is optional (app works without it).

---

## Step 1: Backend Setup

Open a terminal and run:

```bash
# Go into backend folder
cd saas-platform/backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

Open `.env` and check it looks like this:
```
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/saas_platform
JWT_ACCESS_SECRET=any_long_random_string_here
JWT_REFRESH_SECRET=another_long_random_string_here
```

Then start the backend:
```bash
npm run dev
```

✅ You should see:
```
🚀 Server running on port 5000
✅ MongoDB Connected: localhost
```

---

## Step 2: Frontend Setup

Open a **new terminal** and run:

```bash
# Go into frontend folder
cd saas-platform/frontend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

The `.env` should have:
```
REACT_APP_API_URL=http://localhost:5000/api
```

Then start the frontend:
```bash
npm start
```

✅ Browser opens at http://localhost:3000

---

## Step 3: Test the App

1. Go to http://localhost:3000
2. Click "Create an account"
3. Register with any email/password
4. You're automatically logged in with a workspace created
5. Create projects, tasks, invite members!

---

## Troubleshooting

**"MongoDB connection error"**
- Make sure MongoDB is running
- On Windows: Search "Services" → Start "MongoDB"
- On Mac: `brew services start mongodb-community`
- On Linux: `sudo systemctl start mongod`

**"Port 5000 already in use"**
- Change PORT in backend `.env` to 5001
- Update REACT_APP_API_URL in frontend `.env` to match

**npm install fails**
- Delete `node_modules` folder and try again
- Make sure Node.js version is 18+: `node --version`

---

## API Routes Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Login |
| POST | /api/auth/logout | Logout |
| GET | /api/auth/me | Get current user |
| GET | /api/workspaces | Get my workspaces |
| POST | /api/workspaces | Create workspace |
| GET | /api/projects | Get projects (needs x-workspace-id header) |
| POST | /api/projects | Create project |
| GET | /api/tasks | Get tasks |
| POST | /api/tasks | Create task |

---

## What's Built

- ✅ Multi-tenant architecture (tenant isolation via tenantId)
- ✅ JWT auth with refresh tokens
- ✅ Role-Based Access Control (Owner/Admin/Member)
- ✅ Subscription plans (Free/Pro/Enterprise)
- ✅ Feature gating (project/member limits)
- ✅ Workspace invite system
- ✅ Kanban board (Todo/In Progress/Review/Done)
- ✅ Redis caching (graceful fallback if unavailable)
- ✅ Rate limiting
- ✅ Error logging with Winston
- ✅ Background jobs (subscription expiry)
- ✅ Docker support
- ✅ Tests (tenant isolation tests)
