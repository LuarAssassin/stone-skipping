import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    decodeBase64ToArrayBuffer,
    encodeArrayBufferToDataUrl,
    resolveAssetUrl,
} from '../src/adapters/asset-transport';
import { XHS_STONE_IDS, XHS_THEME_IDS } from '../src/adapters/runtime-profile';
import {
    getClientVersion,
    hydrateXhsStorage,
    isClientVersionAtLeast,
    publishPosterNote,
    readStoredString,
    resetXhsBridgeForTest,
    writeStoredString,
} from '../src/adapters/xhs-bridge';
import {
    BOARD_DISTANCE,
    BOARD_SKIPS,
    fetchLeaderboard,
    hasXhsLeaderboard,
    hasXhsShare,
    initXhsSocialCapabilities,
    onLeaderboardAvailabilityChange,
    resetXhsSocialForTest,
    shareMiniToolCard,
    sharePosterImage,
    submitThrowScores,
} from '../src/adapters/xhs-social';
import { CoherentWater } from '../src/rendering/coherent';
import { SCENE_THEMES } from '../src/rendering/themes';
import { SWEET_SPOT_MAX, SWEET_SPOT_MIN } from '../src/input/pull-gesture';
import {
    XHS_AIM_DEFAULT_DIST,
    XHS_AIM_OPTIMAL_MAX,
    XHS_AIM_OPTIMAL_MIN,
    XHS_PERFECT_MAX,
    XHS_PERFECT_MIN,
    XHS_RISE_MS,
    XhsPowerGesture,
    classifyAimZone,
    solveElevationForDistance,
    xhsPendulumPower,
} from '../src/input/xhs-power-gesture';
import { DEFAULT, Simulation } from '../src/simulation/physics';
import { buildSplashPlume } from '../src/simulation/splash-plume';
import { instantiateStone, STANDARD_STONE, STONE_ARCHETYPES } from '../src/simulation/stones';
import { wristTrackPosition } from '../src/ui/panel';

test('XHS curated theme and stone lists stay valid and prioritize moonlight', () => {
    assert.equal(XHS_THEME_IDS[0], 'moonlight');
    assert.equal(XHS_THEME_IDS.length, 4);
    const themeSet = new Set(SCENE_THEMES.map(t => t.id));
    for (const id of XHS_THEME_IDS) {
        assert.ok(themeSet.has(id), `missing curated XHS theme ${id}`);
    }
    assert.equal(XHS_STONE_IDS.length, 6);
});

test('offline base64 asset decoder restores exact bytes and keeps web URLs intact', () => {
    const bytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0]);
    const encoded = Buffer.from(bytes).toString('base64');
    const decoded = new Uint8Array(decodeBase64ToArrayBuffer(encoded));
    assert.deepEqual(Array.from(decoded), Array.from(bytes));
    assert.equal(encodeArrayBufferToDataUrl(bytes.buffer, 'image/webp'), `data:image/webp;base64,${encoded}`);
    assert.equal(resolveAssetUrl('/assets/stone.glb'), '/assets/stone.glb');
});

test('CoherentWater degrades safely when float FBO targets are disabled', () => {
    const water = new CoherentWater(undefined, { enabled: false });
    assert.equal(water.targets.length, 0);
    assert.ok(water.texture);
    assert.ok(water.causticTexture);
    water.dispose();
});

test('wristTrackPosition maps sweet-spot endpoints monotonically across [0, 100]', () => {
    assert.equal(wristTrackPosition(0), 0);
    assert.equal(wristTrackPosition(SWEET_SPOT_MIN), 82);
    assert.equal(wristTrackPosition(SWEET_SPOT_MAX), 95);
    assert.equal(wristTrackPosition(1), 100);
});

test('xhsPendulumPower accelerates near peak and snaps back quickly on rebound', () => {
    const lowDelta = xhsPendulumPower(200).power - xhsPendulumPower(100).power;
    const highDelta = xhsPendulumPower(XHS_RISE_MS).power - xhsPendulumPower(XHS_RISE_MS - 100).power;
    assert.ok(highDelta > lowDelta * 2, 'power bar should accelerate sharply near right end');

    const peak = xhsPendulumPower(XHS_RISE_MS);
    assert.equal(peak.power, 1);
    assert.equal(peak.rising, true);

    const rebound = xhsPendulumPower(XHS_RISE_MS + 180);
    assert.equal(rebound.rising, false);
    assert.ok(rebound.power < 0.78, 'power should rebound rapidly after passing peak');
});

