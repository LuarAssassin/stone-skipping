import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadGlbAsset, resolveAssetUrl } from '../adapters/asset-transport';
import { scenePackFiles } from './asset-manifests';
import { loadOptionalAsset } from './optional-asset';
import { shoreElevation } from './sunset-env';

import { buildJiangnanPlacements } from './scene-layouts/jiangnan';
import { buildKyotoPlacements, buildFujiPlacements, buildZhangjiajiePlacements } from './scene-layouts/east-asia';
import { buildNordicPlacements, buildVenicePlacements, buildAlpsPlacements } from './scene-layouts/europe';
import { buildTahoePlacements, buildLagoonPlacements } from './scene-layouts/tahoe-and-lagoon';
import { buildNilePlacements } from './scene-layouts/nile';
import { hash2 } from './scene-layouts/hash';
import type { ScenePackId, ScenePropPlacement } from './scene-layouts/types';

export type { ScenePackId, ScenePropPlacement } from './scene-layouts/types';
export { buildJiangnanPlacements } from './scene-layouts/jiangnan';
export { buildKyotoPlacements, buildFujiPlacements, buildZhangjiajiePlacements } from './scene-layouts/east-asia';
export { buildNordicPlacements, buildVenicePlacements, buildAlpsPlacements } from './scene-layouts/europe';
export { buildTahoePlacements, buildLagoonPlacements } from './scene-layouts/tahoe-and-lagoon';
export { buildNilePlacements } from './scene-layouts/nile';

export function getPlacementsForPack(packId: ScenePackId): ScenePropPlacement[] {
    switch (packId) {
        case 'jiangnan': return buildJiangnanPlacements();
        case 'tahoe': return buildTahoePlacements();
        case 'kyoto': return buildKyotoPlacements();
        case 'nordic': return buildNordicPlacements();
        case 'lagoon': return buildLagoonPlacements();
        case 'fuji': return buildFujiPlacements();
        case 'zhangjiajie': return buildZhangjiajiePlacements();
        case 'venice': return buildVenicePlacements();
        case 'alps': return buildAlpsPlacements();
        case 'nile': return buildNilePlacements();
        default: return [];
    }
}

/** Build subtle organic earthen/rock/sand headlands anchoring mid-lake banks & distant landmarks. */
function createPackLandmarks(packId: ScenePackId): THREE.Group | undefined {
    const moundConfigs: Partial<Record<ScenePackId, Array<{ pos: [number, number, number]; scale: [number, number, number]; color: string }>>> = {
        jiangnan: [
            { pos: [17.2, -0.55, -16.8], scale: [7.5, 1.15, 4.8], color: '#344237' },
            { pos: [86.0, -0.65, -19.5], scale: [18.0, 2.25, 10.5], color: '#2d3f3c' },
        ],
        tahoe: [
            { pos: [14.8, -0.55, -16.8], scale: [9.5, 1.20, 5.2], color: '#586058' },
            { pos: [16.8, -0.60, 16.4], scale: [7.2, 1.10, 4.4], color: '#586058' },
        ],
        kyoto: [
            { pos: [21.5, -0.55, -16.6], scale: [10.5, 1.15, 4.8], color: '#3c4333' },
        ],
        nordic: [
            { pos: [23.2, -0.58, -17.2], scale: [10.8, 1.25, 5.2], color: '#2b343e' },
        ],
        lagoon: [
            { pos: [18.6, -0.60, -16.6], scale: [8.4, 1.05, 5.0], color: '#bca882' },
        ],
        fuji: [
            { pos: [19.5, -0.55, -16.8], scale: [10.2, 1.15, 5.0], color: '#424c44' },
        ],
        zhangjiajie: [
            { pos: [21.5, -0.55, -16.8], scale: [10.6, 1.22, 5.0], color: '#384b3c' },
        ],
        alps: [
            { pos: [21.0, -0.55, -16.8], scale: [10.5, 1.20, 5.0], color: '#4c5c4a' },
        ],
        nile: [
            { pos: [21.8, -0.55, -16.8], scale: [10.8, 1.18, 5.0], color: '#8f6c48' },
        ],
    };

    const list = moundConfigs[packId];
    if (!list?.length) return undefined;

    const group = new THREE.Group();
    const sphereGeo = new THREE.SphereGeometry(1, 24, 14);
    for (const m of list) {
        const mat = new THREE.MeshStandardMaterial({
            color: m.color,
            roughness: 0.95,
            metalness: 0.0,
        });
        const mesh = new THREE.Mesh(sphereGeo, mat);
        mesh.position.set(...m.pos);
        mesh.scale.set(...m.scale);
        mesh.receiveShadow = true;
        group.add(mesh);
    }
    return group;
}

interface AnimatedProp {
    object: THREE.Object3D;
    basePos: THREE.Vector3;
    baseRotY: number;
    motion: 'boat' | 'lotus' | 'willow' | 'ice';
    phase: number;
}

/**
 * Extensible Blender GLB scene-pack loader & animator.
 * Gracefully handles packs whose offline Blender assets are not yet generated,
 * and caches built packs so theme switching stays instantaneous.
 */
