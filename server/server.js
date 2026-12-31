// Serves the page, and keeps the AI key on the server where nobody can see it.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { ReadingError, isConnected, notConnected, readPlan } from './read-plan.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = /^((index|workspace|studio|simulator|learn|compare|access|report|worksheet|posters|how-it-works|about|explore|classroom|help|settings|gallery|present)\.html|(site|home|pages|styles|editor|learn|workspace|motion|explore|twin|guide|lessons|gallery|present|inclusive|plan)\.css|sw\.js|(offline-files|test-report)\.json|models\/miniature\.bin\.gz|models\/((miniature|gallery)\/)?[\w-]+\.webp|(src|samples)\/[\w-]+\.(js|svg)|vendor\/tesseract\/[\w.-]+\.(js|gz))$/;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.gz': 'application/gzip', '.webp': 'image/webp',
};
const MOST_BODY_BYTES = 10_000_000;
const DEFAULT_DAILY_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

function sendJson(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MOST_BODY_BYTES) throw new ReadingError(413, 'That picture is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString()) ?? {};
  } catch {
    throw new ReadingError(400, 'That request couldn’t be understood.');
  }
}

// Every reading costs money, so stop after a set number each day.
function createDailyLimit(limit) {
  let used = 0;
  let resetsAt = Date.now() + DAY_MS;
  return () => {
    if (Date.now() > resetsAt) {
      used = 0;
      resetsAt = Date.now() + DAY_MS;
    }
    if (used >= limit) {
      throw new ReadingError(429, 'The AI has read its limit of pictures for today. You can still draw the map yourself.');
    }
    used += 1;
  };
}

// The browser asks each time, but a file that hasn't changed isn't sent again.
async function sendFile(request, response, path) {
  const file = normalize(path === '/' ? 'index.html' : path.slice(1));
  if (!PUBLIC.test(file)) return sendJson(response, 404, { error: 'Not found' });
  try {
    const { size, mtimeMs } = await stat(join(ROOT, file));
    const headers = { 'cache-control': 'no-cache', etag: `W/"${size.toString(36)}-${Math.round(mtimeMs).toString(36)}"` };
    if (request.headers['if-none-match'] === headers.etag) {
      response.writeHead(304, headers);
      return response.end();
    }
    const content = await readFile(join(ROOT, file));
    response.writeHead(200, { ...headers, 'content-type': TYPES[extname(file)], 'content-length': content.length });
    return response.end(content);
  } catch {
    return sendJson(response, 404, { error: 'Not found' });
  }
}

export function createApp({ client, dailyLimit = DEFAULT_DAILY_LIMIT }) {
  const useOneReading = createDailyLimit(dailyLimit);
  let connected = false; // once it works, no need to keep checking
  const checkConnection = async () => {
    connected ||= await isConnected(client);
    return connected;
  };

  return createServer(async (request, response) => {
    const [pathname] = request.url.split('?');
    if (request.method === 'GET' && pathname === '/api/status') {
      return sendJson(response, 200, { connected: await checkConnection() });
    }
    if (request.method === 'GET') return sendFile(request, response, pathname);
    if (request.method !== 'POST' || pathname !== '/api/read-plan') {
      return sendJson(response, 404, { error: 'Not found' });
    }
    try {
      // Asking for JSON stops other websites from quietly using this server.
      if (!request.headers['content-type']?.startsWith('application/json')) {
        throw new ReadingError(415, 'Send the picture as JSON.');
      }
      const image = await readBody(request);
      if (!await checkConnection()) throw notConnected();
      useOneReading();
      const { reading, usage } = await readPlan(client, image);
      console.log(`Read a plan: ${usage.input_tokens} tokens in, ${usage.output_tokens} out`);
      return sendJson(response, 200, { reading });
    } catch (error) {
      if (!(error instanceof ReadingError)) console.error(error);
      const known = error instanceof ReadingError;
      return sendJson(response, known ? error.status : 500,
        { error: known ? error.message : 'Something went wrong. Try again.' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4173;
  const host = process.env.HOST || '127.0.0.1';
  const dailyLimit = Number(process.env.DAILY_LIMIT) || DEFAULT_DAILY_LIMIT;
  createApp({ client: new Anthropic(), dailyLimit })
    .listen(port, host, () => console.log(`ClearPath is at http://localhost:${port}`));
}
