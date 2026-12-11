import type { Launch } from '../simulation/physics';
import { normalizePoint, type GesturePoint, type GestureRect } from './gesture';
import {
    MIN_HOLD_FALLBACK_MS,
    MIN_PULL_DISTANCE,
    type AimEntryZone,
    type PullPreview,
    type WristRelease,
} from './pull-gesture';

/** Hidden golden perfect-release power interval [76%..96%] for XHS single-bar feel. */
export const XHS_PERFECT_MIN = 0.76;
export const XHS_PERFECT_MAX = 0.96;

/** First-hit aiming distance bounds (metres) grounded in RK4 water-entry angle sweep:
 *  - close (< 2.2 m): steep downward entry -> plunges / sinks easily (red)
 *  - optimal (2.2..6.5 m): brackets minimum entry angle D* = v * sqrt(2*y0/g) (green)
 *  - far (> 6.5 m): high lob & steeper pitch -> stalls / fewer skips (yellow) */
export const XHS_AIM_MIN_DIST = 0.9;
export const XHS_AIM_DEFAULT_DIST = 4.2;
export const XHS_AIM_MAX_DIST = 12.0;
export const XHS_AIM_OPTIMAL_MIN = 2.2;
export const XHS_AIM_OPTIMAL_MAX = 6.5;

const LAUNCH_HEIGHT = 0.24;
const GRAVITY = 9.81;

/** Asymmetric accelerating pendulum cycle: rises with accelerating tension, snaps back faster at peak. */
export const XHS_RISE_MS = 1300;
export const XHS_REBOUND_MS = 1050;
export const XHS_CYCLE_MS = XHS_RISE_MS + XHS_REBOUND_MS;
const POWER_EXPONENT = 1.80;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function classifyAimZone(distance: number): AimEntryZone {
    if (distance < XHS_AIM_OPTIMAL_MIN) return 'close';
    if (distance > XHS_AIM_OPTIMAL_MAX) return 'far';
    return 'optimal';
}

/** Exact projectile elevation angle (deg) needed for a throw at `speed` (m/s) from y0=0.24m to hit water at `distance` (m). */
export function solveElevationForDistance(distance: number, speed: number): number {
    const d = Math.max(0.4, distance);
    const v = Math.max(4, speed);
    const tanTheta = (GRAVITY * d) / (2 * v * v) - LAUNCH_HEIGHT / d;
    return clamp((Math.atan(tanTheta) * 180) / Math.PI, -34, 26);
}

/** Natural wrist-pitch coupling: optimal middle zone keeps ideal ~8° grazing tilt;
 *  aiming too close pitches nose down (plunge), lobbing too far pitches nose up (high drag). */
export function solveNaturalTiltForDistance(distance: number, baseTilt = 8): number {
    if (distance < XHS_AIM_OPTIMAL_MIN) {
        return clamp(baseTilt - (XHS_AIM_OPTIMAL_MIN - distance) * 6, 0, 45);
    }
    if (distance > XHS_AIM_OPTIMAL_MAX) {
        return clamp(baseTilt + (distance - XHS_AIM_OPTIMAL_MAX) * 6.2, 0, 45);
    }
    return baseTilt;
}

/** Compute accelerating single-bar power [0..1] from hold duration in ms.
 *  Moves calmly at low power, accelerates sharply near the right peak, and snaps back fast. */
export function xhsPendulumPower(durationMs: number): { power: number; rising: boolean } {
    const t = Math.max(0, durationMs) % XHS_CYCLE_MS;
    if (t <= XHS_RISE_MS) {
        const u = t / XHS_RISE_MS;
        return { power: Math.pow(u, POWER_EXPONENT), rising: true };
    }
    const u = 1 - (t - XHS_RISE_MS) / XHS_REBOUND_MS;
    return { power: Math.pow(Math.max(0, u), POWER_EXPONENT), rising: false };
}

function evaluatePerfectRelease(power: number, rising: boolean): WristRelease {
    if (power >= XHS_PERFECT_MIN && power <= XHS_PERFECT_MAX) {
        return { cursor: power, timing: 'hit' };
    }
    if (power > XHS_PERFECT_MAX) {
        return { cursor: power, timing: 'late' };
    }
    return { cursor: power, timing: rising ? 'early' : 'late' };
}

