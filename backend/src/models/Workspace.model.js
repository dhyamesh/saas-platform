const mongoose = require('mongoose');

const PLANS = {
  FREE: 'free',
  PRO: 'pro',
  ENTERPRISE: 'enterprise'
};

const PLAN_LIMITS = {
  free:       { maxProjects: 5,         maxMembers: 5,         maxTasks: 50  },
  pro:        { maxProjects: 25,        maxMembers: 25,        maxTasks: 500 },
  enterprise: { maxProjects: Infinity,  maxMembers: Infinity,  maxTasks: Infinity }
};

const memberSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  role: {
    type: String,
    enum: ['owner', 'admin', 'member'],
    default: 'member'
  },
  joinedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const workspaceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Workspace name is required'],
    trim: true,
    maxlength: [50, 'Workspace name cannot exceed 50 characters']
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    maxlength: [200, 'Description cannot exceed 200 characters'],
    default: ''
  },
  logo: {
    type: String,
    default: null
  },
  // ✅ MULTI-TENANCY: Every workspace IS a tenant
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [memberSchema],
  subscription: {
    plan: {
      type: String,
      enum: Object.values(PLANS),
      default: PLANS.FREE
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'past_due', 'cancelled'],
      default: 'active'
    },
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    currentPeriodEnd: Date
  },
  // Usage tracking
  usage: {
    projectCount: { type: Number, default: 0 },
    memberCount: { type: Number, default: 1 },
    taskCount: { type: Number, default: 0 }
  },
  inviteCode: {
    type: String,
    unique: true,
    sparse: true
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes for performance
//workspaceSchema.index({ slug: 1 });
workspaceSchema.index({ owner: 1 });
workspaceSchema.index({ 'members.user': 1 });

// Virtual: get plan limits
workspaceSchema.virtual('planLimits').get(function () {
  return PLAN_LIMITS[this.subscription.plan];
});

// Check if user is member
workspaceSchema.methods.getMemberRole = function (userId) {
  const member = this.members.find(m => m.user.toString() === userId.toString());
  return member ? member.role : null;
};

// Check if workspace has reached limit
workspaceSchema.methods.hasReachedLimit = function (type) {
  const limits = PLAN_LIMITS[this.subscription.plan];
  // Map usage keys to limit keys
  const limitKeyMap = {
    projectCount: 'maxProjects',
    memberCount: 'maxMembers',
    taskCount: 'maxTasks'
  };
  const limitKey = limitKeyMap[type];
  if (!limitKey || limits[limitKey] === Infinity) return false;
  return this.usage[type] >= limits[limitKey];
};

module.exports = mongoose.model('Workspace', workspaceSchema);
module.exports.PLANS = PLANS;
module.exports.PLAN_LIMITS = PLAN_LIMITS;
