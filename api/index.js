import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';

export default async function handler(req, res) {
  const protocol = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const origin = `${protocol}://${host}`;

  const options = {
    method: req.method,
    headers: req.headers
  };

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    options.body = Readable.toWeb(req);
    options.duplex = 'half';
  }

  const response = await worker.fetch(new Request(origin + req.url, options), process.env);

  res.statusCode = response.status;
  for (const [key, value] of response.headers) {
    res.appendHeader(key, value);
  }

  if (response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } else {
    res.end();
  }
}
