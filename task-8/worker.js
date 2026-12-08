// The worker process. Run it on its own (`npm run worker`), as many copies as
// you like, or let server.js start one in-process (RUN_WORKER=true).

require('dotenv').config();
const { Worker } = require('bullmq');
const { createConnection, QUEUE_NAME } = require('./config/redis');
const processors = require('./jobs/processors');

function startWorker() {
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      const run = processors[job.name];
      if (!run) throw new Error(`No processor for job type "${job.name}"`);
      return run(job);
    },
    { connection: createConnection('worker'), concurrency: Number(process.env.WORKER_CONCURRENCY) || 2 }
  );

  worker.on('active', (job) => console.log(`⚙  job ${job.id} (${job.name}) started`));
  worker.on('completed', (job) => console.log(`✅ job ${job.id} (${job.name}) done`));
  worker.on('failed', (job, err) => console.log(`❌ job ${job?.id} (${job?.name}) attempt ${job?.attemptsMade} failed: ${err.message}`));
  worker.on('error', (err) => console.error(`worker error: ${err.message}`));

  return worker;
}

module.exports = { startWorker };

// Started directly: run until Ctrl+C, then finish the current jobs before exiting.
if (require.main === module) {
  const worker = startWorker();
  console.log(`Worker listening on queue "${QUEUE_NAME}"`);
  const shutdown = async () => {
    console.log('Closing worker…');
    await worker.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
