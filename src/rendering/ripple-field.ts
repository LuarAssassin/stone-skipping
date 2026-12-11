import * as THREE from 'three';
import {
    RIPPLE_FRONT_SCALE, RIPPLE_INITIAL_RADIUS, RIPPLE_LIFETIME, RIPPLE_MARGIN, type RipplePacket,
} from '../simulation/ripples';

const tileSize = 2; // metres
const packetsPerRow = 128;
const directCount = 4;

/** Each tile stores a conservative interval of contacts in chronological order.
 * Empty tiles cost one fetch. The shader checks individual circles within an interval. */
export class RippleField {
    private readonly columns: number;
    private readonly rows: number;
    private readonly ranges: Uint32Array;
    private packed = new Float32Array(packetsPerRow * 8);
    readonly uniforms;

    constructor(sizeX: number, sizeZ: number) {
        // The outer buckets also collect waves spreading beyond the simulation grid.
        this.columns = Math.ceil(sizeX / tileSize) + 2;
        this.rows = Math.ceil(sizeZ / tileSize) + 2;
        this.ranges = new Uint32Array(this.columns * this.rows * 2);
        const tiles = new THREE.DataTexture(this.ranges, this.columns, this.rows, THREE.RGIntegerFormat, THREE.UnsignedIntType);
        const data = new THREE.DataTexture(this.packed, packetsPerRow * 2, 1, THREE.RGBAFormat, THREE.FloatType);
        tiles.needsUpdate = data.needsUpdate = true;
        this.uniforms = {
            rippleTiles: { value: tiles },
            rippleData: { value: data },
            rippleOrigin: { value: new THREE.Vector2(-tileSize, -sizeZ / 2 - tileSize) },
            rippleBounds: { value: new THREE.Vector4() },
            rippleCount: { value: 0 },
            rippleTime: { value: 0 },
        };
    }

    update(packets: readonly RipplePacket[], time: number) {
        const u = this.uniforms;
        u.rippleCount.value = packets.length;
        u.rippleTime.value = time;
        if (!packets.length) return;
        if (packets.length * 8 > this.packed.length) {
            const height = THREE.MathUtils.ceilPowerOfTwo(Math.ceil(packets.length / packetsPerRow));
            this.packed = new Float32Array(packetsPerRow * height * 8);
            u.rippleData.value.dispose();
            u.rippleData.value.image = { data: this.packed, width: packetsPerRow * 2, height };
        }
        const tiled = packets.length > directCount;
        if (tiled) this.ranges.fill(0);
        const origin = u.rippleOrigin.value;
        const bounds = u.rippleBounds.value.set(Infinity, Infinity, -Infinity, -Infinity);
        for (let i = 0; i < packets.length; i++) {
            const p = packets[i];
            const o = i * 8;
            this.packed[o] = p.x;
            this.packed[o + 1] = p.z;
            this.packed[o + 2] = p.birth;
            this.packed[o + 3] = p.amplitude;
            this.packed[o + 4] = p.dirX;
            this.packed[o + 5] = p.dirZ;
            this.packed[o + 6] = p.forwardBias;
            this.packed[o + 7] = p.waveSpeed;
            const radius = p.waveSpeed * RIPPLE_FRONT_SCALE * (time - p.birth) + RIPPLE_INITIAL_RADIUS + RIPPLE_MARGIN;
            bounds.x = Math.min(bounds.x, p.x - radius);
            bounds.y = Math.min(bounds.y, p.z - radius);
            bounds.z = Math.max(bounds.z, p.x + radius);
            bounds.w = Math.max(bounds.w, p.z + radius);
            if (!tiled) continue;
            const left = tileIndex(p.x - radius, origin.x, this.columns);
            const right = tileIndex(p.x + radius, origin.x, this.columns);
            const top = tileIndex(p.z - radius, origin.y, this.rows);
            const bottom = tileIndex(p.z + radius, origin.y, this.rows);
            for (let y = top; y <= bottom; y++) {
                for (let x = left; x <= right; x++) {
                    const cell = 2 * (y * this.columns + x);
                    if (!this.ranges[cell + 1]) this.ranges[cell] = i;
                    this.ranges[cell + 1] = i + 1;
                }
            }
        }
        if (tiled) u.rippleTiles.value.needsUpdate = true;
        u.rippleData.value.needsUpdate = true;
    }
}

