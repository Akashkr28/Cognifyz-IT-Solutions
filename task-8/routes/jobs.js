// POST /api/jobs           queue a job → 202 Accepted + where to check on it
// GET  /api/jobs           recent jobs
// GET  /api/jobs/:id       one job's state, progress, result
// GET  /api/jobs/events    live updates (Server-Sent Events)

const express = require('express');
const { queue, queueEvents } = require('../queues/jobQueue');
const validate = require('../middleware/validate');

const router = express.Router();

const TYPES = {
  primes: { data: (b) => ({ n: b.n }), check: (b) => (Number.isInteger(b.n) && b.n >= 1000 && b.n <= 50_000_000) || 'n must be an integer from 1,000 to 50,000,000' },
  report: { data: (b) => ({ rows: b.rows }), check: (b) => (Number.isInteger(b.rows) && b.rows >= 10 && b.rows <= 200_000) || 'rows must be an integer from 10 to 200,000' },
  email: { data: (b) => ({ to: b.to }), check: (b) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(b.to || '') || 'to must be an email address' },
};

async function toJSON(job) {
  return {
    id: job.id,
    type: job.name,
    data: job.data,
    state: await job.getState(),
    progress: job.progress,
    attempts: job.attemptsMade,
    result: job.returnvalue ?? null,
    error: job.failedReason || null,
    createdAt: job.timestamp,
    finishedAt: job.finishedOn || null,
  };
}

router.post(
  '/',
  validate({ type: (v) => Object.hasOwn(TYPES, v) || `type must be one of: ${Object.keys(TYPES).join(', ')}` }),
  (req, res, next) => {
    const result = TYPES[req.body.type].check(req.body);
    if (result !== true) return res.status(422).json({ error: 'Validation failed', errors: { [req.body.type]: result }, requestId: req.id });
    next();
  },
  async (req, res, next) => {
    try {
      const { type } = req.body;
      const job = await queue.add(type, TYPES[type].data(req.body));
      // 202: accepted for processing, not done yet. The client polls or listens for events.
      res.status(202).location(`/api/jobs/${job.id}`).json({ id: job.id, type, state: 'waiting', statusUrl: `/api/jobs/${job.id}` });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', async (req, res, next) => {
  try {
    const jobs = await queue.getJobs(['active', 'waiting', 'delayed', 'completed', 'failed'], 0, 19);
    const counts = await queue.getJobCounts('active', 'waiting', 'delayed', 'completed', 'failed');
    const data = await Promise.all(jobs.sort((a, b) => b.timestamp - a.timestamp).map(toJSON));
    res.json({ counts, data });
  } catch (err) {
    next(err);
  }
});

// Server-Sent Events: one long-lived HTTP response the server keeps writing to.
router.get('/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();

  const send = (event) => (payload) => res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  const handlers = {
    active: send('active'),
    progress: send('progress'),
    completed: send('completed'),
    failed: send('failed'),
    waiting: send('waiting'),
  };
  Object.entries(handlers).forEach(([e, fn]) => queueEvents.on(e, fn));
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);

  req.on('close', () => {
    clearInterval(ping);
    Object.entries(handlers).forEach(([e, fn]) => queueEvents.off(e, fn));
  });
});

router.get('/:id', async (req, res, next) => {
  try {
    const job = await queue.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found', requestId: req.id });
    res.json(await toJSON(job));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
