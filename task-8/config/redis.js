const IORedis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// BullMQ requires maxRetriesPerRequest: null on the connections it uses.
function createConnection(name) {
  const conn = new IORedis(REDIS_URL, { maxRetriesPerRequest: null, connectionName: name });
  conn.on('error', (err) => console.error(`[redis:${name}] ${err.message}`));
  return conn;
}

// For caching we want the opposite: fail fast if Redis is down, so a
// request falls back to "no cache" instead of waiting.
function createCacheConnection() {
  const conn = new IORedis(REDIS_URL, { maxRetriesPerRequest: 1, enableOfflineQueue: false, connectionName: 'cache' });
  conn.on('error', (err) => console.error(`[redis:cache] ${err.message}`));
  return conn;
}

const QUEUE_NAME = 'background-jobs';

module.exports = { REDIS_URL, QUEUE_NAME, createConnection, createCacheConnection };
