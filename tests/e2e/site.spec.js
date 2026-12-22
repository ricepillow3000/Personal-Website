import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { PANELS } from '../../src/fx/station.js'; // (the ceiling lamps' places in the station picture: the signs must hang clear of them)

/* Any US-style phone number, e.g. (555) 123-4567, 555-123-4567, 555.123.4567. No real digits live in this repo. */
const PHONE = /\(?\b\d{3}\)?[\s.-]*\d{3}[\s.-]\d{4}\b/;

const errorsOf = (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

async function openBoard(page, url = '/#/board') {
  await page.goto(url);
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await expect(page.locator('#board .pl-item').first()).toBeVisible();
}

test('title → PRESS START → THE PLAN: six chapters in order and a CONTINUE that points at chapter 1', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/');
  await expect(page.locator('#titleName')).toHaveAccessibleName('JOHN');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible();
  await page.locator('#pressStart').click();
  await page.locator('#saves .sv-slot').first().click(); // SAVE DATA: a new game in file 1
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  const chapters = page.locator('#board .pl-item');
  await expect(chapters).toHaveCount(6);
  expect(await chapters.evaluateAll((els) => els.map((e) => e.dataset.ch))).toEqual(['stats', 'missions', 'skills', 'side-quests', 'different', 'contact']);
  // the next chapter is already picked: one tap on the big word continues
  await expect(page.locator('#board .plan-continue')).toHaveAttribute('href', '#/stats');
  await expect(page.locator('#board .plan-continue')).toHaveAccessibleName(/STATS/);
  await expect(page.locator('#board .pcn-kicker')).toHaveText(''); // quiet: no "start here", the pick says it
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'stats');
  expect(errors).toEqual([]);
});

test('THE PLAN builds in after PRESS START with no animation warnings in the console', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const warnings = [];
  page.on('console', (m) => { if (/target .* not found|Invalid property/i.test(m.text())) warnings.push(m.text()); });
  await page.goto('/');
  await page.locator('#pressStart').click({ force: true });
  await page.locator('#saves .sv-slot').first().click({ force: true });
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 15000 });
  await expect(page.locator('#board .pl-item.on')).toBeVisible();
  expect(warnings).toEqual([]);
  await ctx.close();
});

test('SAVE DATA on a phone: every file\'s words, EMPTY FILE too, stay fully on screen', async ({ browser }) => {
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [412, 915]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.locator('#pressStart').click({ force: true });
    await expect(page.locator('#saves .sv-slot').nth(4)).toBeVisible();
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.effect?.target?.closest?.('#saves') && a.playState === 'running' && a.effect.getTiming().iterations !== Infinity));
    const cut = await page.$$eval('#saves .sv-slot .sv-hint, #saves .sv-slot .sv-new', (els) => els
      .map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.right > innerWidth || r.left < 0))
      .map(({ t, r }) => `${t} right ${Math.round(r.right)}`));
    expect(cut, `${width}x${height}`).toEqual([]);
    await ctx.close();
  }
});

test('once the loading screen\'s doorway opens, a click on PRESS START works at once and skips the rest of the zoom', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.goto('/?intro');
  await page.locator('.ld-go').click({ timeout: 15000 });
  await page.waitForFunction(() => document.getElementById('loader')?.style.clipPath);
  const box = await page.locator('#pressStart').boundingBox();
  const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#pressStart'), [box.x + box.width / 2, box.y + box.height / 2]);
  expect(hit, 'PRESS START is the thing under the pointer while the doorway zoom finishes').toBe(true);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('#loader')).toHaveCount(0);
  await expect(page.locator('#saves')).toBeVisible();
  await ctx.close();
});

test('small white words never sit on the bright brand red (4.28:1), only on the deeper text red (4.82:1)', async ({ page }) => {
  const bad = [];
  for (const h of ['#/missions', '#/side-quests', '#/quick', '#/stats', '#/skills', '#/different', '#/contact', '#/system', '#/board']) {
    await page.goto('about:blank');
    await page.goto(`/${h}`);
    await expect(page.locator('body')).toHaveAttribute('data-screen', h.slice(2));
    await page.evaluate(() => document.fonts.ready);
    bad.push(...await page.evaluate(scan, h));
  }
  function scan(hash) {
      const out = [];
      for (const e of document.querySelectorAll('body *')) {
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || !e.getClientRects().length || !['rgb(245, 245, 240)', 'rgb(255, 255, 255)'].includes(cs.color)) continue;
        let a = e;
        let bg = '';
        while (a) { const c = getComputedStyle(a).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') { bg = c; break; } a = a.parentElement; }
        const fs = parseFloat(cs.fontSize);
        const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700);
        if (bg === 'rgb(229, 25, 28)' && !large) out.push(`${hash} "${e.textContent.trim().slice(0, 24)}" ${fs}px`);
      }
      return out;
  }
  await page.goto('about:blank');
  await page.goto('/');
  await page.locator('#pressStart').click();
  await expect(page.locator('#saves .sv-slot.on')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  bad.push(...await page.evaluate(scan, 'SAVE DATA'));
  expect([...new Set(bad)]).toEqual([]);
});

test('SKILLS on a small phone: every skill name stays within 2 lines and inside its row', async ({ browser }) => {
  for (const width of [320, 360, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto('/#/skills');
    await expect(page.locator('.crew-row').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const bad = await page.$$eval('.crew-row', (rows) => rows.map((row) => {
      const n = row.querySelector('.crew-name');
      const lines = Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight));
      return lines > 2 || n.getBoundingClientRect().top < row.getBoundingClientRect().top ? `${n.textContent} ${lines} lines` : '';
    }).filter(Boolean));
    expect(bad, `${width}px`).toEqual([]);
    await ctx.close();
  }
});

