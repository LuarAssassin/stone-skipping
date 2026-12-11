import * as THREE from 'three';
import { observeResize } from '../adapters/es2017-compat';
import { vibrateRelease } from '../adapters/haptics';
import { isXhsMinitool, usesSingleBarAim } from '../adapters/runtime-profile';
import { updateTelemetry } from '../ui/telemetry';
import { type Launch } from '../simulation/physics';
import { Session, PLAYBACK_RATE } from './session';
import { CameraRig } from '../camera/rig';
import { isTouchDevice, mountLakeGesture } from './lake-gesture';
import { mountLabControls } from './lab-controls';
import { createFeedback } from '../rendering/feedback';
import { createWorld } from '../rendering/world';
import { loadGraphicsMode } from '../rendering/graphics-quality';
import { mountGraphicsControls, preferredQuality } from './graphics-controls';
import { createLakeReadiness } from './lake-readiness';
import { mountUI } from '../ui/panel';
import { mountXhsOverlays } from './xhs-overlays';
import { createBounceMarkers } from '../ui/bounce-markers';
import { mountGameAudio } from './game-audio';
import type { StoneSpec } from '../simulation/stones';
import { StoneBox } from '../simulation/stone-box';
import { browserStoneStore } from '../adapters/stone-store';
import { createShoreForaging } from '../rendering/shore-foraging';
import { setupDevReview } from './dev-review';
import type { SceneThemeId } from '../rendering/themes';
import { mountSceneControls } from './scene-controls';
import { mountReplayControls } from './replay-controls';
import { mountThrowResults, type ThrowSource } from './throw-results';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const SHORE_ORIGIN = new THREE.Vector3(0, 0.24, 0);

