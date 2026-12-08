// What each kind of job actually does. These run inside the worker, never in
// the request/response cycle, so slow work cannot block the API.

const fs = require('fs/promises');
const path = require('path');

const REPORTS_DIR = path.join(__dirname, '..', 'reports');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// CPU-heavy: count primes up to n with a sieve, reporting progress.
async function primes(job) {
  const { n } = job.data;
  const sieve = new Uint8Array(n + 1);
  let count = 0;
  let lastReported = 0;
  for (let i = 2; i <= n; i++) {
    if (!sieve[i]) {
      count++;
      for (let j = i * i; j <= n; j += i) sieve[j] = 1;
    }
    const pct = Math.floor((i / n) * 100);
    if (pct >= lastReported + 5) {
      lastReported = pct;
      await job.updateProgress(pct);
      await sleep(40); // slowed down a little so the progress bar is visible in a demo
    }
  }
  await job.updateProgress(100);
  return { n, primes: count };
}

// I/O-heavy: build a CSV report and write it to disk.
async function report(job) {
  const { rows } = job.data;
  const regions = ['North', 'South', 'East', 'West'];
  const products = ['Laptop', 'Phone', 'Tablet', 'Monitor', 'Keyboard'];
  const lines = ['id,date,region,product,units,unit_price,total'];
  let revenue = 0;

  for (let i = 1; i <= rows; i++) {
    const units = 1 + Math.floor(Math.random() * 20);
    const price = 50 + Math.floor(Math.random() * 950);
    const date = new Date(Date.now() - Math.random() * 365 * 864e5).toISOString().slice(0, 10);
    revenue += units * price;
    lines.push(`${i},${date},${regions[i % 4]},${products[i % 5]},${units},${price},${units * price}`);
    if (i % Math.ceil(rows / 20) === 0) {
      await job.updateProgress(Math.round((i / rows) * 100));
      await sleep(60);
    }
  }

  await fs.mkdir(REPORTS_DIR, { recursive: true });
  const file = `sales-${job.id}.csv`;
  await fs.writeFile(path.join(REPORTS_DIR, file), lines.join('\n'));
  await job.updateProgress(100);
  return { rows, revenue, download: `/reports/${file}` };
}

// Unreliable external call: fails on purpose on the first attempt
// to show automatic retries with exponential backoff.
async function email(job) {
  const { to } = job.data;
  await job.log(`Attempt ${job.attemptsMade + 1}: connecting to mail server…`);
  await job.updateProgress(30);
  await sleep(800);
  if (job.attemptsMade === 0) throw new Error('SMTP server timed out (simulated)');
  await job.updateProgress(100);
  return { to, delivered: true, attempts: job.attemptsMade + 1 };
}

module.exports = { primes, report, email, REPORTS_DIR };