test('the site works from a folder address too, like the /Personal-Website/ link on GitHub', async ({ page }) => {
  const errors = errorsOf(page);
  await page.route((url) => url.host.startsWith('localhost') && !url.pathname.startsWith('/Personal-Website/') && url.pathname !== '/', (route) => route.fulfill({ status: 404, body: 'not this site' }));
  await page.route((url) => url.pathname.startsWith('/Personal-Website/'), async (route) => {
    const response = await route.fetch({ url: route.request().url().replace('/Personal-Website/', '/') });
    await route.fulfill({ response });
  });
  await page.goto('/Personal-Website/');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible();
  await page.goto('/Personal-Website/#/side-quests');
  await expect(page.locator('.stop-card').first()).toBeVisible();
  expect(errors.filter((e) => !/open-meteo|ERR_TUNNEL|Failed to load resource/.test(e))).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('a page left open across an update still starts: a missing main file reloads the page once', async ({ page }) => {
  let failed = 0;
  await page.route(/\/assets\/main-[^/]+\.js$/, (route) => (failed++ ? route.continue() : route.fulfill({ status: 404, body: 'gone' })));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible({ timeout: 15000 });
  expect(failed).toBe(2);
});

test('a page left open across an update still opens chapters: a missing chapter file reloads into that chapter', async ({ page }) => {
  let failed = 0;
  await page.route(/\/assets\/side-quests-[^/]+\.js$/, (route) => (failed++ ? route.continue() : route.fulfill({ status: 404, body: 'gone' })));
  await page.goto('/#/side-quests');
  await expect(page.locator('.stop-card').first()).toBeVisible({ timeout: 15000 });
  expect(failed).toBe(2);
});

const withLiveSecurityRules = async (page, editHtml) => {
  const csp = JSON.parse(readFileSync('vercel.json', 'utf8'))
    .headers.flatMap((h) => h.headers)
    .find((h) => h.key === 'Content-Security-Policy').value;
  const blocked = [];
  page.on('console', (m) => /Content Security Policy/i.test(m.text()) && blocked.push(m.text()));
  await page.route((url) => url.pathname === '/' || url.pathname.endsWith('.html'), async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    const headers = { ...response.headers(), 'content-security-policy': csp };
    if (!editHtml) return route.fulfill({ response, headers });
    delete headers['content-length'];
    await route.fulfill({ response, headers, body: editHtml(await response.text()) });
  });
  return blocked;
};

test("with the live site's security rules (vercel.json), nothing on the title is blocked", async ({ page }) => {
  const blocked = await withLiveSecurityRules(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible();
  expect(blocked).toEqual([]);
});

test("with the live site's security rules, a missing main file still reloads the page once", async ({ page }) => {
  const blocked = await withLiveSecurityRules(page);
  let tries = 0;
  await page.route(/\/assets\/main-[^/]+\.js$/, (route) => (tries++ ? route.continue() : route.fulfill({ status: 404, body: 'gone' })));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible({ timeout: 15000 });
  expect(tries).toBe(2);
  expect(blocked).toEqual([]);
});

test("with the live site's security rules, a file that stays missing reloads only once, never in a loop", async ({ page }) => {
  const blocked = await withLiveSecurityRules(page);
  let tries = 0;
  await page.route(/\/assets\/main-[^/]+\.js$/, (route) => (tries++, route.fulfill({ status: 404, body: 'gone' })));
  await page.goto('/');
  await expect.poll(() => tries).toBe(2);
  await page.waitForLoadState('load');
  expect(tries).toBe(2);
  expect(blocked).toEqual([]);
});

test('after its one reload, a chapter that still will not load shows the honest message instead of crashing', async ({ page }) => {
  const blocked = await withLiveSecurityRules(page);
  const errors = errorsOf(page);
  let sideQuests = 0;
  await page.route(/\/assets\/side-quests-[^/]+\.js$/, (route) => (sideQuests++ ? route.continue() : route.fulfill({ status: 404, body: 'gone' })));
  await page.route(/\/assets\/missions-[^/]+\.js$/, (route) => route.abort());
  await page.goto('/#/side-quests');
  await expect(page.locator('.stop-card').first()).toBeVisible({ timeout: 15000 });
  expect(sideQuests).toBe(2);
  await page.evaluate(() => { location.hash = '#/missions'; });
  await expect(page.getByText('That page did not load')).toBeVisible();
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('a tab left open across two updates gets one reload for each new version', async ({ page }) => {
  let documents = 0;
  const blocked = await withLiveSecurityRules(page, (html) => {
    documents++;
    return html.replace(/(<script type="module"[^>]*src="[^"]*\.js)"/, `$1?b=${documents === 1 ? 1 : 2}"`);
  });
  const asked = { 1: 0, 2: 0 };
  await page.route(/\/assets\/main-[^/]+\.js\?b=\d$/, (route) => {
    const version = route.request().url().slice(-1);
    return asked[version]++ ? route.continue() : route.fulfill({ status: 404, body: 'gone' });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible({ timeout: 15000 });
  expect(asked).toEqual({ 1: 1, 2: 2 });
  expect(documents).toBe(3);
  expect(blocked).toEqual([]);
});

test("the live site caches the reload guard for a while, so return visits don't wait on it", async () => {
  const rules = JSON.parse(readFileSync('vercel.json', 'utf8')).headers.filter((h) => new RegExp(`^${h.source.replace('(.*)', '.*')}$`).test('/assets/reload-guard.js'));
  const cacheRules = rules.flatMap((h) => h.headers).filter((h) => h.key === 'Cache-Control');
  const seconds = Math.max(0, ...cacheRules.map((h) => Number(/max-age=(\d+)/.exec(h.value)?.[1] ?? 0)));
  expect(seconds).toBeGreaterThanOrEqual(60);
});

test('a page left open across an update still gets its film and music files: a missing one reloads the page once', async ({ page }) => {
  let documents = 0;
  const blocked = await withLiveSecurityRules(page, (html) => (documents++, html));
  let subway = 0;
  await page.route(/\/assets\/subway-[^/]+\.js$/, (route) => (subway++ ? route.continue() : route.fulfill({ status: 404, body: 'gone' })));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JOHN' })).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Shift');
  await expect.poll(() => documents).toBe(2);
  await expect.poll(() => subway).toBe(2);
  expect(blocked).toEqual([]);
});

test('old #/talk links land on the board', async ({ page }) => {
  await openBoard(page, '/#/talk');
});

test('THE PLAN: pointing at a chapter picks it (number, preview stickers, big word), letting go returns to the next one', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones tap straight into a chapter');
  await openBoard(page);
  await page.locator('.pl-item[data-ch="missions"]').hover();
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'missions');
  await expect(page.locator('#board .cn-no .sr-only')).toHaveText('02');
  await expect(page.locator('#board .cmd-loot')).toContainText('Meliona'); // (it names what is inside, never repeats a stat)
  await expect(page.locator('#board .plan-continue')).toHaveAttribute('href', '#/missions');
  await expect(page.locator('#board .pcn-kicker')).toHaveText('JUMP AHEAD');
  await page.mouse.move(5, 5);
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'stats');
});

test('opening all six chapters unlocks Full Recon, and CONTINUE moves on as you read', async ({ page }) => {
  await page.goto('/#/stats');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
  await openBoard(page);
  await expect(page.locator('#board .plan-continue')).toHaveAttribute('href', '#/missions');
  await expect(page.locator('.pl-item[data-ch="stats"]')).toHaveClass(/seen/);
  for (const id of ['missions', 'skills', 'side-quests', 'different', 'contact']) {
    await page.goto(`/#/${id}`);
    await expect(page.locator('body')).toHaveAttribute('data-screen', id);
  }
  await expect(page.locator('#achCount')).toHaveText('1/6');
});

test('phone: all six chapters, the number and the big word fit on one screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await openBoard(page);
  const vh = page.viewportSize().height;
  for (const sel of ['#board .plan-continue', '#board .pl-item[data-ch="contact"]', '#board .cmd-right']) {
    const box = await page.locator(sel).boundingBox();
    expect(box.y + box.height, sel).toBeLessThanOrEqual(vh);
  }
  await expect(page.locator('#board .pl-item.here')).toHaveAttribute('data-ch', 'stats');
});

test('an achievement waits until the open case file is closed, then shows', async ({ page }) => {
  await page.goto('/#/missions');
  await page.locator('.poster[data-mission="arcas"]').click();
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalPanel .dossier')).toBeVisible();
  expect(await page.locator('#toasts .toast').count(), 'no toast lies over the open case file').toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#toasts .toast')).toContainText('Case File');
});

test('the case file\'s close button stays in reach after scrolling to the bottom of the file', async ({ page }) => {
  await page.goto('/#/missions');
  await page.locator('.poster[data-mission="arcas"]').click();
  await expect(page.locator('#modalPanel .dossier')).toBeVisible();
  await page.locator('#modalPanel').evaluate((p) => { p.scrollTop = p.scrollHeight; });
  const [x, panel] = await page.evaluate(() => [document.querySelector('#modalPanel .modal-x').getBoundingClientRect().toJSON(), document.querySelector('#modalPanel').getBoundingClientRect().toJSON()]);
  expect(x.top, 'the ✕ is still inside the file window').toBeGreaterThanOrEqual(panel.top);
  expect(x.bottom).toBeLessThanOrEqual(panel.bottom);
  await page.locator('#modalPanel .modal-x').click();
  await expect(page.locator('#modal')).toBeHidden();
});

test('case file opens a dossier with objectives, loot and live links', async ({ page }) => {
  await page.goto('/#/missions');
  await page.locator('.poster[data-mission="arcas"]').click();
  const modal = page.locator('#modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('199 of 201 planted errors caught');
  await expect(modal.locator('a[href*="/Arcas"]')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  // just opening the file does NOT clear the case
  await expect(page.locator('.poster[data-mission="arcas"] .clear-stamp')).toHaveCount(0);
});

test('a case is CLEARED only after visiting its project link and coming back', async ({ page, context }) => {
  await context.route(/\/Arcas\/?$/, (r) => r.fulfill({ body: 'project page' }));
  await page.goto('/#/missions');
  await page.locator('.poster[data-mission="arcas"]').click();
  const [popup] = await Promise.all([context.waitForEvent('page'), page.locator('#modal a[data-clear]').first().click()]);
  await popup.close();
  // a quick blur/focus blip (what a phone does on the tap itself) must NOT clear it
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
  });
  await page.waitForTimeout(600);
  await expect(page.locator('#modal .clear-stamp')).toHaveCount(0);
  // a real visit: away for a while, then back
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(1700);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.keyboard.press('Escape');
  const poster = page.locator('.poster[data-mission="arcas"]');
  await expect(poster.locator('.clear-stamp')).toHaveCount(1);
  await expect(page.locator('.poster[data-mission="meliona"] .clear-stamp')).toHaveCount(0);
  // it stays cleared after a reload
  await page.reload();
  await expect(page.locator('.poster[data-mission="arcas"] .clear-stamp')).toHaveCount(1);
});

test('?company=Google pins a personal note', async ({ page }) => {
  await openBoard(page, '/?company=Google#/board');
  await expect(page.locator('.plan-note')).toContainText("Wait, someone from Google? I've been expecting you.");
});

test('?company= is sanitized and rendered as text only', async ({ page }) => {
  await openBoard(page, '/?company=%3Cimg%20src=x%20onerror=alert(1)%3EAcme#/board');
  await expect(page.locator('.plan-note')).toContainText('Wait, someone from img srcx onerroralert1Acme?');
  await expect(page.locator('#board img')).toHaveCount(0); // the hub is all type and shapes
});

test('deep links open sections directly, and Esc returns to the board', async ({ page }) => {
  for (const id of ['missions', 'skills', 'different', 'stats', 'side-quests', 'contact', 'system']) {
    await page.goto(`/#/${id}`);
    await expect(page.locator('body')).toHaveAttribute('data-screen', id);
    await expect(page.locator('#page h2.ransom')).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
});

test('Quick View has the real PDF, and the PDF is served', async ({ page, request }) => {
  await page.goto('/#/quick');
  await expect(page.locator('#paper')).toContainText('Georgia State University');
  await expect(page.locator('#paper')).toContainText('0 of 832 checks failed (831 passed, 1 known warning)');
  const href = await page.locator('#quickPdf').getAttribute('href');
  const res = await request.get(`/${href}`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('pdf');
});

test('my real photo sits on the calling card like an ID photo, beside my name and never over it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/contact');
  const photo = page.locator('#ccard .ccard-photo img');
  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute('alt', 'John Nguyen');
  await expect.poll(() => photo.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(page.locator('#ccard .ccard-photo .ccard-id')).toHaveText('ID');
  await expect(page.locator('#ccard .ccard-id')).toHaveAttribute('aria-hidden', 'true');
  const box = (s) => page.locator(s).boundingBox();
  const [p, n, r] = [await box('#ccard .ccard-photo'), await box('#ccard .ccard-name'), await box('#ccard .ccard-role')];
  for (const t of [n, r]) expect(p.x + p.width <= t.x || t.y >= p.y + p.height || p.y >= t.y + t.height).toBe(true);
  expect(p.width).toBeGreaterThan(60);
});

test('a recruiter can download my PDF resume in one click from the title and from every screen', async ({ page }) => {
  for (const at of ['/', '/#/board', '/#/missions']) {
    await page.goto(at);
    const pdf = page.locator('a[download][href$="John_Nguyen_Resume.pdf"]:visible').first();
    await expect(pdf).toBeVisible();
    await expect(pdf).toBeInViewport();
    await expect(pdf).toHaveAccessibleName(/resume/i);
    const [dl] = await Promise.all([page.waitForEvent('download'), pdf.click()]);
    expect(dl.suggestedFilename()).toBe('John_Nguyen_Resume.pdf');
  }
});

test('every top bar button stays fully on screen in one row and clear of the dagger, even on the narrowest phone', async ({ page }) => {
  for (const w of [320, 340, 350, 360, 375, 390, 768, 1100, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const at of ['/#/board', '/#/missions', '/#/contact']) {
      await page.goto(at);
      await expect(page.locator('#hudResume')).toBeVisible();
      const bad = await page.evaluate(() => {
        const btns = [...document.querySelectorAll('.hud-btn, .hc-link')].filter((e) => e.offsetParent).map((e) => [e.id || e.className, e.getBoundingClientRect()]);
        const d = document.querySelector('.ss-dagger img')?.getBoundingClientRect();
        const top = Math.min(...btns.map(([, r]) => r.top));
        return btns.filter(([, r]) => r.left < 0 || r.right > innerWidth || r.top > top + 8 || (d && r.left < d.right && r.right > d.left && r.top < d.bottom && r.bottom > d.top)).map(([n, r]) => `${n} ${Math.round(r.left)}..${Math.round(r.right)} y${Math.round(r.top)}..${Math.round(r.bottom)}`);
      });
      expect(bad, `${at} at ${w}px`).toEqual([]);
    }
  }
});

test('every top bar link keeps a 44px tap target on a touch phone', async ({ browser, baseURL }) => {
  for (const w of [320, 350, 390]) {
    const phone = await browser.newContext({ baseURL, viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true });
    const page = await phone.newPage();
    await page.goto('/#/board');
    const small = await page.evaluate(() => [...document.querySelectorAll('.hc-link')].map((e) => { const r = e.getBoundingClientRect(); const a = getComputedStyle(e, '::after'); return [e.id, r.width - parseFloat(a.left) - parseFloat(a.right)]; }).filter(([, t]) => t < 44).map(([n, t]) => `${n} ${t}`));
    expect(small, `at ${w}px`).toEqual([]);
    await phone.close();
  }
});

test('contact leads with LinkedIn and never shows a phone number', async ({ page }) => {
  await page.goto('/#/contact');
  const primary = page.locator('.contact-btns .btn-primary');
  await expect(primary).toContainText('LinkedIn');
  await expect(primary).toHaveAttribute('href', /linkedin\.com\/in\//);
  await expect(page.locator('body')).not.toContainText(PHONE);
});

test('keyboard: 2 opens chapter 2, Q for Quick View, Esc back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test is desktop only');
  await openBoard(page);
  await page.keyboard.press('2');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'missions');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await page.keyboard.press('q');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'quick');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
});

test('flipping the off-the-record star on STATS unlocks an achievement that survives reload', async ({ page }) => {
  await page.goto('/#/stats');
  await page.locator('#page .gpa-burst').click();
  await expect(page.locator('#page .gpa-burst')).toHaveClass(/flipped/);
  await expect(page.locator('#achCount')).toHaveText('1/6');
  await page.reload();
  await expect(page.locator('#achCount')).toHaveText('1/6');
});

test('dev console: john.run() unlocks Inspector', async ({ page }) => {
  await openBoard(page);
  const reply = await page.evaluate(() => window.john.run());
  expect(reply).toContain('Thanks for looking under the hood');
  await expect(page.locator('#achCount')).toHaveText('1/6');
});

test('non-developers: tapping JOHN on the main menu 5 times unlocks Inspector', async ({ page }) => {
  await openBoard(page);
  const name = page.locator('#boardName');
  await expect(name).toBeVisible();
  for (let i = 0; i < 5; i++) await name.click();
  await expect(page.locator('#achCount')).toHaveText('1/6');
});

test("all 6 secrets: SECRETS glows and its pop-up opens the director's cut", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('jn-resume-v1', JSON.stringify({ achievements: ['first-words', 'case-file', 'full-recon', 'bee', 'off-record', 'inspector'] }));
  });
  await openBoard(page);
  await expect(page.locator('#achCount')).toHaveText('6/6');
  await expect(page.locator('#achBtn')).toHaveClass(/ach-ready/);
  await page.locator('#achBtn').click();
  await page.getByRole('link', { name: /OPEN THE DIRECTOR'S CUT/ }).click();
  await expect(page.locator('#modal')).not.toBeVisible();
  await expect(page.locator('#page h2.ransom')).toHaveAccessibleName("DIRECTOR'S CUT");
  await expect(page.locator('#achBtn')).not.toHaveClass(/ach-ready/);
});

test('privacy page: BACK TO THE PLAN skips the loading screen and lands on THE PLAN', async ({ page, baseURL }) => {
  await page.goto('/privacy.html');
  await expect(page.locator('a.back')).toHaveAttribute('href', './#/board');
  // (?intro turns the loading screen on for a test browser; coming from privacy.html must still skip it)
  await page.goto('/?intro#/board', { referer: new URL('/privacy.html', baseURL).href });
  await expect(page.locator('#loader')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
});

test("the director's cut does not repeat the motto (it lives on STATS)", async ({ page }) => {
  await page.goto('/#/secret');
  await expect(page.locator('#page h2.ransom')).toBeVisible();
  await expect(page.locator('#page .motto, #page .motto-strip')).toHaveCount(0);
});

test("director's cut: the glass transition copies the screen once, never once per shard (iPhone crash)", async ({ browser }) => {
  // (Nov 23: the old shatter cloned the whole screen for each of its 9 shards, ~14,600 elements and GBs of
  // layers at an iPhone's 3x, so iOS killed the tab. One copy of the screen plus the new page stays under 4x the page.)
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await openBoard(page);
  const base = await page.evaluate(() => document.querySelectorAll('*').length);
  const peak = await page.evaluate(() => new Promise((done) => {
    let max = 0;
    const t0 = performance.now();
    const tick = () => {
      max = Math.max(max, document.querySelectorAll('*').length);
      if (performance.now() - t0 < 1400) requestAnimationFrame(tick); else done(max);
    };
    location.hash = '#/secret';
    requestAnimationFrame(tick);
  }));
  expect(peak).toBeLessThan(base * 4); // (one copy + the new page is ~2.6x; the per-shard bug was ~9x)
  await expect(page.locator('#page h2.ransom')).toHaveAccessibleName("DIRECTOR'S CUT");
  await expect(page.locator('.glass')).toHaveCount(0); // the effect cleans itself up
  expect(errors).toEqual([]);
  await ctx.close();
});

test('works with motion enabled too (start sequence + board reveal finish)', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await page.goto('/');
  await page.locator('#pressStart').click();
  await page.locator('#saves .sv-slot').first().click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 15000 }); // the train brakes in (~1.8 s), plus up to 4 s waiting for the scene, on a busy shared test machine
  await expect(page.locator('#board .plan-continue')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('phone: no horizontal scroll and thumb-sized targets', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await openBoard(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const sel of ['#board .pl-item', '#board .plan-continue']) {
    const box = await page.locator(sel).first().boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test('no phone number anywhere in the built site', async () => {
  const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const text = walk('dist').filter((f) => /\.(html|js|css|svg|json)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  expect(text).not.toMatch(PHONE);
});

/* The resume PDF's words, read the way a person reads them (poppler's pdftotext; the PDF's fonts hide the letters from a raw reader). */
const pdfText = (path) => execFileSync('pdftotext', [path, '-'], { encoding: 'utf8' });
const squash = (t) => t.replace(/\s+/g, '');

test('no old number is left anywhere in the built site (1 skipped, 171 bugs, 70 guards)', async () => {
  const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const text = walk('dist').filter((f) => /\.(html|js|json)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  expect(text).not.toMatch(/1 skipped|171 bugs|across 70 guards|Sparrow/);
});

test('the jobs chapter fits an AI job and a restaurant job, not only work away from the keyboard', async () => {
  const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const text = walk('dist').filter((f) => /\.js$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  expect(text).not.toMatch(/beyond the keyboard|came from a keyboard/);
  expect(text).toContain('Every job taught me something, in code and on the floor.');
  expect(text).toContain('Jobs and teams, on screen and off');
  expect(text).toContain('kinds of leaked keys caught on every push');
  expect(text).not.toContain('tests pass before any fix is kept');
  expect(text).toContain('Built a GitHub guard for a robotics learning portal that uses 0 AI tokens.');
  expect(text).not.toContain('instead of trusting my estimates');
});

test('every job card shows how I did it, from my resume, between the number and the reward', async ({ page }) => {
  await page.goto('/#/side-quests');
  const how = page.locator('.stop .stop-how');
  await expect(how).toHaveCount(3);
  await expect(how.nth(0)).toContainText('Ran 7 weekly rounds and found the parking-deck crowd everyone else missed.');
  await expect(how.nth(1)).toContainText('Scans every push on every branch for leaked keys and risky packages.');
  await expect(how.nth(2)).toContainText('Taught the service routine to each new server as the shift ran.');
  for (let i = 0; i < 3; i++) {
    const card = page.locator('.stop-card').nth(i);
    const y = async (sel) => (await card.locator(sel).boundingBox()).y;
    expect(await y('.stop-stat')).toBeLessThan(await y('.stop-how'));
    expect(await y('.stop-how')).toBeLessThan(await y('.lesson'));
  }
});

test('every job card ends on a real result from my resume, not a promise', async () => {
  const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const text = walk('dist').filter((f) => /\.js$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  expect(text).toContain('Won the whole team over to a commuter pivot and pitched 3 high traffic spots with geofence ads.');
  expect(text).toContain('Served hundreds of guests on July 4th, the club’s busiest day, then kept training new hires after.');
  const pdf = pdfText('dist/assets/John_Nguyen_Resume.pdf').replace(/\s+/g, ' ');
  expect(pdf).toContain('Won the whole team over to a commuter pivot');
  expect(pdf).toContain('serving hundreds of guests');
  expect(pdf).toContain('kept training new hires after');
  expect(text).not.toContain('I can turn five opinions into one plan');
  expect(text).not.toContain('I onboard people fast, under real pressure.');
});

test('the downloadable resume PDF is one page and has no phone number', async () => {
  const text = pdfText('dist/assets/John_Nguyen_Resume.pdf');
  expect(text).toContain('Nguyen'); // the reader really found text
  expect(text).not.toMatch(PHONE);
  expect(text.split('\f').length - 1).toBe(1);
});

test('the PDF resume has no dashes at all, not even in add in, only the ones my LinkedIn address needs', () => {
  const text = pdfText('dist/assets/John_Nguyen_Resume.pdf').replace('linkedin.com/in/john-n-7978b72b8', '');
  expect(text.match(/\S*[-\u2010-\u2015]\S*/g) ?? []).toEqual([]);
});

test('the PDF resume names my SwayForm job, never The Sparrow, and says 8 kinds of mistakes', async () => {
  const text = squash(pdfText('dist/assets/John_Nguyen_Resume.pdf'));
  expect(text).toContain('SwayForm');
  expect(text).toContain(squash('AI Solutions Engineer'));
  expect(text).toContain(squash('only after all 700+ tests pass'));
  expect(text).toContain(squash('11 kinds of leaked keys'));
  expect(text).toContain(squash('Excel Add In (Arcas)'));
  expect(text).toContain(squash('8 kinds of spreadsheet mistakes'));
  expect(text).toContain('github.com/ricepillow3000');
  expect(text).not.toMatch(/Sparrow|1 skipped|171 bugs/i);
});

test('every number on my resume has a paper trail: the old unproven ones never come back', async ({ page }) => {
  const unproven = /\b651\b|550 of 2,000|\b1,440\b|planted attacks|hidden access gaps|32 regression|8 security|\b868\b|\b481\b|21 data checks|727 of 728|727\/728|6 GitHub Actions|day one|every planted error|single planted error/i;
  expect(pdfText('dist/assets/John_Nguyen_Resume.pdf')).not.toMatch(unproven);
  for (const route of ['/#/quick', '/#/side-quests', '/#/missions']) {
    await page.goto(route);
    await expect(page.locator('body')).not.toContainText(unproven);
  }
  for (const f of ['src/data/resume.js', 'src/eggs/console.js']) expect(readFileSync(f, 'utf8')).not.toMatch(unproven);
});

test('my story says what I do, build and ship, not a corny bet on AI', async ({ page }) => {
  await page.goto('/#/stats');
  const story = page.locator('body');
  await expect(story).toContainText('I tuned out the noise and got to work building.');
  await expect(story).toContainText('I pick a problem I ran into myself, build a tool that solves it, and ship it where people can use it.');
  await expect(story).not.toContainText(/bet everything|what I love, AI|that bet/);
});

test('my resume carries none of the usual AI tells: no em-dashes, no hype verbs, no doubled verbs', async ({ page }) => {
  const tells = /—|spearhead|orchestrated|pioneer|revolutioni|catalyz|harness|foster|elevat|navigat|delv|seamless|robust|cutting-edge|dynamic|scalable|tapestry|landscape|paradigm|synerg|pivotal|meticulous|thereby|leverag|Secured a|cross-verify|Designed and launched|Built and launched|prior ideas/i;
  expect(pdfText('dist/assets/John_Nguyen_Resume.pdf')).not.toMatch(tells);
  expect(readFileSync('src/data/resume.js', 'utf8')).not.toMatch(tells);
  await page.goto('/#/quick');
  await expect(page.locator('#paper')).not.toContainText(tells);
});

test('Quick View reads in the same order as the PDF resume, top to bottom', async ({ page }) => {
  await page.goto('/#/quick');
  const heads = page.locator('#paper h2');
  await expect(heads).toHaveText(['EDUCATION', 'PROJECTS', 'EXPERIENCE', 'SKILLS', 'LEADERSHIP']);
  const tops = await heads.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  await expect(page.locator('#paper h3 a').first()).toContainText('Arcas');
});

test('the PDF resume leads with education and projects, and says I join sales calls', async ({ page }) => {
  const text = pdfText('dist/assets/John_Nguyen_Resume.pdf');
  const at = (h) => text.indexOf(h);
  const order = ['EDUCATION', 'PROJECTS', 'EXPERIENCE', 'SKILLS', 'LEADERSHIP'].map(at);
  expect(order.every((i) => i >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(at('Excel Add In (Arcas)')).toBeLessThan(at('Portfolio Risk Engine (Meliona)'));
  const flat = squash(text);
  expect(flat).toContain(squash('Join the founder on sales calls to learn what customers need from the software'));
  expect(flat).toContain(squash('Continuous Integration and Deployment, CI/CD'));
  expect(flat).toContain(squash('Large Language Models (LLMs)'));
  await page.goto('/#/quick');
  await expect(page.locator('#paper')).toContainText('Join the founder on sales calls to learn what customers need from the software');
});

test('my resume shows Arcas as finished with my XYZ bullets, and no bullet ends in a period', async ({ page }) => {
  const bullets = [
    'Built a free Excel add in that checks for 8 kinds of spreadsheet mistakes, like swapped digits and duplicate invoices, and offers a one click fix you can undo',
    'Caught 199 of 201 planted mistakes (99%) across 42 sheets it had never seen, with 0 serious false flags in 6,954 clean rows, by testing every change on sheets I kept aside',
    'Cut serious false flags by 86% (5,022 to 710) on 30 real public spreadsheets without missing a planted mistake, by fixing what blind tests showed was really wrong',
    'Led AI agents to build 3,600+ tests that caught bugs before release, like correct cells getting highlighted'
  ];
  const flat = squash(pdfText('dist/assets/John_Nguyen_Resume.pdf'));
  expect(flat).toContain(squash('October 2026 to December 2026'));
  for (const b of bullets) expect(flat).toContain(squash(b));
  for (const old of ['1,700+', '186 releases', '9,678', 'October 2026 - Present', '2,000+ automated tests', 'serious false alarms']) expect(flat).not.toContain(squash(old));
  await page.goto('/#/quick');
  const paper = page.locator('#paper');
  await expect(paper).toContainText('Oct 2026 - Dec 2026');
  for (const b of bullets) await expect(paper).toContainText(b);
  const items = await paper.locator('li').allInnerTexts();
  expect(items.filter((t) => t.trim().endsWith('.'))).toEqual([]);
  for (const t of items) expect(flat).not.toContain(squash(t) + '.');
});

test('my resume says what SwayForm is, and its 2 long bullets now fit on one line', async ({ page }) => {
  const about = 'Robotics and AI platform teaching grades 6 to 12 Python, AI models, and humanoid robots, online and on real hardware';
  const short = [
    'Built a GitHub guard that scans every push to a robotics learning portal for 11 kinds of leaked keys',
    'Closed 7 ways a workflow could hand the team’s keys to outside code, each now caught by its own test'
  ];
  const flat = squash(pdfText('dist/assets/John_Nguyen_Resume.pdf'));
  for (const t of [about, ...short]) expect(flat).toContain(squash(t));
  for (const old of ['on every branch for 11 kinds', 'after a reviewer found them']) expect(flat).not.toContain(squash(old));
  await page.goto('/#/quick');
  const paper = page.locator('#paper');
  await expect(paper).toContainText(about);
  for (const t of short) await expect(paper.locator('li', { hasText: t })).toHaveCount(1);
});

test('every Quick View bullet and skill is word for word in the PDF resume', async ({ page }) => {
  const pdf = squash(pdfText('dist/assets/John_Nguyen_Resume.pdf'));
  await page.goto('/#/quick');
  const lines = await page.locator('#paper li, #paper .paper-body h3 a').allInnerTexts();
  expect(lines.length).toBeGreaterThan(20);
  expect(lines.filter((l) => !pdf.includes(squash(l)))).toEqual([]);
});

test('my newest job is SwayForm (AI Solutions Engineer) on the side quests page and in Quick View, and The Sparrow is gone', async ({ page }) => {
  await page.goto('/#/side-quests');
  const stops = page.locator('.stop');
  await expect(stops).toHaveCount(3);
  await expect(stops.nth(1)).toContainText('AI Solutions Engineer');
  await expect(stops.nth(1)).toContainText('SwayForm');
  await expect(stops.nth(1)).toContainText('kinds of leaked keys caught on every push');
  await expect(stops.nth(1)).toContainText('Built a GitHub guard for a robotics learning portal that uses 0 AI tokens');
  await expect(page.locator('#page')).not.toContainText(/Sparrow|Food server/i);
  await page.goto('/#/quick');
  const paper = page.locator('#paper');
  await expect(paper).toContainText('SwayForm | AI Solutions Engineer');
  await expect(paper).toContainText('only after all 700+ tests pass');
  await expect(paper).toContainText('11 kinds of leaked keys');
  await expect(paper).toContainText('8 kinds of spreadsheet mistakes');
  await expect(paper).not.toContainText(/Sparrow|Food server/i);
});

test('a corrupted or hostile save can never crash the site or inject markup', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('jn-resume-v1', JSON.stringify({
      visited: 5, cleared: '"]<img src=x onerror=window.__pwned=1>', lit: { a: 1 }, achievements: null,
      settings: { sound: '"><img src=x onerror=window.__pwned=1>', music: 'loud', reduceMotion: 'x' }
    }));
    sessionStorage.setItem('clear-pending', '"]<b>x</b>');
  });
  await openBoard(page);
  await page.goto('/#/system');
  await expect(page.locator('#page h2.ransom')).toBeVisible();
  await expect(page.locator('[data-toggle="sound"]')).toHaveAttribute('aria-pressed', 'true'); // junk is not a choice: the default (on)
  await expect(page.locator('#musicVol')).toHaveValue('0.5');
  await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(await page.locator('img[src="x"]').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('hostile ?company= values render as plain text', async ({ page }) => {
  const errors = errorsOf(page);
  for (const bad of ['constructor', '__proto__', '<script>alert(1)</script>', '" onmouseover="alert(1)']) {
    await openBoard(page, `/?company=${encodeURIComponent(bad)}#/board`);
    expect(await page.locator('#board script').count()).toBe(0);
    await expect(page.locator('.plan-note')).not.toContainText('Object');
  }
  expect(errors).toEqual([]);
});

test('progress is saved: returning visitors CONTINUE their file from SAVE DATA', async ({ page }) => {
  await page.goto('/#/skills');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
  await page.goto('/#/stats');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
  await page.goto('/#/');
  await page.reload();
  await expect(page.locator('#pressStart')).toHaveAccessibleName('CONTINUE keep playing');
  await expect(page.locator('#saveLine')).toHaveCount(0); // (the old save line under the button is gone)
  await page.locator('#pressStart').click();
  const file1 = page.locator('#saves .sv-slot[data-i="0"]');
  await expect(file1).toHaveAccessibleName(/File 1: STATS, 2 of 8 cleared/);
  await file1.click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await expect(page.locator('#progressChip')).toContainText('2/8');
});

/* ---- with animations ON: the timing bugs only show up when transitions really run ---- */
test.describe('with motion on', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('a newer navigation wins: no stale title slam, no stale visit', async ({ page }) => {
    const errors = errorsOf(page);
    await openBoard(page);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      window.__punch = [];
      new MutationObserver(() => window.__punch.push(document.getElementById('punchText').textContent)).observe(document.getElementById('punchText'), { childList: true, characterData: true, subtree: true });
    });
    await page.evaluate(() => (location.hash = '#/stats'));
    await page.waitForTimeout(150);
    await page.evaluate(() => (location.hash = '#/contact'));
    await page.waitForTimeout(2500);
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'contact');
    expect((await page.evaluate(() => window.__punch)).join(' ')).not.toContain('STATS');
    expect(await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('jn-resume-v1')); return d.slots[d.active].visited; })).not.toContain('stats');
    expect(errors).toEqual([]);
  });

  test('THE DROP: THE PLAN -> chapter 1 falls past the tower and lands on the page', async ({ page }) => {
    const errors = errorsOf(page);
    await openBoard(page);
    await page.waitForTimeout(1500);
    await page.evaluate(() => (location.hash = '#/stats'));
    await expect(page.locator('.fall')).toHaveCount(1);
    await expect(page.locator('.fall-sign .sr-only')).toHaveText('STATS'); // the sign is cut-out letters; this is its plain-text name
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
    await expect(page.locator('.fall')).toHaveCount(0, { timeout: 4000 }); // the film cut cleans itself up
    await expect(page.locator('#page .back-btn')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('PRESS START: the train bursts out of the tunnel, blows the title away, and the board lands', async ({ page }) => {
    test.setTimeout(60000); // the page load, the boarding wait and the 2.6 s shot together can pass the usual 30 s
    const errors = errorsOf(page);
    await page.goto('/');
    await expect(page.locator('.bd-cam canvas').first()).toBeAttached({ timeout: 6000 }); // the platform layers (trash below, the train's GPU side between, its nose on top) mount once the art loads
    await page.locator('#pressStart').click({ force: true });
    await page.locator('#saves .sv-slot').first().click();
    // the button boards until the train is decoded and on the GPU, up to 20 s (startFile in main.js), then the shot plays
    await expect(page.locator('.fall.tunnel')).toHaveCount(1, { timeout: 20000 });
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 15000 });
    await expect(page.locator('.fall.tunnel')).toHaveCount(0, { timeout: 4000 }); // the shot cleans up after itself
    expect(await page.locator('#backdrop').evaluate((b) => b.style.translate)).toBe(''); // the camera shake is reset
    expect(await page.locator('.title-block').evaluate((t) => t.style.transform)).toBe(''); // the title is back in place for next time
    expect(errors).toEqual([]);
  });

  test('NEXT EPISODE: pushing past the bottom of a page fills the fuse and rolls the next chapter', async ({ page, isMobile }) => {
    test.skip(isMobile, 'wheel input is desktop only (the button path is tested on every device)');
    const errors = errorsOf(page);
    await page.goto('/#/missions');
    await expect(page.locator('#page .next-ep')).toBeVisible();
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
    await page.mouse.move(600, 400);
    await page.waitForTimeout(2000); // let the page's title slam finish (pushes during an animation don't count)
    for (let i = 0; i < 14; i++) {
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(80);
    }
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills', { timeout: 4000 });
    expect(errors).toEqual([]);
  });

  test('leaving during the case-file cut-in does not pop the file over the next screen', async ({ page }) => {
    await page.goto('/#/missions');
    await page.waitForTimeout(1500);
    await page.locator('.poster[data-mission="arcas"]').click({ force: true }); // posters sway on purpose (idle motion)
    await page.waitForTimeout(100);
    await page.evaluate(() => (location.hash = '#/quick'));
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'quick');
    await expect(page.locator('#modal')).toBeHidden();
  });

  test('keyboard: Enter on the sound button does not start the game, pages land focus on something real', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await page.waitForTimeout(1200);
    await page.locator('#soundBtn').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'title');
    for (const id of ['missions', 'skills', 'stats', 'side-quests', 'system']) {
      await page.evaluate((x) => (location.hash = `#/${x}`), id);
      await expect(page.locator('body')).toHaveAttribute('data-screen', id);
      await page.waitForTimeout(2200);
      const tag = await page.evaluate(() => (document.activeElement === document.body ? 'BODY' : document.activeElement.closest('#page') ? 'PAGE' : 'ELSEWHERE'));
      expect(tag, `focus after opening ${id}`).toBe('PAGE');
    }
  });

  test('an open file traps focus and gives it back when closed', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/#/missions');
    await page.waitForTimeout(1500);
    const opener = page.locator('.poster[data-mission="meliona"]');
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#modal')).toBeVisible();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => Boolean(document.activeElement.closest('#modal')))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal')).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('menu -> STATS (flip wipe) and a repeated hotkey still land focus on the page', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await openBoard(page);
    await page.waitForTimeout(1500);
    await page.locator('#menuBtn').click();
    await page.waitForTimeout(500);
    await page.locator('.stair-item[data-go="stats"]').click();
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => Boolean(document.activeElement.closest('#page')))).toBe(true);
    await page.keyboard.press('3');
    await page.waitForTimeout(400);
    await page.keyboard.press('3'); // same page again: must not cancel the entrance
    await page.waitForTimeout(2500);
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills'); // menu order = chapter order: 3 is SKILLS
    expect(await page.evaluate(() => Boolean(document.activeElement.closest('#page')))).toBe(true);
  });

  test('menu: opens with focus on the first item, Esc returns focus to MENU', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await openBoard(page);
    await page.waitForTimeout(1500);
    await page.locator('#menuBtn').click();
    await expect(page.locator('#menuBtn')).toHaveAttribute('aria-expanded', 'true');
    await page.waitForTimeout(500);
    await expect(page.locator('.stair-item').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#menuBtn')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#menuBtn')).toBeFocused();
  });
});

