// Prints every "largest paint" the browser records on the built title page, as Lighthouse's phone sees it
// (412x823, real web fonts from Google), so a slow speed score names the element that paints late.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json', '.pdf': 'application/pdf' };
const server = createServer((req, res) => {
  let p = join('dist', decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(4321);
const browser = await chromium.launch();
for (let run = 1; run <= 3; run++) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    window.__lcp = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { const el = e.element; window.__lcp.push({ t: Math.round(e.startTime), size: e.size, el: el ? `${el.tagName.toLowerCase()}#${el.id}.${String(el.className).replace(/ /g, '.')}` : '(gone)', text: el ? (el.textContent || '').trim().slice(0, 40) : '', url: (e.url || '').split('/').pop() }); } }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto('http://localhost:4321/index.html?intro');
  await page.waitForTimeout(9000);
  for (const e of await page.evaluate(() => window.__lcp)) console.log(`run ${run}: ${e.t} ms, size ${e.size}, ${e.el} "${e.text}" ${e.url}`);
  await ctx.close();
}
await browser.close();
server.close();
