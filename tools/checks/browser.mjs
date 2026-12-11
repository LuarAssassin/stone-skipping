import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { access, mkdir, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dist = resolve(process.env.STONE_SMOKE_DIST ?? fileURLToPath(new URL('../../dist', import.meta.url)));
const screenshots = process.env.STONE_SMOKE_SCREENSHOT_DIR;
const mime = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'],
    ['.json', 'application/json'], ['.glb', 'model/gltf-binary'],
    ['.webp', 'image/webp'], ['.png', 'image/png'], ['.jpg', 'image/jpeg'],
    ['.mp3', 'audio/mpeg'], ['.ogg', 'audio/ogg'], ['.wav', 'audio/wav'],
]);
const fujiModel = '/assets/scenes/fuji/mount_fuji_peak.glb';
const record = { skips: 300, distance: 48 };
const launch = { speed: 8, elevation: -20, tilt: 40, spin: 18, direction: 0, roll: 27 };
const snapshot = { version: 1, seed: 2026, temperature: 0, target: launch, sampled: launch };
const angle = process.env.STONE_SMOKE_ANGLE ?? (process.platform === 'darwin' ? 'metal' : 'swiftshader');
const timeout = angle === 'swiftshader' ? 300_000 : 90_000;

// Serve the actual build, with a per-run loopback port.
async function serveBuild() {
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

function observe(page, knownFailure) {
    const errors = [];
    const unexpected = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() !== 'error') return;
        if (knownFailure && message.location().url?.endsWith(knownFailure)) return;
        errors.push(message.text());
    });
    page.on('request', request => {
        if (!request.url().startsWith(origin + '/') && !/^(?:blob|data):/.test(request.url())) unexpected.push(request.url());
    });
    return () => {
        assert.deepEqual(errors, [], 'Unexpected browser errors');
        assert.deepEqual(unexpected, [], 'Unexpected external requests');
    };
}

async function ready(page) {
    await page.locator('#lake-loading[hidden]').waitFor({ state: 'attached', timeout });
}

async function hud(page, state) {
    await page.locator(`body[data-throw-hud="${state}"]`).waitFor({ state: 'attached', timeout });
}

async function capture(page, name) {
    if (!screenshots) return;
    await mkdir(screenshots, { recursive: true });
    await page.screenshot({ path: resolve(screenshots, name), timeout });
}

async function mobile() {
    const page = await browser.newPage({
        viewport: { width: 390, height: 680 }, screen: { width: 390, height: 680 },
        deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    });
    page.setDefaultTimeout(timeout);
    try {
        const verify = observe(page, fujiModel);
        await page.addInitScript(({ record }) => {
            localStorage.setItem('stone-skipping-best-v1', JSON.stringify(record));
            localStorage.setItem('stone-skipping-graphics-v1', 'low');
        }, { record });
        await page.goto(origin);
        await ready(page);
        await hud(page, 'ready');
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x: 185, y, id: 1 }],
        });
        const value = () => page.locator('#power').evaluate(bar => bar.value);

        await touch('touchStart', 240);
        await page.waitForFunction(() => document.querySelector('#power').value >= 0.72, null, { timeout });
        assert.equal(await page.locator('#snapshot').inputValue(), '');
        assert.equal(await page.evaluate(() => window.getSelection().toString()), '');
        await touch('touchCancel');
        await hud(page, 'ready');
        assert.equal(await value(), 0);
        assert.equal(await page.locator('#snapshot').inputValue(), '');

        await touch('touchStart', 240);
        await touch('touchMove', 280);
        await hud(page, 'aim');
        await page.waitForFunction(() => {
            const g = document.querySelector('#gesture-hud');
            return g.dataset.aimZone === 'optimal'
                && Number(document.querySelector('#power').value) >= 0.6;
        }, null, { timeout });
        assert.equal(await page.locator('#gesture-hud progress').count(), 1);
        assert.equal(await page.locator('#gesture-hud .timing-row').count(), 0);
        await capture(page, 'mobile-aim.png');
        await touch('touchEnd');
        await hud(page, 'result');
        const originalThrow = await page.locator('#snapshot').inputValue();
        assert.ok(originalThrow);
        const score = await page.locator('#result-stats').textContent();
        const collection = () => page.evaluate(() => localStorage.getItem('stone-skipping-box-v1'));
        const settledCollection = await collection();
        assert.ok(settledCollection);
        await hud(page, 'replay');
        assert.equal(await page.locator('#playback').inputValue(), 'slow');
        assert.equal(await page.locator('#view').inputValue(), 'course');
        await hud(page, 'result');
        assert.equal(await page.locator('#result-stats').textContent(), score);
        assert.equal(await collection(), settledCollection);
        assert.equal(await page.locator('#snapshot').inputValue(), originalThrow);
        await page.locator('#result-share').tap();
        await page.waitForFunction(() => {
            const img = document.querySelector('#share-poster-img');
            return !document.querySelector('#share-modal').hidden && img.src.startsWith('data:image/png;base64,');
        }, null, { timeout });
        await capture(page, 'mobile-share-poster.png');
        await page.locator('#share-close-btn').tap();
        await page.locator('#result-detail-toggle').tap();
        assert.equal(await page.locator('#result-detail-toggle').getAttribute('aria-expanded'), 'true');
        await page.locator('#result-replay-bullet').tap();
        await hud(page, 'replay');
        assert.equal(await page.locator('#view').inputValue(), 'follow');
        assert.equal(await page.locator('#snapshot').inputValue(), originalThrow);

        const stone = await page.locator('#hand-stone-name').textContent();
        const gate = Promise.withResolvers();
        await page.route(`**${fujiModel}`, async route => {
            await gate.promise;
            await route.fulfill({ status: 404, body: 'Smoke-test missing model' });
        });
        try {
            await page.locator('#theme-toggle').tap();
            await Promise.all([
                page.waitForRequest(`**${fujiModel}`, { timeout }),
                page.locator('[data-theme-id="fuji_kawaguchi"]').tap(),
            ]);
            await page.locator('#lake-loading').waitFor({ state: 'visible', timeout });
            assert.equal(await page.locator('#snapshot').inputValue(), '');
            assert.equal(await page.locator('#hand-stone-name').textContent(), stone);
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('stone-skipping-best-v1'))), record);
            await touch('touchStart', 250);
            await touch('touchMove', 430);
            await touch('touchEnd');
            assert.equal(await value(), 0);
            assert.equal(await page.locator('#snapshot').inputValue(), '');
        } finally {
            gate.resolve();
        }
        await ready(page);
        await hud(page, 'ready');
        await touch('touchStart', 240);
        await touch('touchMove', 390);
        await hud(page, 'aim');
        await touch('touchEnd');
        await hud(page, 'result');
        await page.locator('#result-detail-toggle').tap();
        await page.waitForTimeout(1300);
        assert.equal(await page.locator('body').getAttribute('data-throw-hud'), 'result');
        assert.equal(await page.locator('#result-detail-toggle').getAttribute('aria-expanded'), 'true');
        verify();
        console.log('Mobile: touch throw, automatic course replay, manual bullet replay, result details, scene reset and slow/failed GLB passed.');
    } finally {
        await page.close();
    }
}

