const { errorResponse } = require('../utils/response.utils');

// ✅ Block API if workspace has reached plan limits
const checkFeatureLimit = (limitType) => {
  return (req, res, next) => {
    const workspace = req.workspace;

    if (!workspace) {
      return errorResponse(res, 'Workspace context required.', 400);
    }

    if (workspace.hasReachedLimit(limitType)) {
      const plan = workspace.subscription.plan;
      const limits = workspace.planLimits;
      
      return errorResponse(
        res,
        `You've reached the ${limitType.replace('Count', '')} limit for the ${plan} plan (max: ${limits[limitType]}). Please upgrade your plan.`,
        402 // Payment Required
      );
    }

    next();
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
