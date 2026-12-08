// Gives every request an id and measures how long it takes.
// The id is reused from an incoming X-Request-Id (e.g. set by a load balancer)
// so one request can be traced across services.

const crypto = require('crypto');

module.exports = function requestContext(req, res, next) {
  const incoming = req.get('x-request-id');
  req.id = incoming && /^[\w-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  req.startedAt = process.hrtime.bigint();
  res.set('X-Request-Id', req.id);

  // X-Response-Time must be set before headers go out, so hook writeHead.
  const writeHead = res.writeHead;
  res.writeHead = function patchedWriteHead(...args) {
    const ms = Number(process.hrtime.bigint() - req.startedAt) / 1e6;
    if (!res.headersSent) res.setHeader('X-Response-Time', `${ms.toFixed(1)}ms`);
    return writeHead.apply(this, args);
  };
  next();
};