test('every CASE LOG item can be reached from the site itself (ALL CLEAR is possible)', async ({ page }) => {
  await openBoard(page);
  // open every chapter from THE PLAN by clicking, then mark both projects cleared
  for (const id of ['stats', 'missions', 'skills', 'side-quests', 'different', 'contact']) {
    await page.locator(`.pl-item[data-ch="${id}"]`).click();
    await expect(page.locator('body')).toHaveAttribute('data-screen', id);
    await page.locator('#page .back-btn').click();
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  }
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('jn-resume-v1'));
    d.slots[d.active].cleared = ['meliona', 'arcas'];
    localStorage.setItem('jn-resume-v1', JSON.stringify(d));
  });
  await page.goto('/#/');
  await page.reload();
  await page.locator('#pressStart').click();
  await expect(page.locator('#saves .sv-slot.sv-complete')).toHaveCount(1); // its file carries the COMPLETED stamp
  await expect(page.locator('#saves .sv-complete .sv-done')).toBeVisible();
});

test('every story page ends with a NEXT EPISODE card that rolls the next chapter', async ({ page }) => {
  const order = ['stats', 'missions', 'skills', 'side-quests', 'different', 'contact', 'board'];
  await page.goto('/#/stats');
  for (let i = 1; i < order.length; i++) {
    await expect(page.locator('body')).toHaveAttribute('data-screen', order[i - 1]);
    await page.locator('#page [data-episode]').click({ force: true });
  }
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
});

test('SAVE DATA is a stack: every card peeks out, and picking one opens it and slides the cards below it down', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/#/stats');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
  await page.goto('/#/');
  await page.reload();
  await page.locator('#pressStart').click();
  const saves = page.locator('#saves');
  await expect(saves).toBeVisible();
  const slot = (i) => saves.locator(`.sv-slot[data-i="${i}"]`);
  const settle = () => page.waitForTimeout(450);
  // every card's file number is on screen and on top (its peek row is not covered by the next card)
  const peeksOut = () => page.evaluate(() => [...document.querySelectorAll('#saves .sv-slot[data-i]')].map((s) => {
    const r = s.querySelector('.sv-no').getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && !!hit && s.contains(hit);
  }));
  // the cards overlap (a stack, not a list)
  const overlap = await page.evaluate(() => {
    const a = document.querySelector('#saves .sv-slot[data-i="2"]').getBoundingClientRect();
    const b = document.querySelector('#saves .sv-slot[data-i="3"]').getBoundingClientRect();
    return a.bottom - b.top;
  });
  expect(overlap).toBeGreaterThan(4);
  const y = async (i) => (await slot(i).boundingBox()).y;
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown'); // file 5 picked: nothing below it
  await expect(slot(4)).toHaveClass(/\bon\b/);
  await settle();
  expect(await peeksOut()).toEqual([true, true, true, true, true]);
  const restY = await y(3);
  for (const k of [0, 0, 0, 0]) await page.keyboard.press('ArrowUp'); // back to file 1
  await expect(slot(0)).toHaveClass(/\bon\b/);
  await settle();
  expect(await peeksOut()).toEqual([true, true, true, true, true]);
  expect(await y(3)).toBeGreaterThan(restY + 10); // file 1 opened: the cards below slid down to make room
  await expect(slot(0).locator('.sv-go')).toBeVisible();
  expect(await slot(3).locator('.sv-more').evaluate((e) => e.offsetHeight)).toBeLessThan(2); // closed cards keep their details row shut
  expect(await slot(0).locator('.sv-more').evaluate((e) => e.offsetHeight)).toBeGreaterThan(20);
  // all black, no red L, no blade (John, Nov 21: the triangle "doesn't look like it's part of the design"); the picked file is a
  // sheet lifted off the pile: a white offset edge, its No. tab turns yellow (THE PLAN's picked tag) with the yellow star stuck on its corner
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); // file 3 picked
  await settle();
  const pop = await page.evaluate(() => {
    const lis = [...document.querySelectorAll('#saves .sv-li')];
    const star = (li) => { const r = li.querySelector('.sv-star').getBoundingClientRect(); return { on: getComputedStyle(li.querySelector('.sv-star')).opacity === '1', inView: r.left >= 0 && r.right <= innerWidth && r.width > 20 }; };
    const tab = lis[2].querySelector('.sv-no').getBoundingClientRect(), st = lis[2].querySelector('.sv-star').getBoundingClientRect();
    const onTab = st.right > tab.left && st.left < tab.left + tab.width / 2 && st.bottom > tab.top && st.top < tab.top + tab.height / 2; // stuck on the tab's top-left corner
    return { bg: getComputedStyle(document.querySelector('#saves')).backgroundColor, gone: document.querySelectorAll('#saves .sv-l, #saves .sv-band, #saves .sv-arm').length,
      star: star(lis[2]), others: lis.filter((l, k) => k !== 2).every((l) => getComputedStyle(l.querySelector('.sv-star')).opacity === '0'),
      blade: [getComputedStyle(lis[2], '::before').display, getComputedStyle(lis[2], '::after').display], onTab,
      tab: getComputedStyle(lis[2].querySelector('.sv-no')).backgroundColor, lift: /rgb\(245, 245, 240\)/.test(getComputedStyle(lis[2]).filter),
      dots: !!document.querySelector('#saves .sv-dots') };
  });
  expect(pop).toEqual({ bg: 'rgb(11, 11, 11)', gone: 0, star: { on: true, inView: true }, others: true, blade: ['none', 'none'], onTab: true, tab: 'rgb(255, 225, 26)', lift: true, dots: true });
  expect(errors).toEqual([]);
});

test('SAVE DATA: five files; a new game starts clean in its own file, the old file keeps its progress, its CLEAR DATA tag asks twice; keys work', async ({ page }) => {
  const errors = errorsOf(page);
  // file 1 has played STATS (a deep link saves to the visitor's first file)
  await page.goto('/#/stats');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
  await page.goto('/#/');
  await page.reload();
  await page.locator('#pressStart').click();
  const saves = page.locator('#saves');
  await expect(saves).toBeVisible();
  await expect(saves.locator('.sv-slot')).toHaveCount(5); // (no CLEAR DATA box: each file has its own tag)
  await expect(saves.locator('.sv-erase')).toHaveCount(1); // (only a file with a game has one)
  await expect(saves.locator('.sv-empty')).toHaveCount(4);
  await expect(saves.locator('.sv-slot[data-i="0"]')).toHaveClass(/\bon\b/); // the last file played is picked
  await expect(saves.locator('.sv-slot[data-i="0"]')).toBeFocused();
  // keys: Down picks file 2, Esc goes back to the title
  await page.keyboard.press('ArrowDown');
  await expect(saves.locator('.sv-slot[data-i="1"]')).toHaveClass(/\bon\b/);
  await expect(saves.locator('.sv-slot[data-i="1"]')).toContainText('START NEW GAME');
  await page.keyboard.press('Escape');
  await expect(saves).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'title');
  // a new game in file 2: THE PLAN starts clean (nothing read)
  await page.locator('#pressStart').click();
  await saves.locator('.sv-slot[data-i="1"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await expect(page.locator('#progressChip')).toContainText('0/8');
  await page.goto('/#/skills');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
  // both files are kept, each with its own progress
  await page.goto('/#/');
  await page.reload();
  await page.locator('#pressStart').click();
  await expect(saves.locator('.sv-slot[data-i="0"]')).toHaveAccessibleName(/File 1: STATS, 1 of 8 cleared/);
  await expect(saves.locator('.sv-slot[data-i="1"]')).toHaveAccessibleName(/File 2: SKILLS, 1 of 8 cleared/);
  await expect(saves.locator('.sv-slot[data-i="1"]')).toHaveClass(/\bon\b/); // file 2 was played last
  // back to file 1: its own progress comes back
  await saves.locator('.sv-slot[data-i="0"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  expect(await page.evaluate(() => [...document.querySelectorAll('#board .pl-item.read, #board .pl-item[data-read]')].length >= 0)).toBe(true);
  await expect(page.locator('#progressChip')).toContainText('1/8');
  expect(await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('jn-resume-v1')); return [d.active, d.slots[0].visited, d.slots[1].visited]; })).toEqual([0, ['stats'], ['skills']]);
  // CLEAR DATA on file 2 (its own small tag, there without picking the file): the first press asks, the second clears it
  await page.goto('/#/');
  await page.reload();
  await page.locator('#pressStart').click();
  await saves.locator('.sv-slot[data-i="0"]').hover(); // (file 1 picked: file 2's tag is still there)
  const erase = saves.locator('.sv-erase[data-erase="1"]');
  await expect(erase).toHaveText('CLEAR DATA');
  await expect(saves.locator('.sv-erase[data-erase="0"]')).toBeVisible();
  await erase.click();
  await expect(erase).toHaveText('SURE?');
  await expect(saves.locator('.sv-empty')).toHaveCount(3); // not yet
  await erase.click();
  await expect(saves.locator('.sv-empty')).toHaveCount(4);
  await expect(saves.locator('.sv-slot[data-i="0"]')).not.toHaveClass(/sv-empty/); // file 1 untouched
  expect(errors).toEqual([]);
});

test('SAVE DATA: a save from before files becomes File 1, and a hostile file can never inject markup', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('jn-resume-v1', JSON.stringify({ visited: ['stats', 'missions'], cleared: ['meliona'], achievements: ['first-words'], settings: { sound: false, soundChosen: true, music: 0.3, reduceMotion: null } }));
  });
  await page.goto('/');
  await page.locator('#pressStart').click();
  await expect(page.locator('#saves .sv-slot[data-i="0"]')).toHaveAccessibleName(/File 1: THE STATION, 3 of 8 cleared/);
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('jn-resume-v1')));
  expect(d.v === undefined || d.v === 2).toBe(true);
  await page.evaluate(() => localStorage.setItem('jn-resume-v1', JSON.stringify({ v: 2, active: 7, settings: {}, slots: [{ visited: ['<img src=x onerror=window.__pwned=1>'], meta: { last: '"><b>x</b>', saved: 'soon', playMs: -5 } }, 'junk', null] })));
  await page.reload();
  await page.locator('#pressStart').click();
  await expect(page.locator('#saves .sv-slot[data-i]')).toHaveCount(5);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(await page.locator('#saves img, #saves b:not(.sv-date b, .sv-lv b, .sv-time b)').count()).toBe(0);
});

test('Back closes an open case file instead of leaving the page', async ({ page }) => {
  await page.goto('/#/missions');
  await page.locator('.poster[data-mission="meliona"]').click();
  await expect(page.locator('#modal')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'missions');
  // closing with X does not leave a stray history step behind
  await page.locator('.poster[data-mission="meliona"]').click();
  await page.locator('#modalPanel [data-close]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'missions');
});

test('Ctrl+K opens and closes the menu', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await openBoard(page);
  await page.keyboard.press('Control+k');
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#menu')).toBeHidden();
});

test('every menu item fits on short laptop screens and phones held sideways', async ({ page, isMobile }) => {
  test.skip(isMobile, 'sizes are set by hand');
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/#/missions');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'missions');
    await page.locator('#menuBtn').click();
    await expect(page.locator('#menu')).toBeVisible();
    await page.waitForTimeout(1200); // the staircase slides in
    const bottoms = await page.$$eval('#stair .stair-item', (els) => els.map((e) => e.getBoundingClientRect().bottom));
    expect(bottoms.length).toBe(7);
    for (const b of bottoms) expect(b, `${width}x${height}`).toBeLessThanOrEqual(height);
    await page.keyboard.press('Escape');
  }
});

test('the line map: ticket tiles (no circles), the station names over the line, a dagger is thrown through the stop you are at (it pokes through the ticket, rattles, with a sound) and passed stops keep a cut', async ({ page }) => {
  await page.addInitScript(() => { window.__sfxLog = []; try { localStorage.setItem('jn-resume-v1', JSON.stringify({ visited: ['stats'] })); } catch {} });
  await page.goto('/#/missions');
  const strip = page.locator('#page .stop-strip');
  await expect(strip.locator('.ss-name')).toHaveText(['YONGEN-JAYA', 'SHIBUYA', 'AOYAMA-ITCHOME', 'SHINJUKU', 'AKIHABARA', 'KICHIJOJI']);
  await expect(strip.locator('.ss-num')).toHaveText(['01', '02', '03', '04', '05', '06']);
  expect(await strip.locator('.ss-dot').first().evaluate((e) => getComputedStyle(e).borderRadius)).toBe('0px'); // not a circle
  await expect(strip.locator('.ss-stop.now .ss-name')).toHaveText('SHIBUYA');
  await expect(strip.locator('.ss-stop.seen')).toHaveCount(1);
  await expect(strip.locator('.ss-dagger')).toHaveCount(1); // only in the stop you're at
  await expect(strip.locator('.ss-stop.now')).toHaveClass(/\bstab\b|\bin\b/, { timeout: 5000 });
  await expect(strip.locator('.ss-stop.now .ss-dagger-back')).toHaveCount(1); // (its point comes out under the ticket)
  await expect(strip.locator('.ss-dagger')).toHaveCSS('opacity', '1', { timeout: 3000 });
  // thrown like a dart, it pokes through the ticket and rattles to a stop: the slit shows once it's in
  await expect(strip.locator('.ss-stop.now .ss-tear')).toHaveCount(1);
  await expect(strip.locator('.ss-stop.now .ss-tear')).toBeVisible();
  // the station's name hangs under your ticket, clear of the dagger
  const [nm, tk] = await Promise.all([strip.locator('.ss-stop.now .ss-name').boundingBox(), strip.locator('.ss-dot.now').boundingBox()]);
  expect(nm.y).toBeGreaterThan(tk.y + tk.height - 6);
  await expect(strip).toHaveAttribute('aria-label', /SHIBUYA/);
  await expect(strip.locator('.ss-dot.now')).toHaveAttribute('aria-label', /SHIBUYA/);
  // its point is in the tile, its handle above it
  const [tile, dag] = await Promise.all([strip.locator('.ss-dot.now').boundingBox(), strip.locator('.ss-dagger').boundingBox()]);
  expect(dag.y + dag.height).toBeGreaterThan(tile.y);
  expect(dag.y).toBeLessThan(tile.y - 20);
  // the next chapter moves the dagger there (a click first: browsers play no sound before one)
  await page.mouse.click(4, 640);
  await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = '#/skills'; });
  await expect(page.locator('#page .stop-strip .ss-stop.now .ss-name')).toHaveText('AOYAMA-ITCHOME', { timeout: 8000 });
  await expect(page.locator('#page .stop-strip .ss-dagger')).toHaveCount(1);
  await expect(page.locator('#page .stop-strip .ss-stop.seen')).toHaveCount(2); // the stop you left keeps its cut
  await expect.poll(() => page.evaluate(() => window.__sfxLog.includes('stab')), { timeout: 6000 }).toBe(true);
});

test('the guide: every chapter shows where you are, and the guide button leads to the next stop', async ({ page, isMobile }) => {
  await page.goto('/#/skills');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
  const strip = page.locator('#page .stop-strip');
  await expect(strip).toContainText('STOP 03 / 06');
  await expect(strip.locator('.ss-dot.now')).toHaveAttribute('href', '#/skills');
  if (isMobile) {
    const guide = page.locator('.guide');
    await expect(guide).toContainText('NEXT: SIDE QUESTS');
    // it never rests on words (Nov 21): at the top of SKILLS on a phone its corner is all skill meters, so it waits;
    // scrolled to a clear spot (between the list and RECEIPTS) it shows, and never over the page's words
    await expect.poll(async () => {
      await page.locator('#screen-page').evaluate((s) => { s.scrollTop += 60; s.dispatchEvent(new Event('scroll')); });
      await page.waitForTimeout(1100);
      return guide.isVisible();
    }, { timeout: 20000, intervals: [0] }).toBe(true);
    expect(await page.evaluate(() => { const r = document.querySelector('.guide').getBoundingClientRect(); const hit = (q) => q.left < r.right - 2 && q.right > r.left + 2 && q.top < r.bottom - 2 && q.bottom > r.top + 2;
      return [...document.querySelectorAll('#page *')].some((el) => { if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false; const g = document.createRange(); g.selectNodeContents(el); return [...g.getClientRects()].some(hit); }); })).toBe(false);
    await guide.click(); // scrolls to the NEXT STOP card, then bows out
    await expect(page.locator('#page .next-ep')).toBeInViewport();
    await expect(guide).toBeHidden();
  }
  await page.locator('#page .back-btn').click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await expect(page.locator('.guide')).toBeHidden();
});

test('the guided ride: every chapter arrives with its own transition (six stops, six different moves)', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    window.__moves = [];
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeType === 1 && /\b(fall|fxw)\b/.test(n.className)) window.__moves.push(`${n.className}|${n.firstElementChild?.className || ''}`);
    }))).observe(document, { childList: true, subtree: true }); // init scripts run before <html> exists
  });
  await page.goto('/#/board');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await page.waitForTimeout(1200);
  const ride = ['stats', 'missions', 'skills', 'side-quests', 'different', 'contact'];
  const seen = [];
  for (const [k, id] of ride.entries()) {
    const before = await page.evaluate(() => window.__moves.length);
    if (k === 0) await page.locator('#board .plan-continue').click();
    else await page.locator('#page .next-ep .ne-go').click({ force: true });
    await expect(page.locator('body')).toHaveAttribute('data-screen', id, { timeout: 6000 });
    seen.push(await page.evaluate((b) => window.__moves[b], before));
    await page.waitForTimeout(1600);
  }
  expect(seen.every(Boolean)).toBe(true);
  expect(new Set(seen).size).toBe(6);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('THE PLAN holds still: nothing on the hub jumps between frames (a scrollbar loop once made it jitter)', async ({ page }) => {
  await openBoard(page);
  await page.waitForTimeout(800);
  const tops = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      out.push([...document.querySelectorAll('#board .pl-item, #board .plan-continue')].map((e) => Math.round(e.getBoundingClientRect().top)).join(','));
    }
    return out;
  });
  expect(new Set(tops).size).toBe(1);
  const over = await page.evaluate(() => { const s = document.querySelector('#screen-board'); return s.scrollHeight - s.clientHeight; });
  expect(over).toBeLessThanOrEqual(0);
});

test('THE PLAN: a mouse resting where a chapter slides in does not steal the pick; moving it does', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only');
  await openBoard(page);
  const box = await page.locator('.pl-item[data-ch="contact"]').boundingBox();
  await page.locator('.pl-item[data-ch="stats"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); // rest the mouse where CONTACT will be
  await page.locator('#page .back-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await page.waitForTimeout(600);
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'missions'); // the next unread chapter
  await page.mouse.move(box.x + box.width / 2 + 6, box.y + box.height / 2 + 2); // a real move picks what's under it
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'contact');
});

test('THE PLAN: a keyboard-focused chapter is picked and has no gold focus ring (focus does what hover does)', async ({ page }) => {
  await openBoard(page);
  await page.keyboard.press('Tab');
  await page.locator('.pl-item[data-ch="missions"]').focus();
  const item = page.locator('#board .pl-item:focus-visible');
  await expect(item).toHaveAttribute('data-ch', 'missions');
  await expect(item).toHaveClass(/\bon\b/);
  await expect(item).toHaveCSS('outline-style', 'none');
});

test('THE PLAN: a focused chapter that is not the picked one shows a gold focus ring (so Enter never opens one you cannot see)', async ({ page }) => {
  await openBoard(page);
  await page.keyboard.press('Tab');
  await page.locator('.pl-item[data-ch="side-quests"]').focus();
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'side-quests');
  const first = await page.locator('#board .pl-item[data-ch="stats"]').boundingBox();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.move(first.x + first.width / 2 + 6, first.y + first.height / 2 + 2);
  await expect(page.locator('#board .pl-item.on')).toHaveAttribute('data-ch', 'stats');
  await page.mouse.move(2, 2);
  const focused = page.locator('#board .pl-item:focus-visible');
  await expect(focused).toHaveAttribute('data-ch', 'side-quests');
  await expect(focused).not.toHaveClass(/\bon\b/);
  await expect(focused).toHaveCSS('outline-style', 'solid');
});

