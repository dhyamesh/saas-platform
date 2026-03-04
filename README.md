# 🚀 Multi-Tenant SaaS Project Management Platform

A production-grade B2B SaaS application demonstrating real-world software architecture.

## Architecture

```
User → Workspace (Tenant) → Projects → Tasks
         ↓
    Members (Owner/Admin/Member)
         ↓
    Subscription (Free/Pro/Enterprise)
         ↓
    Feature Gates (project/member limits)
```

## Tenant Isolation Strategy

Uses **Shared DB + tenantId** pattern:
- Every document has `tenantId: ObjectId` (ref to Workspace)
- All queries enforced with `{ tenantId: req.tenantId }`
- Middleware verifies workspace membership before any operation
- Compound indexes on `(tenantId, createdAt)` for performance

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express.js |
| Database | MongoDB with Mongoose |
| Caching | Redis (optional) |
| Auth | JWT (Access + Refresh tokens) |
| Frontend | React.js, React Query |
| Background Jobs | node-cron |
| Logging | Winston, Morgan |
| Testing | Jest, Supertest |
| DevOps | Docker, Docker Compose |

## RBAC Permission Matrix

| Permission | Owner | Admin | Member |
|-----------|-------|-------|--------|
| Manage Workspace | ✅ | ❌ | ❌ |
| Invite Members | ✅ | ✅ | ❌ |
| Create Projects | ✅ | ✅ | ❌ |
| Create Tasks | ✅ | ✅ | ✅ |
| Delete Projects | ✅ | ✅ | ❌ |
| Manage Subscription | ✅ | ❌ | ❌ |

## Subscription Plans

| Plan | Projects | Members | Price |
|------|----------|---------|-------|
| Free | 5 | 5 | $0 |
| Pro | 25 | 25 | $12/mo |
| Enterprise | Unlimited | Unlimited | $49/mo |

## Setup

See [SETUP.md](./SETUP.md) for complete setup instructions.

## Key Features for Resume

- Multi-tenant SaaS with workspace-based data isolation
- Role-Based Access Control with permission middleware
- Subscription billing with feature gating logic
- Query performance optimized with compound indexes on tenantId
- Redis caching for dashboard stats (with graceful fallback)
- Background jobs for subscription expiry checks
- Structured logging with Winston
- JWT rotation with refresh token management
- Docker containerization + CI/CD ready
- Integration tests verifying tenant isolation
