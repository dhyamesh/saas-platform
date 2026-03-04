const { verifyAccessToken } = require('../utils/jwt.utils');
const User = require('../models/User.model');
const Workspace = require('../models/Workspace.model');
const { errorResponse } = require('../utils/response.utils');

// ✅ Verify JWT and attach user to request
const authenticate = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return errorResponse(res, 'Access denied. No token provided.', 401);
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return errorResponse(res, 'User not found or deactivated.', 401);
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return errorResponse(res, 'Token expired. Please refresh.', 401);
    }
    return errorResponse(res, 'Invalid token.', 401);
  }
};

// ✅ Attach workspace to request + verify membership
const requireWorkspace = async (req, res, next) => {
  try {
    const workspaceId = req.params.workspaceId || req.headers['x-workspace-id'] || req.body.workspaceId;

    if (!workspaceId) {
      return errorResponse(res, 'Workspace ID required.', 400);
    }

    const workspace = await Workspace.findById(workspaceId);

    if (!workspace || !workspace.isActive) {
      return errorResponse(res, 'Workspace not found.', 404);
    }

    const memberRole = workspace.getMemberRole(req.user._id);

    if (!memberRole) {
      return errorResponse(res, 'You are not a member of this workspace.', 403);
    }

    req.workspace = workspace;
    req.memberRole = memberRole;
    req.tenantId = workspace._id; // ← This enforces tenant isolation in all controllers

    next();
  } catch (error) {
    return errorResponse(res, 'Server error', 500);
  }
};

// ✅ RBAC: Role-Based Access Control
// Permission map: what each role can do
const PERMISSIONS = {
  // Workspace permissions
  MANAGE_WORKSPACE: ['owner'],
  INVITE_MEMBERS: ['owner', 'admin'],
  REMOVE_MEMBERS: ['owner', 'admin'],
  MANAGE_SUBSCRIPTION: ['owner'],

  // Project permissions
  CREATE_PROJECT: ['owner', 'admin'],
  EDIT_PROJECT: ['owner', 'admin'],
  DELETE_PROJECT: ['owner', 'admin'],
  VIEW_PROJECT: ['owner', 'admin', 'member'],
  ARCHIVE_PROJECT: ['owner', 'admin'],

  // Task permissions
  CREATE_TASK: ['owner', 'admin', 'member'],
  EDIT_ANY_TASK: ['owner', 'admin'],
  EDIT_OWN_TASK: ['owner', 'admin', 'member'],
  DELETE_TASK: ['owner', 'admin'],
  ASSIGN_TASK: ['owner', 'admin'],
};

const checkPermission = (permission) => {
  return (req, res, next) => {
    const allowedRoles = PERMISSIONS[permission];

    if (!allowedRoles) {
      return errorResponse(res, 'Unknown permission.', 500);
    }

    if (!allowedRoles.includes(req.memberRole)) {
      return errorResponse(
        res,
        `Insufficient permissions. Required: ${allowedRoles.join(' or ')}.`,
        403
      );
    }

    next();
  };
};

module.exports = { authenticate, requireWorkspace, checkPermission, PERMISSIONS };