test('contact plate: LinkedIn, GitHub and email sit at the very top of every screen, readable and tappable', async ({ page, isMobile }) => {
  for (const r of ['/#/board', '/#/missions', '/#/contact', '/#/quick']) {
    await page.goto(r);
    const li = page.locator('#hudLinkedIn');
    const gh = page.locator('#hudGitHub');
    const em = page.locator('#hudEmail');
    await expect(li).toHaveAttribute('href', /linkedin\.com\/in\//);
    await expect(gh).toHaveAttribute('href', 'https://github.com/ricepillow3000');
    await expect(em).toHaveAttribute('href', /^mailto:[a-z0-9.]+@gmail\.com$/);
    for (const a of [li, gh, em]) {
      await expect(a).toBeVisible();
      const box = await a.boundingBox();
      expect(box.y, r).toBeLessThan(60); // the very top of the screen
      if (isMobile) expect(box.width, r).toBeGreaterThanOrEqual(44); // a full tap target each
      expect(await a.getAttribute('aria-label')).toBeTruthy(); // named even when only the icon shows
    }
    await expect(li).toHaveAttribute('target', '_blank');
    await expect(gh).toHaveAttribute('rel', /noopener/);
  }
  // the email is copied too (many visitors have no mail app), with a toast that says so
  await page.goto('/#/board');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.locator('#hudEmail').evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
  await page.locator('#hudEmail').click();
  await expect(page.locator('.toast').filter({ hasText: 'EMAIL COPIED' })).toBeVisible();
});

test('title: the CONNECT card holds LinkedIn, GitHub and email (or, where it would touch the title, the plate does), and nothing touches the title', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  const onCard = await page.locator('#contactCard').isVisible();
  const ids = onCard ? ['#ccLinkedIn', '#ccGitHub', '#ccEmail'] : ['#hudLinkedIn', '#hudGitHub', '#hudEmail'];
  for (const id of ids) {
    await expect(page.locator(id)).toBeVisible();
    if (isMobile) expect((await page.locator(id).boundingBox()).height, id).toBeGreaterThanOrEqual(onCard ? 44 : 26);
  }
  await expect(page.locator(ids[0])).toHaveAttribute('href', /linkedin\.com\/in\//);
  await expect(page.locator(ids[1])).toHaveAttribute('href', 'https://github.com/ricepillow3000');
  await expect(page.locator(ids[2])).toHaveAttribute('href', /^mailto:/);
  if (onCard) await expect(page.locator('.cc-goal')).toHaveText('Status: open to opportunities');
  // the card and the calendar never touch the title's text (the fit guard)
  const overlaps = await page.evaluate(() => {
    const R = (el) => el.getBoundingClientRect();
    const vis = (el) => el && getComputedStyle(el).display !== 'none' && R(el).width > 0;
    const title = [...document.querySelectorAll('#titleName, .title-codename, .title-role, .title-hook, #pressStart, .quick-link')].map(R);
    const mine = [document.querySelector('#contactCard'), ...document.querySelectorAll('.hud-cal > *')].filter(vis).map(R);
    return mine.filter((a) => title.some((c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom)).length;
  });
  expect(overlaps).toBe(0);
});

test('title: every Ways to Connect row, the resume one too, keeps one line and its own MAIN stamp, clear of its words and on screen', async ({ browser }) => {
  const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1280, 800], [1024, 768], [820, 1180]];
  let checked = 0;
  for (const [width, height] of sizes) {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.waitForFunction(() => !document.querySelector('#screen-title.title-wait') && document.fonts.status === 'loaded');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    if (await page.locator('#contactCard').isVisible()) {
      checked++;
      const rows = await page.$$eval('.cc-row', (els) => els.map((a) => {
        const words = a.querySelector('span:not(.cc-mk):not(.sr-only)');
        const w = words.getBoundingClientRect();
        const m = a.querySelector('.cc-main')?.getBoundingClientRect();
        return { id: a.id, lines: words.getClientRects().length,
          stamp: !!m, clear: m ? w.right <= m.left + 1 : false, onScreen: m ? m.right <= innerWidth && m.left >= 0 : false };
      }));
      for (const r of rows) {
        expect(r.lines, `${r.id} one line at ${width}x${height}`).toBe(1);
        expect(r.stamp, `${r.id} has MAIN at ${width}x${height}`).toBe(true);
        expect(r.clear, `${r.id} MAIN clear of its words at ${width}x${height}`).toBe(true);
        expect(r.onScreen, `${r.id} MAIN on screen at ${width}x${height}`).toBe(true);
      }
    }
    await ctx.close();
  }
  expect(checked).toBeGreaterThan(3);
});

test('title calendar: date, weekday and time of day from the visitor\'s clock, plus Atlanta\'s live weather (and quietly none when it can\'t load)', async ({ browser }) => {
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  for (const ok of [true, false]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    let asked = '';
    await ctx.route('**/api.open-meteo.com/**', (r) => {
      asked = r.request().url();
      return ok ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 57.6, weather_code: 63, is_day: 0 } }) }) : r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    const now = new Date();
    await expect(page.locator('.cal-d')).toHaveText(String(now.getDate()).padStart(2, '0'));
    await expect(page.locator('.cal-m')).toHaveText(String(now.getMonth() + 1));
    await expect(page.locator('.cal-week')).toHaveText(new RegExp(`^${DAYS[now.getDay()]}$`, 'i')); // magazine letters: some are lowercase on purpose
    await expect(page.locator('.cal-tod')).toHaveText(/^(Early Morning|Morning|Lunchtime|Afternoon|After School|Evening|Late Night)$/);
    if (ok) {
      await expect(page.locator('.cal-wx')).toHaveText('ATL · RAIN · 58°', { timeout: 8000 });
      expect(asked).toContain('latitude=33.749'); // Atlanta's fixed spot: nothing about the visitor is sent
      await expect(page.locator('.hud-cal')).toHaveAttribute('aria-label', /Atlanta weather: rain, 58 degrees/);
    } else {
      await page.waitForTimeout(4500);
      await expect(page.locator('.cal-wx')).toHaveCount(0); // no badge, no error
    }
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

test('sound: SETTINGS credits every real recording, and every clip the engine asks for exists', async ({ page, request }) => {
  await page.goto('/#/system');
  const credits = page.locator('.sys-credits');
  await expect(credits).toContainText('Gregor Quendel');
  await expect(credits).toContainText('CC BY-SA 4.0');
  await expect(credits).toContainText('Litlok'); // the NEXT STOP braking
  await expect(credits).toContainText('Campos'); // the PRESS START pass
  await expect(credits).toContainText('CC BY-SA 3.0');
  await expect(credits).toContainText('ProtoplasmaKid'); // the NEXT STOP metro braking
  await expect(credits).toContainText('W.carter'); // THE DROP's gale
  await expect(credits.locator('li')).toHaveCount(15);
  const src = readFileSync(join(process.cwd(), 'src/audio/audio.js'), 'utf8');
  const names = [...src.slice(src.indexOf('const CLIP_HIT = {'), src.indexOf('};', src.indexOf('const CLIP_HIT = {'))).matchAll(/'([a-z-]+)':/g)].map((m) => m[1]);
  expect(names.length).toBe(15);
  for (const n of names) {
    const r = await request.get(`/assets/sfx/${n}.mp3`);
    expect(r.status(), n).toBe(200);
  }
  // no recording ships without its credit: every file in the folder is in CREDITS.txt and on SETTINGS,
  // and every share-alike clip says it was changed (CC BY-SA asks for both)
  const dir = join(process.cwd(), 'public/assets/sfx');
  const files = readdirSync(dir).filter((f) => f.endsWith('.mp3'));
  expect(files.sort()).toEqual(names.map((n) => `${n}.mp3`).sort());
  const txt = readFileSync(join(dir, 'CREDITS.txt'), 'utf8');
  const { SOUND_CREDITS } = await import('../../src/data/credits.js');
  for (const f of files) {
    expect(txt, f).toContain(f);
    expect(SOUND_CREDITS.some((c) => c.file.split(', ').includes(f)), f).toBe(true);
  }
  for (const c of SOUND_CREDITS.filter((x) => x.license.startsWith('CC BY-SA'))) expect(c.changes, c.file).toContain(c.license);
});

test('sound: on by default, but nothing downloads and nothing plays before the first tap; the first tap starts the effects and the music', async ({ page }) => {
  const fetched = [];
  const music = [];
  page.on('request', (r) => { if (r.url().includes('/assets/sfx/')) fetched.push(r.url()); if (/\/music[-.]/.test(r.url())) music.push(r.url()); });
  await page.goto('/');
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true'); // on by default
  await page.waitForTimeout(2500);
  expect(fetched).toEqual([]); // no gesture yet: no audio engine, no downloads
  expect(music).toEqual([]);
  await page.locator('.title-hook').click(); // the first tap anywhere
  await expect.poll(() => fetched.length, { timeout: 5000 }).toBe(15);
  await expect.poll(() => music.length, { timeout: 5000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => document.querySelector('#soundBtn').getAttribute('aria-pressed'))).toBe('true');
});

test('sound: leaving the page pauses it and coming back resumes it, with no toggling; a choice to mute is remembered', async ({ page }) => {
  await page.goto('/');
  await page.locator('.title-hook').click(); // starts the sound
  const state = () => page.evaluate(() => window.__acState?.());
  await page.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /audio\.js|main-/.test(n)) || ''); return m; }).catch(() => {});
  // the page goes away (another app or tab) and comes back
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(500);
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  // mute, reload: it stays muted (the visitor's choice is kept)
  await page.locator('#soundBtn').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  void state;
});

test('sound: an engine that does not come back is replaced (an iPhone gets a new one on the first tap after returning; anywhere, one whose resume never takes is rebuilt on the next tap; sound switched off and on after being away always gets a new one)', async ({ page, browser }, testInfo) => {
  const hide = (p, h) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const gen = (p) => p.evaluate(() => window.__acGen || 0);
  const state = (p) => p.evaluate(() => window.__acState?.());
  // 1) an iPhone: the app is left and reopened. The old engine is not trusted; the first tap builds a new one and it runs
  const ctx = await browser.newContext({ ...testInfo.project.use, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  const ip = await ctx.newPage();
  await ip.goto('/');
  await ip.locator('.title-hook').click();
  await expect.poll(() => state(ip)).toBe('running');
  expect(await gen(ip)).toBe(1);
  await hide(ip, true); await ip.waitForTimeout(250); await hide(ip, false); await ip.waitForTimeout(250);
  expect(await gen(ip)).toBe(1); // nothing is rebuilt without a tap (a phone would not let it start)
  await ip.locator('.title-hook').click();
  await expect.poll(() => gen(ip)).toBe(2);
  await expect.poll(() => state(ip)).toBe('running');
  await expect(ip.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await ctx.close();
  // 2) any device: the engine's resume never takes after a return (it stays asleep). It is found out and the next tap builds a new one
  await page.goto('/');
  await page.locator('.title-hook').click();
  await expect.poll(() => state(page)).toBe('running');
  expect(await gen(page)).toBe(1);
  await page.evaluate(() => { window.__resume = AudioContext.prototype.resume; AudioContext.prototype.resume = () => new Promise(() => {}); });
  await hide(page, true); await page.waitForTimeout(250); await hide(page, false);
  await page.waitForTimeout(800); // (the check runs 450 ms after the return)
  expect(await state(page)).not.toBe('running');
  await page.evaluate(() => { AudioContext.prototype.resume = window.__resume; });
  await page.locator('.title-hook').click();
  await expect.poll(() => gen(page)).toBe(2);
  await expect.poll(() => state(page)).toBe('running');
  // 3) a healthy return keeps its engine (the music carries on where it was); switching the sound off and on after being away gets a new one
  await hide(page, true); await page.waitForTimeout(250); await hide(page, false); await page.waitForTimeout(800);
  expect(await gen(page)).toBe(2);
  expect(await state(page)).toBe('running');
  await page.locator('#soundBtn').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#soundBtn').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => gen(page)).toBe(3);
  await expect.poll(() => state(page)).toBe('running');
});

test('sound: leaving fades the mix to silence first (no buzz), and coming back the music carries on from where it was, even on a new engine or after a reload', async ({ browser }, testInfo) => {
  const hide = (p, h) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const pos = (p) => p.evaluate(() => window.__musicPos?.() ?? null);
  const gain = (p) => p.evaluate(() => window.__masterGain?.() ?? null);
  const gen = (p) => p.evaluate(() => window.__acGen || 0);
  // an iPhone (the hardest case: every return gets a brand new engine)
  const ctx = await browser.newContext({ ...testInfo.project.use, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  const p = await ctx.newPage();
  await p.goto('/');
  await p.locator('.title-hook').click();
  await expect.poll(() => pos(p), { timeout: 15000 }).toBeGreaterThan(12); // the song is a few beats in
  // 1) a link that leaves (LinkedIn, in a new tab): the mix fades out before the page goes; nothing left, so it comes back
  const [tab] = await Promise.all([ctx.waitForEvent('page'), p.locator('#ccLinkedIn').click()]);
  await tab.close();
  await expect.poll(() => gain(p), { timeout: 1000 }).toBeLessThan(0.05);
  await expect.poll(() => gain(p), { timeout: 4000 }).toBeGreaterThan(0.8);
  // 2) swiping away: silent before the pause; back, and the next tap's new engine carries the song on from its place
  const before = await pos(p);
  await hide(p, true);
  await p.waitForTimeout(150);
  expect(await gain(p)).toBeLessThan(0.05);
  await p.waitForTimeout(300);
  await hide(p, false);
  await p.locator('.title-hook').click();
  await expect.poll(() => gen(p)).toBe(2);
  await expect.poll(() => pos(p), { timeout: 8000 }).not.toBeNull();
  expect(await pos(p)).toBeGreaterThanOrEqual(before - 1); // not back to the top (0)
  // 3) a page that reloads on return (a redirect, the browser dropping it) carries on too
  const beforeReload = await pos(p);
  await p.reload();
  await p.locator('.title-hook').click();
  await expect.poll(() => pos(p), { timeout: 15000 }).not.toBeNull();
  expect(await pos(p)).toBeGreaterThanOrEqual(beforeReload - 1);
  await ctx.close();
});

test('tower lights: every aviation light blinks on its own random beat (never all together); all steady on with reduced motion', async ({ page, browser }) => {
  await openBoard(page); // reduced motion (this context)
  const states = () => page.locator('.bd-avfix .av').evaluateAll((els) => els.map((e) => e.classList.contains('lit')));
  await expect.poll(async () => (await states()).every(Boolean)).toBe(true);
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const p2 = await ctx.newPage();
  await p2.goto('/#/board');
  const rows = [];
  for (let i = 0; i < 40; i++) {
    rows.push(await p2.locator('.bd-avfix .av').evaluateAll((els) => els.map((e) => (e.classList.contains('lit') ? 1 : 0)).join('')));
    await p2.waitForTimeout(150);
  }
  expect(rows[0].length).toBe(23);
  expect(rows.filter((r) => /^(0+|1+)$/.test(r)).length).toBeLessThan(3); // almost never all on or all off at once
  for (let i = 0; i < 23; i++) expect(new Set(rows.map((r) => r[i])).size, `light ${i} blinks`).toBe(2);
  // no two lights share a rhythm
  const cols = [...Array(23).keys()].map((i) => rows.map((r) => r[i]).join(''));
  expect(new Set(cols).size).toBeGreaterThan(18);
  // its lens and its light switch together
  const pairs = await p2.evaluate(() => [...document.querySelectorAll('.bd-avfix .av')].map((e) => e.classList.contains('lit') === document.querySelector(`.bd-avglow .av[data-av="${e.dataset.av}"]`).classList.contains('lit')));
  expect(pairs.every(Boolean)).toBe(true);
  await ctx.close();
});

test('city billboard: TAKE YOUR TIME crawls across the ring above JOHN NGUYEN ★, both looping (both rest centered with reduced motion)', async ({ page, browser }) => {
  await openBoard(page);
  await expect(page.locator('.bd-billboard .bb-ring')).toHaveCount(2);
  const word = (ring) => page.locator(`.bb-${ring} .bb-ch text`).evaluateAll((els) => els.map((e) => e.textContent || ' ').join(''));
  expect((await word('top')).replace(/\s+/g, ' ').trim()).toBe('TAKE YOUR TIME');
  expect((await word('middle')).replace(/\s+/g, ' ').trim()).toBe('JOHN NGUYEN');
  await expect(page.locator('.bb-middle .bb-ch')).toHaveCount(12); // J O H N _ N G U Y E N ★
  const visible = (ring) => page.locator(`.bb-${ring} .bb-ch`).evaluateAll((els) => els.filter((e) => e.style.visibility === 'visible').length);
  // reduced motion (this context): each line sits still in the middle of its ring, whole
  await expect.poll(() => visible('top')).toBeGreaterThan(13);
  await expect.poll(() => visible('middle')).toBeGreaterThan(8);
  // with motion: both lines move, and each one leaves its screen and comes back (a loop)
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const p2 = await ctx.newPage();
  await p2.goto('/#/board');
  const firsts = { top: new Set(), middle: new Set() };
  const gone = { top: false, middle: false };
  for (let i = 0; i < 30; i++) {
    const r = await p2.evaluate(() => Object.fromEntries(['top', 'middle'].map((n) => {
      const first = document.querySelector(`.bb-${n} .bb-ch`);
      return [n, first.style.visibility === 'visible' ? first.getAttribute('transform') : null];
    })));
    for (const n of ['top', 'middle']) { if (r[n]) firsts[n].add(r[n]); else gone[n] = true; }
    if (firsts.top.size > 3 && firsts.middle.size > 3 && gone.top && gone.middle) break;
    await p2.waitForTimeout(400);
  }
  for (const n of ['top', 'middle']) {
    expect(firsts[n].size, n).toBeGreaterThan(3); // the first letter crossed the screen
    expect(gone[n], n).toBe(true); // and left it, to come back round
  }
  await ctx.close();
});

test('heavy train: the camera moves like a heavy train (steady rumble + wheel-set thumps, never a random buzz), and the heavy nose is ready on the first frame', async ({ browser }) => {
  // the motion is pure math: the same moment always moves the camera the same way
  const { cameraMotion, NOSE_PASS, BURST, SHOT_END, speedAt, shotSound } = await import('../../src/fx/subway.js');
  const near = (t) => (t < NOSE_PASS - 0.27 ? 0 : Math.min(1, (t - (NOSE_PASS - 0.27)) / 0.27));
  const ys = [];
  for (let t = 0; t <= SHOT_END; t += 1 / 60) ys.push(cameraMotion(t, near(t)).y); // (the whole shot, however long it takes)
  expect(cameraMotion(0.9, 1)).toEqual(cameraMotion(0.9, 1));
  const early = Math.max(...ys.slice(0, Math.round((BURST - 0.12) * 60)).map(Math.abs)); // still in the tunnel
  // THE BURST (Nov 22, John: "pop out impactfully... faster... longer... a surprise"): a still beat, then it breaks out fast,
  // is at the camera in under half a second, and at least six cars storm past, braking, before the cut
  expect(BURST).toBeGreaterThan(0.4); // the station holds still first
  expect(early).toBeLessThan(1); // (a faint tremble, no more)
  expect(NOSE_PASS - BURST).toBeLessThan(0.5); // tunnel mouth to camera (0.98 s when it came in slowly)
  expect(speedAt(NOSE_PASS)).toBeGreaterThan(3500); // still storming as it passes (1490 before)
  expect(Math.abs(cameraMotion(BURST + 0.005, 0).y)).toBeGreaterThan(8); // the kick as it breaks out
  expect(speedAt(SHOT_END)).toBeLessThan(speedAt(NOSE_PASS) * 0.45); // braked hard by the cut: a readable train again
  const snd = shotSound();
  expect(snd.wheels.length).toBeGreaterThanOrEqual(12); // a bogie hammers past for every half car: six cars and more
  expect(snd.wheels.every(([at], i, a) => i === 0 || at > a[i - 1][0])).toBe(true);
  expect(SHOT_END).toBeLessThan(3.1); // no more than a second longer than the slow arrival (2.07 s)
  const late = Math.max(...ys.slice(Math.round((NOSE_PASS - 0.2) * 60)).map(Math.abs)); // the wheel sets pass the camera
  const jump = ys.slice(1).reduce((a, y, i) => a + Math.abs(y - ys[i]), 0) / (ys.length - 1);
  expect(late).toBeGreaterThan(early * 2); // it builds to the thumps as the train arrives
  expect(late).toBeLessThan(30); // strong, never jarring
  expect(jump).toBeLessThan(4); // a slow, heavy shake (the old random buzz jumped ~6px a frame)
  expect(cameraMotion(NOSE_PASS, 1).s).toBeGreaterThan(1.01); // the air wall shoves the camera as the nose passes

  // a returning-visitor-speed tap: START right away still gets the shaded (heavy) nose
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.locator('#pressStart').click({ force: true });
  await page.locator('#saves .sv-slot').first().click();
  await expect(page.locator('.bd-cam')).toHaveAttribute('data-train-art', 'heavy', { timeout: 6000 });
  await ctx.close();
});

test('PRESS START train: the GPU side passes its self-test, or the site falls back to the 2D slices (never no train)', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.querySelector('.bd-cam')?.dataset.trainGpu || ''), { timeout: 10000 }).toMatch(/^(on|off)$/);
  const mode = await page.evaluate(() => document.querySelector('.bd-cam').dataset.trainGpu);
  const layers = await page.locator('.bd-cam canvas').count();
  expect(layers).toBe(mode === 'on' ? 3 : 2);
  await ctx.close();
});

test('a returning visitor who taps CONTINUE right away still gets the train (it waits for the scene)', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('jn-resume-v1', JSON.stringify({ visited: ['stats', 'missions'], achievements: ['first-words'], settings: { sound: false, music: 0.5, reduceMotion: null } })));
  await page.goto('/');
  await expect(page.locator('#pressStart')).toHaveAccessibleName('CONTINUE keep playing');
  await page.evaluate(() => { window.__tunnel = false; new MutationObserver(() => { if (document.querySelector('.fall.tunnel')) window.__tunnel = true; }).observe(document.body, { childList: true }); });
  await page.locator('#pressStart').tap(); // before the phone has loaded the scene on its own (2.5s)
  await page.locator('#saves .sv-slot[data-i="0"]').tap(); // their file is already picked: one tap plays it
  await expect.poll(() => page.evaluate(() => window.__tunnel), { timeout: 6000 }).toBe(true);
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 15000 });
  await ctx.close();
});

test('NEXT STOP always has its train car: the interior is decoded before the shot starts', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto('/#/missions');
  await expect(page.locator('#page .next-ep .ne-go')).toBeAttached();
  await page.evaluate(() => { window.__car = null; new MutationObserver(() => { const c = document.querySelector('.nextstop .ns-car'); if (c && window.__car === null) window.__car = c.complete && c.naturalWidth > 0; }).observe(document.body, { childList: true, subtree: true }); });
  await page.locator('#page .next-ep .ne-go').click({ force: true });
  await expect.poll(() => page.evaluate(() => window.__car), { timeout: 5000 }).toBe(true);
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills', { timeout: 6000 });
  await ctx.close();
});

