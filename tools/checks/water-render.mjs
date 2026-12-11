// Measure the game's presentation of a fixed long throw, including GPU completion.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const baseline = args.includes('--baseline');
const [directory = '.', output] = args.filter(arg => arg !== '--baseline');
const root = resolve(directory);
const cache = await mkdtemp(join(tmpdir(), 'stone-water-vite-'));
const vite = await createServer({ root, cacheDir: cache, logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
try {
    await vite.listen();
    browser = await chromium.launch({ args: [
        '--use-angle=' + (process.env.STONE_SMOKE_ANGLE ?? (process.platform === 'darwin' ? 'metal' : 'swiftshader')),
        '--enable-unsafe-swiftshader',
    ] });
    if (output) await mkdir(output, { recursive: true });
    for (const tier of ['low', 'balanced', 'high']) {
        const mobile = tier === 'low';
        const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 680 } : { width: 720, height: 405 },
            deviceScaleFactor: mobile ? 1 : 1.5, hasTouch: mobile, isMobile: mobile });
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        await page.addInitScript(tier => localStorage.setItem('stone-skipping-graphics-v1', tier), tier);
        await page.goto(vite.resolvedUrls.local[0] + '?reference=0&long=1');
        await page.waitForFunction(() => window.waterReview && document.querySelector('#lake-loading')?.hidden, null, { timeout: 90_000 });
        // The test drives the same scene explicitly after the app has loaded.
        await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
        await page.waitForTimeout(100);
        const result = await page.evaluate(async ({ capture }) => {
            const { session, world, feedback, errors: shaderErrors, programs } = window.waterReview;
            const { renderer, camera } = world;
            const gl = renderer.getContext();
            const pixel = new Uint8Array(4);
            const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            const images = {};
            function draw(x, height, z, aimX, aimY, aimZ) {
                camera.position.set(x, height, z);
                camera.lookAt(aimX, aimY, aimZ);
                camera.fov = 48;
                camera.updateProjectionMatrix();
                world.updateEnvironment(session.visualTime);
                world.post.render(session.visualTime);
            }
            function save(name) {
                if (capture) images[name] = renderer.domElement.toDataURL('image/png').split(',')[1];
            }
            async function advanceTo(time) {
                while (session.visualTime < time - 0.0001) {
                    session.advance(Math.min(0.075, time - session.visualTime));
                    feedback.update(session, false);
                    if (session.visualTime < time - 0.0001) await new Promise(resolve => setTimeout(resolve, 0));
                }
            }
            session.replay();
            let nextCapture = 0;
            for (const time of [0.335, 0.55, 2.69, 2.72, 3]) {
                await advanceTo(time);
                const first = session.sim.contacts[0].point;
                draw(first.x + 0.28, 0.32, 1.65, first.x + 0.28, 0.015, 0);
                flush();
                save(['shallow', 'shallow-trail', 'before-49', 'after-49', 'first-ring'][nextCapture++]);
            }
            const samples = [];
            // Same distant-water strip for both builds. Second frame differences discount a smooth pan.
            const width = Math.floor(gl.drawingBufferWidth * .32), height = 8;
            const strip = new Uint8Array(width * height * 4);
            const last = new Float32Array(width * height), previous = new Float32Array(width * height);
            let flicker = 0, luminance = 0;
            for (let i = -6; i < 40; i++) {
                const shift = Math.max(0, i) * 0.012;
                const start = performance.now();
                feedback.update(session, false);
                draw(-2.5, 1.45, 0.6 + shift, 18, 0.01, shift);
                flush();
                if (i >= 0) samples.push(performance.now() - start);
                if (i === 0 || i === 20 || i === 39) save('pan-' + i);
                if (i < 0) continue;
                gl.readPixels(Math.floor(gl.drawingBufferWidth * .4), Math.floor(gl.drawingBufferHeight * .55),
                    width, height, gl.RGBA, gl.UNSIGNED_BYTE, strip);
                for (let j = 0; j < last.length; j++) {
                    const y = .2126 * strip[4*j] + .7152 * strip[4*j+1] + .0722 * strip[4*j+2];
                    if (i >= 2) flicker += Math.abs(y - 2 * last[j] + previous[j]);
                    luminance += y;
                    previous[j] = last[j];
                    last[j] = y;
                }
            }
            samples.sort((a, b) => a - b);
            session.replay();
            await advanceTo(2.25);
            draw(-2.5, 1.45, .6, 18, .01, 0);
            flush();
            const active = [];
            for (let i = 0; i < 40; i++) {
                const start = performance.now();
                session.advance(1 / 60);
                feedback.update(session, false);
                draw(-2.5, 1.45, .6, 18, .01, 0);
                flush();
                active.push(performance.now() - start);
            }
            active.sort((a, b) => a - b);
            await advanceTo(3);
            const debug = gl.getExtension('WEBGL_debug_renderer_info');
            return { images, tier: world.graphicsQuality.tier, pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight],
                gpu: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL), contacts: session.sim.contacts.length,
                skips: session.sim.skips, packets: world.waterField.mesh.material.uniforms.rippleCount.value,
                frames: samples.length, medianMs: samples[19], p95Ms: samples[37], activeP95Ms: active[37],
                farLuma: luminance / (40 * width * height), farTemporalDifference: flicker / (38 * width * height),
                glError: gl.getError(), linked: programs().every(p => p.linked), shaderErrors };
        }, { capture: Boolean(output) });
        const { images, ...metrics } = result;
        if (!baseline) {
            assert.equal(result.packets, result.contacts);
            metrics.gpuChecks = await page.evaluate(async () => {
                const { probeWaterGpu } = await import('/tools/checks/water-samples.js');
                return probeWaterGpu(window.waterReview);
            });
        }
        console.log(JSON.stringify(metrics));
        assert.deepEqual(errors, []);
        assert.deepEqual(result.shaderErrors, []);
        assert.equal(result.glError, 0);
        assert.ok(result.linked);
        assert.equal(result.contacts, 52);
        if (output) {
            for (const [name, png] of Object.entries(images)) {
                await writeFile(join(output, tier + '-' + name + '.png'), Buffer.from(png, 'base64'));
            }
            await writeFile(join(output, tier + '.json'), JSON.stringify(metrics, null, 2));
        }
        await page.close();
    }
} finally {
    await browser?.close();
    await vite.close();
    await rm(cache, { recursive: true, force: true });
}