test('XhsPowerGesture rewards hidden golden power interval with hit timing, spin boost, and lower jitter', () => {
    const rect = { left: 0, top: 0, width: 390, height: 740 };
    const start = { pointerId: 1, clientX: 195, clientY: 320, timeStamp: 100 };

    const gEarly = new XhsPowerGesture();
    gEarly.begin(start, rect, DEFAULT);
    const early = gEarly.release({ ...start, timeStamp: 100 + 60 + 500 })!;
    assert.equal(early.wristRelease?.timing, 'early');
    assert.ok(early.power < XHS_PERFECT_MIN);

    const gPerfect = new XhsPowerGesture();
    gPerfect.begin(start, rect, DEFAULT);
    const perfect = gPerfect.release({ ...start, timeStamp: 100 + 60 + 1200 })!;
    assert.ok(perfect.power >= XHS_PERFECT_MIN && perfect.power <= XHS_PERFECT_MAX);
    assert.equal(perfect.wristRelease?.timing, 'hit');
    assert.equal(perfect.sweetQuality, 1);
    assert.ok(perfect.temperatureScale < early.temperatureScale);
    assert.ok(Math.abs(perfect.target.spin) > Math.abs(early.target.spin));

    const gLate = new XhsPowerGesture();
    gLate.begin(start, rect, DEFAULT);
    const late = gLate.release({ ...start, timeStamp: 100 + 60 + XHS_RISE_MS })!;
    assert.equal(late.wristRelease?.timing, 'late');
    assert.ok(late.power > XHS_PERFECT_MAX);
});

test('XhsPowerGesture decouples steady aim distance (red/green/yellow) from oscillating momentum', () => {
    const rect = { left: 0, top: 0, width: 390, height: 740 };
    const start = { pointerId: 1, clientX: 195, clientY: 360, timeStamp: 100 };
    const g = new XhsPowerGesture();
    g.begin(start, rect, DEFAULT);

    const early = g.preview(450)!;
    const later = g.preview(1260)!;
    assert.equal(early.aimGuide?.distance, XHS_AIM_DEFAULT_DIST);
    assert.equal(later.aimGuide?.distance, XHS_AIM_DEFAULT_DIST);
    assert.equal(early.aimGuide?.zone, 'optimal');
    assert.ok(later.power > early.power + 0.5, 'momentum bar oscillates without shifting aimed distance');

    // Drag down -> closer red zone; drag up -> farther yellow zone
    g.move({ ...start, clientY: 510, timeStamp: 1260 });
    const closePreview = g.preview(1260)!;
    assert.equal(closePreview.aimGuide?.zone, 'close');
    assert.ok(closePreview.aimGuide!.distance < XHS_AIM_OPTIMAL_MIN);

    g.move({ ...start, clientY: 160, timeStamp: 1260 });
    const farPreview = g.preview(1260)!;
    assert.equal(farPreview.aimGuide?.zone, 'far');
    assert.ok(farPreview.aimGuide!.distance > XHS_AIM_OPTIMAL_MAX);

    assert.equal(classifyAimZone(1.2), 'close');
    assert.equal(classifyAimZone(4.2), 'optimal');
    assert.equal(classifyAimZone(9.5), 'far');
    assert.ok(solveElevationForDistance(1.0, 18) < -8);
    assert.ok(solveElevationForDistance(9.5, 18) > 5);

    // Real RK4 check: close red aim plunges (0 skips) whereas optimal green aim skips well at same speed
    const closeSim = new Simulation(closePreview.target, undefined, true, true, 12, STANDARD_STONE).run();
    const optSim = new Simulation(later.target, undefined, true, true, 12, STANDARD_STONE).run();
    assert.equal(closeSim.skips, 0, 'steep close aim should plunge straight in');
    assert.ok(optSim.skips >= 5, `optimal green aim should skip cleanly, got ${optSim.skips}`);
});