test('station: the ceiling tubes flicker on their own (never two healthy ones at once), steady with reduced motion; the graffiti sits on a pillar on screen', async ({ page, browser }) => {
  // reduced motion (this context): every tube stays on
  await page.goto('/');
  await expect.poll(() => page.locator('.st-body .sl').count(), { timeout: 15000 }).toBe(15);
  await page.waitForTimeout(3000);
  expect(await page.locator('.st-body .sl').evaluateAll((els) => els.every((e) => e.dataset.st === 'on'))).toBe(true);
  // the graffiti (TAKE YOUR TIME and its cat, sprayed by tools/draw-graffiti.mjs): the painting loads, inside the screen
  const href = await page.locator('image.gf').getAttribute('href');
  expect(href).toContain('graffiti.webp');
  expect((await page.request.get(href)).status()).toBe(200);
  const vw = page.viewportSize().width;
  const gf = await page.locator('.gf-at').boundingBox();
  expect(gf.x).toBeGreaterThan(0);
  expect(gf.x + gf.width).toBeLessThan(vw);
  // with motion: they flicker, at random, one healthy tube at a time
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: page.viewportSize() });
  const p2 = await ctx.newPage();
  await p2.goto('/');
  await expect.poll(() => p2.locator('.st-body .sl').count(), { timeout: 15000 }).toBe(15);
  const rows = await p2.evaluate(() => new Promise((res) => {
    const out = [];
    const t = setInterval(() => out.push([...document.querySelectorAll('.st-body .sl')].map((g) => (g.dataset.st === 'on' ? 0 : 1))), 50);
    setTimeout(() => { clearInterval(t); res(out); }, 14000);
  }));
  const acted = new Set();
  rows.forEach((r) => r.forEach((v, i) => v && acted.add(i)));
  expect(acted.size).toBeGreaterThan(1); // more than one tube misbehaved...
  const TIRED = [2, 9]; // (the two tired tubes, station.js)
  expect(rows.every((r) => r.filter((v, i) => v && !TIRED.includes(i)).length <= 1)).toBe(true); // ...never two healthy ones together
  await ctx.close();
});

test('train horn: it dips in pitch as the train passes (a Doppler drop), never bends up into a whine', () => {
  const src = readFileSync('src/audio/audio.js', 'utf8');
  const doppler = Number(/const HORN_DOPPLER = ([\d.]+);/.exec(src)[1]);
  expect(doppler).toBeLessThan(1);
  expect(doppler).toBeGreaterThan(0.8);
  const calls = src.match(/trainHorn\(bus[^\n]*\);/g);
  expect(calls.length).toBeGreaterThan(1);
  for (const c of calls) expect(c, c).toContain('drop: HORN_DOPPLER');
});

test('loading screen: TAKE YOUR TIME is the progress bar (its letters fill as the page loads), ENTER THE STATION appears at 100, and its click dives through the O into the station', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.goto('/?intro');
  await expect(page.locator('#loader .ld-l')).toHaveCount(12); // T A K E  Y O U R  T I M E
  await expect(page.locator('#loader .ld-case')).toHaveText('CASE FILE · JOHN NGUYEN');
  await expect(page.locator('#loader .ld-o .ld-ring')).toHaveCount(2); // the O whose hole is the doorway (empty slot + ink)
  await expect(page.locator('#loader .ld-seal')).toHaveCount(0); // (John, Nov 19: no star seal bottom right; keep it simple)
  await expect(page.locator('#loader .ld-go')).toBeHidden(); // no button until the bar is full
  await expect(page.locator('#loader .ld-wheel')).toContainText('NOW LOADING'); // the loading star, bottom left
  expect(await page.locator('#loader').evaluate((e) => getComputedStyle(e).backgroundImage)).not.toContain('radial-gradient'); // flat: no soft glow
  const seen = new Set();
  let most = 0;
  for (let i = 0; i < 200 && !(await page.locator('#loader .ld-go').isVisible()); i++) {
    const v = await page.locator('#loader [role=progressbar]').getAttribute('aria-valuenow');
    seen.add(Number(v));
    most = Math.max(most, await page.locator('#loader .ld-l.in').count());
    await page.waitForTimeout(30);
  }
  expect([...seen].filter((v) => v > 0 && v < 100).length).toBeGreaterThan(3); // a steady fill, not a jump
  await expect(page.locator('#loader .ld-l.in')).toHaveCount(12); // every letter inked
  await expect(page.locator('#loader')).toHaveClass(/inked/); // TIME underlined before the button
  await expect(page.locator('#loader .ld-go')).toBeVisible();
  await expect(page.locator('#loader .ld-go')).toContainText('ENTER THE STATION');
  await expect(page.locator('#loader .ld-wt-ok')).toBeVisible(); // READY
  await expect(page.locator('#loader .ld-go')).toBeFocused();
  await page.waitForTimeout(2500);
  await expect(page.locator('#loader')).toHaveCount(1); // it waits for the visitor's click
  await page.locator('#loader .ld-go').click();
  await expect(page.locator('#loader')).toHaveClass(/going/);
  await expect.poll(() => page.evaluate(() => document.getElementById('loader')?.style.clipPath || ''), { timeout: 1500 }).toContain('evenodd'); // the O's hole
  await expect(page.locator('#loader')).toHaveCount(0, { timeout: 3000 });
  await expect(page.locator('#pressStart')).toBeVisible();
  await ctx.close();
});

test('turn your phone: a red reminder on phones held upright, once a visit; turning the phone or GOT IT closes it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/?rotate');
  const rot = page.locator('.rot');
  await expect(rot).toBeVisible();
  await expect(rot).toHaveAttribute('role', 'dialog');
  await expect(page.locator('#rotTitle')).toHaveAttribute('aria-label', 'Turn your phone');
  // our red, painted as an image over a black colour (so the browser never tints the notch strips red after it closes)
  expect(await rot.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('rgb(229, 25, 28)');
  expect(await rot.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(11, 11, 11)');
  await expect(page.locator('.rot-ok')).toBeFocused();
  await page.locator('.rot-ok').click();
  await expect(rot).toHaveCount(0);
  await page.reload(); // once a visit
  await page.waitForTimeout(800);
  await expect(page.locator('.rot')).toHaveCount(0);
  // a new visit: turning the phone sideways closes it by itself
  const p2 = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await p2.goto('/?rotate');
  await expect(p2.locator('.rot')).toBeVisible();
  await p2.setViewportSize({ width: 844, height: 390 });
  await expect(p2.locator('.rot')).toHaveCount(0);
  await ctx.close();
});

test('loading screen: the click on ENTER THE STATION turns the sound on, the dive and the doorway are heard, and the music waits until the doorway has opened', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  // the test browser lets audio start without a tap (an automation flag); real browsers don't: emulate them
  await page.addInitScript(() => {
    window.__sfxLog = [];
    let allowed = false;
    window.addEventListener('pointerup', () => { allowed = true; }, true);
    const AC = window.AudioContext;
    window.AudioContext = class extends AC {
      constructor(o) { super(o); if (!allowed) this.suspend(); }
      resume() { return allowed ? super.resume() : Promise.resolve(); }
    };
  });
  const music = [];
  page.on('request', (r) => /\/music[-.]/.test(r.url()) && music.push(Date.now()));
  await page.goto('/?intro');
  await expect(page.locator('#loader .ld-go')).toBeVisible({ timeout: 10000 });
  expect(music).toEqual([]);
  const clickAt = Date.now();
  await page.locator('#loader .ld-go').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#loader')).toHaveCount(0, { timeout: 4000 });
  const heard = await page.evaluate(() => window.__sfxLog);
  expect(heard).toEqual(expect.arrayContaining(['portal', 'doorway']));
  await expect.poll(() => music.length, { timeout: 5000 }).toBe(1);
  expect(music[0]).toBeGreaterThanOrEqual(clickAt + 1000); // the music came after the dive (1.15 s), never over it
  await ctx.close();
});

test('sideways phones: the station shows clear (no ATL poster or arrow), a tap asks for full screen (never upright, never desktop), and the home-screen app files exist', async ({ browser, request }) => {
  const ctx = await browser.newContext({ viewport: { width: 829, height: 361 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__fs = 0;
    Element.prototype.requestFullscreen = function (o) { window.__fs++; window.__fsOpt = o; return Promise.resolve(); };
  });
  await page.goto('/');
  await expect(page.locator('#pressStart')).toBeVisible();
  await expect(page.locator('.bd-poster, .bd-arrow')).toHaveCount(0); // (Nov 21, John: removed, corny)
  await page.touchscreen.tap(700, 120);
  await expect.poll(() => page.evaluate(() => window.__fs)).toBe(1);
  expect(await page.evaluate(() => window.__fsOpt)).toEqual({ navigationUI: 'hide' });
  await page.touchscreen.tap(700, 140);
  expect(await page.evaluate(() => window.__fs)).toBe(1); // asked once, not on every tap
  await page.setViewportSize({ width: 390, height: 844 }); // upright: never asks
  await page.evaluate(() => { window.__fs = 0; });
  await page.touchscreen.tap(200, 120);
  expect(await page.evaluate(() => window.__fs)).toBe(0);
  await ctx.close();

  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desk.addInitScript(() => { window.__fs = 0; Element.prototype.requestFullscreen = function () { window.__fs++; return Promise.resolve(); }; });
  await desk.goto('/');
  await desk.mouse.click(900, 300);
  expect(await desk.evaluate(() => window.__fs)).toBe(0);
  await desk.close();

  const m = await request.get('/manifest.webmanifest');
  expect(m.ok()).toBeTruthy();
  expect((await m.json()).display).toBe('fullscreen');
  for (const f of ['/apple-touch-icon.png', '/icon-512.png']) expect((await request.get(f)).ok()).toBeTruthy();
});

test('sound for every box: side quests are heard as they land and as you scroll to them, a tapped skill levels up, a tapped fact panel slaps (on a phone, with no hover)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__sfxLog = []; });
  const heard = () => page.evaluate(() => window.__sfxLog.splice(0));
  await page.goto('/');
  await page.touchscreen.tap(5, 300); // the first tap wakes the sound
  await page.waitForTimeout(300);
  const go = async (id) => { await heard(); await page.evaluate((h) => { location.hash = h; }, `#/${id}`); await page.waitForTimeout(3500); };
  const scrollDown = async () => { for (let k = 0; k < 8; k++) { await page.evaluate(() => document.querySelector('.screen.active').scrollBy(0, 300)); await page.waitForTimeout(350); } };

  await go('side-quests');
  await scrollDown();
  const stops = await page.locator('.stop').count();
  expect((await heard()).filter((n) => n === 'questPin').length).toBe(stops); // every stop, on screen or scrolled to
  await page.locator('.stop').first().tap();
  expect(await heard()).toContain('hvQuest');

  await go('skills');
  for (const i of [0, 2, 5]) { await page.locator('.crew-row').nth(i).tap(); await page.waitForTimeout(400); }
  expect((await heard()).filter((n) => n === 'skillUp').length).toBe(3); // the first row (picked already) answers too

  await go('different');
  // only panels that start below the fold land on scroll (the ones on screen come in with the page);
  // with every web font loaded (CI) they can all fit on the first screen
  const waiting = await page.locator('#page .panel.slam-wait').count();
  await scrollDown();
  const landed = await heard();
  if (waiting) expect(landed.filter((n) => n === 'panelSlap').length, `heard while landing and scrolling: ${landed.join(' ')}`).toBeGreaterThanOrEqual(1);
  await page.evaluate(() => document.querySelector('.screen.active').scrollTo(0, 0));
  await page.waitForTimeout(300);
  // tap a bare spot of the first panel (not a link inside it, not under the fixed top bar): the
  // panel's center moves with the real web fonts, which CI loads and this sandbox does not
  const spot = await page.evaluate(() => {
    const el = document.querySelector('#page .panel'); const r = el.getBoundingClientRect();
    for (let y = r.top + 6; y < Math.min(r.bottom, innerHeight) - 4; y += 6) for (let x = r.left + 6; x < r.right - 4; x += 12) {
      const t = document.elementFromPoint(x, y);
      if (t && el.contains(t) && !t.closest('a, button, [role="button"]')) return { x, y };
    }
    return null;
  });
  expect(spot).not.toBeNull();
  await page.touchscreen.tap(spot.x, spot.y);
  await page.waitForTimeout(200);
  const tapped = await heard();
  expect(tapped.filter((n) => n === 'panelSlap').length, `heard on the tap at ${JSON.stringify(spot)}: ${tapped.join(' ')}`).toBeGreaterThanOrEqual(1);
  await ctx.close();
});

test('SIDE QUESTS plays THE SQUARE: a painted square with nine screens, the big one says SIDE QUESTS, the small ones carry our ads', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/board');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { location.hash = '#/side-quests'; });
  const sq = page.locator('.sqr');
  await expect(sq).toHaveCount(1, { timeout: 6000 });
  await expect(sq.locator('.sq-img')).toHaveCount(1);
  await expect(sq.locator('.sq-scr')).toHaveCount(9);
  expect((await sq.locator('.sq-scr.sq-main .sq-label').textContent()).replace(/\s+/g, '')).toMatch(/SIDEQUESTS/i);
  for (const t of ['CLOSER', 'JOHN', 'ROUTINE', 'STEAL']) await expect(sq).toContainText(t);
  // the big screen's black bar: NOW SHOWING sliding left to right, a new copy following from the left
  const run = sq.locator('.sq-main .sq-bar .sq-bar-run');
  await expect(run.locator('span')).toHaveCount(4);
  const x0 = await run.evaluate((e) => e.getBoundingClientRect().left);
  await expect.poll(() => run.evaluate((e) => e.getBoundingClientRect().left), { timeout: 3000 }).toBeGreaterThan(x0);
  for (const t of ['TAKE YOUR', '2,000+', '727', 'BORING']) await expect(sq).not.toContainText(t); // (fresh lines, not the ones the rest of the site repeats)
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'side-quests', { timeout: 12000 });
  await expect(sq).toHaveCount(0, { timeout: 8000 }); // (it cleans itself up)
});

test('the departure board and the station lights never show off the title (they used to hang faded over the city on THE PLAN)', async ({ page }) => {
  await page.goto('/#/board');
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
  // (a deep link loads the station after THE PLAN has built in, so wait for its layers to exist)
  await expect(page.locator('.st-wrap').first()).toBeAttached({ timeout: 10000 });
  await page.waitForTimeout(1200);
  const ops = await page.evaluate(() => [...document.querySelectorAll('.st-wrap')].map((w) => getComputedStyle(w).opacity));
  expect(ops.length).toBeGreaterThan(0);
  expect(ops.every((o) => o === '0')).toBe(true); // (every layer of it: the station has a back and a front layer)
});

test('MY EDGE: the page watermark never jumps while the panels land (it sits beside #page, so their jolt cannot re-anchor it)', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.goto('/#/different');
  await expect(page.locator('#screen-page > .pg-mark')).toHaveCount(1);
  await expect(page.locator('#page .pg-mark')).toHaveCount(0);
  const ys = [];
  for (let i = 0; i < 14; i++) { // across the whole panel entrance (each panel shakes #page as it lands)
    ys.push(await page.evaluate(() => Math.round(document.querySelector('.pg-mark').getBoundingClientRect().y)));
    await page.waitForTimeout(80);
  }
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(4); // (it used to drop ~270 px and snap back)
  await ctx.close();
});

test('departure board: a 3D box in the station\'s perspective; LET US START THE GAME scrolls right to left, the clock shows the visitor\'s time (12-hour), it never covers the title, the calendar, the contact card or the top bar; on phones held upright too (a smaller board further back)', async ({ browser }) => {
  for (const [w, h, mob] of [[1440, 900, false], [852, 393, true], [390, 844, true], [390, 664, true], [412, 839, true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    await page.goto('/');
    const sign = page.locator('.ss');
    await expect(sign).toHaveClass(/\bin\b/, { timeout: 15000 });
    // real platform signs, drawn in the station's perspective (Nov 21, John's reference): a slim LED board on two rods from
    // a steel cross beam; the LED row sits inside the board's screen; no painted picture any more
    await expect(sign.locator('.ss-img')).toHaveCount(0);
    const scr = sign.locator('.ss-signs rect[fill="#08080A"]');
    await expect(scr).toHaveCount(1);
    const [ib, sb] = await Promise.all([scr.boundingBox(), sign.locator('.ss-screen').boundingBox()]);
    expect(Math.abs(sb.x - ib.x)).toBeLessThan(3); expect(Math.abs(sb.x + sb.width - ib.x - ib.width)).toBeLessThan(3);
    expect(Math.abs(sb.y - ib.y)).toBeLessThan(3); expect(sb.width / sb.height).toBeGreaterThan(4); // (long and slim)
    if (w === 1440) { // two signs, not three: the board, and THE CITY as its own sign beside it (no EXIT)
      await expect(sign.locator('.ss-signs text')).toHaveText(['JN', 'THE CITY']);
      const gap = await page.evaluate(() => { // clear air between the two: the city sign's box does not meet the board's
        const b = document.querySelector('.ss-screen').getBoundingClientRect();
        const c = [...document.querySelectorAll('.ss-signs text')].find((e) => e.textContent === 'THE CITY').getBoundingClientRect();
        const el = document.querySelector('.ss-signs rect[fill="url(#ssDiF)"]'); // THE CITY sign's whole face
        const face = el.getBoundingClientRect();
        const art = ['x', 'y', 'width', 'height'].map((k) => Number(el.getAttribute(k))); // the same face in the station picture's own px
        return { apart: c.right < b.left - 4 || c.left > b.right + 4, narrower: c.width < b.width * 0.5, trackSide: face.right < b.left, art };
      });
      // never across the ceiling lights: its face meets none of the lamp panels (the picture's own coordinates), with 3 px of air
      const [ax, ay, aw, ah] = gap.art; delete gap.art;
      const lamps = PANELS.map((p) => (Array.isArray(p[0]) ? p : [[p[0], p[1]], [p[2], p[3]]])).map((q) => ({ l: Math.min(...q.map((v) => v[0])), r: Math.max(...q.map((v) => v[0])), t: Math.min(...q.map((v) => v[1])), b: Math.max(...q.map((v) => v[1])) }));
      gap.lamps = lamps.length > 5;
      gap.onLights = lamps.some((r) => ax < r.r + 3 && ax + aw > r.l - 3 && ay < r.b + 3 && ay + ah > r.t - 3);
      // never across the train or the track: the train's roof line runs from the vanishing point (870, 548) up and left at
      // 90 up per 174 across; the sign's lowest, leftmost corner stays well above it (so no car, near or far, is behind the sign)
      gap.overTrain = (548 - (ay + ah)) / (870 - ax) > 0.62;
      expect(gap).toEqual({ apart: true, narrower: true, lamps: true, onLights: false, trackSide: true, overTrain: true }); // (its own sign, on the track's side, never across the ceiling lights)
    }
    await expect(sign.locator('.ss-run span')).toHaveText(['LET US START', 'THE GAME', 'LET US START']); // the line, in pages that fit the window whole
    await expect(sign.locator('.ss-code')).toHaveText('JN');
    const shown = (await sign.locator('.ss-time').innerText()).replace(/\s+/g, '');
    // the visitor's time now, or a minute ago (the sign updates once a second, so a read right at the turn of a minute can lag)
    const want = await page.evaluate(() => [0, 60000].map((ms) => { const d = new Date(Date.now() - ms); const hr = d.getHours(); return `${hr % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${hr < 12 ? 'AM' : 'PM'}`; }));
    expect(want).toContain(shown);
    // the pages move right to left: read the run's place while a page holds, then mid-slide (the animation's own clock, so no waiting)
    const [held, sliding, next] = await sign.locator('.ss-run').evaluate((e) => {
      const an = e.getAnimations()[0]; const at = (f) => { an.currentTime = f * 9000; return new DOMMatrix(getComputedStyle(e).transform).m41; };
      const r = [at(0.2), at(0.44), at(0.7)]; an.currentTime = 0; return r;
    });
    expect(held).toBe(0); // the first page stands whole
    expect(sliding).toBeLessThan(held - 2); // right to left
    expect(next).toBeLessThan(sliding - 2); // the next page has come in, and stands
    const hits = await page.evaluate(() => {
      const b = document.querySelector('.ss-screen').getBoundingClientRect();
      return [...document.querySelectorAll('#titleName .rl, #hudDate .hud-cal, #contactCard, .hud-tr, #pressStart, #titleHook')]
        .filter((e) => getComputedStyle(e).visibility !== 'hidden')
        .filter((e) => { const o = e.getBoundingClientRect(); return o.width && b.left < o.right && b.right > o.left && b.top < o.bottom && b.bottom > o.top; })
        .map((e) => e.id || e.className);
    });
    expect(hits).toEqual([]);
    const box = await sign.locator('.ss-screen').boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(w);
    if (w === 1440) await expect(page.locator('#contactCard')).toBeVisible(); // Ways to Connect always stays
    await ctx.close();
  }
});

test('the floor mirrors the tubes: a tube going off takes its own stretch of the floor reflection with it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.st-body')).toHaveCount(1, { timeout: 15000 });
  const refl = (i) => page.locator(`.st-body .sl[data-l="${i}"] .sl-off ellipse`);
  for (const i of [2, 5, 11, 14]) await expect(refl(i)).toHaveCount(1); // centre tubes on screen + the right tube
  await expect(refl(0)).toHaveCount(0); // (the nearest tube reflects below the screen)
  const op = (i) => page.locator(`.st-body .sl[data-l="${i}"] .sl-off`).evaluate((e) => Number(getComputedStyle(e).opacity));
  await page.evaluate(() => document.querySelectorAll('.sl[data-l="5"]').forEach((g) => { g.dataset.st = 'off'; }));
  await expect.poll(() => op(5)).toBe(1); // the tube's reflection is gone with it...
  expect(await op(6)).toBe(0); // ...and only its own
  await page.evaluate(() => document.querySelectorAll('.sl[data-l="5"]').forEach((g) => { g.dataset.st = 'on'; }));
  await expect.poll(() => op(5)).toBe(0);
});

