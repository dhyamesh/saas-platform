const Workspace = require('../models/Workspace.model');
const { successResponse, errorResponse } = require('../utils/response.utils');
const { PLAN_LIMITS, PLANS } = require('../models/Workspace.model');

// @GET /api/subscriptions/:workspaceId
exports.getSubscription = async (req, res) => {
  try {
    const workspace = req.workspace;
    return successResponse(res, {
      plan: workspace.subscription.plan,
      status: workspace.subscription.status,
      limits: workspace.planLimits,
      usage: workspace.usage,
      currentPeriodEnd: workspace.subscription.currentPeriodEnd
    });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch subscription', 500);
  }
};

// @POST /api/subscriptions/:workspaceId/upgrade
// In production this would trigger Stripe. For now, simulate it.
exports.upgradePlan = async (req, res) => {
  try {
    const { plan } = req.body;

    if (!Object.values(PLANS).includes(plan)) {
      return errorResponse(res, 'Invalid plan.', 400);
    }

    await Workspace.findByIdAndUpdate(req.workspace._id, {
      'subscription.plan': plan,
      'subscription.status': 'active',
      'subscription.currentPeriodEnd': new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    });

    return successResponse(res, {
      plan,
      limits: PLAN_LIMITS[plan]
    }, `Successfully upgraded to ${plan} plan`);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @GET /api/subscriptions/plans
exports.getPlans = async (req, res) => {
  const plans = [
    {
      id: 'free',
      name: 'Free',
      price: 0,
      limits: PLAN_LIMITS.free,
      features: ['5 Projects', '5 Members', 'Basic Analytics', 'Email Support']
    },
    {
      id: 'pro',
      name: 'Pro',
      price: 12,
      limits: PLAN_LIMITS.pro,
      features: ['25 Projects', '25 Members', 'Advanced Analytics', 'Priority Support', 'Custom Roles']
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      price: 49,
      limits: PLAN_LIMITS.enterprise,
      features: ['Unlimited Projects', 'Unlimited Members', 'Full Analytics', 'Dedicated Support', 'SSO', 'Audit Logs']
    }
  ];

  return successResponse(res, { plans });
};