test('buildSplashPlume creates Worthington rebound column, varied falling beads, and secondary ripples for plunges and skips', () => {
    const boulder = instantiateStone(STONE_ARCHETYPES.find(a => a.archetypeId === 'plunge_boulder')!, 99, true);
    const plungeSim = new Simulation(
        { speed: 14, elevation: -8, tilt: -4, roll: 0, spin: 12, direction: 0 },
        undefined, true, true, 4, boulder,
    ).run();
    assert.ok(plungeSim.contacts.length >= 1);
    const t0 = plungeSim.contacts[0].time;

    const jetStage = buildSplashPlume(plungeSim.contacts, boulder, 42, t0 + 0.14);
    assert.ok(jetStage.columns.length >= 1, 'plunge should raise a Worthington rebound column');
    assert.ok(
        jetStage.columns[0].maxHeight >= 0.22 && jetStage.columns[0].maxHeight <= 0.58,
        `expected natural rebound column height (0.22–0.58 m), got ${jetStage.columns[0].maxHeight}`,
    );
    assert.ok(jetStage.beads.length >= 18, `expected crown + jet globules, got ${jetStage.beads.length}`);

    const radii = jetStage.beads.map(b => b.radius);
    assert.ok(Math.max(...radii) > Math.min(...radii) * 2.2, 'rebound globules should span varied large/medium/small sizes');

    const landingStage = buildSplashPlume(plungeSim.contacts, boulder, 42, t0 + 1.2);
    assert.ok(
        landingStage.secondaryRipples.length >= 6,
        `falling globules should spawn secondary concentric ripples, got ${landingStage.secondaryRipples.length}`,
    );
    for (const r of landingStage.secondaryRipples) {
        assert.equal(r.forwardBias, 0);
        assert.ok(r.birth > t0 + 0.15);
    }

    const skipSim = new Simulation(
        { speed: 18, elevation: 0.4, tilt: 8, roll: 0, spin: 30, direction: 0 },
        undefined, true, true, 4, STANDARD_STONE,
    ).run();
    assert.ok(skipSim.skips >= 5);
    const skipMid = buildSplashPlume(skipSim.contacts, STANDARD_STONE, 42, skipSim.contacts[1].time + 0.08);
    assert.ok(skipMid.beads.length >= 10, 'skipping stone should kick up visible water bead fans');
    const skipAfter = buildSplashPlume(skipSim.contacts, STANDARD_STONE, 42, skipSim.contacts[1].time + 0.85);
    assert.ok(skipAfter.secondaryRipples.length >= 3, 'falling skip beads should leave delicate secondary ripples');
});

test('xhs-bridge follows official postNote mediaInfo contract, buildVersion parsing, and native storage', async () => {
    assert.equal(getClientVersion(9462004), 9462);
    assert.equal(isClientVersionAtLeast(9462004, 9460), true);
    assert.equal(isClientVersionAtLeast(9450001, 9460), false);
    assert.equal(isClientVersionAtLeast(0, 9460), true);

    const calls: { temp?: unknown; note?: unknown; set?: Array<{ key: string; data: string }> } = { set: [] };
    const prevWindow = (globalThis as { window?: unknown }).window;
    try {
        resetXhsBridgeForTest();
        (globalThis as { window?: unknown }).window = {
            xhs: {
                launchOptions: { miniToolEnv: { buildVersion: 9551001 } },
                miniTool: {
                    getStorage: async ({ key }: { key: string }) => ({ data: key === 'k1' ? 'v1' : undefined }),
                    setStorage: async (opts: { key: string; data: string }) => {
                        calls.set!.push(opts);
                        return { errMsg: 'setStorage:ok' };
                    },
                    writeTempFile: async (opts: { data: string }) => {
                        calls.temp = opts;
                        return { filePath: '/tmp/poster.png' };
                    },
                    postNote: async (opts: unknown) => {
                        calls.note = opts;
                        return { errMsg: 'postNote:ok' };
                    },
                },
            },
        };

        const hydrated = await hydrateXhsStorage(['k1']);
        assert.equal(hydrated, true);
        assert.equal(readStoredString('k1'), 'v1');
        writeStoredString('k2', 'v2');
        assert.equal(readStoredString('k2'), 'v2');
        assert.deepEqual(calls.set, [{ key: 'k2', data: 'v2' }]);

        const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
        const res = await publishPosterNote(dataUrl, '测试战绩文案');
        assert.equal(res.ok, true);
        assert.deepEqual(calls.temp, { data: dataUrl });
        assert.deepEqual(calls.note, {
            title: '掠水 · 月下打水漂',
            content: '测试战绩文案',
            pageType: 'photo_publish',
            mediaInfo: { image_resources: [{ url: '/tmp/poster.png' }] },
        });
    } finally {
        resetXhsBridgeForTest();
        if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
        else (globalThis as { window?: unknown }).window = prevWindow;
    }
});