export function boot() {
    mountUI();
    const compactLayout = window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 520px)');
    const lake = createLakeReadiness();
    const mobileGpu = isTouchDevice() && Math.min(innerWidth, innerHeight) <= 900;
    const graphicsMode = loadGraphicsMode();
    const world = createWorld(preferredQuality(graphicsMode, mobileGpu), mobileGpu);
    const { camera, renderer } = world;
    const feedback = createFeedback(world);
    const bounceMarkers = createBounceMarkers();
    const stoneBox = new StoneBox(browserStoneStore);
    const session = new Session();
    const audio = mountGameAudio(session, lake);
    const rig = new CameraRig();
    const graphics = mountGraphicsControls(world, graphicsMode, mobileGpu, () => {
        lake.waitFor(Promise.resolve(), '正在调整画质…');
    });
    lake.waitFor(world.sunset.shoreReady, '正在准备湖岸…');

    const longLaunch: Launch = { speed: 24, elevation: 2, tilt: 10, roll: 0, spin: 36.7, direction: 0 };
    const canvas = renderer.domElement;
    const sceneControls = mountSceneControls(world, lake.waitFor, graphics.resetSampling, restartInTheme);
    const xhsOverlays = mountXhsOverlays(() => sceneControls.close());

    let ambientTime = 0;
    const lab = mountLabControls({
        session,
        rig,
        canvas,
        camera,
        longLaunch,
        onSyncHandPanel: () => syncHandPanel(),
        onCloseSceneMenus: () => sceneControls.close(),
        onResetGraphicsSampling: () => graphics.resetSampling(),
        onLeaveReplay: restore => replayControls.leave(restore),
        onSetResumeView: view => replayControls.setResumeView(view),
        onStart: (replay, target, temp) => start(replay, target, temp),
        onWaterProbeToggle(enabled) {
            replayControls.leave(true);
            gesture.cancel();
            session.replay();
            session.mouseMode = enabled;
            session.mouse = undefined;
            session.waterGeneration++;
            session.waterTicks = [];
            results.hide();
            bounceMarkers.setEnabled(!enabled);
            gesture.setVisible(!enabled);
        },
    });
    const { parameters, syncControls, syncLabHud } = lab;

    const replayControls = mountReplayControls(rig, lab.viewSelect, startResultReplay);
    const results = mountThrowResults({
        onCompare: triggerSamePowerThrow,
        onShore: resetToShore,
        onPickStone: openForaging,
        onOpenDetails: replayControls.cancelAutomatic,
        onShare: xhsOverlays ? () => {
            const last = results.lastResult;
            if (!last) return;
            replayControls.cancelAutomatic();
            xhsOverlays.openShare({
                skips: last.skips,
                distance: last.distance,
                isNewBest: last.isNewBest,
                stoneName: last.stoneName,
                themeName: world.activeTheme.name,
                weatherName: world.activeWeather.name,
                frameDataUrl: world.captureFrameDataUrl(ambientTime),
            });
        } : undefined,
    });
    const firstPullHint = document.querySelector<HTMLElement>('#first-pull-hint')!;
    let hasThrown = false;
    function setFirstPullHint(retry = false) {
        if (usesSingleBarAim()) {
            firstPullHint.textContent = retry
                ? '轻点不会投出，按住湖面拖动瞄准落点再松手'
                : '按住湖面拖动瞄准落点，看准力度松手';
            return;
        }
        firstPullHint.textContent = retry
            ? '轻点不会投出，按住湖面下拉再松手'
            : '按住湖面向下拉，松手投出';
    }
    setFirstPullHint();

    function syncHandPanel() {
        const stone = stoneBox.equipped;
        document.querySelector('#hand-stone-name')!.textContent = stone.name;
        const rarityEl = document.querySelector<HTMLElement>('#hand-stone-rarity')!;
        rarityEl.textContent = stoneBox.isUsingEphemeral ? `${stone.rarityLabel} · 试投` : stone.rarityLabel;
        rarityEl.className = `rarity-tag rarity-${stone.rarity}`;
        document.querySelector('#hand-tilt')!.textContent = `${Math.round(parameters.tilt)}°`;
        document.querySelector('#hand-roll')!.textContent = `${Math.round(parameters.roll ?? 0)}°`;
        document.querySelector('#hand-elev')!.textContent = `${Math.round(parameters.elevation)}°`;
        const spinBtn = document.querySelector<HTMLButtonElement>('#hand-spin-dir')!;
        spinBtn.textContent = parameters.spin < 0 ? '↺ 逆旋' : '↻ 顺旋';
    }

    function applyEquippedStone(stone: StoneSpec) {
        lake.waitFor(world.setStoneMesh(stone), '正在准备石子…');
        syncHandPanel();
    }

    const shoreForaging = createShoreForaging(world.scene, world.sunset.shoreMesh, camera, renderer.domElement, stoneBox, {
        onLoading(assets) {
            lake.waitFor(assets, '正在准备岸边石子…');
        },
        onEquipAndStandUp(stone) {
            applyEquippedStone(stone);
            resetToShore();
        },
        onTakeAndCompare(stone) {
            applyEquippedStone(stone);
            triggerSamePowerThrow();
        },
        hasCompareBaseline() {
            return Boolean(results.lastManualLaunch);
        },
        onEquipStay(stone) {
            applyEquippedStone(stone);
        },
        onClink(mass) {
            audio.playStoneClink(mass);
        },
        onExit() {
            syncHandPanel();
        },
        getLaunch() {
            return parameters;
        },
        onLaunchChange(patch) {
            Object.assign(parameters, patch);
            syncControls();
            syncHandPanel();
        },
    });
    world.hideFromTransmission(shoreForaging.rootGroup);
    applyEquippedStone(stoneBox.equipped);

    function openForaging() {
        replayControls.leave(true);
        results.hide();
        sceneControls.close();
        xhsOverlays?.close();
        gesture.cancel();
        lab.setLabOpen(false);
        shoreForaging.open();
    }

    document.querySelector<HTMLButtonElement>('#open-stones')!.onclick = () => {
        if (shoreForaging.isOpen()) shoreForaging.close();
        else openForaging();
    };
    const openTuneBtn = document.querySelector<HTMLButtonElement>('#open-tune');
    if (openTuneBtn) {
        openTuneBtn.onclick = () => {
            replayControls.leave(true);
            results.hide();
            sceneControls.close();
            gesture.cancel();
            lab.setLabOpen(false);
            shoreForaging.openTuneCurrent(stoneBox.equipped);
        };
    }
    const spinBtn = document.querySelector<HTMLButtonElement>('#hand-spin-dir');
    if (spinBtn) {
        spinBtn.onclick = () => {
            parameters.spin = parameters.spin === 0 ? 18 : -parameters.spin;
            syncControls();
            syncHandPanel();
        };
    }

    const perfectReleaseFx = document.querySelector<HTMLElement>('#perfect-release-fx');
    const perfectReleaseBadge = document.querySelector<HTMLElement>('#perfect-release-badge');
    function triggerPerfectReleaseFx() {
        for (const el of [perfectReleaseFx, perfectReleaseBadge]) {
            if (!el) continue;
            el.classList.remove('active');
            void el.offsetWidth;
            el.classList.add('active');
        }
    }

    const gesture = mountLakeGesture({
        canvas,
        launch: parameters,
        canAim: () => lake.ready && !shoreForaging.isOpen() && !xhsOverlays?.isOpen,
        onAim() {
            sceneControls.close();
            replayControls.cancelAutomatic();
        },
        onCancel: () => world.aimGuide.hide(),
        onRelease(released) {
            const isPerfect = released.wristRelease?.timing === 'hit';
            vibrateRelease(isPerfect);
            if (isPerfect) {
                audio.playPerfectRelease();
                triggerPerfectReleaseFx();
            }
            Object.assign(parameters, released.target);
            results.rememberManual(released.target);
            syncControls();
            syncHandPanel();
            start(false, released.target, lab.temperature * released.temperatureScale, { release: released.wristRelease });
        },
        onShortTap() {
            if (!hasThrown) {
                setFirstPullHint(true);
                firstPullHint.hidden = false;
            }
        },
    });

    // Mouse wheel on the lake quickly tunes stone pitch (tilt), or Shift+wheel tunes side bank (roll)
    canvas.addEventListener('wheel', event => {
        if (isXhsMinitool || shoreForaging.isOpen() || lab.mouseModeChecked) return;
        event.preventDefault();
        const step = event.deltaY < 0 ? 1 : -1;
        if (event.shiftKey) {
            parameters.roll = clamp((parameters.roll ?? 0) + step * 2, -35, 35);
        } else {
            parameters.tilt = clamp(parameters.tilt + step, 0, 50);
        }
        syncControls();
        syncHandPanel();
    }, { passive: false });

    let viewWidth = 0;
    let viewHeight = 0;
    function resizeView() {
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(1, Math.round(rect.width || innerWidth));
        const height = Math.max(1, Math.round(rect.height || innerHeight));
        if (width === viewWidth && height === viewHeight) return;
        // A moving browser toolbar only changes height. Keep the ongoing pull intact.
        if (viewWidth && width !== viewWidth) gesture.cancel();
        viewWidth = width;
        viewHeight = height;
        graphics.resetSampling();
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        world.resizeGraphics(width, height);
        graphics.syncStatus();
    }
    observeResize(canvas, resizeView);
    resizeView();

    const dev = setupDevReview({
        session, rig, world, feedback,
        setMarkersEnabled: enabled => bounceMarkers.setEnabled(enabled),
        parameters, longLaunch,
    });

    function startResultReplay() {
        if (
            !lake.ready || !session.snapshot ||
            session.mouseMode ||
            dev.isReferenceMode ||
            shoreForaging.isOpen() ||
            xhsOverlays?.isOpen ||
            document.hidden ||
            gesture.isActive
        ) return;
        graphics.applyPending(true, session.waterStrength);
        if (!replayCurrentThrow()) return;
        replayControls.enter();
        results.setDetails(false);
        session.mode = 'slow';
        lab.setPlayback('slow');
        const useBullet = replayControls.bulletView;
        audio.resetThrow();
        const lastThrow = session.snapshot!;
        const activeStone = session.sim.stone;
        lake.waitFor(world.setStoneMesh(activeStone), '正在准备石子…');
        world.setStoneWet(false);
        feedback.reset();
        const simDuration = results.lastResult?.duration ?? Math.max(1.4, Math.min(4.5, lastThrow.sampled.speed * 0.165));
        rig.beginThrow(session.sim.p, useBullet, lastThrow.sampled.direction, camera.aspect, simDuration, PLAYBACK_RATE.slow);
        audio.playThrowWhenReady(lastThrow.sampled.speed, activeStone.mass);
        syncLabHud();
    }

    function replayCurrentThrow() {
        const previous = session.snapshot;
        if (!session.replay()) return false;
        results.replayed(previous, session.snapshot!);
        return true;
    }

    function start(
        replay = false,
        target: Launch = parameters,
        effectiveTemperature = lab.temperature,
        source: ThrowSource = {}
    ) {
        graphics.applyPending(true, session.waterStrength);
        replayControls.leave(!replay);
        xhsOverlays?.close();
        gesture.cancel();
        lab.resetMouseMode();
        gesture.setVisible(true);
        bounceMarkers.setEnabled(true);
        results.reset();
        audio.resetThrow();
        session.mouseMode = false;
        session.mouse = undefined;
        dev.review.side = false;
        session.diagnosticContact = undefined;
        if (replay) {
            if (!replayCurrentThrow()) return;
        } else {
            const equipped = stoneBox.equipped;
            session.start(target, effectiveTemperature, lab.visual, equipped);
            results.newThrow(session.snapshot!, source);
            replayControls.onLiveThrow();
            shoreForaging.consumeEphemeralAfterThrow();
            lab.setPlayback('normal');
        }
        hasThrown = true;
        setFirstPullHint();
        firstPullHint.hidden = true;
        const lastThrow = session.snapshot!;
        const activeStone = session.sim.stone;
        lake.waitFor(world.setStoneMesh(activeStone), '正在准备石子…');
        world.setStoneWet(false);
        syncHandPanel();
        lab.showSnapshot(lastThrow, activeStone.name);
        feedback.reset();
        const estimatedSimSeconds = results.lastResult?.duration ?? Math.max(1.4, Math.min(4.5, lastThrow.sampled.speed * 0.165));
        const rate = PLAYBACK_RATE[session.mode];
        rig.beginThrow(session.sim.p, session.mode === 'bullet', lastThrow.sampled.direction, camera.aspect, estimatedSimSeconds, rate);
        audio.unlock();
        audio.playThrowWhenReady(lastThrow.sampled.speed, activeStone.mass);
        dev.resetFrames();
        syncLabHud();
    }

    function resetToShore() {
        graphics.applyPending(true, session.waterStrength);
        lake.discardCallback();
        replayControls.leave(false);
        xhsOverlays?.close();
        gesture.cancel();
        lab.resetMouseMode();
        gesture.setVisible(true);
        bounceMarkers.setEnabled(true);
        results.reset();
        audio.resetThrow();
        session.mouseMode = false;
        session.mouse = undefined;
        dev.review.side = false;
        session.diagnosticContact = undefined;
        session.resetToReady(parameters, stoneBox.equipped);
        lab.setPlayback('normal');
        rig.view = 'overview';
        lab.setView('overview');
        replayControls.setResumeView('overview');
        lake.waitFor(world.setStoneMesh(stoneBox.equipped), '正在准备石子…');
        world.setStoneWet(false);
        feedback.reset();
        rig.beginThrow(session.sim.p, false, parameters.direction, camera.aspect);
        audio.syncPlayback();
        syncHandPanel();
        syncLabHud();
    }

    function restartInTheme(id: SceneThemeId) {
        resetToShore();
        session.snapshot = undefined;
        results.clearHistory();
        hasThrown = false;
        setFirstPullHint();
        lab.clearSnapshot();
        sceneControls.applyTheme(id);
    }

    function triggerSamePowerThrow() {
        const ref = results.lastManualLaunch ?? parameters;
        const spinSign = parameters.spin < 0 ? -1 : 1;
        const compareLaunch: Launch = {
            speed: ref.speed,
            direction: ref.direction,
            elevation: parameters.elevation,
            tilt: parameters.tilt,
            roll: parameters.roll ?? 0,
            spin: spinSign * Math.abs(ref.spin || parameters.spin || 20),
        };
        Object.assign(parameters, compareLaunch);
        syncControls();
        syncHandPanel();
        start(false, compareLaunch, 0, { samePower: true });
    }

    window.addEventListener('keydown', event => {
        if (event.code === 'Escape') {
            if (xhsOverlays?.isOpen) { xhsOverlays.close(); return; }
            if (sceneControls.isOpen) { sceneControls.close(); return; }
            if (shoreForaging.isOpen()) {
                if (shoreForaging.isInspecting()) shoreForaging.putBackInspected();
                else shoreForaging.close();
                return;
            }
            gesture.cancel();
            return;
        }
        if (isXhsMinitool) return;
        if (event.code === 'Tab') {
            if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return;
            event.preventDefault();
            sceneControls.close();
            if (shoreForaging.isOpen()) shoreForaging.close();
            lab.toggleLab();
            return;
        }
        if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, summary')) return;
        if (event.code === 'KeyF') {
            event.preventDefault();
            if (shoreForaging.isOpen()) shoreForaging.close();
            else openForaging();
            return;
        }
        if (/^Digit[1-8]$/.test(event.code)) {
            const slot = Number(event.code.slice(5)) - 1;
            const picked = stoneBox.stones[slot];
            if (picked) {
                stoneBox.equipSaved(picked.id);
                audio.playStoneClink(picked.mass);
                applyEquippedStone(stoneBox.equipped);
                if (shoreForaging.isOpen()) shoreForaging.close();
            }
            return;
        }
        if (shoreForaging.isOpen()) return;
        if (event.code === 'Space') {
            event.preventDefault();
            lab.togglePause();
        } else if (event.code === 'KeyR') {
            start();
        } else if (event.code === 'KeyM') {
            audio.toggleMute();
        } else if (event.code === 'KeyW') {
            parameters.elevation = clamp(parameters.elevation + 1, -12, 20);
            syncControls(); syncHandPanel();
        } else if (event.code === 'KeyS') {
            parameters.elevation = clamp(parameters.elevation - 1, -12, 20);
            syncControls(); syncHandPanel();
        } else if (event.code === 'KeyA') {
            parameters.roll = clamp((parameters.roll ?? 0) - 2, -35, 35);
            syncControls(); syncHandPanel();
        } else if (event.code === 'KeyD') {
            parameters.roll = clamp((parameters.roll ?? 0) + 2, -35, 35);
            syncControls(); syncHandPanel();
        } else if (event.code === 'KeyQ') {
            parameters.spin = -Math.max(12, Math.abs(parameters.spin || 18));
            syncControls(); syncHandPanel();
        } else if (event.code === 'KeyE') {
            parameters.spin = Math.max(12, Math.abs(parameters.spin || 18));
            syncControls(); syncHandPanel();
        }
    });
    document.addEventListener('visibilitychange', () => {
        graphics.resetSampling();
        if (document.hidden) {
            replayControls.cancelAutomatic();
            gesture.cancel();
            session.paused = true;
            syncLabHud();
        }
    });

    syncLabHud();
    syncHandPanel();

    let previous = performance.now();
    let wasAiming = false;

    function frame(now: number) {
        const cpuStart = performance.now();
        requestAnimationFrame(frame);
        const raf = now - previous;
        const elapsed = Math.min(raf / 1000, .1);
        previous = now;
        if (lake.ready) session.tick(elapsed);
        const { sim, paused } = session;
        const preview = gesture.update(now);
        const isAiming = Boolean(preview);
        const envRate = !paused && !shoreForaging.isOpen() && !isAiming && (replayControls.active || session.mode !== 'normal')
            ? PLAYBACK_RATE[session.mode]
            : 1;
        ambientTime += elapsed * envRate;
        const atShore = paused && !sim.ended && sim.ticks === 0 && !shoreForaging.isOpen() && !session.mouseMode && !dev.isReferenceMode;
        if (preview) {
            world.aimGuide.update(preview.target, stoneBox.equipped, preview.sweetQuality, preview.aimGuide);
        } else if (atShore) {
            world.aimGuide.showReadyHint(parameters, stoneBox.equipped, ambientTime);
        } else {
            world.aimGuide.hide();
        }

        const visibleDrops = feedback.update(session, lab.helpersChecked);
        // Hide the active lakeside throwing stone & halo while crouching on the beach so nothing floats in the sky
        const foragingNow = shoreForaging.isOpen();
        if (lake.ready && !document.hidden && !foragingNow && !session.mouseMode && !dev.isReferenceMode &&
            world.waterField.mesh.material.uniforms.surfaceInspection.value === 0) {
            graphics.sample(raf, now, !paused && !sim.ended && sim.ticks > 0);
            if (!isAiming && (atShore || sim.ended)) graphics.applyPending(false, session.waterStrength);
        } else {
            graphics.resetSampling();
        }
        if (foragingNow) {
            world.stone.visible = false;
            world.halo.visible = false;
        } else {
            world.stone.visible = true;
        }
        world.setStoneWet(sim.contacts.length > 0);
        const envTime = dev.isReferenceMode ? session.presentationTime : ambientTime;
        world.updateEnvironment(envTime);

        const useBulletCam = session.mode === 'bullet' || (replayControls.active && replayControls.bulletView);

        // Camera orchestration: 3D riverbank foraging vs aiming at shore vs throwing/replay
        if (foragingNow) {
            const foragePose = shoreForaging.update(elapsed);
            rig.updateToPose(camera, foragePose, elapsed);
        } else {
            const aimAtShore = isAiming && (sim.ended || sim.p.x > 2.5);
            if (aimAtShore && !wasAiming) {
                rig.beginThrow(SHORE_ORIGIN, false, preview!.target.direction, camera.aspect);
            }
            wasAiming = aimAtShore;
            if (aimAtShore) {
                rig.update(camera, SHORE_ORIGIN, session.presentationTime, false, elapsed, false, []);
            } else {
                rig.update(camera, sim.p, session.presentationTime, useBulletCam, elapsed, paused, sim.contacts);
            }
        }
        dev.applySideCamera(camera);
        updateTelemetry(
            session,
            visibleDrops,
            replayControls.active ? results.lastResult : undefined
        );

        const rect = canvas.getBoundingClientRect();
        bounceMarkers.update(sim.contacts, camera, rect.width, rect.height, session.visualTime);

        audio.update(camera, dev.isReferenceMode, !replayControls.active);

        if (sim.ended && !results.settled && !replayControls.active && !session.mouseMode && !dev.isReferenceMode && session.snapshot) {
            const distance = results.finish(sim, session.snapshot);
            rig.setBulletSpanFromDuration(sim.time, PLAYBACK_RATE.slow);
            stoneBox.recordResult(sim.stone.id, sim.skips, distance);
            xhsOverlays?.submitScore(sim.skips, distance);
            replayControls.onResult(now);
        }

        // Single-pass replay ends cleanly: return to 1× real time so airborne splash beads & ripples settle naturally
        if (sim.ended && replayControls.active && !paused) {
            session.mode = 'normal';
            lab.setPlayback('normal');
            replayControls.leave(true);
            syncLabHud();
        }

        const hud = isAiming ? 'aim'
            : replayControls.active && !sim.ended ? 'replay'
            : results.visible ? 'result'
            : atShore || sim.ended ? 'ready' : 'flight';
        if (document.body.dataset.throwHud !== hud) document.body.dataset.throwHud = hud;
        firstPullHint.hidden = (isXhsMinitool || compactLayout.matches) ? hud !== 'ready' : hasThrown || isAiming || !atShore;

        world.post.render(envTime);
        if (lake.afterDraw(!session.paused)) graphics.resetSampling();
        if (lake.ready && !session.paused) replayControls.startIfDue(now);
        dev.recordFrame(raf, performance.now() - cpuStart);
    }
    requestAnimationFrame(frame);
}