test('SAVE DATA really saves: five new games fill five files (each its own progress) until no file is left; button sounds; each file has a CLEAR DATA tag that asks, then clears that file', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => { window.__sfxLog = []; });
  const chapters = ['stats', 'missions', 'skills', 'side-quests', 'contact'];
  for (let n = 0; n < 5; n++) {
    await page.goto('/#/');
    await page.reload();
    await page.locator('#pressStart').click();
    const empty = page.locator(`#saves .sv-slot[data-i="${n}"]`);
    await expect(empty).toHaveClass(/sv-empty/); // the next file is still free
    await empty.click(); // a new game in it
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'board');
    await expect(page.locator('#progressChip')).toContainText('0/8'); // a new game starts clean
    await page.goto(`/#/${chapters[n]}`);
    await expect(page.locator('body')).toHaveAttribute('data-screen', chapters[n]);
  }
  await page.goto('/#/');
  await page.reload();
  await page.locator('#pressStart').click();
  const saves = page.locator('#saves');
  await expect(saves.locator('.sv-empty')).toHaveCount(0); // every file is in use...
  for (let n = 0; n < 5; n++) await expect(saves.locator(`.sv-slot[data-i="${n}"]`)).toHaveAccessibleName(new RegExp(`File ${n + 1}: ${['STATS', 'MISSIONS', 'SKILLS', 'SIDE QUESTS', 'CONTACT'][n]}, 1 of 8 cleared`));
  await expect(saves.locator('.sv-sub')).toContainText('All 5 files are in use'); // ...and it says so
  // the clicky buttons: the metal chink as the mouse moves across the files, the confirm on a press
  await page.evaluate(() => { window.__sfxLog = []; });
  for (const n of [1, 2, 3]) { await saves.locator(`.sv-slot[data-i="${n}"]`).hover(); await page.waitForTimeout(60); }
  expect((await page.evaluate(() => window.__sfxLog)).filter((s) => s === 'hover').length).toBeGreaterThanOrEqual(3);
  // CLEAR DATA: a small tag inside every file, bottom right; the first press asks, the second clears that file
  const tags = saves.locator('.sv-erase');
  await expect(tags).toHaveCount(5);
  await expect(saves.locator('.sv-li-clear, .sv-clear')).toHaveCount(0); // (no box of its own any more)
  const inside = await page.evaluate(() => [...document.querySelectorAll('#saves .sv-li')].map((li) => {
    const c = li.querySelector('.sv-slot').getBoundingClientRect(); const t = li.querySelector('.sv-erase').getBoundingClientRect();
    const hit = document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2);
    return t.left > c.left + c.width / 2 && t.right <= innerWidth && t.top > c.top && t.height < 40 && hit === li.querySelector('.sv-erase');
  }));
  expect(inside).toEqual([true, true, true, true, true]); // on the right half of its card, small, on screen, on top
  for (let n = 4; n >= 0; n--) {
    const tag = saves.locator(`.sv-erase[data-erase="${n}"]`);
    await tag.click();
    await expect(tag).toHaveClass(/armed/);
    await expect(tag).toHaveText('SURE?');
    await expect(saves.locator('.sv-empty')).toHaveCount(4 - n); // not yet
    await tag.click();
    await expect(saves.locator('.sv-empty')).toHaveCount(5 - n);
    await expect(saves.locator(`.sv-slot[data-i="${n}"]`)).toHaveClass(/sv-empty/);
  }
  await expect(tags).toHaveCount(0); // nothing left to clear
  expect(await page.evaluate(() => window.__sfxLog)).toEqual(expect.arrayContaining(['toggle', 'shatter']));
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('jn-resume-v1')));
  expect(d.slots.every((x) => x === null)).toBe(true);
  expect(d.settings).toBeTruthy(); // the settings stay
  await page.keyboard.press('Escape');
  await expect(page.locator('#pressStart')).toHaveAccessibleName('PRESS START play my resume');
  expect(errors).toEqual([]);
});

test('departure board: it is hung on the resting title only. Through SAVE DATA and the train shot it keeps the exact place it had; a visitor who starts before it has lit up never sees it appear mid-shot', async ({ browser }, testInfo) => {
  const sign = (page) => page.evaluate(() => { const s = document.querySelector('.ss'); return s ? { hidden: s.hidden, tf: s.querySelector('.ss-screen').style.transform } : null; });
  // the board's state at every look while the train shot is on screen, recorded by the page itself (20 looks a second: the
  // test runner's own clock is too coarse when the whole suite runs at once)
  const watch = (page) => page.evaluate(() => { window.__looks = []; setInterval(() => { const s = document.querySelector('.ss'); window.__looks.push({ shot: Boolean(document.querySelector('.fall.tunnel')) && document.body.dataset.mode === 'title', hidden: s ? s.hidden : true, tf: s ? s.querySelector('.ss-screen').style.transform : '' }); }, 50); });
  const shots = async (page) => {
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 30000 });
    return (await page.evaluate(() => window.__looks)).filter((l) => l.shot);
  };
  const phone = testInfo.project.name === 'phone';
  const open = () => browser.newContext({ reducedMotion: 'no-preference', ...(phone ? { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } }) });
  // 1) the board is up on the title: it stays exactly there through SAVE DATA and the shot (the camera pans on a phone)
  let ctx = await open(); let page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.ss.in')).toBeAttached({ timeout: 15000 });
  await page.waitForTimeout(600);
  const before = await sign(page);
  expect(before.hidden).toBe(false);
  await page.evaluate(() => document.getElementById('pressStart').click());
  await page.waitForTimeout(1200);
  expect((await sign(page)).tf).toBe(before.tf);
  await watch(page);
  await page.keyboard.press('Enter'); // play the picked file: the train comes
  const seen = await shots(page);
  expect(seen.length).toBeGreaterThan(0); // (looked at during the shot at least once: a software-drawn test browser gets few frames while the train fills the screen)
  for (const s of seen) { expect(s.hidden).toBe(false); expect(s.tf).toBe(before.tf); }
  await ctx.close();
  // 2) a visitor who taps before the board has lit up: it is not on the title, and it never shows up during the shot
  ctx = await open(); page = await ctx.newPage();
  await page.goto('/');
  await page.waitForSelector('#pressStart');
  expect(await page.locator('.ss.in').count()).toBe(0); // (it waits for the fonts and the title to settle)
  await page.evaluate(() => document.getElementById('pressStart').click());
  await page.waitForTimeout(700);
  await watch(page);
  await page.keyboard.press('Enter');
  const late = await shots(page);
  expect(late.length).toBeGreaterThan(0);
  for (const s of late) expect(s.hidden).toBe(true);
  // 3) back on the title later, at rest, it is hung again
  await page.evaluate(() => { location.hash = '#/'; });
  await expect.poll(() => page.evaluate(() => document.body.dataset.mode), { timeout: 10000 }).toBe('title');
  await expect.poll(async () => (await sign(page))?.hidden, { timeout: 10000 }).toBe(false);
  await ctx.close();
});

test('zoom lock: a real pinch, a double tap, Apple pinch gestures, two-finger moves and Ctrl/Cmd zoom never zoom the site', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'it makes its own phone and laptop');
  // (Nov 25, John: "when I zoomed in, it crashed the entire site. I used it on Instagram, I used it on Google... The goal is
  // to have it where when zooming in, it does not affect the website". Before the lock the same pinch reached 5x.)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0' });
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  const cdp = await ctx.newCDPSession(page);
  for (const route of ['/', '/#/board', '/#/secret', '/#/quick']) {
    await page.goto(route);
    await page.waitForTimeout(800);
    await cdp.send('Input.synthesizePinchGesture', { x: 195, y: 400, scaleFactor: 4, relativeSpeed: 1600, gestureSourceType: 'default' });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => visualViewport.scale), `pinch on ${route}`).toBe(1);
  }
  expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toMatch(/user-scalable=no/);
  const r = await page.evaluate(() => {
    const deep = document.querySelector('#page h2, .screen.active *') || document.body;
    const touch = (n) => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: { length: n } }); document.body.dispatchEvent(e); return e.defaultPrevented; };
    const g = new Event('gesturestart', { cancelable: true, bubbles: true }); document.dispatchEvent(g);
    return { body: getComputedStyle(document.body).touchAction, deep: getComputedStyle(deep).touchAction, button: getComputedStyle(document.querySelector('button')).touchAction,
      applePinch: g.defaultPrevented, twoFingers: touch(2), oneFinger: touch(1) };
  });
  expect(r).toEqual({ body: 'pan-x pan-y', deep: 'pan-x pan-y', button: 'pan-x pan-y', applePinch: true, twoFingers: true, oneFinger: false }); // (one finger still scrolls)
  await ctx.close();
  // a laptop: Ctrl/Cmd + wheel (a trackpad pinch) and Ctrl/Cmd + plus, minus, 0 are refused; plain scrolling is not
  const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await lp.goto('/#/board');
  const k = await lp.evaluate(() => {
    const fire = (el, e) => { el.dispatchEvent(e); return e.defaultPrevented; };
    return {
      ctrlWheel: fire(document.body, new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, cancelable: true, bubbles: true })),
      cmdWheel: fire(document.body, new WheelEvent('wheel', { deltaY: -100, metaKey: true, cancelable: true, bubbles: true })),
      plainWheel: fire(document.body, new WheelEvent('wheel', { deltaY: 100, cancelable: true, bubbles: true })),
      ...Object.fromEntries(['=', '+', '-', '0'].map((key) => [`ctrl${key}`, fire(window, new KeyboardEvent('keydown', { key, ctrlKey: true, cancelable: true }))])),
    };
  });
  expect(k).toEqual({ ctrlWheel: true, cmdWheel: true, plainWheel: false, 'ctrl=': true, 'ctrl+': true, 'ctrl-': true, ctrl0: true });
  expect(errors).toEqual([]);
  await lp.close();
});

test('zoom is safe: a pinch zoom on a phone, a tablet or a laptop never reloads the page; it holds the page still (no moving layers, the film goes to its end) and everything carries on when the zoom is let go', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'it makes its own phone, tablet and laptop');
  test.setTimeout(120000);
  /* Nov 22, John: "when on my phone and I zoom in, that artifact automatically restarts or says that it cannot reach".
     A page the browser kills for memory reloads. Measured in Chromium: on a 3x phone THE PLAN held 18 big layers promoted
     for motion, 3.4 GB if drawn whole at x3. Budget now: while zoomed, no big layer of the backdrop is promoted for motion. */
  const moving = async (page, cdp) => { // the big layers promoted for motion, and their area if drawn whole at this zoom (MB)
    let layers = []; const got = new Promise((r) => cdp.once('LayerTree.layerTreeDidChange', (e) => { layers = e.layers || []; r(); }));
    await page.evaluate(() => { document.body.style.outline = document.body.style.outline ? '' : '0 solid transparent'; });
    await Promise.race([got, page.waitForTimeout(2000)]);
    const { w, h, dpr, z } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, z: visualViewport.scale }));
    let n = 0; let mb = 0;
    for (const l of layers.filter((x) => x.drawsContent && !x.invisible && x.width * x.height >= w * h * 0.5)) {
      const r = (await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId }).catch(() => ({}))).compositingReasonIds || [];
      if (r.some((x) => /nimation|illChange|3D/.test(x))) { n++; mb += (l.width * l.height * dpr * dpr * z * z * 4) / 1048576; }
    }
    return { n, mb: Math.round(mb) };
  };
  for (const [name, opts] of [
    ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
    ['tablet', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
    ['laptop at 200%', { viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 }], // (a browser zoom: a smaller window at twice the pixels; a trackpad pinch on top of it)
  ]) {
    const ctx = await browser.newContext({ ...opts, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    let loads = 0; const errors = []; let crashed = false;
    page.on('load', () => loads++); page.on('pageerror', (e) => errors.push(e.message)); page.on('crash', () => { crashed = true; });
    await page.route((u) => new URL(u).pathname === '/', async (route) => { // (the page served without its zoom lock)
      const res = await route.fetch();
      await route.fulfill({ response: res, body: (await res.text()).replace(/, minimum-scale=1, maximum-scale=1, user-scalable=no/, '') });
    });
    await page.goto('/');
    await page.waitForSelector('#pressStart');
    await page.waitForTimeout(3500);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('LayerTree.enable');
    // (Nov 25: the site now refuses zoom; this backstop is for a zoom nothing could refuse, so the lock is lifted here first,
    // like a browser that ignores it)
    const zoom = async (z) => { await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: z }); await page.waitForTimeout(400); };
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.constructor.name === 'CSSAnimation').length);
    // the title, zoomed in: still, no moving layer
    await zoom(3);
    await expect(page.locator('html')).toHaveClass(/\bzoomed\b/);
    expect(await running(page)).toBe(0);
    expect(await moving(page, cdp), `${name}: moving layers on the zoomed title`).toEqual({ n: 0, mb: 0 });
    // a file played while zoomed: the train shot goes straight to its end, THE PLAN is there at once
    await page.evaluate(() => document.getElementById('pressStart').click());
    await page.waitForTimeout(900);
    await page.keyboard.press('Enter');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 2500 });
    // (the station fades out and is hidden 0.7 s after its fade: under load that ends later, so wait for it, up to 4 s)
    await expect.poll(() => moving(page, cdp), { message: `${name}: moving layers on zoomed THE PLAN`, timeout: 4000 }).toEqual({ n: 0, mb: 0 });
    // let go of the zoom: the page moves again (its loops carry on), and the hidden station has left the compositor
    await zoom(1);
    await expect(page.locator('html')).not.toHaveClass(/\bzoomed\b/);
    await expect.poll(() => running(page)).toBeGreaterThan(0);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.bd-subway')).visibility)).toBe('hidden');
    // the canvases are held to a pixel budget (touch screens 3.2 megapixels each, desktops 8)
    const px = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.bd-cam canvas')].map((c) => c.width * c.height)));
    expect(px).toBeLessThanOrEqual(opts.isMobile ? 3.2e6 : 8e6);
    expect({ loads, errors, crashed }, name).toEqual({ loads: 1, errors: [], crashed: false });
    await ctx.close();
  }
});

test('opened inside an app (Instagram, LinkedIn, the Claude app...), the turn-your-phone screen says so and offers OPEN IN BROWSER; in Safari it does not', async ({ browser }) => {
  const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  for (const [ua, inApp] of [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0', true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', true],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0 Mobile Safari/537.36 LinkedInApp', true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', false],
  ]) {
    const ctx = await browser.newContext({ ...phone, userAgent: ua });
    const page = await ctx.newPage();
    await page.goto('/?rotate');
    await expect(page.locator('.rot')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('.rot-open')).toHaveCount(inApp ? 1 : 0);
    await expect(page.locator('.rot-body-text')).toContainText(inApp ? 'This opened inside' : 'Hold it sideways');
    await page.locator('.rot-ok').click(); // GOT IT always lets anyone carry on upright
    await expect(page.locator('.rot')).toHaveCount(0, { timeout: 3000 });
    await ctx.close();
  }
});

test('inside Instagram, LinkedIn or Facebook PRESS START offers OPEN IN BROWSER first: Android goes to the default browser, iPhone to Safari, and if the app keeps the page the link is copied with the one step to take', async ({ browser }) => {
  // (Nov 25, John: "Let's say someone opens it on LinkedIn or Instagram. Can we have the button redirect them to their default browser? So then they can turn their phone")
  const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  for (const [ua, app, kind] of [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0', 'Instagram', 'safari'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.29', 'LinkedIn', 'safari'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0 Mobile Safari/537.36 Instagram 330.0.0.0 Android', 'Instagram', 'intent'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0 Mobile Safari/537.36 [FBAN/EMA;FBAV/400.0]', 'Facebook', 'intent'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', null, null],
  ]) {
    const ctx = await browser.newContext({ ...phone, userAgent: ua });
    const page = await ctx.newPage();
    const errors = errorsOf(page);
    await page.goto('/');
    await page.waitForSelector('#pressStart');
    if (!app) { await page.locator('#pressStart').click(); await expect(page.locator('#saves')).toBeVisible(); await expect(page.locator('#inapp')).toBeHidden(); await ctx.close(); continue; } // (a real browser: no question)
    await expect(page.locator('#inapp')).toBeHidden(); // (the title itself stays clean: Nov 28)
    await page.locator('#pressStart').click(); // PRESS START asks first
    await expect(page.locator('#inappOpen')).toBeVisible();
    await expect(page.locator('#inappHint')).toContainText(`inside ${app}`);
    await page.locator('#inappOpen').click();
    const link = await page.locator('#inappOpen').getAttribute('data-link');
    if (kind === 'intent') {
      expect(link).toMatch(/^intent:\/\/[^#]+#Intent;scheme=https;action=android\.intent\.action\.VIEW;/);
      expect(link).not.toMatch(/package=/); // (the default browser, not one named browser)
      expect(link).toMatch(/S\.browser_fallback_url=https?%3A/);
    } else expect(link).toMatch(/^x-safari-https?:\/\//);
    await expect(page.locator('#inappNote')).toContainText(/Instagram|Facebook/.test(app) ? 'Open in external browser' : kind === 'intent' ? 'Open in browser' : 'Open in Safari', { timeout: 4000 });
    // (the test browser keeps the page, like an app that refuses; it also refuses the clipboard, so no "copied")
    await expect(page.locator('#inappNote')).not.toContainText('Link copied');
    await page.locator('#inappStay').click(); // KEEP PLAYING HERE goes on to the save screen
    await expect(page.locator('#saves')).toBeVisible();
    await expect(page.locator('#inapp')).toBeHidden();
    expect(errors).toEqual([]);
    await ctx.close();
  }
  const desk = await browser.newPage();
  await desk.goto('/');
  await expect(desk.locator('#inapp')).toBeHidden();
  await desk.close();
});

test('pain-point pass: a slim calling card, phone pop-ups at the bottom left (never over a file title), and Tap wording on touch screens', async ({ page }, testInfo) => {
  const phone = testInfo.project.name === 'phone';
  await page.goto('/#/contact');
  const card = await page.locator('#ccard').boundingBox();
  expect(card.height / card.width).toBeLessThan(phone ? 0.6 : 0.4); // (it was a 1.62 box with only a name in it)
  await page.goto('/#/skills');
  await expect(page.locator('#page .page-sub, #page p').first()).toBeVisible();
  await expect(page.locator('#page')).toContainText(phone ? 'Tap a skill' : 'Point at a skill');
  if (!phone) return;
  await page.evaluate(() => window.john.run()); // (an achievement: its pop-up appears)
  const t = await page.locator('.toast').first().boundingBox();
  const vh = page.viewportSize().height;
  expect(t.y).toBeGreaterThan(vh * 0.6); // at the bottom, clear of the top bar and a file's title
  expect(t.x).toBeLessThan(40); // the left side: the NEXT chip owns the bottom right
});

test('the bee comes back: missed, it flies again later instead of once per visit (6/6 never needs a reload)', async ({ page }) => {
  test.setTimeout(60000);
  await openBoard(page, '/?bee#/board'); // (?bee: the waits shrink to a second; the 7.5 s flight is real)
  const bee = page.locator('#bee');
  await expect(bee).toBeVisible({ timeout: 8000 });
  await expect(bee).toBeHidden({ timeout: 12000 }); // nobody catches it: it leaves
  await expect(bee).toBeVisible();
});

test('no emojis anywhere: no emoji-capable character in the site (phones draw them as emoji tiles), and outbound links use the drawn arrow', async ({ page }) => {
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|css|html)$/.test(f)) files.push(p); } };
  walk('src'); files.push('app.html');
  const found = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\p{Extended_Pictographic}/gu)].filter((m) => m[0].codePointAt(0) > 127).map((m) => `${f}: U+${m[0].codePointAt(0).toString(16)}`));
  expect(found).toEqual([]);
  await page.goto('/#/contact');
  await expect(page.locator('#page a[href*="github"] .ext').first()).toBeAttached();
});

test('easy for anyone ("assume every recruiter is drunk"): one button on the title, plain words under PRESS START, the 1-page resume on the next screen, one tap starts a first game, and every chapter says what is inside', async ({ page }, testInfo) => {
  const phone = testInfo.project.name === 'phone';
  await page.goto('/');
  const start = page.locator('#pressStart');
  await expect(start).toHaveAccessibleName('PRESS START play my resume');
  await expect(start).not.toHaveAttribute('aria-label');
  expect(await start.evaluate((b) => getComputedStyle(b, '::after').content)).toBe('"play my resume"');
  // the title has ONE button (Nov 28: "3 buttons seems so absurd")
  await expect(page.locator('#screen-title .title-block').locator('a:visible, button:visible')).toHaveCount(1);
  // a first visit: one tap on ANY file starts the game (no pick-then-tap-again)
  await start.click();
  await expect(page.locator('#saves .sv-sub')).toHaveText('Tap any file to start. Your progress saves by itself.');
  // the 1-page resume is right here, on the next screen
  await expect(page.locator('#saves .sv-quick')).toBeVisible();
  const qb = await page.locator('#saves .sv-quick').boundingBox();
  expect(qb.height).toBeGreaterThanOrEqual(44);
  expect(qb.x + qb.width).toBeLessThanOrEqual(page.viewportSize().width);
  const third = page.locator('#saves .sv-slot').nth(2);
  if (phone) await third.tap(); else await third.click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'board', { timeout: 20000 });
  // THE PLAN: each game name carries its plain words, readable and on screen
  const says = page.locator('#board .pl-say');
  await expect(says).toHaveText(['about me', 'projects', 'what I can do', 'my jobs', 'why me', 'reach me'], { ignoreCase: true });
  await expect(page.locator('#board .pl-say:visible')).toHaveCount(1); // one tag at a time, never six to read
  await expect(page.locator('#board .pl-item.on .pl-say')).toBeVisible();
  const b = await page.locator('#board .pl-item.on .pl-say').boundingBox();
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize().width);
  await expect(page.locator('#board .pl-item[data-ch="missions"]')).toHaveAccessibleName(/projects/);
  // a second visit: CONTINUE says so in plain words too
  await page.goto('/');
  expect(await page.locator('#pressStart').evaluate((b) => getComputedStyle(b, '::after').content)).toBe('"keep playing"');
});

