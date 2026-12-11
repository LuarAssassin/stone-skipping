import type { CameraRig, ViewMode } from '../camera/rig';

type ReplayCameraMode = 'course' | 'bullet';

export function mountReplayControls(rig: CameraRig, viewSelect: HTMLSelectElement | null, startReplay: () => void) {
    const course = document.querySelector<HTMLButtonElement>('#result-replay-course');
    const bullet = document.querySelector<HTMLButtonElement>('#result-replay-bullet');
    let active = false;
    let mode: ReplayCameraMode = 'course';
    let awaitingResult = false;
    let replayAt: number | undefined;
    let resumeView: ViewMode = 'overview';

    function cancelAutomatic() {
        awaitingResult = false;
        replayAt = undefined;
    }

    function sync() {
        course?.classList.toggle('active', active && mode === 'course');
        bullet?.classList.toggle('active', active && mode === 'bullet');
    }

    if (course) {
        course.onclick = () => {
            mode = 'course';
            startReplay();
        };
    }
    if (bullet) {
        bullet.onclick = () => {
            mode = 'bullet';
            startReplay();
        };
    }

    return {
        get active() { return active; },
        get bulletView() { return mode === 'bullet'; },
        cancelAutomatic,
        setResumeView(view: ViewMode) { resumeView = view; },
        onLiveThrow() { awaitingResult = true; },
        onResult(now: number) {
            mode = 'course';
            sync();
            if (awaitingResult) replayAt = now + 900;
            awaitingResult = false;
        },
        startIfDue(now: number) {
            if (replayAt === undefined || now < replayAt) return;
            replayAt = undefined;
            startReplay();
        },
        enter() {
            cancelAutomatic();
            if (!active) resumeView = rig.view;
            active = true;
            rig.view = mode === 'bullet' ? 'follow' : 'course';
            if (viewSelect) viewSelect.value = rig.view;
            sync();
        },
        leave(restoreView: boolean) {
            cancelAutomatic();
            if (!active) return;
            active = false;
            if (restoreView) {
                rig.view = resumeView;
                if (viewSelect) viewSelect.value = resumeView;
            }
            sync();
        },
    };
}
