import {
    automaticQualities, FrameBudget, GRAPHICS_LABELS, loadAutomaticQuality,
    manualQuality, saveAutomaticQuality, saveGraphicsMode, type GraphicsMode, type GraphicsQuality,
} from '../rendering/graphics-quality';
import type { createWorld } from '../rendering/world';

export function preferredQuality(mode: GraphicsMode, mobile: boolean) {
    return mode === 'auto' ? loadAutomaticQuality(devicePixelRatio, mobile) : manualQuality(mode);
}

export function mountGraphicsControls(
    world: Pick<ReturnType<typeof createWorld>, 'graphicsQuality' | 'renderer' | 'setGraphicsQuality'>,
    initialMode: GraphicsMode,
    mobile: boolean,
    onChanged: () => void,
) {
    const select = document.querySelector<HTMLSelectElement>('#graphics-mode');
    const status = document.querySelector<HTMLOutputElement>('#graphics-status');
    const budget = new FrameBudget();
    let mode = initialMode;
    let pending: GraphicsQuality | undefined;
    let sampleAfter = 0;

    function resetSampling() {
        budget.reset();
        sampleAfter = performance.now() + 750;
    }

    function syncStatus() {
        if (!status) return;
        status.value = pending ? '下一投生效'
            : `${GRAPHICS_LABELS[world.graphicsQuality.tier]} · ${world.renderer.getPixelRatio()}×`;
    }

    if (select) {
        select.value = mode;
        select.onchange = () => {
            mode = select.value as GraphicsMode;
            saveGraphicsMode(mode);
            pending = preferredQuality(mode, mobile);
            resetSampling();
            syncStatus();
        };
    }
    syncStatus();

    return {
        resetSampling,
        syncStatus,
        applyPending(resetWater: boolean, waterStrength: number) {
            if (!pending || (!resetWater && pending.tier !== world.graphicsQuality.tier && waterStrength > 0)) return;
            const next = pending;
            pending = undefined;
            if (world.setGraphicsQuality(next)) {
                if (mode === 'auto') saveAutomaticQuality(next, devicePixelRatio, mobile);
                resetSampling();
                onChanged();
            }
            syncStatus();
        },
        sample(frameMs: number, now: number, throwing: boolean) {
            if (mode !== 'auto' || pending || now < sampleAfter) return;
            const direction = budget.sample(frameMs, throwing, now);
            if (!direction) return;
            const steps = automaticQualities(devicePixelRatio);
            const { tier, pixelRatio } = world.graphicsQuality;
            const index = steps.findIndex(step =>
                step.tier === tier && Math.min(devicePixelRatio, step.pixelRatio) === Math.min(devicePixelRatio, pixelRatio),
            );
            if (index >= 0) pending = steps[index + direction];
            if (pending) syncStatus();
        },
    };
}
