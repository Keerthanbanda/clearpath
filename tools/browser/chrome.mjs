// Drives a real Chrome or Chromium for the browser tests, using only Node.
// It talks to the browser through the Chrome DevTools Protocol, like the developer tools do.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const START_LIMIT = 20_000; // milliseconds
const REPLY_LIMIT = 15_000;
const STOP_LIMIT = 5_000;
const LOOK_AGAIN = 40;
const PLACES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

// A Chromium that other test tools have already downloaded works too. The one made to run without
// a window comes first, because it needs less from the computer.
function findDownloaded() {
  const store = join(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(store)) return [];
  const inside = (name) => readdirSync(join(store, name)).filter((each) => each.startsWith('chrome-')).map((each) => join(store, name, each));
  const named = (pattern) => readdirSync(store).filter((name) => pattern.test(name)).flatMap(inside);
  return [
    ...named(/^chromium_headless_shell-\d+$/).map((folder) => join(folder, 'chrome-headless-shell')),
    ...named(/^chromium-\d+$/).flatMap((folder) => readdirSync(folder).filter((each) => each.endsWith('.app'))
      .map((app) => join(folder, app, 'Contents/MacOS', app.replace('.app', '')))),
  ];
}
export const findChrome = () => [process.env.CHROME, ...findDownloaded(), ...PLACES].find((path) => path && existsSync(path));

class Page {
  constructor(browser, sessionId) {
    Object.assign(this, { browser, sessionId, problems: [] });
  }

  send(method, params) { return this.browser.send(method, params, this.sessionId); }

  async run(code) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  // The page may be in the middle of changing, so an error only means "not yet".
  async until(code, limit = 8000) {
    const start = performance.now();
    while (performance.now() - start < limit) {
      const value = await this.run(`return ${code}`).catch(() => null);
      if (value) return value;
      await pause(LOOK_AGAIN);
    }
    throw new Error(`Waited ${limit / 1000} seconds for: ${code}`);
  }

  async open(path) {
    await this.send('Page.navigate', { url: new URL(path, this.browser.site).href });
    await this.until("document.readyState === 'complete'", 20_000);
  }

  async middleOf(selector) {
    return this.until(`(() => { const box = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return box?.width ? [box.x + box.width / 2, box.y + box.height / 2] : null; })()`);
  }

  // Something further down the page has to be scrolled to before it can be pressed.
  async bringIntoView(selector) {
    await this.middleOf(selector);
    await this.run(`const node = document.querySelector(${JSON.stringify(selector)}); const { top, bottom } = node.getBoundingClientRect();
      if (top < 0 || bottom > innerHeight) node.scrollIntoView({ block: 'center', behavior: 'instant' });`);
  }

  // A real click: the browser decides what is under the pointer, as it would for a person.
  async click(selector) {
    await this.bringIntoView(selector);
    const [x, y] = await this.middleOf(selector);
    const mouse = (type, more) => this.send('Input.dispatchMouseEvent', { type, x, y, ...more });
    await mouse('mouseMoved');
    await mouse('mousePressed', { button: 'left', clickCount: 1 });
    await mouse('mouseReleased', { button: 'left', clickCount: 1 });
  }

  async tap(selector) {
    await this.bringIntoView(selector);
    const [x, y] = await this.middleOf(selector);
    await this.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  async press(key, { shift = false } = {}) {
    const codes = { Enter: 13, Escape: 27, Tab: 9, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
    const event = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: codes[key] ?? key.toUpperCase().charCodeAt(0), modifiers: shift ? 8 : 0 };
    const text = key === 'Enter' ? '\r' : key.length === 1 ? key : undefined;
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, ...(text && { text }) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  }

  size(width, height, { mobile = width < 700 } = {}) {
    return Promise.all([
      this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }),
      this.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 }),
    ]);
  }

  picture() { return this.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }).then(({ data }) => Buffer.from(data, 'base64')); }

  async close() { await this.browser.send('Target.closeTarget', { targetId: this.targetId }); }
}

// Chrome says where to talk to it, then has to pick up. It can get stuck before either one.
const connect = (running) => new Promise((done, fail) => {
  let said = '';
  let socket = null;
  const late = setTimeout(() => end(fail, new Error(`Chrome didn't start within ${START_LIMIT / 1000} seconds`)), START_LIMIT);
  const end = (finish, value) => { clearTimeout(late); finish(value); if (finish === fail) socket?.close(); };
  running.stderr.on('data', (data) => {
    said += data;
    const address = said.match(/ws:\/\/\S+(?=\s)/)?.[0];
    if (!address || socket) return;
    socket = new WebSocket(address);
    socket.onopen = () => end(done, socket);
    socket.onerror = () => end(fail, new Error('Chrome started, but nothing could connect to it'));
  });
  running.once('error', (error) => end(fail, error));
  running.once('exit', () => end(fail, new Error('Chrome closed before it was ready')));
});