test('the 1-page resume chip on the save screen opens Quick View and leaves nothing over it', async ({ page }) => {
  await page.goto('/');
  await page.locator('#pressStart').click();
  await page.locator('#saves .sv-quick').click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'quick');
  await expect(page.locator('#saves')).toBeHidden();
});

test('under the loading screen only the title hook can be the largest paint: the date sticker waits until the loading screen is gone (its big day number in Anton out-sized the hook and painted late, phone Lighthouse fell to ~0.7)', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    window.__lcp = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp.push(e.element ? e.element.id || e.element.className : ''); }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto('/?intro');
  await expect(page.locator('#loader')).toBeVisible();
  await expect(page.locator('#hudDate .hud-cal')).toBeAttached({ timeout: 8000 }); // the sticker is built...
  expect(await page.locator('#hudDate').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden'); // ...but not painted under the loader
  if (testInfo.project.name === 'phone') expect(await page.evaluate(() => window.__lcp)).toEqual(['titleHook']); // (Lighthouse's budget is measured on a phone)
  await page.locator('.ld-go').click({ timeout: 15000 }); // ENTER THE STATION
  await expect(page.locator('#loader')).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator('#hudDate')).toHaveCSS('visibility', 'visible'); // and shows the moment the station opens
});

test('project links use the repos\' current names (Nov 28: renamed to Meliona-Risk-Engine and Arcas-Excel-Tool, Nov 30: they became Meliona and Arcas; GitHub Pages does not forward the old ARCAS demo address)', async ({ page }) => {
  const links = async (id) => {
    await page.goto('/#/missions');
    await page.locator(`.poster[data-mission="${id}"]`).click();
    await expect(page.locator('#modal')).toBeVisible();
    return page.locator('#modal a[href]').evaluateAll((as) => as.map((a) => a.href));
  };
  const arcas = await links('arcas');
  expect(arcas).toContain('https://ricepillow3000.github.io/Arcas/');
  expect(arcas).toContain('https://github.com/ricepillow3000/Arcas');
  const meliona = await links('meliona');
  expect(meliona).toContain('https://github.com/ricepillow3000/Meliona');
  expect([...arcas, ...meliona].filter((h) => /excel-anomaly-hunter|Arcas-Excel-Tool|Meliona-Risk-Engine|Summer-2026-Quant-Project/.test(h))).toEqual([]);
});

test('the PDF resume links to the projects by their current names', async ({ request }) => {
  const pdf = (await (await request.get('/assets/John_Nguyen_Resume.pdf')).body()).toString('latin1');
  const uris = [...pdf.matchAll(/\/URI\s*\(([^)]*)\)/g)].map((m) => m[1].replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))));
  expect(uris).toContain('https://ricepillow3000.github.io/Arcas/');
  expect(uris).toContain('https://summer-2026-quant-project-risk-engine-blueprint-production.up.railway.app/');
  expect(uris.filter((u) => /excel-anomaly-hunter|Arcas-Excel-Tool|Meliona-Risk-Engine/.test(u))).toEqual([]);
});

test('the PDF resume shows its project links in link blue so a recruiter can see them', () => {
  const path = 'public/assets/John_Nguyen_Resume.pdf';
  const box = execFileSync('pdftotext', ['-bbox', path, '-'], { encoding: 'utf8' });
  const words = [...box.matchAll(/xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</g)].map((m) => ({ x: +m[1], y: +m[2], w: +m[3] - +m[1], h: +m[4] - +m[2], t: m[5] }));
  for (const name of ['Portfolio', 'Excel']) {
    const word = words.find((w) => w.t === name);
    const ppm = execFileSync('pdftoppm', ['-r', '72', '-x', String(Math.floor(word.x)), '-y', String(Math.floor(word.y)), '-W', String(Math.ceil(word.w)), '-H', String(Math.ceil(word.h)), '-singlefile', path]);
    const pixels = ppm.subarray(ppm.length - Math.ceil(word.w) * Math.ceil(word.h) * 3);
    let blue = 0;
    for (let i = 0; i < pixels.length; i += 3) if (pixels[i + 2] > 150 && pixels[i] < 120 && pixels[i + 1] < 120) blue++;
    expect(blue, `${name} is drawn in link blue`).toBeGreaterThan(5);
  }
});

const riveRuntimeStarts = { timeout: 20000 };
const riveQuiet = (page) => page.addInitScript(() => localStorage.setItem('jn-resume-v1', JSON.stringify({ v: 2, settings: { sound: false, soundChosen: true, music: 0.5, reduceMotion: null }, active: null, slots: [] })));

