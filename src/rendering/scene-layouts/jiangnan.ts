import { hash2 } from './hash';
import type { ScenePropPlacement } from './types';

/**
 * Curated postcard composition for 「曲院荷风 · 江南西湖」 calibrated to the default
 * lakeside overview frustum (camera (-2.28, 2.10, 0.74) -> (2.8, 0, 0), FOV 42°)
 * and course-replay sweep.
 *
 * Strictly keeps the throwing corridor (x ∈ [0, 64], z ∈ [-5.5, +5.5])
 * and the shore foraging patch (x ∈ [-3.5, 0], z ∈ [-3.5, +3.5]) 100% unobstructed.
 */
export function buildJiangnanPlacements(): ScenePropPlacement[] {
    const placements: ScenePropPlacement[] = [
        {
            asset: 'pavilion.glb',
            position: [22.4, 0, -12.0],
            rotationY: 0.48,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [0, 2.85, 0],
        },
        {
            asset: 'wupeng_boat.glb',
            position: [26.2, 0, 9.2],
            rotationY: 2.68,
            scale: 1.05,
            motion: 'boat',
            lanternLightOffset: [1.95, 0.64, 0],
        },
        {
            asset: 'distant_pagoda.glb',
            position: [86.0, 0.85, -19.5],
            rotationY: 0.25,
            scale: 1.08,
            motion: 'static',
        },
        // Midground West Lake zigzag bridge & lotus pavilion anchored beside the near water pavilion
        {
            asset: 'jiangnan_zigzag_bridge_mid.glb',
            position: [35.4, 0.05, -14.2],
            rotationY: -0.14,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [0, 2.57, 2.65],
            lanternColor: '#ffbd69',
        },
        // Classical two-tier Jiangnan painted pleasure barge gliding across the right midground lake
        {
            asset: 'jiangnan_painted_barge_mid.glb',
            position: [48.5, 0, 12.4],
            rotationY: -2.68,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [5.48, 1.36, 0.76],
            lanternColor: '#ffad5a',
        },
        // The quay sits behind the pagoda island (lifted cleanly to waterline). The bridges face the lake on the right.
        {
            asset: 'jiangnan_watertown_horizon.glb',
            position: [94, 0.04, -35],
            rotationY: -1.214,
            scale: 1,
            lanternLightOffset: [7.54, 4.70, 5.51],
            lanternColor: '#ffbd69',
        },
        { asset: 'jiangnan_su_causeway_horizon.glb', position: [91.5, 0.04, 27.5], rotationY: -1.863, scale: 1 },
        // Submerged ridge ends overlap in plan, with a lower crest under the sun.
        { asset: 'jiangnan_misty_hills_horizon.glb', position: [64.65, -0.35, -103.46], rotationY: -0.629, scale: 0.99 },
        { asset: 'jiangnan_misty_hills_horizon.glb', position: [109.54, -0.35, -46.50], rotationY: -1.149, scale: 0.91 },
        { asset: 'jiangnan_misty_hills_horizon.glb', position: [114.00, -0.35, 26.32], rotationY: -1.838, scale: 1.03 },
        { asset: 'jiangnan_misty_hills_horizon.glb', position: [68.77, -0.35, 94.65], rotationY: -2.460, scale: 1.06 },
        {
            asset: 'willow_tree.glb',
            position: [-0.8, 0, -7.2],
            rotationY: -0.32,
            scale: 0.92,
            motion: 'willow',
            snapToShore: -0.06,
        },
        {
            asset: 'willow_tree.glb',
            position: [17.4, 0.25, -15.0],
            rotationY: -0.58,
            scale: 1.08,
            motion: 'willow',
        },
        {
            asset: 'willow_tree.glb',
            position: [-1.4, 0, 9.6],
            rotationY: 0.42,
            scale: 0.95,
            motion: 'willow',
            snapToShore: -0.06,
        },
    ];

    interface LotusCluster {
        cx: number; cz: number; rx: number; rz: number;
        leaves: number; flowers: number; seed: number;
    }
    const clusters: LotusCluster[] = [
        { cx: 10.2, cz: -7.0, rx: 4.2, rz: 1.5, leaves: 18, flowers: 6, seed: 11 },
        { cx: 12.8, cz: 7.0, rx: 4.2, rz: 1.5, leaves: 18, flowers: 6, seed: 29 },
        { cx: 20.6, cz: -9.4, rx: 4.6, rz: 1.9, leaves: 16, flowers: 5, seed: 47 },
        { cx: 24.4, cz: 10.4, rx: 4.4, rz: 1.8, leaves: 14, flowers: 4, seed: 73 },
    ];
    const leafAssets = ['lotus_leaf_flat.glb', 'lotus_leaf_tall.glb', 'lotus_leaf_curled.glb'] as const;

    for (const c of clusters) {
        for (let i = 0; i < c.leaves; i++) {
            const angle = hash2(c.seed + i * 3, 1.7) * Math.PI * 2;
            const radius = Math.sqrt(hash2(c.seed + i * 5, 4.3));
            const x = c.cx + Math.cos(angle) * c.rx * radius;
            const rawZ = c.cz + Math.sin(angle) * c.rz * radius;
            const z = rawZ < 0 ? Math.min(-5.68, rawZ) : Math.max(5.68, rawZ);
            const pick = hash2(c.seed + i * 7, 9.1);
            const asset = pick < 0.48 ? leafAssets[0] : pick < 0.78 ? leafAssets[1] : leafAssets[2];
            placements.push({
                asset,
                position: [x, 0, z],
                rotationY: hash2(c.seed + i * 11, 2.3) * Math.PI * 2,
                scale: 0.90 + hash2(c.seed + i * 13, 6.7) * 0.42,
                motion: 'lotus',
            });
        }
        for (let j = 0; j < c.flowers; j++) {
            const angle = hash2(c.seed + j * 17, 13.1) * Math.PI * 2;
            const radius = Math.sqrt(hash2(c.seed + j * 19, 17.9)) * 0.80;
            const x = c.cx + Math.cos(angle) * c.rx * radius;
            const rawZ = c.cz + Math.sin(angle) * c.rz * radius;
            const z = rawZ < 0 ? Math.min(-5.85, rawZ) : Math.max(5.85, rawZ);
            const isOpen = hash2(c.seed + j * 23, 21.7) < 0.66;
            placements.push({
                asset: isOpen ? 'lotus_flower_open.glb' : 'lotus_flower_bud.glb',
                position: [x, 0, z],
                rotationY: hash2(c.seed + j * 29, 5.1) * Math.PI * 2,
                scale: 0.95 + hash2(c.seed + j * 31, 8.9) * 0.30,
                motion: 'lotus',
            });
        }
    }

    return placements;
}

/** Curated postcard composition for 「太浩松涛 · 北美高山冰川湖」. */