async function desktop(tier, label) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    page.setDefaultTimeout(timeout);
    try {
        const verify = observe(page);
        await page.addInitScript(({ tier, record }) => {
            localStorage.setItem('stone-skipping-best-v1', JSON.stringify(record));
            localStorage.setItem('stone-skipping-graphics-v1', tier);
        }, { tier, record });
        await page.goto(origin);
        await ready(page);
        await capture(page, `desktop-${tier}.png`);
        await page.locator('#lab-toggle').click();
        assert.match(await page.locator('#graphics-status').textContent(), label);
        if (!(await page.locator('#developer[open]').count())) {
            await page.locator('#developer > summary').click();
        }
        await page.getByText('完整投掷快照 / JSON', { exact: true }).click();
        await page.locator('#snapshot').fill(JSON.stringify(snapshot));
        await page.locator('#load-snapshot').click();
        assert.deepEqual(JSON.parse(await page.locator('#snapshot').inputValue()), snapshot);
        await hud(page, 'result');
        const score = await page.locator('#result-stats').textContent();
        assert.match(score, /^[1-9]\d* 跳 · \d+\.\d m$/);
        if (tier === 'low') {
            await page.getByLabel('速度', { exact: true }).press('Home');
            await page.getByLabel('出手仰角', { exact: true }).press('Home');
            await page.locator('#temperature').press('Home');
            await page.locator('#throw').click();
            await hud(page, 'flight');
            await hud(page, 'result');
            assert.match(await page.locator('#result-stats').textContent(), /^0 跳/);
            await hud(page, 'replay');
            assert.equal(await page.locator('#playback').inputValue(), 'slow');
            await hud(page, 'result');
            await page.waitForTimeout(1300);
            assert.equal(await page.locator('body').getAttribute('data-throw-hud'), 'result');
            console.log('Desktop: a zero-skip throw automatically replayed once and returned to its result.');
        }
        verify();
        console.log(`Desktop ${tier}: ${score}.`);
        return score;
    } finally {
        await page.close();
    }
}

const server = await serveBuild();
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
    browser = await chromium.launch({
        executablePath: process.env.STONE_SMOKE_CHROME,
        args: [`--use-angle=${angle}`, '--enable-unsafe-swiftshader'],
    });
    await mobile();
    const high = await desktop('high', /高画质/);
    const low = await desktop('low', /流畅/);
    assert.equal(high, low);
    assert.equal(high, '1 跳 · 1.6 m');
    console.log(`Desktop: the same v1 throw produced ${high} in high and low quality.`);
} finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
}
