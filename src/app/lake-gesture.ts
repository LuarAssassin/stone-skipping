import { vibrateSweetSpotEnter } from '../adapters/haptics';
import { usesSingleBarAim } from '../adapters/runtime-profile';
import { PullThrowGesture, type PullPreview } from '../input/pull-gesture';
import { XhsPowerGesture } from '../input/xhs-power-gesture';
import type { Launch } from '../simulation/physics';
import { wristTrackPosition } from '../ui/panel';

export function isTouchDevice() {
    return window.matchMedia('(pointer: coarse)').matches;
}

interface LakeGestureOptions {
    canvas: HTMLCanvasElement;
    launch: Launch;
    canAim(): boolean;
    onAim(): void;
    onCancel(): void;
    onRelease(released: PullPreview): void;
    onShortTap(): void;
}

const pointerInput = (event: PointerEvent) => ({
    pointerId: event.pointerId,
    clientX: event.clientX,
    clientY: event.clientY,
    timeStamp: event.timeStamp > 0 ? event.timeStamp : performance.now(),
});

export function mountLakeGesture({ canvas, launch, canAim, onAim, onCancel, onRelease, onShortTap }: LakeGestureOptions) {
    const singleBar = usesSingleBarAim();
    const gesture = singleBar ? new XhsPowerGesture() : new PullThrowGesture();
    const hud = document.querySelector<HTMLElement>('#gesture-hud')!;
    const title = document.querySelector<HTMLElement>('#gesture-title')!;
    const hint = document.querySelector<HTMLOutputElement>('#aim')!;
    const powerBar = document.querySelector<HTMLProgressElement>('#power')!;
    const cursor = document.querySelector<HTMLElement>('#wrist-cursor');
    const arrow = document.querySelector<HTMLElement>('#aim-arrow')!;
    const labToggle = document.querySelector<HTMLButtonElement>('#lab-toggle');
    const openStones = document.querySelector<HTMLButtonElement>('#open-stones')!;

    canvas.id = 'lake-canvas';
    canvas.setAttribute('aria-label', '湖面投掷区域');
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    canvas.addEventListener('selectstart', event => event.preventDefault());
    // Prevent iOS WKWebView long-press text selection / callout menu during press-and-hold charging.
    canvas.addEventListener('touchstart', event => {
        event.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', event => {
        if (gesture.pointerId !== undefined) event.preventDefault();
    }, { passive: false });
    if (singleBar) {
        document.addEventListener('selectstart', event => event.preventDefault());
        document.addEventListener('contextmenu', event => {
            if (!(event.target instanceof HTMLImageElement)) event.preventDefault();
        });
    }

    function syncInputHints(touch: boolean) {
        document.body.classList.toggle('touch-input', touch);
        if (labToggle) labToggle.title = touch ? '切换物理实验室面板' : '切换物理实验室面板 (Tab)';
        openStones.title = singleBar
            ? '到岸边换一块石子'
            : touch ? '低头在暮色岸滩拣石头' : '低头在暮色岸滩拣石头 (F)';
        hint.textContent = singleBar
            ? '上下拖远近 · 左右瞄方向 · 蓄力越满回弹越快'
            : touch
                ? '单指按住湖面向下拉蓄力 · 点「调姿」改攻角与侧倾'
                : '滚轮调攻角 · A/D 侧倾 · W/S 抛角 · Q/E 切旋 · Esc 取消';
    }
    syncInputHints(isTouchDevice());

    let wasInSweet = false;

    function cancel() {
        const pointerId = gesture.pointerId;
        gesture.cancel();
        if (pointerId !== undefined && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
        onCancel();
        wasInSweet = false;
        hud.classList.remove('charging', 'timing-ready', 'in-sweet', 'power-max', 'high-charge');
        delete hud.dataset.aimZone;
        title.textContent = singleBar
            ? '拖动瞄准落点 · 看准力度松手'
            : '在湖面向下拉蓄力 · 左右瞄准 · 松手甩出';
        powerBar.value = 0;
        syncInputHints(document.body.classList.contains('touch-input'));
        arrow.style.transform = 'rotate(0deg)';
    }

    canvas.addEventListener('pointerdown', event => {
        if (!canAim()) return;
        if (gesture.pointerId !== undefined) {
            if (event.pointerId !== gesture.pointerId) cancel();
            return;
        }
        if (!event.isPrimary || event.button !== 0) return;
        if (gesture.begin(pointerInput(event), canvas.getBoundingClientRect(), launch)) {
            syncInputHints(event.pointerType === 'touch' || isTouchDevice());
            onAim();
            canvas.setPointerCapture(event.pointerId);
            event.preventDefault();
        }
    });
    canvas.addEventListener('pointermove', event => gesture.move(pointerInput(event)));
    canvas.addEventListener('pointerup', event => {
        const active = gesture.pointerId === event.pointerId;
        const released = gesture.release(pointerInput(event));
        if (active) cancel();
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        if (released) onRelease(released);
        else if (active) onShortTap();
    });
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('lostpointercapture', event => {
        if (gesture.pointerId === event.pointerId) cancel();
    });
    window.addEventListener('blur', cancel);

    return {
        get isActive() { return gesture.pointerId !== undefined; },
        cancel,
        setVisible(visible: boolean) { hud.style.display = visible ? '' : 'none'; },
        update(now: number) {
            const preview = gesture.preview(now);
            hud.classList.toggle('charging', Boolean(preview));
            if (singleBar) {
                hud.classList.toggle('high-charge', Boolean(preview && preview.power >= 0.72));
                hud.classList.toggle('power-max', Boolean(preview && preview.power >= 0.96));
                if (!preview) {
                    delete hud.dataset.aimZone;
                    return;
                }
                const zone = preview.aimGuide?.zone ?? 'optimal';
                hud.dataset.aimZone = zone;
                const power = `力度 ${Math.round(preview.power * 100)}%`;
                if (title.textContent !== power) title.textContent = power;
                powerBar.value = preview.power;
                const distLabel = preview.aimGuide ? `${preview.aimGuide.distance.toFixed(1)}m` : '';
                const cue = zone === 'close'
                    ? `落点偏近 ${distLabel}（易沉底）· 向上推远些`
                    : zone === 'far'
                        ? `落点过远 ${distLabel}（易高抛）· 向下拉近些`
                        : `落点极佳 ${distLabel} · 看准力度松手`;
                if (hint.textContent !== cue) hint.textContent = cue;
                arrow.style.transform = `rotate(${preview.target.direction}deg)`;
                return preview;
            }
            const inSweet = preview?.wristRelease?.timing === 'hit';
            if (inSweet && !wasInSweet) vibrateSweetSpotEnter();
            wasInSweet = inSweet;
            hud.classList.toggle('timing-ready', Boolean(preview?.wristRelease));
            hud.classList.toggle('in-sweet', inSweet);
            hud.classList.toggle('power-max', Boolean(preview && preview.power >= 0.99));
            if (!preview) return;
            const power = `力度 ${Math.round(preview.power * 100)}%`;
            if (title.textContent !== power) title.textContent = power;
            powerBar.value = preview.power;
            if (cursor) cursor.style.left = `${wristTrackPosition(preview.wristCursor)}%`;
            const cue = inSweet ? '现在松手 · 完美出手' : preview.wristRelease
                ? '白点进金区，出手更稳' : '向下拉，松手投出';
            if (hint.textContent !== cue) hint.textContent = cue;
            arrow.style.transform = `rotate(${preview.target.direction}deg)`;
            return preview;
        },
    };
}
