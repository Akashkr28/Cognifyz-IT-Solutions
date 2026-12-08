// Cache-aside middleware backed by Redis.
//
//   router.get('/slow', cache({ ttl: 30 }), handler)
//
// 1. Look up the key in Redis. HIT → send the stored JSON right away.
// 2. MISS → let the handler run, capture what it sends with res.json,
//    store it with a TTL, and send it.
// Responses carry X-Cache: HIT | MISS and X-Cache-TTL so you can watch it work.

const PREFIX = 'cache:';

function cache(redis, { ttl = Number(process.env.CACHE_TTL_SECONDS) || 30, key = (req) => req.originalUrl } = {}) {
  return async (req, res, next) => {
    if (req.method !== 'GET' || req.get('cache-control') === 'no-cache') {
      res.set('X-Cache', 'BYPASS');
      return next();
    }
    const cacheKey = PREFIX + key(req);

    try {
      const [hit, remaining] = await Promise.all([redis.get(cacheKey), redis.ttl(cacheKey)]);
      if (hit) {
        res.set({ 'X-Cache': 'HIT', 'X-Cache-TTL': String(remaining), 'Content-Type': 'application/json' });
        return res.send(hit);
      }
    } catch (err) {
      // Redis down? Serve uncached rather than failing the request.
      console.warn(`cache read failed: ${err.message}`);
      res.set('X-Cache', 'ERROR');
      return next();
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode < 400) {
        redis.set(cacheKey, JSON.stringify(body), 'EX', ttl).catch((err) => console.warn(`cache write failed: ${err.message}`));
      }
      res.set({ 'X-Cache': 'MISS', 'X-Cache-TTL': String(ttl) });
      return originalJson(body);
    };
    next();
  };
}

// Delete keys matching a pattern with SCAN (KEYS would block Redis on a big database).
async function invalidate(redis, pattern = '*') {
  let cursor = '0';
  let removed = 0;
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', PREFIX + pattern, 'COUNT', 100);
    cursor = next;
    if (keys.length) removed += await redis.del(...keys);
  } while (cursor !== '0');
  return removed;
}

module.exports = { cache, invalidate, PREFIX };
