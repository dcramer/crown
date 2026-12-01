/**
 * The same games in headless Chromium (`/?sim=0`, then `simSpec(spec)` per game): the reference the Node
 * sim is checked against (`tools/balance.mjs --check`), and `--engine browser`. Same interface as pool.mjs.
 */
import { chromium } from 'playwright-core';
import { serveDist, browserPath, CHROME_ARGS } from '../smoke/serve.mjs';
import { acquire } from './slots.mjs';

export async function createBrowserPool({ jobs, url = null, dist, lock = true, label = '' }) {
  const served = url ? null : await serveDist(dist);
  const base = (url ?? served.url).replace(/\/$/, '');
  const browser = await chromium.launch({ executablePath: browserPath(), args: CHROME_ARGS });
  const idle = [];
  const waiting = [];
  let started = 0;
  const open = async () => {
    // one context per page: its own renderer process, so the pages really run in parallel
    const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
    const page = await ctx.newPage();
    page.error = null;
    page.on('pageerror', (e) => (page.error = e.message));
    // a loaded machine can take a while to serve and parse the bundle
    await page.goto(`${base}/?sim=0`, { timeout: 180_000 });
    await page.waitForFunction(() => typeof window.simSpec === 'function', null, { timeout: 180_000 });
    return page;
  };
  const get = async () => {
    if (idle.length) return idle.pop();
    if (started < jobs) {
      started++;
      return open();
    }
    return new Promise((r) => waiting.push(r));
  };
  const put = (p) => (waiting.length ? waiting.shift()(p) : idle.push(p));
  return {
    base,
    jobs,
    async run(spec) {
      let page = await get();
      const release = lock ? await acquire(label) : () => {};
      const t0 = Date.now();
      try {
        const r = await page.evaluate((s) => window.simSpec(s), spec);
        if (page.error) throw new Error(page.error);
        return { ...r, ms: Date.now() - t0 };
      } catch (e) {
        // the next game gets a fresh page
        await page.context().close().catch(() => {});
        started--;
        page = null;
        throw new Error(String(e.message ?? e).split('\n')[0]);
      } finally {
        release();
        if (page) put(page);
        else if (waiting.length) get().then(waiting.shift());
      }
    },
    async close() {
      await browser.close();
      served?.server.close();
    },
  };
}
