const cron = require('node-cron');
const Workspace = require('../models/Workspace.model');
const logger = require('../utils/logger');

// Run every day at midnight
const startSubscriptionExpiryJob = () => {
  cron.schedule('0 0 * * *', async () => {
    try {
      logger.info('Running subscription expiry check...');

      const expired = await Workspace.updateMany(
        {
          'subscription.status': 'active',
          'subscription.plan': { $ne: 'free' },
          'subscription.currentPeriodEnd': { $lt: new Date() }
        },
        {
          $set: {
            'subscription.status': 'past_due',
            'subscription.plan': 'free'
          }
        }
      );

      logger.info(`Subscription expiry job: ${expired.modifiedCount} workspaces downgraded`);
    } catch (error) {
      logger.error(`Subscription expiry job failed: ${error.message}`);
    }
  });

  logger.info('✅ Subscription expiry cron job started');
};

module.exports = { startSubscriptionExpiryJob };
