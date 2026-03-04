const Redis = require('ioredis');
const logger = require('../utils/logger');

let redis = null;

const connectRedis = () => {
  try {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      retryStrategy: () => null, // Don't retry - app works without Redis
      lazyConnect: true,
    });

    redis.on('connect', () => logger.info('✅ Redis Connected'));
    redis.on('error', () => {
      logger.warn('⚠️  Redis not available - caching disabled');
      redis = null;
    });

    redis.connect().catch(() => {
      redis = null;
    });
  } catch (err) {
    logger.warn('⚠️  Redis not available - caching disabled');
    redis = null;
  }
};

const getRedis = () => redis;

// Cache helpers
const cacheGet = async (key) => {
  if (!redis) return null;
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch { return null; }
};

const cacheSet = async (key, value, ttlSeconds = 300) => {
  if (!redis) return;
  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(value));
  } catch { /* silent fail */ }
};

const cacheDel = async (key) => {
  if (!redis) return;
  try {
    await redis.del(key);
  } catch { /* silent fail */ }
};

connectRedis();

module.exports = { getRedis, cacheGet, cacheSet, cacheDel };
