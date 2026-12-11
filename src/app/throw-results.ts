import type { WristRelease } from '../input/pull-gesture';
import type { ThrowSnapshot } from '../simulation/launch-randomness';
import type { Launch, Simulation } from '../simulation/physics';
import { wristTrackPosition } from '../ui/panel';
import { commitRecord, type BestRecord } from '../ui/telemetry';
import { diagnoseThrow, type PreviousThrowBaseline } from '../ui/throw-feedback';

export interface ThrowSource {
    release?: WristRelease;
    samePower?: boolean;
}

interface ResultActions {
    onCompare(): void;
    onShore(): void;
    onPickStone(): void;
    onOpenDetails(): void;
    onShare?(): void;
}

export function mountThrowResults({ onCompare, onShore, onPickStone, onOpenDetails, onShare }: ResultActions) {
    const toast = document.querySelector<HTMLElement>('#result-toast')!;
    const detailToggle = document.querySelector<HTMLButtonElement>('#result-detail-toggle')!;
    const tag = document.querySelector<HTMLElement>('#result-tag')!;
    const stats = document.querySelector<HTMLElement>('#result-stats')!;
    const metrics = document.querySelector<HTMLElement>('#result-metrics')!;
    const compare = document.querySelector<HTMLElement>('#result-compare')!;
    const cause = document.querySelector<HTMLElement>('#result-cause')!;
    const tip = document.querySelector<HTMLElement>('#result-tip')!;
    const release = document.querySelector<HTMLElement>('#result-release')!;
    const releaseLabel = document.querySelector<HTMLElement>('#result-release-label')!;
    const releaseCursor = document.querySelector<HTMLElement>('#result-release-cursor')!;
    const bestGap = document.querySelector<HTMLElement>('#result-best-gap')!;
    const handSameThrow = document.querySelector<HTMLButtonElement>('#hand-same-throw')!;
    const shareButton = document.querySelector<HTMLButtonElement>('#result-share');

    let settled = false;
    let source: (ThrowSource & { snapshot: ThrowSnapshot }) | undefined;
    let lastManualLaunch: Launch | undefined;
    let baseline: PreviousThrowBaseline | undefined;
    let lastResult: (BestRecord & { duration: number; isNewBest: boolean; stoneName: string }) | undefined;

    function setDetails(open: boolean) {
        detailToggle.setAttribute('aria-expanded', String(open));
        detailToggle.textContent = open ? '收起' : '详情';
    }

    function hide() {
        toast.classList.remove('visible', 'new-best');
    }

    function syncCompare() {
        handSameThrow.classList.toggle('hidden', !lastManualLaunch);
        if (lastManualLaunch) {
            handSameThrow.title = `沿用上投力度 (${lastManualLaunch.speed.toFixed(1)} m/s) 无扰动试投当前石头/姿态`;
        }
    }

    function rememberManual(target: Launch) {
        lastManualLaunch = { ...target };
        syncCompare();
    }

    detailToggle.onclick = () => {
        const open = detailToggle.getAttribute('aria-expanded') === 'false';
        if (open) onOpenDetails();
        setDetails(open);
    };
    handSameThrow.onclick = onCompare;
    document.querySelector<HTMLButtonElement>('#result-same-power')!.onclick = onCompare;
    document.querySelector<HTMLButtonElement>('#result-throw-again')!.onclick = onShore;
    document.querySelector<HTMLButtonElement>('#replay-return')!.onclick = onShore;
    document.querySelector<HTMLButtonElement>('#result-change-stone')!.onclick = onPickStone;
    if (shareButton && onShare) shareButton.onclick = onShare;

    return {
        get visible() { return toast.classList.contains('visible'); },
        get settled() { return settled; },
        get lastManualLaunch() { return lastManualLaunch; },
        get lastResult() { return lastResult; },
        hide,
        setDetails,
        rememberManual,
        reset() {
            hide();
            settled = false;
        },
        newThrow(snapshot: ThrowSnapshot, details: ThrowSource) {
            source = { snapshot, ...details };
            lastResult = undefined;
        },
        replayed(previous: ThrowSnapshot | undefined, snapshot: ThrowSnapshot) {
            source = source && source.snapshot === previous ? { ...source, snapshot } : undefined;
        },
        clearHistory() {
            source = undefined;
            lastManualLaunch = baseline = lastResult = undefined;
            setDetails(false);
            syncCompare();
        },
        finish(sim: Simulation, snapshot: ThrowSnapshot) {
            settled = true;
            const { skips, stone } = sim;
            const distance = Math.hypot(sim.p.x, sim.p.z);
            const { isNewBest, message } = commitRecord(skips, distance);
            lastResult = { skips, distance, duration: sim.time, isNewBest, stoneName: stone.name };
            const details = source?.snapshot === snapshot ? source : undefined;
            const diagnosis = diagnoseThrow(sim, {
                snapshot, release: details?.release, isSamePowerCompare: details?.samePower, baseline,
            });
            tag.textContent = skips > 0 ? `${stone.name} · ${sim.reason}` : `${stone.name} · 未起跳落水`;
            stats.textContent = `${skips} 跳 · ${distance.toFixed(1)} m`;
            bestGap.textContent = message;
            metrics.textContent = diagnosis.metricsLine;
            compare.textContent = diagnosis.compareLine ?? '';
            compare.classList.toggle('visible', Boolean(diagnosis.compareLine));
            release.hidden = !diagnosis.timing;
            if (diagnosis.timing) {
                releaseLabel.textContent = diagnosis.timing.label;
                releaseCursor.style.left = `${wristTrackPosition(diagnosis.timing.cursor)}%`;
            }
            cause.textContent = diagnosis.cause;
            tip.textContent = `下一投：${diagnosis.nextTip}`;
            setDetails(false);
            toast.classList.toggle('new-best', isNewBest);
            toast.classList.add('visible');

            if (!details?.samePower || !baseline) {
                baseline = { skips, distance, stoneName: stone.name, tilt: snapshot.target.tilt, roll: snapshot.target.roll ?? 0 };
            }
            if (!lastManualLaunch) rememberManual(snapshot.target);
            return distance;
        },
    };
}