test('xhs-social implements share card/image, dual-board submit, caching, 2002 backoff, and 1005 auto-disable', async () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    try {
        resetXhsBridgeForTest();
        resetXhsSocialForTest();

        const submitted: Array<{ board?: number; score: number }> = [];
        const shareCalls: Array<{ type: string; image_resource?: string }> = [];
        let listCalls = 0;
        let forceUnauth = false;

        (globalThis as { window?: unknown }).window = {
            xhs: {
                launchOptions: { miniToolEnv: { buildVersion: 9551001 } },
                miniTool: {
                    writeTempFile: async () => ({ filePath: '/tmp/share.png' }),
                    share: async (opts: { type: string; image_resource?: string }) => {
                        shareCalls.push(opts);
                        return { errMsg: 'share:ok' };
                    },
                    submitScore: async (opts: { board?: number; score: number }) => {
                        submitted.push(opts);
                        return { score: opts.score };
                    },
                    getRankList: async () => {
                        if (forceUnauth) {
                            throw { errCode: 1005, errMsg: 'getRankList:fail unauthorized' };
                        }
                        listCalls++;
                        if (listCalls === 1) {
                            throw { errCode: 2002, errMsg: 'getRankList:fail warming' };
                        }
                        return { data: [{ rank: 1, score: 27, nickname: null }] };
                    },
                    getMyRank: async () => ({ status: 'EXACT', rank: 1, score: 27 }),
                },
            },
        };

        const caps = await initXhsSocialCapabilities();
        assert.deepEqual(caps, { share: true, leaderboard: true });
        assert.equal(hasXhsShare(), true);
        assert.equal(hasXhsLeaderboard(), true);

        const cardRes = await shareMiniToolCard();
        assert.equal(cardRes.ok, true);
        const imgRes = await sharePosterImage('data:image/png;base64,iVBORw0KGgo=');
        assert.equal(imgRes.ok, true);
        assert.deepEqual(shareCalls, [
            { type: 'card' },
            { type: 'image', image_resource: '/tmp/share.png' },
        ]);

        // Dual-board submit (skips -> board 1, rounded distance -> board 2)
        const ok = await submitThrowScores(27, 31.74);
        assert.equal(ok, true);
        assert.deepEqual(submitted, [
            { board: BOARD_SKIPS, score: 27 },
            { board: BOARD_DISTANCE, score: 31.7 },
        ]);

        // First fetch hits 2002 warming once, backs off, succeeds on retry, and caches
        const first = await fetchLeaderboard(BOARD_SKIPS, 'day');
        assert.equal(first.status, 'ok');
        assert.equal(listCalls, 2);
        assert.equal(first.entries[0].nickname, null);
        assert.equal(first.mine?.rank, 1);

        const cached = await fetchLeaderboard(BOARD_SKIPS, 'day');
        assert.equal(cached.status, 'ok');
        assert.equal(listCalls, 2, 'subsequent fetch within 35s TTL must use local cache');

        // 1005 unauthorized automatically disables leaderboard and notifies listeners
        let notified: boolean | undefined;
        onLeaderboardAvailabilityChange(avail => { notified = avail; });
        forceUnauth = true;
        const unauth = await fetchLeaderboard(BOARD_DISTANCE, 'week');
        assert.equal(unauth.status, 'unavailable');
        assert.equal(hasXhsLeaderboard(), false);
        assert.equal(notified, false);
    } finally {
        resetXhsSocialForTest();
        resetXhsBridgeForTest();
        if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
        else (globalThis as { window?: unknown }).window = prevWindow;
    }
});
