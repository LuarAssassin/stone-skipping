import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dist = resolve(fileURLToPath(new URL('../../dist-xhs', import.meta.url)));
const mime = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'],
    ['.json', 'application/json'], ['.webp', 'image/webp'], ['.png', 'image/png'],
    ['.jpg', 'image/jpeg'], ['.svg', 'image/svg+xml'],
]);
const timeout = 90_000;
const angle = process.env.STONE_SMOKE_ANGLE ?? (process.platform === 'darwin' ? 'metal' : 'swiftshader');

async function serveDist() {
    await access(resolve(dist, 'index.html'));
    const server = createServer(async (request, response) => {
        try {
            const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
            const file = resolve(dist, '.' + (path === '/' ? '/index.html' : path));
            const target = relative(dist, file);
            if (target === '..' || target.startsWith('..' + sep) || isAbsolute(target)) throw new Error('Outside dist');
            const info = await stat(file);
            if (!info.isFile()) throw new Error('Not a file');
            response.writeHead(200, {
                'Content-Type': mime.get(extname(file)) ?? 'application/octet-stream',
                'Content-Length': info.size,
            });
            createReadStream(file).on('error', () => response.destroy()).pipe(response);
        } catch {
            response.writeHead(404).end();
        }
    });
    await new Promise((accept, reject) => server.once('error', reject).listen(0, '127.0.0.1', accept));
    return server;
}

const server = await serveDist();
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
    browser = await chromium.launch({
        executablePath: process.env.STONE_SMOKE_CHROME,
        args: [`--use-angle=${angle}`, '--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage({
        viewport: { width: 390, height: 740 },
        screen: { width: 390, height: 740 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
    });
    const errors = [];
    const external = [];
    const badResponses = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => {
        if (!req.url().startsWith(origin + '/') && !/^data:/.test(req.url())) external.push(req.url());
    });
    page.on('response', res => {
        if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`);
    });

    await page.goto(origin);
    await page.locator('#lake-loading[hidden]').waitFor({ state: 'attached', timeout });
    await page.locator('body[data-throw-hud="ready"]').waitFor({ state: 'attached', timeout });

    // 1. Default moonlit + rain mood & Occam UI (and #app must never occlude the WebGL canvas)
    assert.equal(await page.title(), '掠水');
    assert.equal(
        await page.evaluate(() => getComputedStyle(document.querySelector('#app')).backgroundColor),
        'rgba(0, 0, 0, 0)',
        '#app overlay must remain transparent so it never covers the WebGL canvas',
    );
    assert.equal(await page.locator('#theme-label').textContent(), '月下静湖');
    assert.equal(await page.locator('#weather-label').textContent(), '烟雨');
    assert.equal(await page.locator('#lab-toggle').count(), 0);
    assert.equal(await page.locator('aside.lab-drawer').count(), 0);
    assert.equal(await page.locator('.theme-option').count(), 4);

    // 2. Single-bar accelerating pendulum throw -> perfect release FX -> result -> share poster modal
    assert.equal(await page.locator('#gesture-hud .timing-rail').count(), 0);
    assert.equal(await page.locator('#gesture-hud .wrist-sweet-zone').count(), 0);
    assert.equal(await page.locator('#gesture-hud #wrist-cursor').count(), 0);

    const cdp = await page.context().newCDPSession(page);
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x: 195, y, id: 1 }],
    });
    await touch('touchStart', 340);
    await page.locator('body[data-throw-hud="aim"]').waitFor({ state: 'attached', timeout });
    assert.equal(await page.locator('#gesture-hud').getAttribute('data-aim-zone'), 'optimal');
    await touch('touchMove', 500);
    await page.waitForFunction(() => document.querySelector('#gesture-hud')?.getAttribute('data-aim-zone') === 'close', null, { timeout });
    await touch('touchMove', 160);
    await page.waitForFunction(() => document.querySelector('#gesture-hud')?.getAttribute('data-aim-zone') === 'far', null, { timeout });
    await touch('touchMove', 340);
    await page.waitForFunction(() => document.querySelector('#gesture-hud')?.getAttribute('data-aim-zone') === 'optimal', null, { timeout });
    // Wait until the single accelerating bar enters the lower half of the hidden golden interval [0.76..0.96]
    await page.waitForFunction(() => {
        const bar = document.querySelector('#power');
        return Boolean(bar && bar.value >= 0.76 && bar.value <= 0.88);
    }, null, { timeout });
    await touch('touchEnd');
    await page.locator('#perfect-release-fx.active').waitFor({ state: 'attached', timeout });
    await page.locator('#perfect-release-badge.active').waitFor({ state: 'attached', timeout });
    await page.locator('body[data-throw-hud="result"]').waitFor({ state: 'attached', timeout });

    await page.locator('#result-share').tap();
    await page.locator('#share-modal.open').waitFor({ state: 'visible', timeout });
    await page.waitForFunction(() => {
        const img = document.querySelector('#share-poster-img');
        return Boolean(img && img.src.startsWith('data:image/png;base64,') && img.naturalWidth === 750);
    }, null, { timeout });
    await page.locator('#share-close-btn').tap();
    await page.locator('#share-modal[hidden]').waitFor({ state: 'attached', timeout });

    // 3. Switch to curated 3D Jiangnan scene (.glb.json offline load)
    await page.locator('#theme-toggle').tap();
    await page.locator('[data-theme-id="jiangnan_lotus"]').tap();
    await page.locator('#lake-loading[hidden]').waitFor({ state: 'attached', timeout });
    assert.equal(await page.locator('#theme-label').textContent(), '曲院荷风');

    // 4. Open simplified foraging and return
    await page.locator('#open-stones').tap();
    await page.locator('body.forage-open').waitFor({ state: 'attached', timeout });
    await page.locator('#forage-return').waitFor({ state: 'visible', timeout });
    assert.equal(await page.locator('.forage-pocket').isVisible(), false);
    assert.equal(await page.locator('.tune-grid').isVisible(), false);
    await page.locator('#forage-return').tap();
    await page.locator('body[data-throw-hud="ready"]').waitFor({ state: 'attached', timeout });

    assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
    assert.deepEqual(external, [], `Unexpected external requests: ${external.join('; ')}`);
    assert.deepEqual(badResponses, [], `Unexpected HTTP errors: ${badResponses.join('; ')}`);
    console.log('XHS MiniTool browser check passed: moonlit rain default, Occam UI, touch throw, 3:4 share poster, offline .glb.json Jiangnan scene & shore foraging.');
} finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
}