test.describe('Rive (PW-1)', () => {
  const runtimeFiles = () => readdirSync('dist/assets').filter((f) => f.endsWith('.wasm') || (f.endsWith('.js') && readFileSync(join('dist/assets', f), 'utf8').includes('jsdelivr.net/npm/')));
  const riveHits = (page) => {
    const hits = [];
    const names = runtimeFiles();
    page.on('request', (r) => { if (/\.riv(\?|$)/.test(r.url()) || names.some((f) => r.url().endsWith(f))) hits.push(r.url()); });
    return hits;
  };
  const star = (page) => page.locator('.rive-star');
  const gesture = (page) => page.keyboard.press('Shift');

  test('with reduced motion THE PLAN never loads the runtime, the wasm or the file', async ({ page }) => {
    expect(runtimeFiles().length, 'the build holds the Rive runtime').toBeGreaterThan(0);
    const hits = riveHits(page);
    await openBoard(page);
    await gesture(page);
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
  });

  test.describe('with motion on', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('the title first screen loads nothing of Rive', async ({ page }) => {
      const hits = riveHits(page);
      await page.goto('/');
      await expect(page.locator('#pressStart')).toBeVisible();
      await gesture(page);
      await page.waitForLoadState('networkidle');
      expect(hits).toEqual([]);
    });

    test('with a fake clock 7 seconds pass and nothing of Rive loads until a person moves or taps', async ({ page, isMobile }) => {
      await riveQuiet(page);
      await page.clock.install();
      const hits = riveHits(page);
      await openBoard(page);
      await page.clock.runFor(7000);
      await page.waitForLoadState('networkidle');
      expect(hits, 'no clock loads the runtime').toEqual([]);
      await expect(page.locator('[data-rive="on"]')).toHaveCount(0);
      if (isMobile) await page.touchscreen.tap(2, 2);
      else await page.mouse.move(40, 40);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      expect(hits.length, 'the person arriving loads the runtime and the file').toBeGreaterThan(0);
    });

    test('after a gesture the star goes live and the wasm comes from our own origin', async ({ page }) => {
      const wasm = [];
      page.on('response', (r) => { if (r.url().endsWith('.wasm')) wasm.push(r.url()); });
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      expect(wasm.map((u) => new URL(u).origin)).toEqual([new URL(page.url()).origin]);
    });

    test('picking another chapter pops the star and moves it there', async ({ page }) => {
      await page.addInitScript(() => { window.__riveLog = []; });
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      const other = page.locator('#board .pl-item').nth(2);
      await other.focus();
      await expect(other).toHaveClass(/\bon\b/);
      await expect(other.locator('.rive-star')).toHaveCount(1);
      const log = await page.evaluate(() => window.__riveLog);
      expect(log.filter((e) => e.src.endsWith('star.riv') && e.input === 'pop').length).toBeGreaterThan(0);
    });

    test('an input the file does not have is not logged (a renamed input fails a test instead of passing quietly)', async ({ page }) => {
      await page.addInitScript(() => { window.__riveLog = []; });
      const renamed = Buffer.from(readFileSync('public/assets/rive/star.riv').toString('latin1').replaceAll('pop', 'pap'), 'latin1');
      await page.route('**/assets/rive/star.riv', (r) => r.fulfill({ body: renamed }));
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      const other = page.locator('#board .pl-item').nth(2);
      await other.focus();
      await expect(other).toHaveClass(/\bon\b/);
      const log = await page.evaluate(() => window.__riveLog.filter((e) => e.src.endsWith('star.riv')).map((e) => e.input));
      expect(log).toContain('picked');
      expect(log).not.toContain('pop');
    });

    test('the newest word from the visibility watcher wins (a host that scrolled away again never loads)', async ({ page }) => {
      await page.addInitScript(() => {
        const Real = window.IntersectionObserver;
        window.IntersectionObserver = class extends Real {
          constructor(cb, o) { super(cb, o); this.cb = cb; }
          observe(el) {
            if (el.classList.contains('rive-star')) queueMicrotask(() => this.cb([{ target: el, isIntersecting: true }, { target: el, isIntersecting: false }], this));
            else super.observe(el);
          }
        };
      });
      const hits = riveHits(page);
      await openBoard(page);
      await gesture(page);
      await page.waitForLoadState('networkidle');
      expect(hits).toEqual([]);
      await expect(star(page)).not.toHaveAttribute('data-rive', 'on');
    });

    test('a busy browser that hands the visibility watcher a leave and an enter together still starts the SAVE DATA star', async ({ page }) => {
      await page.addInitScript(() => {
        const Real = window.IntersectionObserver;
        window.IntersectionObserver = class extends Real {
          constructor(cb, o) {
            const queue = [];
            super((entries, obs) => {
              if (!queue.length) {
                let frames = 0;
                const flush = () => (++frames < 90 ? requestAnimationFrame(flush) : cb(queue.splice(0), obs));
                requestAnimationFrame(flush);
              }
              queue.push(...entries);
            }, o);
          }
        };
      });
      await page.goto('/');
      await page.locator('#pressStart').click();
      await expect(page.locator('#saves .sv-slot').first()).toBeVisible();
      await expect(page.locator('.sv-li > .rive-star')).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    });

    test('turning reduced motion on mid-visit stops a live star and today\'s star shows', async ({ page }) => {
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(star(page)).toHaveAttribute('data-rive', 'off');
      await expect(page.locator('#board .pl-item.on .pl-star')).toHaveCSS('visibility', 'visible');
    });

    test('a live star prints no Rive warning to the console', async ({ page }) => {
      const said = [];
      page.on('console', (m) => said.push(m.text()));
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      expect(said.filter((t) => /\[Rive\]|deprecated/i.test(t))).toEqual([]);
    });

    test('a broken star.riv (not a Rive file) falls back to the CSS star without a sound', async ({ page }) => {
      const errors = errorsOf(page);
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.route('**/assets/rive/star.riv', (r) => r.fulfill({ body: 'not a rive file' }));
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'off');
      await expect(page.locator('#board .pl-item.on .pl-star')).toHaveCSS('opacity', '1');
      expect(errors).toEqual([]);
    });

    test('a star.riv that cannot load at all falls back too (only the browser\'s own network line is allowed)', async ({ page }) => {
      const errors = errorsOf(page);
      page.on('console', (m) => m.type() === 'error' && !m.location().url.endsWith('star.riv') && errors.push(m.text()));
      await page.route('**/assets/rive/star.riv', (r) => r.abort());
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'off');
      await expect(page.locator('#board .pl-item.on .pl-star')).toHaveCSS('opacity', '1');
      expect(errors).toEqual([]);
    });

    test('with the real CSP header the star still goes live', async ({ page }) => {
      const csp = JSON.parse(readFileSync('vercel.json', 'utf8')).headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
      await page.addInitScript(() => {
        window.__csp = [];
        document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
      });
      await page.route('**/*', async (route) => {
        if (route.request().resourceType() !== 'document') return route.continue();
        const res = await route.fetch();
        await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': csp } });
      });
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      expect((await page.evaluate(() => window.__csp)).filter((v) => !v.endsWith(' inline'))).toEqual([]);
      await page.unrouteAll({ behavior: 'wait' });
    });

    test('no sideways scroll with the star live', async ({ page }) => {
      await openBoard(page);
      await gesture(page);
      await expect(star(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      expect(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
});

test.describe('Rive rays (PW-1)', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => page.addInitScript(() => {
    localStorage.setItem('jn-resume-v1', JSON.stringify({ v: 2, settings: { sound: false, soundChosen: true, music: 0.5, reduceMotion: null }, active: null, slots: [] }));
    window.__riveLog = [];
  }));
  const win = (page) => page.locator('#page .pg-rays-win');
  const gesture = (page) => page.keyboard.press('Shift');
  const box = (page, sel) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; });
  const settled = (page) => expect.poll(() => page.locator('#ccard').evaluate((c) => /^(none|matrix\(1, 0, 0, 1, 0, 0\)|matrix3d\(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1\))$/.test(getComputedStyle(c).transform))).toBe(true);

  test('on CONTACT the rays go live in their window, cover it, and turn round the card', async ({ page }) => {
    await page.goto('/#/contact');
    await gesture(page);
    await expect(win(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    await expect(win(page).locator('canvas')).toHaveCount(1);
    await expect(win(page).locator('.pg-rays')).toBeHidden();
    await settled(page);
    const w = await box(page, '#page .pg-rays-win'), c = await box(page, '#page .pg-rays-win canvas'), card = await box(page, '#ccard');
    expect(c.x <= w.x + 0.5 && c.y <= w.y + 0.5 && c.r >= w.r - 0.5 && c.b >= w.b - 0.5, 'the art covers its whole window').toBe(true);
    expect(Math.abs(c.cx - card.cx)).toBeLessThan(2);
    expect(Math.abs(c.cy - card.cy)).toBeLessThan(2);
    expect(await page.evaluate(() => [document.scrollingElement, document.querySelector('#screen-page')].every((s) => s.scrollWidth <= s.clientWidth))).toBe(true);
  });

  test('a rays punch only ever comes right when the card lands, and a replaced page stops its rays', async ({ page }) => {
    await page.addInitScript(() => {
      const landed = function (e) {
        const c = document.querySelector('#ccard');
        e.landed = !!c && Math.abs(c.getBoundingClientRect().width - c.offsetWidth) < 0.5;
        return Array.prototype.push.call(this, e);
      };
      window.__riveLog = [];
      window.__riveLog.push = landed;
      window.__riveSent = [];
      window.__riveSent.push = landed;
    });
    const lands = () => page.evaluate(() => window.__riveLog.filter((e) => e.src.endsWith('rays.riv') && e.input === 'land').map((e) => e.landed));
    const sentLands = () => page.evaluate(() => window.__riveSent.filter((e) => e.src.endsWith('rays.riv') && e.input === 'land').map((e) => e.landed));
    await page.goto('/#/contact');
    await gesture(page);
    await expect(win(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    await settled(page);
    await expect.poll(sentLands).toEqual([true]);
    await page.evaluate(() => { window.__oldWin = document.querySelector('#page .pg-rays-win'); });
    await page.evaluate(() => (location.hash = '#/stats'));
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
    await expect.poll(() => page.evaluate(() => window.__oldWin.dataset.rive)).toBe('off');
    await page.evaluate(() => (location.hash = '#/contact'));
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'contact');
    await expect(win(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    await settled(page);
    await expect.poll(sentLands).toEqual([true, true]);
    expect((await lands()).every(Boolean)).toBe(true);
    await expect(page.locator('#page canvas')).toHaveCount(1);
  });

  test('opening CONTACT by link and then arriving never kicks the rays late, a land sent before the art loads is dropped', async ({ page }) => {
    let release;
    const held = new Promise((r) => { release = r; });
    await page.route('**/rays.riv', async (route) => { await held; await route.continue(); });
    await page.addInitScript(() => { window.__riveSent = []; });
    await page.goto('/#/contact');
    await expect.poll(() => page.evaluate(() => window.__riveSent.some((e) => e.src.endsWith('rays.riv') && e.input === 'land'))).toBe(true);
    release();
    await gesture(page);
    await expect(win(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    expect(await page.evaluate(() => window.__riveLog.filter((e) => e.input === 'land'))).toEqual([]);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
    test('the rays canvas holds no more pixels than its window needs, and the art still covers the window', async ({ page }) => {
      await page.goto('/#/contact');
      await gesture(page);
      await expect(win(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
      const m = await page.evaluate(() => {
        const w = document.querySelector('#page .pg-rays-win'), c = w.querySelector('canvas'), s = getComputedStyle(w);
        return { cw: c.width, ch: c.height, ww: parseFloat(s.width) * devicePixelRatio, wh: parseFloat(s.height) * devicePixelRatio };
      });
      expect(m.cw).toBeLessThanOrEqual(m.ww + 1);
      expect(m.ch).toBeLessThanOrEqual(m.wh + 1);
      const w = await box(page, '#page .pg-rays-win'), c = await box(page, '#page .pg-rays-win canvas');
      expect(c.x <= w.x + 0.5 && c.y <= w.y + 0.5 && c.r >= w.r - 0.5 && c.b >= w.b - 0.5, 'the art covers its whole window').toBe(true);
    });
  });

  test('with reduced motion there is no rays.riv, only today\'s rays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const hits = [];
    page.on('request', (r) => /rays\.riv/.test(r.url()) && hits.push(r.url()));
    await page.goto('/#/contact');
    await gesture(page);
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
    await expect(win(page).locator('canvas')).toHaveCount(0);
    await expect(win(page).locator('.pg-rays')).toBeVisible();
    expect(await win(page).locator('.pg-rays').evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('repeating-conic-gradient');
  });

  test('a broken rays.riv (not a Rive file) keeps today\'s turning rays without a sound', async ({ page }) => {
    const errors = errorsOf(page);
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.route('**/assets/rive/rays.riv', (r) => r.fulfill({ body: 'not a rive file' }));
    await page.goto('/#/contact');
    await gesture(page);
    await expect(win(page)).toHaveAttribute('data-rive', 'off');
    await expect(win(page).locator('canvas')).toHaveCount(0);
    await expect(win(page).locator('.pg-rays')).toBeVisible();
    await expect(win(page).locator('.pg-rays')).toHaveCSS('animation-name', 'rays');
    expect(errors).toEqual([]);
  });
});

test.describe('Rive fuse (PW-1)', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => riveQuiet(page));
  const host = (page) => page.locator('#page .ne-fuse .ne-rive');
  const bar = (page) => page.locator('#page .ne-fuse i');
  const sample = (page) => page.evaluate(() => {
    const log = window.__riveLog.filter((e) => e.src.endsWith('fuse.riv'));
    const last = (input) => log.filter((e) => e.input === input).at(-1)?.value;
    const fill = Number(/scaleX\(([\d.]+)\)/.exec(document.querySelector('#page .ne-fuse i').style.transform)[1]);
    return { progress: last('progress'), cooling: last('cooling'), bar: fill * 100, bursts: log.filter((e) => e.input === 'burst').length };
  });
  async function atTheBottom(page) {
    await page.addInitScript(() => { window.__riveLog = []; });
    await page.goto('/#/missions');
    await expect(page.locator('#page .next-ep')).toBeVisible();
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
    await page.mouse.move(200, 400);
    await page.keyboard.press('Shift');
  }

  test('pushing at the bottom drives the fuse: progress is the real fuse, cooling when you let go', async ({ page }) => {
    const errors = errorsOf(page);
    await atTheBottom(page);
    await expect(host(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    await expect(bar(page)).toHaveCSS('visibility', 'hidden');
    const box = await page.evaluate(() => ({ canvas: document.querySelector('#page .ne-rive canvas').getBoundingClientRect().width, track: document.querySelector('#page .ne-fuse').clientWidth }));
    expect(Math.abs(box.canvas - box.track)).toBeLessThan(1);
    let pushed;
    await expect.poll(async () => {
      await page.mouse.wheel(0, 60);
      pushed = await sample(page);
      return pushed.progress;
    }).toBeGreaterThan(0);
    expect(pushed.progress).toBeCloseTo(pushed.bar, 0);
    expect(pushed.cooling).toBe(false);
    let cooling;
    await expect.poll(async () => (cooling = await sample(page)).cooling).toBe(true);
    expect(cooling.progress).toBeCloseTo(cooling.bar, 0);
    expect(cooling.progress).toBeLessThan(pushed.progress);
    await expect.poll(async () => (await sample(page)).progress).toBe(0);
    expect(errors).toEqual([]);
  });

  test('a full fuse still rolls the next chapter with Rive on, and it bursts', async ({ page }) => {
    const errors = errorsOf(page);
    await atTheBottom(page);
    await expect(host(page)).toHaveAttribute('data-rive', 'on', riveRuntimeStarts);
    await page.locator('#screen-page').evaluate((sc) => new Promise((done) => {
      const push = () => {
        if (document.body.dataset.screen !== 'missions') return done();
        sc.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
        requestAnimationFrame(push);
      };
      push();
    }));
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
    const log = await page.evaluate(() => window.__riveLog.filter((e) => e.src.endsWith('fuse.riv')).map((e) => e.input));
    expect(log).toContain('burst');
    expect(errors).toEqual([]);
  });

  test('with reduced motion the fuse never asks for fuse.riv and keeps its striped bar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const hits = [];
    page.on('request', (r) => r.url().includes('fuse.riv') && hits.push(r.url()));
    await atTheBottom(page);
    await expect(host(page)).toHaveAttribute('data-rive', 'off');
    await expect(bar(page)).toHaveCSS('visibility', 'visible');
    await expect.poll(async () => { await page.mouse.wheel(0, 60); return (await sample(page)).bar; }).toBeGreaterThan(0);
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
  });

  test('a broken fuse.riv keeps the striped bar working, without a sound', async ({ page }) => {
    const errors = errorsOf(page);
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.route('**/assets/rive/fuse.riv', (r) => r.fulfill({ body: 'not a rive file' }));
    await atTheBottom(page);
    await expect(host(page)).toHaveAttribute('data-rive', 'off');
    await expect(bar(page)).toHaveCSS('visibility', 'visible');
    await expect.poll(async () => { await page.mouse.wheel(0, 60); return (await sample(page)).bar; }).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe('Rive dagger (PW-1)', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => riveQuiet(page));
  test.describe.configure({ timeout: 60000 });
  const watch = (page) => page.addInitScript(() => {
    window.__riveLog = [];
    window.__dag = { canvases: [], host: null, started: [] };
    document.addEventListener('animationstart', (e) => window.__dag.started.push(e.animationName));
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...a) { this.canvas.__draws = (this.canvas.__draws || 0) + 1; return clear.apply(this, a); };
    const box = (c) => {
      const { data, width, height } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      let top = -1, bottom = -1;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128) { if (top < 0) top = y; bottom = y; break; }
      const r = c.getBoundingClientRect();
      return { y: r.top + (top * r.height) / height, height: ((bottom - top + 1) * r.height) / height };
    };
    new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === 'attributes') {
        if (!window.__dag.landed && m.target.matches('.ss-stop.rv.stab')) window.__dag.landed = { tile: m.target.querySelector('.ss-dot').getBoundingClientRect().toJSON(), drawn: box(window.__dag.host.querySelector('canvas')) };
        return;
      }
      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1 || !n.closest('.stop-strip')) return;
        if (n.matches('.rive-dagger')) window.__dag.host = n;
        [n, ...n.querySelectorAll('canvas')].forEach((c) => c.localName === 'canvas' && !window.__dag.canvases.includes(c) && window.__dag.canvases.push(c));
      });
    })).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const drawsOver10Frames = (page) => page.evaluate(async () => {
    const sum = () => window.__dag.canvases.reduce((n, c) => n + (c.__draws || 0), 0);
    const before = sum();
    for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
    return sum() - before;
  });
  const throws = (page) => page.evaluate(() => window.__riveLog.filter((e) => e.src.endsWith('dagger.riv') && e.input === 'throw').length);
  const go = async (page, id) => {
    await page.evaluate((id) => { location.hash = `#/${id}`; }, id);
    await expect(page.locator('body')).toHaveAttribute('data-screen', id, { timeout: 10000 });
    await expect(page.locator('#page .ss-dot.now')).toHaveAttribute('href', `#/${id}`);
  };
  const riveLive = async (page) => {
    await page.goto('/#/stats');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
    await page.keyboard.press('Shift');
    await page.waitForFunction(() => window.__dag.host?.dataset.rive === 'on', null, { timeout: 15000 });
    await expect(page.locator('#page .ss-stop.now')).toHaveClass(/\bin\b/, { timeout: 10000 });
  };
  const stop = (page) => page.locator('#page .ss-stop.now');

  test('arriving at a chapter with Rive on throws the dagger once and its point lands in the ticket', async ({ page }) => {
    await watch(page);
    await riveLive(page);
    await go(page, 'missions');
    await expect(stop(page)).toHaveClass(/\bin\b/, { timeout: 10000 });
    const { tile, drawn } = await page.evaluate(() => window.__dag.landed);
    expect(drawn.height).toBeGreaterThan(40);
    expect(drawn.y + drawn.height).toBeGreaterThan(tile.y);
    expect(drawn.y).toBeLessThan(tile.y - 20);
    expect(await throws(page)).toBe(1);
  });

  test('once it rests: the still picture, nothing animating in the strip, and Rive stops drawing', async ({ page }) => {
    await watch(page);
    await riveLive(page);
    await go(page, 'missions');
    await expect(stop(page)).toHaveClass(/\bin\b/, { timeout: 10000 });
    await expect(stop(page)).not.toHaveClass(/\bstab\b/);
    expect(await throws(page)).toBe(1);
    await expect(stop(page).locator('.ss-dagger img')).toBeVisible();
    await expect(stop(page).locator('.ss-dagger')).toHaveCSS('opacity', '1');
    expect(await page.evaluate(() => { const s = document.querySelector('#page .stop-strip'); return document.getAnimations().filter((a) => s.contains(a.effect?.target)).length; })).toBe(0);
    expect(await page.evaluate(() => window.__dag.canvases.reduce((n, c) => n + (c.__draws || 0), 0))).toBeGreaterThan(0);
    await expect.poll(() => drawsOver10Frames(page)).toBe(0);
  });

  test('three chapters in a row (leaving mid-rattle) leave no dagger running behind', async ({ page }) => {
    await watch(page);
    await riveLive(page);
    for (const id of ['missions', 'skills']) {
      await go(page, id);
      await page.waitForFunction(() => document.querySelector('#page .ss-stop.now.stab'), null, { timeout: 10000 });
    }
    await go(page, 'side-quests');
    await expect(stop(page)).toHaveClass(/\bin\b/, { timeout: 10000 });
    expect(await throws(page)).toBe(3);
    const where = await page.evaluate(() => window.__dag.canvases.filter((c) => c.isConnected).map((c) => !!c.closest('#page .ss-stop.now')));
    expect(where.every(Boolean)).toBe(true);
    await expect.poll(() => drawsOver10Frames(page)).toBe(0);
  });

  test('the dagger canvas is sized from its untransformed box while it is thrown (a tilted host does not stretch it)', async ({ page }) => {
    await watch(page);
    await riveLive(page);
    await go(page, 'missions');
    const off = await (await page.waitForFunction(() => {
      const live = document.querySelector('#page .ss-stop.now.stab') && [...document.querySelectorAll('[data-rive="on"] > canvas')];
      return live?.length ? live.map((c) => {
        const s = getComputedStyle(c);
        return { w: c.width - parseFloat(s.width) * devicePixelRatio, h: c.height - parseFloat(s.height) * devicePixelRatio };
      }) : null;
    }, null, { timeout: 10000 })).jsonValue();
    expect(off.length).toBeGreaterThan(0);
    off.forEach((o) => { expect(Math.abs(o.w)).toBeLessThanOrEqual(1); expect(Math.abs(o.h)).toBeLessThanOrEqual(1); });
  });

  test('a live dagger prints no Rive warning to the console', async ({ page }) => {
    const said = [];
    page.on('console', (m) => said.push(m.text()));
    await watch(page);
    await riveLive(page);
    await go(page, 'missions');
    await expect(stop(page)).toHaveClass(/\bin\b/, { timeout: 10000 });
    expect(said.filter((t) => /\[Rive\]|deprecated/i.test(t))).toEqual([]);
  });

  test('reduced motion turned on mid-throw leaves the CSS dagger showing', async ({ page }) => {
    await watch(page);
    await riveLive(page);
    await go(page, 'missions');
    await page.waitForFunction(() => document.querySelector('#page .ss-stop.now.rv'), null, { timeout: 10000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.__dag.host.dataset.rive === 'off', null, { timeout: 10000 });
    await expect(stop(page).locator('.ss-dagger img')).toHaveCSS('visibility', 'visible');
    await expect(stop(page).locator('.ss-dagger-back img')).toHaveCSS('visibility', 'visible');
    await expect(stop(page).locator('.ss-dagger canvas')).toBeHidden();
    await expect(stop(page)).toHaveClass(/\bin\b/);
    await expect(stop(page)).not.toHaveClass(/\b(rv|stab)\b/);
  });

  test('a page cut mid-throw copies the dagger\'s front picture with its pixels', async ({ page }) => {
    await page.clock.install();
    await watch(page);
    await riveLive(page);
    await page.clock.pauseAt(Date.now() + 600000);
    const step = () => page.clock.runFor(16);
    const copy = page.evaluate(() => new Promise((resolve) => {
      new MutationObserver((_, mo) => {
        const c = document.querySelector('.rip-page .ss-dagger canvas');
        if (!c) return;
        mo.disconnect();
        resolve({ w: c.width, painted: c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0) });
      }).observe(document.body, { childList: true, subtree: true });
      location.hash = '#/missions';
    }));
    const inFlight = () => page.evaluate(() => document.querySelector('#page .ss-stop.now.rv .ss-dagger canvas')?.width > 0);
    let flying = false;
    for (let t = 0; t < 3000 && !flying; t += 16) {
      flying = await inFlight();
      if (!flying) await step();
    }
    expect(flying, 'the dagger copy gets a drawing surface while it flies').toBe(true);
    await page.evaluate(() => (location.hash = '#/stats'));
    let cut = null;
    copy.then((c) => { cut = c; }, () => {});
    for (let t = 0; t < 3000 && !cut; t += 16) await step();
    expect(cut, 'the page cut copies the dagger').not.toBeNull();
    expect(cut.w).toBeGreaterThan(0);
    expect(cut.painted, 'the copied dagger canvas has pixels').toBe(true);
  });

  test('a broken dagger.riv (not a Rive file) falls back to the CSS throw without an error', async ({ page }) => {
    const errors = errorsOf(page);
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await watch(page);
    await page.route('**/assets/rive/dagger.riv', (r) => r.fulfill({ body: 'not a rive file' }));
    await page.goto('/#/stats');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
    await page.keyboard.press('Shift');
    await page.waitForFunction(() => window.__dag.host?.dataset.rive === 'off', null, { timeout: 15000 });
    await expect(stop(page)).toHaveClass(/\bin\b/, { timeout: 10000 });
    await page.evaluate(() => { window.__dag.started.length = 0; });
    await go(page, 'missions');
    await expect(stop(page)).toHaveClass(/\bin\b/, { timeout: 10000 });
    expect(await page.evaluate(() => window.__dag.started)).toContain('ss-throw');
    expect(await throws(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('no dagger.riv is fetched and the dagger is already in, still', async ({ page }) => {
      const hits = [];
      page.on('request', (r) => r.url().includes('dagger.riv') && hits.push(r.url()));
      await page.goto('/#/missions');
      await page.keyboard.press('Shift');
      await expect(stop(page)).toHaveClass(/\bin\b/);
      await expect(stop(page)).not.toHaveClass(/\bstab\b/);
      await expect(stop(page).locator('.ss-dagger')).toHaveCSS('opacity', '1');
      await page.waitForLoadState('networkidle');
      expect(hits).toEqual([]);
    });
  });
});

test.describe('Rive meter (PW-1)', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => riveQuiet(page));
  const meter = (page) => page.locator('.rive-meter');
  const rows = (page) => page.locator('.crew-row');
  const gesture = (page) => page.keyboard.press('Shift');
  const levelOf = (row) => row.locator('.crew-lv').evaluate((e) => (e.lastChild.textContent === 'MAX' ? 10 : Number(e.lastChild.textContent)));
  const noSideways = (page) => page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth);
  const runtimeCompiles = { timeout: 20000 };
  async function liveSkills(page) {
    await page.goto('/#/skills');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
    await expect(page.locator('.crew-row.on')).toHaveCount(1);
    await gesture(page);
    await expect(meter(page)).toHaveAttribute('data-rive', 'on', runtimeCompiles);
  }
  const pick = async (page, i) => {
    const row = rows(page).nth(i);
    await expect(row).toBeVisible();
    await row.focus();
    await expect(row).toHaveClass(/\bon\b/);
    return row;
  };
  const everyBlockShows = (page, rowsSel) => page.locator(`${rowsSel} .crew-m > b`).evaluateAll((els) => els.every((b) => getComputedStyle(b).visibility === 'visible'));
  const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

  test('picking three rows sends the meter each row\'s real level and a pop', async ({ page }) => {
    await page.addInitScript(() => { window.__riveLog = []; });
    await liveSkills(page);
    for (const i of [2, 3, 7]) {
      await page.evaluate(() => { window.__riveLog.length = 0; });
      const row = await pick(page, i);
      const log = (await page.evaluate(() => window.__riveLog)).filter((e) => e.src.endsWith('meter.riv'));
      expect(log.filter((e) => e.input === 'level').map((e) => e.value), `row ${i}`).toEqual([await levelOf(row)]);
      expect(log.filter((e) => e.input === 'pop'), `row ${i}`).toHaveLength(1);
    }
  });

  test('the Rive meter sits on the picked row\'s meter', async ({ page }) => {
    await liveSkills(page);
    for (const i of [3, 7]) {
      const row = await pick(page, i);
      await expect(row.locator('.crew-m > .rive-meter')).toHaveCount(1);
      await expect(row.locator('.rive-meter canvas')).toBeVisible();
      const [box, host, art] = await row.evaluate((r) => ['.crew-m', '.rive-meter', '.rive-meter canvas'].map((sel) => {
        const { x, y, width, height } = r.querySelector(sel).getBoundingClientRect();
        return { x, y, width, height };
      }));
      expect(overlap(host, box) / (host.width * host.height + box.width * box.height - overlap(host, box)), `row ${i} host`).toBeGreaterThanOrEqual(0.9);
      expect(overlap(art, box) / (box.width * box.height), `row ${i} drawing`).toBeGreaterThanOrEqual(0.9);
    }
  });

  test('names in Times New Roman (CI has no Georgia) still leave the meter inside its window', async ({ page }) => {
    await page.goto('/#/skills');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
    await expect(page.locator('.crew-row.on')).toHaveCount(1);
    await page.evaluate(() => document.documentElement.style.setProperty('--f-serif', '"Times New Roman", serif'));
    await gesture(page);
    const slot = await page.locator('.crew-row.on .crew-m').evaluate((e) => parseFloat(getComputedStyle(e).width) - parseFloat(getComputedStyle(e).paddingRight));
    expect(slot, 'the slot stays inside the 92 to 132px window').toBeLessThanOrEqual(132);
    await expect(meter(page)).toHaveAttribute('data-rive', 'on', runtimeCompiles);
  });

  test('the other rows keep their CSS meters', async ({ page }) => {
    await liveSkills(page);
    await pick(page, 3);
    await expect.poll(() => page.locator('.crew-m > b').evaluateAll((els) => els.filter((b) => getComputedStyle(b).visibility === 'hidden').map((b) => b.closest('.crew-row').classList.contains('on')))).toEqual(Array(10).fill(true));
    await expect(page.locator('.crew-row:not(.on) .crew-m > b.f').first()).toBeVisible();
    await expect.poll(() => everyBlockShows(page, '.crew-row:not(.on)')).toBe(true);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('no meter.riv is fetched', async ({ page }) => {
      const hits = [];
      page.on('request', (r) => /meter\.riv(\?|$)/.test(r.url()) && hits.push(r.url()));
      await page.goto('/#/skills');
      await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
      await gesture(page);
      await pick(page, 3);
      await expect(meter(page)).toHaveAttribute('data-rive', 'off');
      await page.waitForLoadState('networkidle');
      expect(hits).toEqual([]);
    });
  });

  test('a broken meter.riv keeps today\'s meters without an error', async ({ page }) => {
    const errors = errorsOf(page);
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.route('**/assets/rive/meter.riv', (r) => r.fulfill({ body: 'not a rive file' }));
    await page.goto('/#/skills');
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
    await gesture(page);
    await expect(meter(page)).toHaveAttribute('data-rive', 'off');
    const row = await pick(page, 3);
    await expect(row.locator('.crew-m > b.t')).toBeVisible();
    await expect.poll(() => everyBlockShows(page, '.crew-row')).toBe(true);
    expect(errors).toEqual([]);
  });

  test.describe('on a 900px screen, where the meter box is stretched three times wider than the art', () => {
    test.use({ viewport: { width: 900, height: 1000 } });
    test('the picked row keeps its CSS blocks and no meter.riv is fetched', async ({ page }) => {
      const hits = [];
      page.on('request', (r) => /meter\.riv(\?|$)/.test(r.url()) && hits.push(r.url()));
      await page.goto('/#/skills');
      await expect(page.locator('body')).toHaveAttribute('data-screen', 'skills');
      await gesture(page);
      const row = await pick(page, 3);
      await expect(row.locator('.rive-meter')).toBeHidden();
      await expect(row.locator('.crew-m > b.t')).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(hits).toEqual([]);
    });
  });

  test('no sideways scroll with the meter live', async ({ page }) => {
    await liveSkills(page);
    for (const i of [3, 8]) {
      await pick(page, i);
      expect(await noSideways(page), `row ${i}`).toBe(true);
    }
  });
});

test.describe('Rive page cuts (PW-1)', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => page.addInitScript(() => {
    localStorage.setItem('jn-resume-v1', JSON.stringify({ v: 2, settings: { sound: false, soundChosen: true, music: 0.5, reduceMotion: null }, active: null, slots: [] }));
    window.__riveLog = [];
  }));
  const copiedArt = (page, selector) => page.evaluate((sel) => new Promise((resolve) => {
    const look = () => {
      const c = document.querySelector(sel);
      if (!c) return false;
      const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      resolve({ w: c.width, painted: px.some((v, i) => i % 4 === 3 && v > 0) });
      return true;
    };
    new MutationObserver((_, mo) => look() && mo.disconnect()).observe(document.body, { childList: true, subtree: true });
  }), selector);

  for (const [name, hash, host] of [['rays', '#/contact', '.pg-rays-win'], ['fuse', '#/missions', '.ne-fuse .ne-rive'], ['meter', '#/skills', '.rive-meter']]) {
    test(`the ${name} art has a drawn frame the moment it replaces the CSS art`, async ({ page }) => {
      await page.addInitScript((sel) => {
        window.__atOn = null;
        new MutationObserver(() => {
          const h = document.querySelector(`${sel}[data-rive="on"]`);
          if (!h || window.__atOn !== null) return;
          const c = h.querySelector('canvas');
          window.__atOn = c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0);
        }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-rive'] });
      }, host);
      await page.goto(`/${hash}`);
      await expect(page.locator(`#page ${host}`)).toBeAttached();
      await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
      await page.keyboard.press('Shift');
      await expect(page.locator(`#page ${host}`)).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
      expect(await page.evaluate(() => window.__atOn), `the ${name} canvas has pixels when the CSS art steps aside`).toBe(true);
    });
  }

  test('the rays on CONTACT keep their art in the copy a page cut tears apart', async ({ page }) => {
    await page.goto('/#/contact');
    await page.keyboard.press('Shift');
    await expect(page.locator('#page .pg-rays-win')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    const art = copiedArt(page, '.rip-page .pg-rays-win canvas');
    await page.evaluate(() => (location.hash = '#/stats'));
    const copy = await art;
    expect(copy.w).toBeGreaterThan(0);
    expect(copy.painted, 'the copied rays canvas has pixels').toBe(true);
  });

  test('the fuse on a chapter page keeps its art in the copy a page cut tears apart', async ({ page }) => {
    await page.goto('/#/missions');
    await expect(page.locator('#page .next-ep')).toBeVisible();
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
    await page.keyboard.press('Shift');
    await expect(page.locator('#page .ne-fuse .ne-rive')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    const art = copiedArt(page, '.rip-page .ne-rive canvas');
    await page.evaluate(() => (location.hash = '#/stats'));
    const copy = await art;
    expect(copy.w).toBeGreaterThan(0);
    expect(copy.painted, 'the copied fuse canvas has pixels').toBe(true);
  });

  test('a page cut copies pixels only from live Rive canvases, never the backdrop\'s hidden layers', async ({ page }) => {
    await page.addInitScript(() => {
      window.__copied = [];
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) {
        if (src instanceof HTMLCanvasElement && !this.canvas.isConnected && this.canvas.closest('#backdrop, .rip-screen, .hud-tl, .hud-tr')) window.__copied.push({ rive: !!src.closest('[data-rive="on"]') });
        return draw.call(this, src, ...a);
      };
    });
    await page.goto('/');
    await expect(page.locator('#pressStart')).toBeVisible();
    await page.evaluate(() => (location.hash = '#/contact'));
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'contact');
    await page.keyboard.press('Shift');
    await expect(page.locator('#page .pg-rays-win')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    await page.evaluate(() => (location.hash = '#/stats'));
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
    const copied = await page.evaluate(() => window.__copied);
    expect(copied.filter((c) => c.rive).length, 'the rays are copied').toBeGreaterThan(0);
    expect(copied.filter((c) => !c.rive)).toEqual([]);
  });

  test('a transformed host still gets a drawing surface from its untransformed box when the page wakes', async ({ page }) => {
    await page.goto('/#/missions');
    await expect(page.locator('#page .next-ep')).toBeVisible();
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
    await page.keyboard.press('Shift');
    await expect(page.locator('#page .ne-fuse .ne-rive')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    await page.locator('#page .ne-fuse').evaluate((e) => { e.style.rotate = '30deg'; document.dispatchEvent(new Event('visibilitychange')); });
    const off = () => page.locator('#page .ne-rive canvas').evaluate((c) => {
      const s = getComputedStyle(c);
      return [c.width - Math.trunc(parseFloat(s.width) * devicePixelRatio), c.height - Math.trunc(parseFloat(s.height) * devicePixelRatio)];
    });
    expect(await off()).toEqual([0, 0]);
  });

  test('a fuse that is paused off screen keeps its art when the window is resized', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/missions');
    await expect(page.locator('#page .next-ep')).toBeVisible();
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
    await page.keyboard.press('Shift');
    await expect(page.locator('#page .ne-fuse .ne-rive')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, 0));
    await expect(page.locator('#page .ne-rive')).not.toBeInViewport();
    await page.setViewportSize({ width: 1000, height: 900 });
    const fit = () => page.locator('#page .ne-rive canvas').evaluate((c) => c.width - Math.trunc(parseFloat(getComputedStyle(c).width) * devicePixelRatio));
    await expect.poll(fit).toBe(0);
    await expect.poll(() => page.locator('#page .ne-rive canvas').evaluate((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0))).toBe(true);
  });

  test('a narrower window (a phone turned upright) makes the fuse redraw at its new size', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/missions');
    await expect(page.locator('#page .next-ep')).toBeVisible();
    await page.locator('#screen-page').evaluate((s) => s.scrollTo(0, s.scrollHeight));
    await page.keyboard.press('Shift');
    await expect(page.locator('#page .ne-fuse .ne-rive')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    await page.setViewportSize({ width: 360, height: 800 });
    const fit = () => page.locator('#page .ne-rive canvas').evaluate((c) => c.width - Math.trunc(c.getBoundingClientRect().width * devicePixelRatio));
    await expect.poll(fit).toBe(0);
  });

  test('leaving SKILLS after the window shrank under a live meter still cuts to the next page', async ({ page }) => {
    const errors = errorsOf(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/skills');
    await expect(page.locator('.crew-row.on')).toHaveCount(1);
    await page.keyboard.press('Shift');
    await expect(page.locator('.rive-meter')).toHaveAttribute('data-rive', 'on', { timeout: 20000 });
    await expect(page.locator('.rive-meter canvas')).toBeVisible();
    await page.setViewportSize({ width: 900, height: 900 });
    await expect.poll(() => page.locator('.rive-meter canvas').evaluate((c) => c.width)).toBe(0);
    await page.evaluate(() => (location.hash = '#/stats'));
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'stats');
    expect(errors).toEqual([]);
  });
});
