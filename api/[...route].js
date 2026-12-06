const { Readable } = require('stream');
const handleRequest = require('../server');

module.exports = (req, res) => {
  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const query = Object.fromEntries(parsedUrl.searchParams.entries());

  // If Vercel passed the catch-all segment via query (?...route=a/b or ?route=a/b)
  // or rewrote req.url to /api/[...route], reconstruct the /api/<path> URL.
  const catchAll = query['...route'] || query.route || (req.query && (req.query['...route'] || req.query.route));
  if (catchAll && (!parsedUrl.pathname || parsedUrl.pathname === '/' || parsedUrl.pathname.includes('[...route]'))) {
    const seg = Array.isArray(catchAll) ? catchAll.join('/') : String(catchAll);
    const qs = new URLSearchParams();
    for (const [k, v] of parsedUrl.searchParams.entries()) {
      if (k === '...route' || k === 'route') continue;
      qs.append(k, v);
    }
    const queryStr = qs.toString();
    req.url = `/api/${seg.replace(/^\/+/, '')}${queryStr ? '?' + queryStr : ''}`;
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