function tileIndex(position: number, origin: number, count: number) {
    return Math.min(count - 1, Math.max(0, Math.floor((position - origin) / tileSize)));
}

export const rippleShader = `
uniform sampler2D rippleData;
uniform highp usampler2D rippleTiles;
uniform vec2 rippleOrigin;
uniform vec4 rippleBounds;
uniform int rippleCount;
uniform float rippleTime;

float resolvedWave(float phaseSpan) {
    return 1.0 - smoothstep(1.57, 6.28, phaseSpan);
}

// xy is the resolved slope. z is the variance of slopes smaller than a pixel.
vec3 dispersiveRipples(vec2 point, vec2 pixelX, vec2 pixelY) {
    if (rippleCount == 0 || any(lessThan(point, rippleBounds.xy)) || any(greaterThan(point, rippleBounds.zw))) {
        return vec3(0.0);
    }
    ivec2 range = ivec2(0, rippleCount);
    if (rippleCount > ${directCount}) {
        ivec2 tile = ivec2(floor((point - rippleOrigin) / ${tileSize.toFixed(1)}));
        tile = clamp(tile, ivec2(0), textureSize(rippleTiles, 0) - 1);
        range = ivec2(texelFetch(rippleTiles, tile, 0).rg);
    }
    vec2 slope = vec2(0.0);
    float variance = 0.0;
    for (int i = range.x; i < range.y; ++i) {
        ivec2 texel = ivec2(2 * (i % ${packetsPerRow}), i / ${packetsPerRow});
        vec4 source = texelFetch(rippleData, texel, 0);
        vec4 motion = texelFetch(rippleData, texel + ivec2(1, 0), 0);
        float age = rippleTime - source.z;
        if (age <= 0.001 || age >= ${RIPPLE_LIFETIME.toFixed(1)}) continue;
        float lead = motion.w * ${RIPPLE_FRONT_SCALE} * age + ${RIPPLE_INITIAL_RADIUS};
        vec2 rel = point - source.xy;
        float dist = length(rel);
        if (dist > lead + ${RIPPLE_MARGIN}) continue;
        float along = dot(rel, motion.xy);
        float sweep = 0.095 * (motion.z / 0.44);
        vec2 q = rel - clamp(along, -sweep, sweep) * motion.xy;
        float r = sqrt(dot(q, q) + 0.001024);
        vec2 radial = q / r;
        float t = age + 0.11;
        float phase = 9.81 * t * t / (4.0 * (r + 0.038));
        float k = phase / (r + 0.038);
        float front = 1.0 - smoothstep(max(0.0, lead - (0.14 + 0.36 * lead)), lead, r);
        float birth = smoothstep(0.0, 0.045, age);
        float decay = exp(-0.24 * age) * (1.0 - smoothstep(${(RIPPLE_LIFETIME - 1.2).toFixed(1)}, ${RIPPLE_LIFETIME.toFixed(1)}, age));
        float bias = dist > 0.005 ? 1.0 + motion.z * along / dist : 1.0;
        float amplitude = source.w * bias * exp(-0.000095 * k * k * t) * front * birth * decay * inversesqrt(1.0 + 2.4 * r);
        if (amplitude < 1e-6) continue;
        float phaseSpan = k * max(abs(dot(radial, pixelX)), abs(dot(radial, pixelY)));
        float resolved = resolvedWave(phaseSpan);
        vec2 peakSlope = -amplitude * k * length(radial) * radial;
        slope += peakSlope * (cos(phase) * resolved);
        variance += 0.5 * dot(peakSlope, peakSlope) * (1.0 - resolved * resolved);
    }
    return vec3(slope, variance);
}
`;
