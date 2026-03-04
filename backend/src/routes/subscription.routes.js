const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscription.controller');
const { authenticate, requireWorkspace, checkPermission } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/plans', subscriptionController.getPlans);
router.get('/:workspaceId', requireWorkspace, subscriptionController.getSubscription);
router.post('/:workspaceId/upgrade', requireWorkspace, checkPermission('MANAGE_SUBSCRIPTION'), subscriptionController.upgradePlan);

module.exports = router;
