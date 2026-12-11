import * as THREE from 'three';
import {
    evaluateBeadPosition,
    type PlumeSnapshot,
} from '../simulation/splash-plume';
import { themeSunDirection, type SceneTheme } from './themes';

const MAX_PLUME_BEADS = 512;
const MAX_COLUMNS = 32;

function createLiquidBeadMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
            uSunDir: { value: new THREE.Vector3(0.84, 0.28, -0.46).normalize() },
            uSunColor: { value: new THREE.Color('#cfe2ff') },
            uWaterColor: { value: new THREE.Color('#132531') },
            uFoamLit: { value: new THREE.Color('#c8dcff') },
        },
        vertexShader: /* glsl */ `
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
                vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
                vWorldPos = worldPos.xyz;
                vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform vec3 uWaterColor;
            uniform vec3 uFoamLit;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                float ndv = clamp(dot(N, V), 0.0, 1.0);
                float fresnel = pow(1.0 - ndv, 2.4);
                vec3 H = normalize(uSunDir + V);
                float spec = pow(max(0.0, dot(N, H)), 42.0);
                float wrapDiff = 0.45 + 0.55 * max(0.0, dot(N, uSunDir));
                float backScatter = pow(max(0.0, dot(-V, uSunDir)), 2.2) * (0.35 + 0.65 * fresnel);

                vec3 core = mix(uWaterColor * 1.25, uFoamLit, 0.28 + 0.28 * wrapDiff);
                vec3 rim = mix(uFoamLit, uSunColor, 0.50) * (0.38 + 0.78 * fresnel);
                vec3 col = mix(core, rim, 0.42 + 0.46 * fresnel)
                    + uSunColor * (spec * 1.25 + backScatter * 0.36);
                float alpha = clamp(0.32 + 0.42 * fresnel + 0.20 * spec, 0.28, 0.78);
                gl_FragColor = vec4(col, alpha);
            }
        `,
    });
}

function createColumnMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
            uSunDir: { value: new THREE.Vector3(0.84, 0.28, -0.46).normalize() },
            uSunColor: { value: new THREE.Color('#cfe2ff') },
            uWaterColor: { value: new THREE.Color('#132531') },
            uFoamLit: { value: new THREE.Color('#c8dcff') },
        },
        vertexShader: /* glsl */ `
            attribute float aProgress;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying float vHeight;
            varying float vProgress;
            void main() {
                vHeight = clamp(position.y, 0.0, 1.0);
                vProgress = aProgress;
                // Organic liquid waist necking + gentle capillary ripple along the rising Worthington column
                vec3 pos = position;
                float neck = 1.0 - 0.38 * sin(vHeight * 3.14159) * smoothstep(0.20, 0.92, aProgress);
                float ripple = 1.0 + 0.12 * sin(vHeight * 14.0 - aProgress * 8.0) * smoothstep(0.08, 0.7, vHeight);
                float bulb = 1.0 + 0.32 * exp(-pow((vHeight - 0.84) * 5.8, 2.0)) * smoothstep(0.16, 0.82, aProgress);
                pos.xz *= neck * ripple * bulb;
                vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
                vWorldPos = worldPos.xyz;
                vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform vec3 uWaterColor;
            uniform vec3 uFoamLit;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying float vHeight;
            varying float vProgress;
            void main() {
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPosition - vWorldPos);
                float ndv = abs(dot(N, V));
                float fresnel = pow(1.0 - ndv, 2.3);
                vec3 H = normalize(uSunDir + V);
                float spec = pow(max(0.0, dot(N, H)), 34.0);

                // Translucent dark-water core with delicate silver/golden rim shimmer (never a solid white stick)
                float baseFade = smoothstep(0.0, 0.16, vHeight);
                float tipFade = 1.0 - smoothstep(0.90, 1.0, vHeight) * smoothstep(0.55, 1.0, vProgress);
                float lifeFade = sin(clamp(vProgress, 0.0, 1.0) * 3.14159);
                float alpha = baseFade * tipFade * pow(lifeFade, 0.62) * clamp(0.16 + 0.44 * fresnel + 0.18 * vHeight, 0.0, 0.62);
                if (alpha < 0.015) discard;

                vec3 col = mix(uWaterColor * 1.15, uFoamLit, 0.20 + 0.28 * vHeight + 0.34 * fresnel)
                    + uSunColor * (spec * 0.95 + fresnel * 0.32);
                gl_FragColor = vec4(col, alpha);
            }
        `,
    });
}

