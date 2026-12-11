import { hash2 } from './hash';
import type { ScenePropPlacement } from './types';

export function buildKyotoPlacements(): ScenePropPlacement[] {
    const placements: ScenePropPlacement[] = [
        // Iconic vermilion lakeside Myojin Torii rising out of the mirror water (angled 3/4 toward player)
        {
            asset: 'water_torii.glb',
            position: [23.6, 0, -11.0],
            rotationY: -0.95,
            scale: 1.04,
            motion: 'static',
        },
        // Wooden Japanese river skiff gently bobbing with a warm paper bow lantern
        {
            asset: 'yakatabune_skiff.glb',
            position: [25.8, 0, 8.7],
            rotationY: 2.66,
            scale: 1.05,
            motion: 'boat',
            lanternLightOffset: [1.95, 0.68, 0],
        },
        // Mossy yukimi stone lanterns seated atop lakeside basalt boulders with warm amber glow
        {
            asset: 'stone_toro.glb',
            position: [12.0, 0.46, -7.5],
            rotationY: 0.52,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [0, 1.05, 0],
            lanternColor: '#ffa952',
        },
        {
            asset: 'stone_toro.glb',
            position: [14.8, 0.44, 7.1],
            rotationY: -0.85,
            scale: 0.98,
            motion: 'static',
            lanternLightOffset: [0, 1.05, 0],
            lanternColor: '#ffa952',
        },
        // Moss-draped basalt river stones supporting lanterns and shoreline depth
        { asset: 'mossy_river_rock.glb', position: [12.0, 0, -7.5], rotationY: 0.4, scale: 1.18, motion: 'static' },
        { asset: 'mossy_river_rock.glb', position: [14.8, 0, 7.1], rotationY: 1.9, scale: 1.14, motion: 'static' },
        { asset: 'mossy_river_rock.glb', position: [19.4, 0, -11.6], rotationY: -0.7, scale: 1.25, motion: 'static' },
        { asset: 'mossy_river_rock.glb', position: [29.2, 0, 10.8], rotationY: 2.4, scale: 1.18, motion: 'static' },
        // Crimson & amber Japanese maples framing left shore, torii headland, and right shore
        { asset: 'japanese_maple_red.glb', position: [-0.9, 0, -7.4], rotationY: -0.35, scale: 0.95, motion: 'willow', snapToShore: -0.06 },
        { asset: 'japanese_maple_gold.glb', position: [16.4, 0.25, -14.8], rotationY: 0.55, scale: 1.08, motion: 'willow' },
        { asset: 'japanese_maple_red.glb', position: [26.8, 0.28, -15.8], rotationY: -0.85, scale: 1.12, motion: 'willow' },
        { asset: 'japanese_maple_gold.glb', position: [-1.4, 0, 9.4], rotationY: 0.45, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        // === MIDGROUND ARASHIYAMA ENSEMBLE (left riverside machiya + right connected maple shrine isle -> Togetsukyo -> teahouse row) ===
        {
            asset: 'kyoto_teahouse_row_mid.glb',
            position: [48.5, 0.06, -19.2],
            rotationY: -0.20,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [2.11, 2.93, 3.12],
            lanternColor: '#ffae58',
        },
        {
            asset: 'kyoto_maple_shrine_isle_mid.glb',
            position: [38.0, 0.06, 23.4],
            rotationY: -2.84,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [1.45, 6.63, 2.84],
            lanternColor: '#ffb25c',
        },
        // Togetsukyo-inspired multi-span timber bridge anchored cleanly between the maple shrine isle and far teahouse bank
        {
            asset: 'kyoto_togetsukyo_mid.glb',
            position: [59.8, 0.06, 16.6],
            rotationY: -2.84,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [0.73, 5.04, 2.18],
            lanternColor: '#ffba66',
        },
        {
            asset: 'kyoto_teahouse_row_mid.glb',
            position: [84.6, 0.06, 10.8],
            rotationY: -2.84,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [2.11, 2.93, 3.12],
            lanternColor: '#ffae58',
        },
    ];

    // Drifting crimson & amber floating maple-leaf rafts along calm outer coves
    const leafSpots: [number, number][] = [
        [7.6, -6.2], [10.4, -6.8], [13.8, -7.6], [17.4, -8.5], [21.5, -9.2], [25.6, -9.8], [29.0, -10.8],
        [9.8, 6.2], [13.0, 6.9], [16.8, 7.5], [20.8, 8.3], [24.2, 9.6], [28.0, 9.9], [31.5, 11.2],
    ];
    for (let i = 0; i < leafSpots.length; i++) {
        const [x, z] = leafSpots[i];
        placements.push({
            asset: 'autumn_floating_leaves.glb',
            position: [x, 0, z],
            rotationY: hash2(i * 11 + 3, 5.7) * Math.PI * 2,
            scale: 0.88 + hash2(i * 7 + 5, 2.9) * 0.42,
            motion: 'lotus',
        });
    }
    return placements;
}

/** Curated postcard composition for 「极光峡湾 · 罗弗敦冰海」. */

export function buildFujiPlacements(): ScenePropPlacement[] {
    const placements: ScenePropPlacement[] = [
        // Iconic symmetric snow-capped Mount Fuji centered slightly left on the horizon for "Inverted Fuji" mirror reflection
        {
            asset: 'mount_fuji_peak.glb',
            position: [92.0, -0.40, -10.5],
            rotationY: Math.PI / 2 - 0.08,
            scale: 1.18,
            motion: 'static',
        },
        // Lakeside wooden boat pier anchored on the left bank extending gracefully over the water
        {
            asset: 'fuji_boat_pier.glb',
            position: [14.2, 0, -14.6],
            rotationY: -1.16,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [5.4, 1.85, 0.0],
            lanternColor: '#ffc884',
        },
        // Classic Kawaguchiko wooden rowboat gently bobbing in the right midground
        {
            asset: 'kawaguchi_rowboat.glb',
            position: [25.2, 0, 8.8],
            rotationY: 2.58,
            scale: 1.05,
            motion: 'boat',
            lanternLightOffset: [1.85, 0.52, 0],
            lanternColor: '#ffc67e',
        },
        // Blooming spring cherry blossom trees framing both sides of the lake
        { asset: 'sakura_tree_leaning.glb', position: [-0.9, 0, -7.4], rotationY: -0.34, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        { asset: 'sakura_tree_bloom.glb', position: [17.8, 0.25, -15.4], rotationY: 0.6, scale: 1.08, motion: 'willow' },
        { asset: 'sakura_tree_bloom.glb', position: [25.6, 0.22, -16.6], rotationY: -0.9, scale: 1.02, motion: 'willow' },
        { asset: 'sakura_tree_leaning.glb', position: [-1.4, 0, 9.4], rotationY: 0.42, scale: 0.94, motion: 'willow', snapToShore: -0.06 },
        // Dark volcanic Fuji lava shore rocks framing the foreground coves
        { asset: 'fuji_lava_rock.glb', position: [10.6, 0, -7.2], rotationY: 0.5, scale: 0.98, motion: 'static' },
        { asset: 'fuji_lava_rock.glb', position: [14.6, 0, 7.2], rotationY: -1.1, scale: 1.06, motion: 'static' },
        { asset: 'fuji_lava_rock.glb', position: [28.8, 0, 11.0], rotationY: 1.9, scale: 1.15, motion: 'static' },
        // === MIDGROUND KAWAGUCHIKO ENSEMBLE (left onsen ryokan, right vermilion torii lava cape & sightseeing boat) ===
        {
            asset: 'fuji_onsen_ryokan_mid.glb',
            position: [46.5, 0.06, -19.8],
            rotationY: -0.22,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [3.16, 3.24, 3.54],
            lanternColor: '#ffc67a',
        },
        {
            asset: 'fuji_torii_cape_mid.glb',
            position: [42.5, 0.06, 16.4],
            rotationY: -2.64,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [2.27, 3.26, 3.65],
            lanternColor: '#ffc272',
        },
        {
            asset: 'fuji_pleasure_boat_mid.glb',
            position: [57.5, 0, 9.8],
            rotationY: -2.74,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [4.88, 1.27, 0.72],
            lanternColor: '#ffc67e',
        },
    ];

    // Drifting spring pink sakura petal rafts along calm outer coves
    const petalSpots: [number, number][] = [
        [7.4, -6.1], [10.8, -6.8], [14.5, -7.6], [19.2, -8.8], [24.0, -9.8],
        [9.6, 6.2], [13.2, 6.9], [17.6, 7.6], [22.4, 8.8], [27.5, 10.2],
    ];
    for (let i = 0; i < petalSpots.length; i++) {
        const [x, z] = petalSpots[i];
        placements.push({
            asset: 'sakura_floating_petals.glb',
            position: [x, 0, z],
            rotationY: hash2(i * 11 + 2, 4.7) * Math.PI * 2,
            scale: 0.92 + hash2(i * 7 + 3, 2.3) * 0.36,
            motion: 'lotus',
        });
    }
    return placements;
}

/** Curated postcard composition for 「武陵奇峰 · 中国湖南张家界宝峰湖」. */

export function buildZhangjiajiePlacements(): ScenePropPlacement[] {
    return [
        // Towering vertical quartz-sandstone Wulingyuan pillar ranges across the misty horizon
        {
            asset: 'zjj_pillar_cluster.glb',
            position: [92.0, -0.45, -18.0],
            rotationY: Math.PI / 2 - 0.16,
            scale: 1.18,
            motion: 'static',
        },
        {
            asset: 'zjj_pillar_cluster.glb',
            position: [96.0, -0.50, 24.0],
            rotationY: Math.PI / 2 + 0.28,
            scale: 1.02,
            motion: 'static',
        },
        // Dramatic lone sandstone karst pillars rising straight out of the emerald canyon lake
        { asset: 'zjj_pillar_tall.glb', position: [48.0, 0, -17.8], rotationY: 0.4, scale: 1.06, motion: 'static' },
        { asset: 'zjj_pillar_tall.glb', position: [54.0, 0, 16.5], rotationY: -1.1, scale: 1.00, motion: 'static' },
        // Traditional Tujia stilted wooden diaojiaolou tea house on the left emerald bank
        {
            asset: 'tujia_diaojiaolou.glb',
            position: [23.2, 0, -12.4],
            rotationY: -0.68,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [0, 3.3, 1.9],
            lanternColor: '#ff8a48',
        },
        // Mountain bamboo raft with cormorant lantern gliding in the right cove
        {
            asset: 'bamboo_raft.glb',
            position: [25.6, 0, 8.9],
            rotationY: 2.64,
            scale: 1.05,
            motion: 'boat',
            lanternLightOffset: [1.9, 0.66, 0],
            lanternColor: '#ffad54',
        },
        // Cliff-clinging gnarled pines & lush emerald bamboo framing the shore
        { asset: 'cliff_pine_gnarled.glb', position: [-0.9, 0, -7.6], rotationY: -0.32, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        { asset: 'cliff_pine_gnarled.glb', position: [17.4, 0.30, -15.4], rotationY: -0.55, scale: 1.08, motion: 'willow' },
        { asset: 'mountain_bamboo_clump.glb', position: [-1.4, 0, 8.8], rotationY: 0.5, scale: 0.98, motion: 'willow', snapToShore: -0.06 },
        { asset: 'mountain_bamboo_clump.glb', position: [28.2, 0.25, -16.2], rotationY: 1.4, scale: 1.06, motion: 'willow' },
        // Stratified sandstone cliff shore rocks
        { asset: 'wuling_cliff_rock.glb', position: [10.6, 0, -7.2], rotationY: 0.5, scale: 1.00, motion: 'static' },
        { asset: 'wuling_cliff_rock.glb', position: [14.4, 0, 7.2], rotationY: -0.8, scale: 1.05, motion: 'static' },
        { asset: 'wuling_cliff_rock.glb', position: [30.2, 0, 11.4], rotationY: 2.1, scale: 1.18, motion: 'static' },
        // === MIDGROUND WULINGYUAN CANYON ENSEMBLE (left cliff plankway pavilion, right natural sandstone arch & canopy boat) ===
        {
            asset: 'zjj_cliff_pavilion_mid.glb',
            position: [38.2, 0.05, -16.8],
            rotationY: -0.32,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [3.70, 10.17, 6.24],
            lanternColor: '#ff8a48',
        },
        {
            asset: 'zjj_natural_arch_mid.glb',
            position: [65.5, 0.04, 17.0],
            rotationY: -2.28,
            scale: 1.04,
            motion: 'static',
        },
        {
            asset: 'zjj_canyon_canopy_boat_mid.glb',
            position: [44.5, 0, 10.2],
            rotationY: -2.72,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [0.33, 1.49, 1.51],
            lanternColor: '#ff9c48',
        },
    ];
}

/** Curated 3-tier postcard composition for 「威尼斯水巷 · 意大利威尼斯泻湖」.
 *  Every waterfront bridge and landing step physically docks into neighboring palazzo quays
 *  with waterlines cleanly above y = 0 (no floating bridges or submerged foundations). */
