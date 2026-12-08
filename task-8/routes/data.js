// Endpoints that are slow on purpose, made fast by the Redis cache.
// Call one twice: the first response says X-Cache: MISS and takes ~1.5s,
// the second says HIT and takes a few milliseconds.

const express = require('express');
const { cache, invalidate } = require('../middleware/cache');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = function dataRoutes(redis) {
  const router = express.Router();

  // Simulates an expensive database aggregation.
  router.get('/stats', cache(redis, { ttl: 30 }), async (req, res) => {
    await sleep(1500);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    res.json({
      generatedAt: new Date().toISOString(),
      note: 'Took ~1.5s to compute. Cached for 30s.',
      revenueByMonth: months.map((m) => ({ month: m, revenue: 20000 + Math.round(Math.random() * 30000) })),
    });
  });

  // Caches a real external API (Open-Meteo): saves time AND the third party's quota.
  router.get('/weather/:city', cache(redis, { ttl: 600 }), async (req, res, next) => {
    try {
      const city = req.params.city.slice(0, 80);
      const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      const place = geo.results?.[0];
      if (!place) return res.status(404).json({ error: `No city called "${city}"`, requestId: req.id });
      const wx = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      res.json({ city: place.name, country: place.country, temperature: wx.current.temperature_2m, wind: wx.current.wind_speed_10m, fetchedAt: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/cache', async (req, res, next) => {
    try {
      res.json({ removed: await invalidate(redis) });
    } catch (err) {
      next(err);
    }
  });

  return router;
};
