import type { Contact } from './physics';
import { RIPPLE_LIFETIME, type RipplePacket } from './ripples';
import type { StoneSpec } from './stones';
import { visualHash } from './visual-variation';

const GRAVITY = 9.81;

export interface PlumeBead {
    birth: number;
    landing: number;
    ox: number;
    oy: number;
    oz: number;
    vx: number;
    vy: number;
    vz: number;
    /** Visual bead radius in metres (4 mm – 26 mm for clearly legible mobile splash globules). */
    radius: number;
    /** Elongation factor along velocity vector (>1 for stretched liquid ligaments). */
    stretch: number;
    /** If > 0, landing spawns a secondary concentric ripple of this amplitude (metres). */
    secondaryAmplitude: number;
    /** Secondary ripple propagation speed (m/s). */
    secondaryWaveSpeed: number;
}

export interface ReboundColumn {
    x: number;
    z: number;
    birth: number;
    duration: number;
    maxHeight: number;
    baseRadius: number;
    leanX: number;
    leanZ: number;
}

export interface PlumeSnapshot {
    beads: PlumeBead[];
    columns: ReboundColumn[];
    secondaryRipples: RipplePacket[];
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function beadLandingTime(birth: number, oy: number, vy: number): number {
    const disc = vy * vy + 2 * GRAVITY * Math.max(0.001, oy);
    return birth + (vy + Math.sqrt(disc)) / GRAVITY;
}

export function evaluateBeadPosition(bead: PlumeBead, time: number): {
    x: number; y: number; z: number; vx: number; vy: number; vz: number;
} {
    const t = Math.max(0, time - bead.birth);
    return {
        x: bead.ox + bead.vx * t,
        y: bead.oy + bead.vy * t - 0.5 * GRAVITY * t * t,
        z: bead.oz + bead.vz * t,
        vx: bead.vx,
        vy: bead.vy - GRAVITY * t,
        vz: bead.vz,
    };
}

/** Deterministically synthesize visible water crowns, Worthington rebound columns,
 *  falling liquid globules, and their secondary landing ripples directly from real Contacts. */
export function buildSplashPlume(
    contacts: readonly Contact[],
    stone: StoneSpec,
    seed: number,
    visualTime: number,
): PlumeSnapshot {
    const beads: PlumeBead[] = [];
    const columns: ReboundColumn[] = [];
    const secondaryRipples: RipplePacket[] = [];
    if (!contacts.length) return { beads, columns, secondaryRipples };

    const stoneRadius = Math.sqrt(Math.max(1e-6, stone.a * stone.b));
    const massFactor = clamp(Math.pow(stone.mass / 0.06, 0.36), 0.62, 1.85);

    for (let ci = 0; ci < contacts.length; ci++) {
        const c = contacts[ci];
        const age = visualTime - c.time;
        if (age < 0 || age > RIPPLE_LIFETIME + 1.5) continue;

        const vx = c.velocity.x;
        const vz = c.velocity.z;
        const horiz = Math.hypot(vx, vz);
        const vert = Math.abs(c.velocity.y);
        const speed = Math.hypot(horiz, vert);
        const dirX = horiz > 0.05 ? vx / horiz : 1;
        const dirZ = horiz > 0.05 ? vz / horiz : 0;
        const sideX = -dirZ;
        const sideZ = dirX;
        const px = c.point.x;
        const pz = c.point.z;

        const isPlunge = !c.bounced && (c.end !== undefined || age > 0.025);
        const steepness = vert / Math.max(0.25, speed);
        const energy = clamp((c.impulse * 1.45 + stone.mass * (0.55 * vert + 0.08 * horiz)) * 1.1, 0.08, 2.2);

        if (isPlunge) {
            const plungeStrength = clamp(
                (0.45 + 0.65 * steepness) * Math.pow(energy / 0.32, 0.42) * massFactor,
                0.42,
                1.85,
            );
            const skipDecay = ci === 0 ? 1.0 : Math.max(0.32, Math.exp(-ci * 0.28));
            const strength = plungeStrength * skipDecay;

            // 1. Central Worthington rebound jet column (natural 18–56 cm liquid rebound, not a geyser)
            const jetBirth = c.time + 0.052;
            const jetDuration = clamp(0.22 + 0.11 * strength, 0.20, 0.38);
            const maxHeight = clamp((0.18 + 0.23 * strength) * (0.86 + 0.28 * visualHash(seed, c.id, 1)), 0.14, 0.56);
            const baseRadius = clamp(stoneRadius * (0.95 + 0.34 * strength), 0.030, 0.078);
            if (visualTime >= jetBirth && visualTime <= jetBirth + jetDuration) {
                columns.push({
                    x: px + dirX * 0.03 * Math.min(1, horiz * 0.08),
                    z: pz + dirZ * 0.03 * Math.min(1, horiz * 0.08),
                    birth: jetBirth,
                    duration: jetDuration,
                    maxHeight,
                    baseRadius,
                    leanX: dirX * clamp(horiz * 0.012, 0, 0.18),
                    leanZ: dirZ * clamp(horiz * 0.012, 0, 0.18),
                });
            }

            // 2. Crown splash beads bursting radially 360° from the cavity rim
            const crownCount = Math.round(clamp(12 + 12 * strength, 10, 26));
            for (let i = 0; i < crownCount; i++) {
                const r0 = visualHash(seed, c.id, 10, i);
                const r1 = visualHash(seed, c.id, 11, i);
                const r2 = visualHash(seed, c.id, 12, i);
                const r3 = visualHash(seed, c.id, 13, i);
                const angle = (i / crownCount) * Math.PI * 2 + (r0 - 0.5) * 0.38;
                const radialSpeed = (0.65 + 1.15 * r1) * (0.65 + 0.35 * strength);
                const forwardBias = clamp(horiz * 0.07, 0, 0.75);
                const upSpeed = (1.15 + 1.15 * r2) * (0.68 + 0.32 * strength);
                const birth = c.time + 0.008 + r3 * 0.042;
                const ox = px + Math.cos(angle) * stoneRadius * 0.9;
                const oz = pz + Math.sin(angle) * stoneRadius * 0.9;
                const oy = 0.015;
                const bvx = Math.cos(angle) * radialSpeed + dirX * forwardBias * (0.3 + 0.7 * r0);
                const bvz = Math.sin(angle) * radialSpeed + dirZ * forwardBias * (0.3 + 0.7 * r0);
                const landing = beadLandingTime(birth, oy, upSpeed);
                const radius = (0.0045 + 0.0082 * Math.pow(r3, 1.35)) * clamp(0.76 + 0.24 * strength, 0.7, 1.22);
                const spawnsRipple = i % 3 === 0 && radius > 0.0065;
                const secAmp = spawnsRipple ? clamp(0.0016 + 0.0020 * (radius / 0.014) * strength, 0.0014, 0.0042) : 0;

                if (visualTime >= birth && visualTime < landing) {
                    beads.push({
                        birth, landing, ox, oy, oz, vx: bvx, vy: upSpeed, vz: bvz,
                        radius, stretch: 1.45 + 0.65 * r1,
                        secondaryAmplitude: secAmp, secondaryWaveSpeed: 0.45,
                    });
                }
                if (secAmp > 0 && visualTime >= landing && visualTime - landing < RIPPLE_LIFETIME) {
                    const hit = evaluateBeadPosition(
                        { birth, landing, ox, oy, oz, vx: bvx, vy: upSpeed, vz: bvz, radius, stretch: 1, secondaryAmplitude: secAmp, secondaryWaveSpeed: 0.45 },
                        landing,
                    );
                    secondaryRipples.push({
                        x: hit.x, z: hit.z, birth: landing, amplitude: secAmp,
                        dirX: 1, dirZ: 0, forwardBias: 0, waveSpeed: 0.44 + 0.06 * r2,
                    });
                }
            }

            // 3. Worthington jet breakup globules ("大大小小淅淅沥沥的水球") arching realistically & raining down
            const jetBeadCount = Math.round(clamp(16 + 16 * strength, 14, 34));
            for (let i = 0; i < jetBeadCount; i++) {
                const r0 = visualHash(seed, c.id, 30, i);
                const r1 = visualHash(seed, c.id, 31, i);
                const r2 = visualHash(seed, c.id, 32, i);
                const r3 = visualHash(seed, c.id, 33, i);
                const tier = i < 6 ? 'large' : i < 16 ? 'medium' : 'small';
                const angle = r0 * Math.PI * 2;
                const radialSpeed = (tier === 'large' ? 0.14 + 0.42 * r1 : tier === 'medium' ? 0.24 + 0.72 * r1 : 0.32 + 1.05 * r1) * (0.7 + 0.30 * strength);
                const upSpeed = (tier === 'large' ? 1.55 + 1.15 * r2 : tier === 'medium' ? 1.35 + 1.30 * r2 : 1.15 + 1.45 * r2) * (0.68 + 0.32 * strength);
                const birth = jetBirth + 0.025 + r3 * 0.105;
                const ox = px + Math.cos(angle) * baseRadius * 0.42;
                const oz = pz + Math.sin(angle) * baseRadius * 0.42;
                const oy = clamp(0.04 + maxHeight * (0.28 + 0.55 * r3), 0.04, 0.38);
                const bvx = Math.cos(angle) * radialSpeed + dirX * clamp(horiz * 0.04, 0, 0.40);
                const bvz = Math.sin(angle) * radialSpeed + dirZ * clamp(horiz * 0.04, 0, 0.40);
                const landing = beadLandingTime(birth, oy, upSpeed);
                const baseR = tier === 'large'
                    ? 0.0095 + 0.0072 * r1
                    : tier === 'medium'
                        ? 0.0055 + 0.0048 * r1
                        : 0.0030 + 0.0034 * r1;
                const radius = baseR * clamp(0.78 + 0.24 * strength, 0.74, 1.24);
                // Largest & medium falling globules create distinct secondary concentric ripples!
                const spawnsRipple = tier === 'large' || (tier === 'medium' && i % 2 === 0);
                const secAmp = spawnsRipple
                    ? clamp((tier === 'large' ? 0.0026 : 0.0017) * (0.78 + 0.38 * strength), 0.0015, 0.0048)
                    : 0;

                if (visualTime >= birth && visualTime < landing) {
                    beads.push({
                        birth, landing, ox, oy, oz, vx: bvx, vy: upSpeed, vz: bvz,
                        radius, stretch: tier === 'large' ? 1.65 : 1.38,
                        secondaryAmplitude: secAmp, secondaryWaveSpeed: 0.46,
                    });
                }
                if (secAmp > 0 && visualTime >= landing && visualTime - landing < RIPPLE_LIFETIME) {
                    const hit = evaluateBeadPosition(
                        { birth, landing, ox, oy, oz, vx: bvx, vy: upSpeed, vz: bvz, radius, stretch: 1, secondaryAmplitude: secAmp, secondaryWaveSpeed: 0.46 },
                        landing,
                    );
                    secondaryRipples.push({
                        x: hit.x, z: hit.z, birth: landing, amplitude: secAmp,
                        dirX: 1, dirZ: 0, forwardBias: 0, waveSpeed: 0.44 + 0.07 * r2,
                    });
                }
            }
        } else {
            // 4. Skipping contact: crisp crescent rooster-tail of glistening water beads + micro rebound tuft + secondary wake ripples!
            const skipIntensity = clamp(Math.pow(energy / 0.16, 0.45) * (0.55 + 0.45 * Math.min(1, speed / 16)), 0.28, 1.35);
            const skipDecay = Math.max(0.35, Math.pow(0.93, ci));
            const strength = skipIntensity * skipDecay;

            // Small tight splash tuft rising right off the trailing edge on energetic skips
            if (ci < 14 && strength > 0.42) {
                const tuftBirth = c.time + 0.018;
                const tuftDuration = 0.15 + 0.08 * strength;
                if (visualTime >= tuftBirth && visualTime <= tuftBirth + tuftDuration) {
                    columns.push({
                        x: px + dirX * 0.06,
                        z: pz + dirZ * 0.06,
                        birth: tuftBirth,
                        duration: tuftDuration,
                        maxHeight: clamp(0.11 + 0.16 * strength, 0.09, 0.30),
                        baseRadius: clamp(stoneRadius * 0.58, 0.018, 0.042),
                        leanX: dirX * 0.16,
                        leanZ: dirZ * 0.16,
                    });
                }
            }

            const beadCount = ci < 18 ? Math.round(clamp(8 + 9 * strength, 6, 18)) : 4;
            for (let i = 0; i < beadCount; i++) {
                const r0 = visualHash(seed, c.id, 50, i);
                const r1 = visualHash(seed, c.id, 51, i);
                const r2 = visualHash(seed, c.id, 52, i);
                const r3 = visualHash(seed, c.id, 53, i);
                // Fan symmetrically to both sides + forward along skipping velocity
                const fan = -1 + 2 * ((i + 0.15 + 0.7 * r0) / beadCount);
                const fwd = clamp(horiz * (0.14 + 0.14 * r1), 0.4, 3.6) * (1 - 0.35 * fan * fan);
                const lat = fan * (0.55 + 1.15 * r2) * (0.65 + 0.40 * strength);
                const upSpeed = (1.15 + 1.55 * r3) * (0.62 + 0.42 * strength);
                const birth = c.time + 0.005 + r1 * 0.025;
                const ox = px + sideX * fan * stoneRadius * 0.85;
                const oz = pz + sideZ * fan * stoneRadius * 0.85;
                const oy = 0.014;
                const bvx = dirX * fwd + sideX * lat;
                const bvz = dirZ * fwd + sideZ * lat;
                const landing = beadLandingTime(birth, oy, upSpeed);
                const radius = (0.005 + 0.0095 * Math.pow(r2, 1.3)) * clamp(0.75 + 0.30 * strength, 0.65, 1.25);

                // Top 2-3 beads per early/mid skip spawn delicate secondary micro-ripples along the wake
                const spawnsRipple = ci < 12 && i < 3 && radius > 0.008;
                const secAmp = spawnsRipple ? clamp(0.0012 + 0.0012 * strength, 0.0011, 0.0025) : 0;

                if (visualTime >= birth && visualTime < landing) {
                    beads.push({
                        birth, landing, ox, oy, oz, vx: bvx, vy: upSpeed, vz: bvz,
                        radius, stretch: 1.55 + 0.75 * r3,
                        secondaryAmplitude: secAmp, secondaryWaveSpeed: 0.43,
                    });
                }
                if (secAmp > 0 && visualTime >= landing && visualTime - landing < RIPPLE_LIFETIME) {
                    const hit = evaluateBeadPosition(
                        { birth, landing, ox, oy, oz, vx: bvx, vy: upSpeed, vz: bvz, radius, stretch: 1, secondaryAmplitude: secAmp, secondaryWaveSpeed: 0.43 },
                        landing,
                    );
                    secondaryRipples.push({
                        x: hit.x, z: hit.z, birth: landing, amplitude: secAmp,
                        dirX: 1, dirZ: 0, forwardBias: 0, waveSpeed: 0.42 + 0.06 * r0,
                    });
                }
            }
        }
    }

    return { beads, columns, secondaryRipples };
}