/**
 * Decoupled single-bar momentum + steady aim-zone gesture for Xiaohongshu MiniTool:
 * - Drag up / down: moves first water-entry point farther / closer (controls entry angle: red / green / yellow)
 * - Drag left / right: steers horizontal direction (-35°..35°)
 * - Hold duration: drives one accelerating/rebounding power bar purely for throw momentum & hidden golden spin boost
 */
export class XhsPowerGesture {
    private active?: {
        id: number;
        rect: GestureRect;
        origin: { x: number; y: number };
        point: { x: number; y: number };
        start: number;
        time: number;
        base: Launch;
    };

    get pointerId() {
        return this.active?.id;
    }

    begin(event: GesturePoint, rect: GestureRect, base: Launch): boolean {
        if (this.active || rect.width <= 0 || rect.height <= 0) return false;
        const point = normalizePoint(event, rect);
        this.active = {
            id: event.pointerId,
            rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
            origin: point,
            point,
            start: event.timeStamp,
            time: event.timeStamp,
            base: { ...base },
        };
        return true;
    }

    move(event: GesturePoint) {
        if (!this.active || this.active.id !== event.pointerId) return;
        this.active.point = normalizePoint(event, this.active.rect);
        this.active.time = Math.max(this.active.time, event.timeStamp);
    }

    preview(timeStamp: number): PullPreview | undefined {
        const active = this.active;
        if (!active) return undefined;
        const duration = Math.max(0, Math.max(active.time, timeStamp) - active.start);
        const dx = active.point.x - active.origin.x;
        const dy = active.point.y - active.origin.y;
        const dragMag = Math.hypot(dx, dy);
        const isPullActive = dragMag >= MIN_PULL_DISTANCE || duration >= MIN_HOLD_FALLBACK_MS;

        // Finger up (dy < 0) pushes first hit farther; finger down (dy > 0) pulls it closer.
        const aimDistance = clamp(XHS_AIM_DEFAULT_DIST - dy * 18, XHS_AIM_MIN_DIST, XHS_AIM_MAX_DIST);
        const zone = classifyAimZone(aimDistance);

        // Power bar strictly controls momentum (speed + hidden golden spin boost), independent of aim distance.
        const chargeMs = Math.max(0, duration - 60);
        const { power: pendulum, rising } = xhsPendulumPower(chargeMs);
        const power = duration < MIN_HOLD_FALLBACK_MS && dragMag >= MIN_PULL_DISTANCE
            ? Math.max(pendulum, 0.24)
            : pendulum;

        const isPerfect = isPullActive && power >= XHS_PERFECT_MIN && power <= XHS_PERFECT_MAX;
        const sweetCenter = (XHS_PERFECT_MIN + XHS_PERFECT_MAX) * 0.5;
        const sweetHalf = (XHS_PERFECT_MAX - XHS_PERFECT_MIN) * 0.5;
        const dist = Math.abs(power - sweetCenter);
        const sweetQuality = !isPullActive
            ? 0
            : isPerfect
                ? 1
                : clamp(1 - (dist - sweetHalf) / 0.14, 0, 0.55);

        const speed = 6.5 + 19.0 * Math.pow(power, 1.04);
        const direction = clamp(active.base.direction + dx * 68, -35, 35);
        const elevation = solveElevationForDistance(aimDistance, speed);
        const tilt = solveNaturalTiltForDistance(aimDistance, 8);

        const spinSign = active.base.spin < 0 ? -1 : 1;
        const spinMag = (12 + 28 * power) * (0.74 + 0.34 * sweetQuality);
        const spin = spinSign * Number(spinMag.toFixed(1));
        const temperatureScale = 1 - 0.55 * sweetQuality;

        const target: Launch = {
            ...active.base,
            speed: Number(speed.toFixed(2)),
            direction: Number(direction.toFixed(1)),
            elevation: Number(elevation.toFixed(2)),
            tilt: Number(tilt.toFixed(1)),
            spin,
        };

        return {
            target,
            power,
            duration,
            wristCursor: power,
            sweetQuality,
            temperatureScale,
            isPullActive,
            wristRelease: isPullActive ? evaluatePerfectRelease(power, rising) : undefined,
            aimGuide: { distance: Number(aimDistance.toFixed(2)), zone },
        };
    }

    release(event: GesturePoint): PullPreview | undefined {
        if (this.active?.id !== event.pointerId) return undefined;
        this.move(event);
        const preview = this.preview(event.timeStamp);
        this.cancel();
        return preview && preview.isPullActive ? preview : undefined;
    }

    cancel() {
        this.active = undefined;
    }
}
