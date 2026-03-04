const Workspace = require('../models/Workspace.model');
const Invitation = require('../models/Invitation.model');
const User = require('../models/User.model');
const { successResponse, errorResponse } = require('../utils/response.utils');
const { sendInvitationEmail } = require('../utils/email.utils');
const { cacheDel, cacheGet, cacheSet } = require('../config/redis');
const logger = require('../utils/logger');
const crypto = require('crypto');

// @GET /api/workspaces
exports.getMyWorkspaces = async (req, res) => {
  try {
    const workspaces = await Workspace.find({
      'members.user': req.user._id,
      isActive: true
    })
    .populate('owner', 'name email avatar')
    .select('-inviteCode');

    return successResponse(res, { workspaces });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch workspaces', 500);
  }
};

// @POST /api/workspaces
exports.createWorkspace = async (req, res) => {
  try {
    const { name, description } = req.body;
    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;

    const workspace = await Workspace.create({
      name,
      description,
      slug,
      owner: req.user._id,
      members: [{ user: req.user._id, role: 'owner' }],
      usage: { memberCount: 1 }
    });

    // Update user's last active workspace
    req.user.lastActiveWorkspace = workspace._id;
    await req.user.save();

    logger.info(`Workspace created: ${workspace.name} by ${req.user.email}`);
    return successResponse(res, { workspace }, 'Workspace created', 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @GET /api/workspaces/:workspaceId
exports.getWorkspace = async (req, res) => {
  try {
    const cacheKey = `workspace:${req.workspace._id}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return successResponse(res, { workspace: cached });

    const workspace = await Workspace.findById(req.workspace._id)
      .populate('members.user', 'name email avatar')
      .populate('owner', 'name email avatar');

    await cacheSet(cacheKey, workspace, 120);
    return successResponse(res, { workspace });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch workspace', 500);
  }
};

// @PUT /api/workspaces/:workspaceId
exports.updateWorkspace = async (req, res) => {
  try {
    const { name, description, logo } = req.body;
    const workspace = await Workspace.findByIdAndUpdate(
      req.workspace._id,
      { name, description, logo },
      { new: true, runValidators: true }
    );

    await cacheDel(`workspace:${req.workspace._id}`);
    return successResponse(res, { workspace }, 'Workspace updated');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @POST /api/workspaces/:workspaceId/invite
exports.inviteMember = async (req, res) => {
  try {
    const { email, role = 'member' } = req.body;
    const workspace = req.workspace;

    // Check member limit
    if (workspace.hasReachedLimit('memberCount')) {
      return errorResponse(res, `Member limit reached for ${workspace.subscription.plan} plan.`, 402);
    }

    // Check if already a member
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      const isMember = workspace.members.some(m => m.user.toString() === existingUser._id.toString());
      if (isMember) return errorResponse(res, 'User is already a member.', 400);
    }

    // Check for existing pending invitation
    const existingInvite = await Invitation.findOne({
      tenantId: workspace._id,
      email,
      status: 'pending'
    });
    if (existingInvite) return errorResponse(res, 'Invitation already sent.', 400);

    const invitation = await Invitation.create({
      tenantId: workspace._id,
      email,
      role,
      invitedBy: req.user._id
    });

    sendInvitationEmail({
      invitee: email,
      inviter: req.user,
      workspace,
      token: invitation.token
    }).catch(() => {});

    return successResponse(res, { invitation }, 'Invitation sent', 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @POST /api/workspaces/join/:token
exports.joinWorkspace = async (req, res) => {
  try {
    const invitation = await Invitation.findOne({
      token: req.params.token,
      status: 'pending',
      expiresAt: { $gt: new Date() }
    }).populate('tenantId');

    if (!invitation) return errorResponse(res, 'Invalid or expired invitation.', 400);

    if (invitation.email !== req.user.email) {
      return errorResponse(res, 'This invitation was sent to a different email.', 403);
    }

    const workspace = invitation.tenantId;

    // Add member
    workspace.members.push({ user: req.user._id, role: invitation.role });
    workspace.usage.memberCount += 1;
    await workspace.save();

    invitation.status = 'accepted';
    await invitation.save();

    await cacheDel(`workspace:${workspace._id}`);

    return successResponse(res, { workspace }, 'Joined workspace successfully');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @DELETE /api/workspaces/:workspaceId/members/:userId
exports.removeMember = async (req, res) => {
  try {
    const { userId } = req.params;
    const workspace = req.workspace;

    if (userId === workspace.owner.toString()) {
      return errorResponse(res, 'Cannot remove workspace owner.', 400);
    }

    workspace.members = workspace.members.filter(m => m.user.toString() !== userId);
    workspace.usage.memberCount = workspace.members.length;
    await workspace.save();

    await cacheDel(`workspace:${workspace._id}`);
    return successResponse(res, {}, 'Member removed');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @GET /api/workspaces/:workspaceId/stats
exports.getWorkspaceStats = async (req, res) => {
  try {
    const cacheKey = `stats:${req.workspace._id}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return successResponse(res, cached);

    const workspace = await Workspace.findById(req.workspace._id)
      .select('usage subscription members name');

    const stats = {
      usage: workspace.usage,
      planLimits: workspace.planLimits,
      memberCount: workspace.members.length,
      plan: workspace.subscription.plan,
    };

    await cacheSet(cacheKey, stats, 60);
    return successResponse(res, stats);
  } catch (error) {
    return errorResponse(res, 'Failed to fetch stats', 500);
  }
};
