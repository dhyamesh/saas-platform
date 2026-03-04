const Workspace = require('../models/Workspace.model');
const { errorResponse } = require('../utils/response.utils');

// ✅ Block API if workspace has reached plan limits
// Reads fresh from DB to always get latest usage count
const checkFeatureLimit = (limitType) => {
  return async (req, res, next) => {
    try {
      // Re-fetch workspace fresh from DB (not cached in req.workspace)
      const workspace = await Workspace.findById(req.tenantId);

      if (!workspace) {
        return errorResponse(res, 'Workspace not found.', 404);
      }

      if (workspace.hasReachedLimit(limitType)) {
        const plan = workspace.subscription.plan;
        const limits = workspace.planLimits;

        return errorResponse(
          res,
          `You've reached the ${limitType.replace('Count', '')} limit for the ${plan} plan (max: ${limits[limitType]}). Please upgrade your plan.`,
          402
        );
      }

      next();
    } catch (error) {
      return errorResponse(res, 'Server error checking limits.', 500);
    }
  };
};

// Check if subscription is active
const requireActiveSubscription = (req, res, next) => {
  const { status } = req.workspace.subscription;

  if (status === 'cancelled') {
    return errorResponse(res, 'Your subscription has been cancelled. Please reactivate to continue.', 402);
  }

  next();
};

module.exports = { checkFeatureLimit, requireActiveSubscription };
