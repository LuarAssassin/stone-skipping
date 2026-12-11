import type * as THREE from 'three';
import { isXhsMinitool } from '../adapters/runtime-profile';
import type { CameraRig, ViewMode } from '../camera/rig';
import { DEFAULT_TEMPERATURE, type ThrowSnapshot } from '../simulation/launch-randomness';
import { DEFAULT, type Launch } from '../simulation/physics';
import { mountCameraPanel } from '../ui/camera-panel';
import { mountLaunchPanel } from '../ui/launch-panel';
import type { ReplayMode, Session } from './session';
import { mountSnapshotControls } from './snapshot-controls';
import { mountWaterProbe } from './water-probe';

interface LabControlsOptions {
    session: Session;
    rig: CameraRig;
    canvas: HTMLCanvasElement;
    camera: THREE.PerspectiveCamera;
    longLaunch: Launch;
    onSyncHandPanel(): void;
    onCloseSceneMenus(): void;
    onResetGraphicsSampling(): void;
    onLeaveReplay(restoreView: boolean): void;
    onSetResumeView(view: ViewMode): void;
    onStart(replay?: boolean, target?: Launch, effectiveTemperature?: number): void;
    onWaterProbeToggle(enabled: boolean): void;
}

export function mountLabControls(options: LabControlsOptions) {
    if (isXhsMinitool) {
        const parameters: Launch = { ...DEFAULT, roll: 0 };
        const visual = { surface: 0.35, sheet: 0.8, breakup: 1.1 };
        return {
            parameters,
            visual,
            get temperature() { return DEFAULT_TEMPERATURE; },
            get mouseModeChecked() { return false; },
            get helpersChecked() { return false; },
            viewSelect: null as HTMLSelectElement | null,
            syncControls() {},
            syncLabHud() {},
            setLabOpen(_open: boolean) {},
            toggleLab() {},
            togglePause() { options.session.paused = !options.session.paused; },
            setPlayback(_mode: ReplayMode) {},
            setView(_view: ViewMode) {},
            resetMouseMode() {},
            showSnapshot(_snapshot: ThrowSnapshot, _stoneName: string) {},
            clearSnapshot() {},
        };
    }

    const { session, rig, canvas, camera, longLaunch } = options;
    mountCameraPanel(rig, session);
    const launch = mountLaunchPanel();
    const { parameters, fields, syncControls } = launch;

    const longButton = document.createElement('button');
    longButton.textContent = '长投练习 · 无扰动';
    longButton.id = 'long-throw';
    longButton.type = 'button';
    document.querySelector('.actions')!.append(longButton);

    const viewSelect = document.querySelector<HTMLSelectElement>('#view')!;
    const playbackSelect = document.querySelector<HTMLSelectElement>('#playback')!;
    const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!;
    const labToggle = document.querySelector<HTMLButtonElement>('#lab-toggle')!;
    const helpersInput = document.querySelector<HTMLInputElement>('#helpers')!;

    document.querySelector('#controls')!.addEventListener('input', options.onSyncHandPanel);
    document.querySelector('#posture')!.addEventListener('input', options.onSyncHandPanel);

    function syncLabHud() {
        pauseButton.textContent = session.paused ? '继续' : '暂停';
    }

    function setLabOpen(open: boolean) {
        document.body.classList.toggle('lab-open', open);
        labToggle.classList.toggle('active', open);
        options.onResetGraphicsSampling();
    }

    labToggle.onclick = () => {
        options.onCloseSceneMenus();
        setLabOpen(!document.body.classList.contains('lab-open'));
    };
    document.querySelector<HTMLButtonElement>('#lab-close')!.onclick = () => setLabOpen(false);

    longButton.onclick = () => {
        options.onLeaveReplay(false);
        Object.assign(parameters, longLaunch);
        syncControls();
        options.onSyncHandPanel();
        rig.view = 'course';
        viewSelect.value = 'course';
        options.onSetResumeView('course');
        options.onStart(false, longLaunch, 0);
    };

    viewSelect.addEventListener('change', () => {
        options.onLeaveReplay(false);
        options.onSetResumeView(rig.view);
        syncLabHud();
    });
    playbackSelect.addEventListener('change', () => {
        options.onLeaveReplay(false);
        syncLabHud();
    });

    const mouseMode = mountWaterProbe(canvas, camera, session, options.onWaterProbeToggle, syncLabHud);
    document.querySelector<HTMLButtonElement>('#throw')!.onclick = () => options.onStart();
    document.querySelector<HTMLButtonElement>('#replay')!.onclick = () => options.onStart(true);
    const snapshots = mountSnapshotControls(session, fields, () => options.onStart(true));

    function togglePause() {
        session.paused = !session.paused;
        syncLabHud();
    }
    pauseButton.onclick = togglePause;
    document.querySelector<HTMLButtonElement>('#step')!.onclick = () => {
        session.paused = true;
        session.advance(1 / 120);
        syncLabHud();
    };

    return {
        parameters,
        visual: launch.visual,
        get temperature() { return launch.temperature; },
        get mouseModeChecked() { return mouseMode.checked; },
        get helpersChecked() { return helpersInput.checked; },
        viewSelect,
        syncControls,
        syncLabHud,
        setLabOpen,
        toggleLab() { setLabOpen(!document.body.classList.contains('lab-open')); },
        togglePause,
        setPlayback(mode: ReplayMode) { playbackSelect.value = mode; },
        setView(view: ViewMode) { viewSelect.value = view; },
        resetMouseMode() { mouseMode.checked = false; },
        showSnapshot(snapshot: ThrowSnapshot, stoneName: string) { snapshots.show(snapshot, stoneName); },
        clearSnapshot() { snapshots.clear(); },
    };
}
