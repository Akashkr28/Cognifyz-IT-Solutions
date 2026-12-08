// The queue lives in Redis. The API adds jobs; one or more workers
// (worker.js, possibly on other machines) take them out and process them.

const { Queue, QueueEvents } = require('bullmq');
const { createConnection, QUEUE_NAME } = require('../config/redis');


const queue = new Queue(QUEUE_NAME, {
  connection: createConnection('queue'),
  defaultJobOptions: {
    attempts: 3, // retry failed jobs…
    backoff: { type: 'exponential', delay: 1000 }, // …after 1s, then 2s
    removeOnComplete: { age: 3600, count: 100 }, // keep Redis tidy
    removeOnFail: { age: 24 * 3600 },
  },
});

// QueueEvents streams progress / completed / failed events from Redis.
const queueEvents = new QueueEvents(QUEUE_NAME, { connection: createConnection('queue-events') });

module.exports = { queue, queueEvents, QUEUE_NAME };
