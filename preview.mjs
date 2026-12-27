import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import worker from './dist/server/index.js';

function option(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

const port = Number(option('--port', process.env.PORT || 3000));
const host = option('--host', '127.0.0.1');
createServer(async (incoming, outgoing) => {
  try {
    if (incoming.url === '/_local-layout-checks/') {
      outgoing.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' });
      outgoing.end(await readFile(new URL('./qa/responsive.html', import.meta.url)));
      return;
    }
    const options = { method: incoming.method, headers: incoming.headers };
    if (incoming.method !== 'GET' && incoming.method !== 'HEAD') {
      options.body = Readable.toWeb(incoming);
      options.duplex = 'half';
    }
    const origin = 'http://' + incoming.headers.host;
    const response = await worker.fetch(new Request(origin + incoming.url, options));
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error(error.message);
    outgoing.writeHead(500).end('Preview error');
  }
}).listen(port, host, () => console.log('Site preview ready on port ' + port));