class Browser {
  static async open({ site, flags = [], width = 1440, height = 900, network = null, record = false } = {}) {
    const path = findChrome();
    if (!path) throw new Error('The browser tests need Chrome. Install it, or set CHROME to where it is.');
    const browser = new Browser();
    const profile = mkdtempSync(join(tmpdir(), 'clearpath-test-')); // always a brand-new visitor
    const running = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars',
      '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1', // nothing outside this computer
      `--window-size=${width},${height}`, ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    Object.assign(browser, { site, width, height, network, record, requests: [], profile, running, waiting: new Map(), sessions: new Map(), next: 0 });
    browser.socket = await connect(running).catch(async (error) => {
      await browser.stop('SIGKILL'); // or it would keep the tests waiting forever
      throw error;
    });
    browser.socket.onmessage = ({ data }) => browser.hear(JSON.parse(data));
    browser.name = (await browser.send('Browser.getVersion')).product;
    return browser;
  }

  send(method, params = {}, sessionId = undefined) {
    this.next += 1;
    const id = this.next;
    this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((done, fail) => {
      const late = setTimeout(() => fail(new Error(`Chrome didn't answer ${method}`)), REPLY_LIMIT);
      this.waiting.set(id, { done: (value) => { clearTimeout(late); done(value); }, fail: (error) => { clearTimeout(late); fail(error); }, method });
    });
  }

  hear({ id, result, error, method, params, sessionId }) {
    if (id) {
      const { done, fail, method: asked } = this.waiting.get(id) ?? {};
      this.waiting.delete(id);
      if (error) fail?.(new Error(`${asked}: ${error.message}`));
      else done?.(result);
      return;
    }
    if (method === 'Target.attachedToTarget') this.meet(params);
    if (method === 'Network.requestWillBeSent') this.requests.push({ url: params.request.url, method: params.request.method, sends: Boolean(params.request.hasPostData) });
    const page = this.sessions.get(sessionId);
    if (method === 'Runtime.exceptionThrown') page?.problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === 'Log.entryAdded' && params.entry.level === 'error' && !params.entry.url?.includes('//fonts.')) page?.problems.push(`${params.entry.text} ${params.entry.url ?? ''}`);
  }

  // The service worker makes its own requests, so a slow connection has to be set there too.
  async meet({ sessionId, targetInfo }) {
    if (targetInfo.type !== 'service_worker') return;
    if (this.record) await this.send('Network.enable', {}, sessionId).catch(() => {}); // it may already be gone
    if (this.network) await this.slowDown(sessionId).catch(() => {});
  }

  async slowDown(sessionId) {
    const { megabits, delay } = this.network;
    await this.send('Network.enable', {}, sessionId);
    await this.send('Network.emulateNetworkConditions', { offline: false, latency: delay, downloadThroughput: megabits * 125_000, uploadThroughput: megabits * 125_000 }, sessionId);
  }

  async page({ width = this.width, height = this.height, before = '' } = {}) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', newWindow: true }); // a tab in the background gets no clicks
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    const page = Object.assign(new Page(this, sessionId), { targetId });
    this.sessions.set(sessionId, page);
    await Promise.all(['Page', 'Runtime', 'Log'].map((name) => page.send(`${name}.enable`)));
    await page.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    if (this.record) await page.send('Network.enable');
    if (this.network) await this.slowDown(sessionId);
    if (before) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: before });
    await page.size(width, height);
    return page;
  }

  async close() {
    this.socket.close();
    await this.stop();
  }

  async stop(signal = 'SIGTERM') {
    const { running } = this;
    const isOver = () => running.pid === undefined || running.exitCode !== null || running.signalCode !== null;
    if (!isOver()) {
      const ended = new Promise((done) => { running.once('exit', done); });
      running.kill(signal);
      const late = setTimeout(() => running.kill('SIGKILL'), STOP_LIMIT);
      await ended;
      clearTimeout(late);
    }
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 5 }); // the profile made above
  }
}
export const openBrowser = (options) => Browser.open(options);
