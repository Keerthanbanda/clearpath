import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { get } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { createApp } from '../server/server.js';

const answer = JSON.parse(readFileSync(new URL('./fixtures/sample-answer.json', import.meta.url)));
const picture = { data: '/9j/4AAQSkZJRg==', width: 1400, height: 1000 };

// A stand-in for the real AI, so tests are free and need no key.
function fakeClient(reply) {
  const requests = [];
  const client = new Anthropic({
    apiKey: 'test',
    maxRetries: 0,
    fetch: async (url, options) => {
      if (options.method.toUpperCase() === 'GET') {
        return new Response(JSON.stringify({ id: 'test', type: 'model' }), {
          status: reply.noKey ? 401 : 200, headers: { 'content-type': 'application/json' },
        });
      }
      requests.push({ url: String(url), body: JSON.parse(options.body) });
      const { status = 200, ...message } = reply;
      return new Response(JSON.stringify(status === 200 ? {
        id: 'msg_test', type: 'message', role: 'assistant', model: 'test',
        stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, ...message,
      } : { type: 'error', error: { type: 'x', message: message.message ?? 'x' } }),
      { status, headers: { 'content-type': 'application/json' } });
    },
  });
  return { client, requests };
}
const says = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

async function withApp(options, use) {
  const app = createApp(options);
  await new Promise((ready) => { app.listen(0, '127.0.0.1', ready); });
  const base = `http://127.0.0.1:${app.address().port}`;
  const post = (body, headers = { 'content-type': 'application/json' }) =>
    fetch(`${base}/api/read-plan`, { method: 'POST', headers, body: JSON.stringify(body) });
  try {
    await use({ base, post });
  } finally {
    app.closeAllConnections();
    app.close();
  }
}

test('sends the picture to the AI and returns its reading', async () => {
  const { client, requests } = fakeClient(says(answer));
  await withApp({ client }, async ({ post }) => {
    const response = await post(picture);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).reading, answer);
    const [image, text] = requests[0].body.messages[0].content;
    assert.equal(image.source.data, picture.data);
    assert.match(text.text, /1400 x 1000/);
    assert.equal(requests[0].body.output_config.format.type, 'json_schema');
  });
});

test('explains problems in plain words', async () => {
  const cases = [
    [{ status: 401 }, 503], [{ status: 429 }, 429], [{ status: 500 }, 502],
    [{ ...says(answer), stop_reason: 'max_tokens' }, 502],
    [{ content: [], stop_reason: 'refusal' }, 502],
    [says({ ...answer, is_floor_plan: false, spaces: [] }), 422],
  ];
  for (const [reply, status] of cases) {
    await withApp({ client: fakeClient(reply).client }, async ({ post }) => {
      const response = await post(picture);
      assert.equal(response.status, status);
      assert.ok((await response.json()).error.length > 10);
    });
  }
});

test('says so when the AI is not connected', async () => {
  await withApp({ client: fakeClient({ noKey: true }).client }, async ({ base, post }) => {
    assert.deepEqual(await (await fetch(`${base}/api/status`)).json(), { connected: false });
    const response = await post(picture);
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /isn’t connected/);
  });
});

test('says so when the AI account has no credits', async () => {
  const reply = { status: 400, message: 'Your credit balance is too low to access the API.' };
  await withApp({ client: fakeClient(reply).client }, async ({ post }) => {
    const response = await post(picture);
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /out of credits/);
  });
});

test('bad pictures never reach the AI', async () => {
  const { client, requests } = fakeClient(says(answer));
  await withApp({ client }, async ({ post }) => {
    for (const bad of [{}, null, { ...picture, data: 'hello' }, { ...picture, width: 9000 }]) {
      assert.equal((await post(bad)).status, 400);
    }
    assert.equal((await post(picture, { 'content-type': 'text/plain' })).status, 415);
    assert.equal(requests.length, 0);
  });
});

test('stops at the daily limit', async () => {
  await withApp({ client: fakeClient(says(answer)).client, dailyLimit: 1 }, async ({ post }) => {
    assert.equal((await post(picture)).status, 200);
    assert.equal((await post(picture)).status, 429);
  });
});

test('a malformed address does not stop the server', async () => {
  await withApp({ client: {} }, async ({ base }) => {
    const { port } = new URL(base);
    const status = await new Promise((resolve, reject) => {
      get({ port, host: '127.0.0.1', path: '//' }, (r) => { r.resume(); resolve(r.statusCode); })
        .on('error', reject);
    });
    assert.equal(status, 404);
    assert.equal((await fetch(base)).status, 200);
  });
});

test('only serves the page, never private files', async () => {
  await withApp({ client: {} }, async ({ base }) => {
    for (const path of ['/', '/styles.css', '/editor.css', '/simulator.html', '/report.html', '/posters.html', '/how-it-works.html', '/workspace.html', '/studio.html', '/learn.html', '/compare.html', '/access.html', '/worksheet.html', '/about.html', '/explore.html', '/classroom.html', '/help.html', '/settings.html', '/motion.css', '/explore.css', '/twin.css', '/models/miniature.bin.gz', '/models/miniature/poster.webp', '/site.css', '/home.css', '/pages.css', '/learn.css', '/workspace.css', '/src/main.js', '/samples/floor-plan.svg', '/vendor/tesseract/worker.min.js']) {
      assert.equal((await fetch(base + path)).status, 200, path);
    }
    for (const path of ['/.env', '/package.json', '/server/server.js', '/models/miniature/../../.env', '/models/miniature/%2e%2e/%2e%2e/package.json', '/tools/miniature/pictures.js', '/src/%2e%2e/.env', '/src/..%2f.env', '/.git/config']) {
      assert.equal((await fetch(base + path)).status, 404, path);
    }
  });
});
