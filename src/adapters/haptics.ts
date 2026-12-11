/**
 * Mobile tactile haptics for throwing & water-skipping.
 * Uses Xiaohongshu MiniTool native `vibrateShort` when available (supports iOS & Android),
 * and falls back cleanly to standard Web `navigator.vibrate` (Android Chrome / WebView).
 */

type XhsVibrateStyle = 'light' | 'medium' | 'heavy';

interface XhsVibrateMiniTool {
    vibrateShort?: (options?: { type?: XhsVibrateStyle }) => Promise<unknown> | void;
}

interface XhsVibrateHost {
    miniTool?: XhsVibrateMiniTool;
}

const SKIP_HAPTIC_COOLDOWN_MS = 38;
let lastSkipVibrateMs = -Infinity;

function getXhsVibrate(): XhsVibrateMiniTool['vibrateShort'] | undefined {
    if (typeof window === 'undefined') return undefined;
    const host = (window as Window & { xhs?: XhsVibrateHost }).xhs;
    return host?.miniTool && typeof host.miniTool.vibrateShort === 'function'
        ? host.miniTool.vibrateShort.bind(host.miniTool)
        : undefined;
}

function pulseWeb(pattern: number | number[]): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    try {
        return navigator.vibrate(pattern);
    } catch {
        return false;
    }
}

function pulseNativeOrWeb(style: XhsVibrateStyle, webPattern: number | number[]) {
    const xhsVibrate = getXhsVibrate();
    if (xhsVibrate) {
        try {
            void Promise.resolve(xhsVibrate({ type: style })).catch(() => undefined);
            return;
        } catch {
            // Fall through to Web Vibration API.
        }
    }
    pulseWeb(webPattern);
}

/** Tiny tactile tick when the timing cursor enters the golden sweet spot while charging. */
export function vibrateSweetSpotEnter() {
    pulseNativeOrWeb('light', 8);
}

/** Crisp release thump when throwing; double-pulse for a perfect golden-zone release. */
export function vibrateRelease(perfect: boolean) {
    lastSkipVibrateMs = -Infinity;
    if (!perfect) {
        pulseNativeOrWeb('medium', 22);
        return;
    }
    const xhsVibrate = getXhsVibrate();
    if (xhsVibrate) {
        try {
            void Promise.resolve(xhsVibrate({ type: 'medium' })).catch(() => undefined);
            setTimeout(() => {
                try {
                    void Promise.resolve(xhsVibrate({ type: 'heavy' })).catch(() => undefined);
                } catch {
                    // ignore
                }
            }, 46);
            return;
        } catch {
            // Fall through to Web Vibration API.
        }
    }
    pulseWeb([16, 28, 34]);
}

/** Short tactile tap on each real water skip, debounced during rapid micro-skip cascades. */
export function vibrateWaterSkip(skipIndex: number, speed: number) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastSkipVibrateMs < SKIP_HAPTIC_COOLDOWN_MS) return;
    lastSkipVibrateMs = now;

    if (skipIndex === 0 || (skipIndex === 1 && speed > 13)) {
        pulseNativeOrWeb('medium', 16);
    } else {
        pulseNativeOrWeb('light', 11);
    }
}

/** Soft low thump when a stone plunges directly into the lake. */
export function vibrateWaterSink(intensity: number) {
    if (intensity < 0.22) return;
    if (intensity >= 0.55) {
        pulseNativeOrWeb('medium', 24);
    } else {
        pulseNativeOrWeb('light', 12);
    }
}
