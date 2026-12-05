const { Readable } = require('stream');
const url = require('url');
const handleRequest = require('../server');

module.exports = (req, res) => {
  // Restore original /api/<route> path when invoked via Vercel rewrite (?__route=$1)
  const parsed = url.parse(req.url || '/', true);
  if (parsed.query && parsed.query.__route) {
    const route = Array.isArray(parsed.query.__route) ? parsed.query.__route[0] : parsed.query.__route;
    delete parsed.query.__route;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(parsed.query)) {
      if (Array.isArray(v)) v.forEach(item => qs.append(k, item));
      else if (v !== undefined) qs.set(k, v);
    }
    const queryStr = qs.toString();
    req.url = `/api/${String(route).replace(/^\/+/, '')}${queryStr ? '?' + queryStr : ''}`;
  }

  if (req.readableEnded && req.body !== undefined && req.method !== 'GET' && req.method !== 'HEAD') {
    const raw = typeof req.body === 'string'
      ? req.body
      : Buffer.isBuffer(req.body)
        ? req.body.toString('utf-8')
        : JSON.stringify(req.body);
    const stream = Readable.from([raw]);
    req.on = stream.on.bind(stream);
    req.once = stream.once.bind(stream);
    req.pipe = stream.pipe.bind(stream);
  }
  return handleRequest(req, res);
};