/** Organic flared meniscus-to-droplet profile (base y=0, rounded dome tip y=1; no flat stick cut). */
function buildWorthingtonColumnGeometry(): THREE.LatheGeometry {
    const profile: THREE.Vector2[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
        const y = i / steps;
        // Wide curved water skirt at base -> slender waist -> softly rounded droplet apex
        const skirt = Math.exp(-y * 5.2) * 0.85;
        const shaft = (1 - y * 0.62) * 0.32;
        const dome = y > 0.82 ? Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.82) / 0.18, 2))) : 1;
        const r = Math.max(0.002, (skirt + shaft) * dome);
        profile.push(new THREE.Vector2(r, y));
    }
    return new THREE.LatheGeometry(profile, 16);
}

/** Lightweight InstancedMesh renderer for Worthington rebound jets & glistening water globules. */
export function createSplashPlume() {
    const group = new THREE.Group();
    group.name = 'splash-plume';

    const beadMat = createLiquidBeadMaterial();
    const beadGeo = new THREE.SphereGeometry(1, 10, 8);
    const beadsMesh = new THREE.InstancedMesh(beadGeo, beadMat, MAX_PLUME_BEADS);
    beadsMesh.frustumCulled = false;
    beadsMesh.count = 0;

    const colGeo = buildWorthingtonColumnGeometry();
    const colProgress = new Float32Array(MAX_COLUMNS);
    const progressAttr = new THREE.InstancedBufferAttribute(colProgress, 1);
    progressAttr.setUsage(THREE.DynamicDrawUsage);
    colGeo.setAttribute('aProgress', progressAttr);

    const colMat = createColumnMaterial();
    const columnsMesh = new THREE.InstancedMesh(colGeo, colMat, MAX_COLUMNS);
    columnsMesh.frustumCulled = false;
    columnsMesh.count = 0;

    group.add(columnsMesh, beadsMesh);

    const transform = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const vel = new THREE.Vector3();
    const axis = new THREE.Vector3();

    function applyTheme(theme: SceneTheme) {
        const sunDir = themeSunDirection(theme);
        const foam = new THREE.Color(...theme.water.foamLit);
        for (const mat of [beadMat, colMat]) {
            mat.uniforms.uSunDir.value.copy(sunDir);
            mat.uniforms.uSunColor.value.set(theme.water.sunColor);
            mat.uniforms.uWaterColor.value.set(theme.water.waterColor);
            mat.uniforms.uFoamLit.value.copy(foam);
        }
    }

    function update(snapshot: PlumeSnapshot, time: number): number {
        let beadCount = 0;
        for (const bead of snapshot.beads) {
            if (beadCount >= MAX_PLUME_BEADS) break;
            const pos = evaluateBeadPosition(bead, time);
            if (pos.y <= 0.002) continue;
            const speed = Math.hypot(pos.vx, pos.vy, pos.vz);
            const speedStretch = 1 + (bead.stretch - 1) * Math.min(1, speed / 3.2);
            const transverse = bead.radius / Math.sqrt(speedStretch);
            vel.set(pos.vx, pos.vy, pos.vz);
            if (speed > 0.05) {
                vel.divideScalar(speed);
                transform.quaternion.setFromUnitVectors(up, vel);
            } else {
                transform.quaternion.identity();
            }
            transform.position.set(pos.x, pos.y, pos.z);
            transform.scale.set(transverse, bead.radius * speedStretch, transverse);
            transform.updateMatrix();
            beadsMesh.setMatrixAt(beadCount++, transform.matrix);
        }
        beadsMesh.count = beadCount;
        beadsMesh.instanceMatrix.needsUpdate = true;

        let colCount = 0;
        for (const col of snapshot.columns) {
            if (colCount >= MAX_COLUMNS) break;
            const p = (time - col.birth) / col.duration;
            if (p <= 0 || p >= 1) continue;
            // Rapid upward shoot followed by smooth necking retraction
            const heightCurve = Math.pow(Math.sin(p * Math.PI), 0.72);
            const radiusCurve = (1.15 - 0.55 * p) * Math.pow(Math.sin(p * Math.PI), 0.35);
            const h = Math.max(0.02, col.maxHeight * heightCurve);
            const r = Math.max(0.008, col.baseRadius * radiusCurve);
            axis.set(col.leanX * p, 1, col.leanZ * p).normalize();
            transform.position.set(col.x, -0.015, col.z);
            transform.quaternion.setFromUnitVectors(up, axis);
            transform.scale.set(r, h, r);
            transform.updateMatrix();
            columnsMesh.setMatrixAt(colCount, transform.matrix);
            colProgress[colCount] = p;
            colCount++;
        }
        columnsMesh.count = colCount;
        columnsMesh.instanceMatrix.needsUpdate = true;
        progressAttr.needsUpdate = true;

        return beadCount;
    }

    return {
        mesh: group,
        applyTheme,
        update,
        dispose() {
            beadGeo.dispose();
            beadMat.dispose();
            colGeo.dispose();
            colMat.dispose();
        },
    };
}
