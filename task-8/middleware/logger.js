// Request logger: one structured JSON line per request to logs/access.log,
// and a short coloured line to the console. Written by hand (instead of morgan)
// to show how logging middleware works: listen for the response 'finish' event.

const fs = require('fs');
const path = require('path');

const file = fs.createWriteStream(path.join(__dirname, '..', 'logs', 'access.log'), { flags: 'a' });
const colour = (status) => (status >= 500 ? 31 : status >= 400 ? 33 : status >= 300 ? 36 : 32);

module.exports = function logger(req, res, next) {
  const done = () => {
    res.removeListener('finish', done);
    res.removeListener('close', done);
    const ms = Number(process.hrtime.bigint() - req.startedAt) / 1e6;
    const entry = {
      time: new Date().toISOString(),
      id: req.id,
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      ms: Number(ms.toFixed(1)),
      cache: res.get('X-Cache'),
      bytes: Number(res.get('content-length')) || undefined,
      ip: req.ip,
      ua: req.get('user-agent'),
      aborted: !res.writableFinished || undefined,
    };
    file.write(`${JSON.stringify(entry)}\n`);
    if (!req.originalUrl.startsWith('/api/jobs/events')) {
      console.log(`\x1b[${colour(entry.status)}m${entry.status}\x1b[0m ${entry.method} ${entry.url} ${entry.ms}ms${entry.cache ? ` [${entry.cache}]` : ''}`);
    }
  };
  res.on('finish', done);
  res.on('close', done);
  next();
};