export function createScenePackManager(scene: THREE.Scene) {
    const rootGroup = new THREE.Group();
    rootGroup.name = 'scene-packs';
    scene.add(rootGroup);

    const loader = new GLTFLoader();
    const packGroups = new Map<ScenePackId, THREE.Group>();
    const packAnimations = new Map<ScenePackId, AnimatedProp[]>();
    const packLoading = new Map<ScenePackId, Promise<void>>();
    let activePack: ScenePackId = 'none';

    function prepareModel(model: THREE.Object3D, castShadow: boolean) {
        model.traverse(child => {
            if (child instanceof THREE.Mesh) {
                child.castShadow = castShadow;
                child.receiveShadow = true;
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                for (const mat of mats) {
                    if (mat instanceof THREE.MeshStandardMaterial) {
                        if (mat.alphaTest > 0 || mat.transparent) {
                            mat.side = THREE.DoubleSide;
                        }
                        if (mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.05) {
                            mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 2.2);
                        }
                    }
                }
            }
        });
    }

    async function loadPack(packId: ScenePackId) {
        const baseUrl = `/assets/scenes/${packId}`;
        const files = await loadOptionalAsset(fetch(resolveAssetUrl(`${baseUrl}/manifest.json`), { cache: 'no-cache' })
            .then(async res => res.ok ? scenePackFiles(await res.json(), packId) : undefined));
        if (!files) return;

        const placements = getPlacementsForPack(packId).filter(placement => files.has(placement.asset));
        const uniqueFiles = Array.from(new Set(placements.map(p => p.asset)));
        const prototypes = new Map<string, THREE.Object3D>();

        await Promise.all(uniqueFiles.map(async file => {
            const gltf = await loadOptionalAsset(loadGlbAsset(loader, `${baseUrl}/${file}`));
            if (gltf) prototypes.set(file, gltf.scene);
        }));

        const group = new THREE.Group();
        group.name = `scene-pack-${packId}`;
        const landmarks = createPackLandmarks(packId);
        if (landmarks) group.add(landmarks);

        const animated: AnimatedProp[] = [];
        for (let i = 0; i < placements.length; i++) {
            const p = placements[i];
            const proto = prototypes.get(p.asset);
            if (!proto) continue;

            const instance = proto.clone(true);
            const isDistant =
                p.asset.includes('distant') ||
                p.asset.includes('ridge') ||
                p.asset.includes('cliff_wall') ||
                p.asset.includes('volcanic') ||
                p.asset.includes('peak') ||
                p.asset.includes('pillar_cluster') ||
                p.asset.includes('campanile') ||
                p.asset.includes('horizon');
            prepareModel(instance, !isDistant);

            const y = p.snapToShore !== undefined
                ? shoreElevation(p.position[0], p.position[2]) + p.snapToShore
                : p.position[1];
            instance.position.set(p.position[0], y, p.position[2]);
            instance.rotation.y = p.rotationY;
            instance.scale.setScalar(p.scale);
            group.add(instance);

            if (p.lanternLightOffset) {
                const light = new THREE.PointLight(p.lanternColor ?? '#ffbd69', 3.6, 15.0, 1.55);
                light.position.set(
                    p.lanternLightOffset[0],
                    p.lanternLightOffset[1],
                    p.lanternLightOffset[2]
                );
                instance.add(light);
            }

            if (p.motion && p.motion !== 'static') {
                animated.push({
                    object: instance,
                    basePos: instance.position.clone(),
                    baseRotY: p.rotationY,
                    motion: p.motion,
                    phase: hash2(i * 13 + 7, 3.7) * Math.PI * 2,
                });
            }
        }

        group.visible = activePack === packId;
        rootGroup.add(group);
        packGroups.set(packId, group);
        packAnimations.set(packId, animated);
    }

    function setPack(packId: ScenePackId) {
        activePack = packId;
        for (const [id, group] of packGroups) {
            group.visible = id === packId;
        }
        if (packId === 'none' || packGroups.has(packId)) return;
        const pending = packLoading.get(packId);
        if (pending) return pending;
        const loading = loadPack(packId).finally(() => packLoading.delete(packId));
        packLoading.set(packId, loading);
        return loading;
    }

    function update(time: number, breezeScale = 1.0) {
        if (activePack === 'none') return;
        const animated = packAnimations.get(activePack);
        if (!animated) return;

        for (const item of animated) {
            if (item.motion === 'boat') {
                const t = time * 0.92 + item.phase;
                item.object.position.y = item.basePos.y + Math.sin(t) * 0.026;
                item.object.rotation.z = Math.sin(t * 0.80 + 0.7) * 0.024 * breezeScale;
                item.object.rotation.x = Math.cos(t * 0.62) * 0.014 * breezeScale;
                item.object.rotation.y = item.baseRotY + Math.sin(t * 0.34) * 0.018;
            } else if (item.motion === 'lotus') {
                const t = time * 1.12 + item.phase;
                item.object.position.y = item.basePos.y + Math.sin(t) * 0.010;
                item.object.rotation.z = Math.sin(t * 0.88 + 1.1) * 0.038 * breezeScale;
                item.object.rotation.x = Math.cos(t * 0.74) * 0.028 * breezeScale;
            } else if (item.motion === 'ice') {
                const t = time * 0.55 + item.phase;
                item.object.position.y = item.basePos.y + Math.sin(t) * 0.014;
                item.object.rotation.z = Math.sin(t * 0.7) * 0.014 * breezeScale;
                item.object.rotation.y = item.baseRotY + Math.sin(t * 0.25) * 0.024;
            } else if (item.motion === 'willow') {
                const t = time * 0.76 + item.phase;
                item.object.rotation.z = Math.sin(t) * 0.016 * breezeScale;
                item.object.rotation.x = Math.cos(t * 0.64) * 0.011 * breezeScale;
            }
        }
    }

    return {
        rootGroup,
        get activePack() { return activePack; },
        setPack,
        update,
        dispose() {
            for (const group of packGroups.values()) {
                rootGroup.remove(group);
            }
            packGroups.clear();
            packAnimations.clear();
            scene.remove(rootGroup);
        },
    };
}
