const { Readable } = require('stream');
const handleRequest = require('../server');

module.exports = (req, res) => {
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
