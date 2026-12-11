import { hash2 } from './hash';
import type { ScenePropPlacement } from './types';

export function buildNordicPlacements(): ScenePropPlacement[] {
    const placements: ScenePropPlacement[] = [
        // Falu-red Norwegian rorbu stilt fisherman's cabin with warm amber windows facing the lake
        {
            asset: 'rorbu_cabin.glb',
            position: [23.8, 0, -12.6],
            rotationY: -0.68,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [0, 2.1, 2.2],
            lanternColor: '#ffaa55',
        },
        // Clinker-built Nordic wooden fishing skiff bobbing gently in the dark fjord
        {
            asset: 'nordic_fishing_skiff.glb',
            position: [25.4, 0, 8.9],
            rotationY: 2.58,
            scale: 1.04,
            motion: 'boat',
            lanternLightOffset: [-1.85, 0.62, 0],
            lanternColor: '#ffba66',
        },
        // Snow-dusted Nordic spruces along the embankment & shores
        { asset: 'snow_spruce.glb', position: [-1.6, 0, -8.2], rotationY: 0.3, scale: 0.94, motion: 'willow', snapToShore: -0.06 },
        { asset: 'snow_spruce.glb', position: [17.8, 0.25, -15.6], rotationY: 1.4, scale: 1.06, motion: 'willow' },
        { asset: 'snow_spruce.glb', position: [28.4, 0.28, -16.8], rotationY: -0.7, scale: 1.12, motion: 'willow' },
        { asset: 'snow_spruce.glb', position: [-1.9, 0, 9.8], rotationY: 2.2, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        // Steep basalt fjord sea stacks rising from outer mid-distance water
        { asset: 'fjord_seastack.glb', position: [44.0, 0, 15.8], rotationY: 0.7, scale: 1.08, motion: 'static' },
        { asset: 'fjord_seastack.glb', position: [56.0, 0, -19.2], rotationY: -1.2, scale: 1.18, motion: 'static' },
        // Dramatic sheer Lofoten fjord snow walls rotated broadside, leaving a center aurora V-channel
        { asset: 'fjord_cliff_wall.glb', position: [96.0, -0.45, -26.0], rotationY: Math.PI / 2 - 0.22, scale: 1.20, motion: 'static' },
        { asset: 'fjord_cliff_wall.glb', position: [98.0, -0.50, 24.0], rotationY: Math.PI / 2 + 0.26, scale: 1.10, motion: 'static' },
        // === MIDGROUND LOFOTEN FJORD ENSEMBLE (left glowing rorbu boardwalk village, right striped lighthouse skerry & trawler) ===
        {
            asset: 'nordic_rorbu_village_mid.glb',
            position: [42.5, 0.06, -18.8],
            rotationY: -0.22,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [5.941, 1.137, 3.075],
            lanternColor: '#ffaa55',
        },
        {
            asset: 'nordic_lighthouse_skerry_mid.glb',
            position: [62.0, 0.06, 18.2],
            rotationY: -2.52,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [0.733, 12.278, 0.832],
            lanternColor: '#ffd27a',
        },
        {
            asset: 'nordic_trawler_mid.glb',
            position: [49.5, 0, 9.4],
            rotationY: -2.70,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [1.420, 3.058, 0.938],
            lanternColor: '#ffba66',
        },
    ];

    // Drifting arctic sea-ice floes flanking left & right coves (clear of z ∈ [-5.5, +5.5])
    const floeSpecs: Array<[string, number, number, number]> = [
        ['ice_floe_large.glb', 10.6, -7.4, 0.92],
        ['ice_floe_small.glb', 8.2, -6.2, 1.00],
        ['ice_floe_small.glb', 14.4, -8.2, 0.95],
        ['ice_floe_large.glb', 18.8, -9.8, 1.06],
        ['ice_floe_small.glb', 29.8, -11.4, 1.10],
        ['ice_floe_small.glb', 11.4, 6.4, 0.90],
        ['ice_floe_large.glb', 15.2, 7.6, 1.00],
        ['ice_floe_small.glb', 20.4, 8.2, 0.96],
        ['ice_floe_large.glb', 31.2, 11.2, 1.08],
        ['ice_floe_small.glb', 35.8, 12.6, 1.15],
    ];
    for (let i = 0; i < floeSpecs.length; i++) {
        const [asset, x, z, scale] = floeSpecs[i];
        placements.push({
            asset,
            position: [x, 0, z],
            rotationY: hash2(i * 13 + 9, 4.1) * Math.PI * 2,
            scale,
            motion: 'ice',
        });
    }
    return placements;
}

/** Curated postcard composition for 「珊瑚暮湾 · 南太平洋礁湖」. */

export function buildVenicePlacements(): ScenePropPlacement[] {
    return [
        // Iconic San Giorgio Maggiore campanile & dome silhouette across the golden lagoon
        {
            asset: 'venice_campanile_island.glb',
            position: [90.0, 0.04, -15.0],
            rotationY: Math.PI / 2 - 0.14,
            scale: 1.18,
            motion: 'static',
        },

        // === LEFT GRAND CANAL EMBANKMENT (continuous connected waterfront: steps -> palazzo -> arch bridge -> canal row) ===
        // Istrian limestone landing steps docked flush against the near-left palazzo quay
        { asset: 'venice_stone_steps.glb', position: [19.4, 0.05, -12.6], rotationY: -0.14, scale: 1.04, motion: 'static' },
        // Warm terracotta Venetian palazzetto corner anchoring the near-left canal bank
        {
            asset: 'venice_palazzo_corner.glb',
            position: [22.8, 0.06, -14.8],
            rotationY: -0.14,
            scale: 1.08,
            motion: 'static',
            lanternLightOffset: [0.4, 2.6, 2.4],
            lanternColor: '#ffbb6a',
        },
        // Istrian-stone canal arch bridge spanning directly from the palazzo corner into the midground canal row
        {
            asset: 'venice_stone_arch.glb',
            position: [29.4, 0.06, -13.9],
            rotationY: -0.14,
            scale: 1.08,
            motion: 'static',
            lanternLightOffset: [-2.6, 3.1, 0.8],
            lanternColor: '#ffc274',
        },
        // Midground Venetian waterfront palazzetti row receiving the arch bridge's far abutment cleanly
        {
            asset: 'venice_canal_row_mid.glb',
            position: [46.8, 0.06, -17.0],
            rotationY: -0.12,
            scale: 1.02,
            motion: 'static',
        },

        // === RIGHT GRAND CANAL & RIALTO EMBANKMENT (continuous connected waterfront: steps -> palazzo -> Rialto arcade -> canal row) ===
        // Landing steps docked flush against the near-right palazzo quay beside the gondola cove
        { asset: 'venice_stone_steps.glb', position: [29.0, 0.05, 16.5], rotationY: -2.86, scale: 1.04, motion: 'static' },
        // Near-right Venetian palazzo anchoring the near abutment of the Rialto arcade bridge
        {
            asset: 'venice_palazzo_corner.glb',
            position: [32.0, 0.06, 19.6],
            rotationY: -2.86,
            scale: 1.08,
            motion: 'static',
            lanternLightOffset: [0.4, 2.6, 2.4],
            lanternColor: '#ffbb6a',
        },
        // Rialto-inspired covered stone arcade bridge spanning directly between the near-right palazzo and midground row
        {
            asset: 'venice_rialto_arcade_mid.glb',
            position: [45.2, 0.06, 16.8],
            rotationY: -2.86,
            scale: 1.0,
            motion: 'static',
        },
        // Far-right midground Venetian palazzetti row receiving the Rialto bridge's far abutment flush
        {
            asset: 'venice_canal_row_mid.glb',
            position: [69.2, 0.06, 14.4],
            rotationY: -2.86,
            scale: 1.0,
            motion: 'static',
        },

        // === WATERCRAFT & CANAL NAVIGATION MARKERS ===
        // Sleek black lacquered Venetian Gondola with brass ferro bobbing in the right foreground cove
        {
            asset: 'venice_gondola.glb',
            position: [24.8, 0, 9.2],
            rotationY: 2.62,
            scale: 1.05,
            motion: 'boat',
            lanternLightOffset: [2.1, 0.65, 0],
            lanternColor: '#ffbd66',
        },
        // Striped terracotta-sailed Bragozzo boats sailing cleanly along the midground canal fairway
        {
            asset: 'venice_bragozzo_boat_mid.glb',
            position: [43.5, 0, -9.2],
            rotationY: -0.35,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [-4.17, 1.97, 0.58],
            lanternColor: '#ffbd66',
        },
        {
            asset: 'venice_bragozzo_boat_mid.glb',
            position: [61.5, 0, 8.6],
            rotationY: -2.62,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [-4.17, 1.97, 0.58],
            lanternColor: '#ffbd66',
        },
        // Candy-striped Venetian wooden mooring poles (Pali) flanking foreground coves
        { asset: 'venice_pali_cluster.glb', position: [10.4, 0, -7.0], rotationY: 0.3, scale: 1.00, motion: 'static' },
        { asset: 'venice_pali_cluster.glb', position: [16.8, 0, -9.8], rotationY: 1.8, scale: 1.04, motion: 'static' },
        { asset: 'venice_pali_cluster.glb', position: [13.8, 0, 7.0], rotationY: -0.9, scale: 1.02, motion: 'static' },
        { asset: 'venice_pali_cluster.glb', position: [27.4, 0, 11.4], rotationY: 2.4, scale: 1.04, motion: 'static' },
        // Midground Venetian lagoon Bricola channel beacons marking the fairway
        {
            asset: 'venice_bricola_beacon_mid.glb',
            position: [35.5, 0, -8.6],
            rotationY: 0.47,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [0.04, 3.43, 0.06],
            lanternColor: '#ffbd66',
        },
        {
            asset: 'venice_bricola_beacon_mid.glb',
            position: [37.5, 0, 9.6],
            rotationY: 1.25,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [0.04, 3.43, 0.06],
            lanternColor: '#ffbd66',
        },
        { asset: 'venice_bricola_beacon_mid.glb', position: [57.5, 0, -8.4], rotationY: -0.38, scale: 1.0, motion: 'static' },
        { asset: 'venice_bricola_beacon_mid.glb', position: [74.5, 0, 9.2], rotationY: 0.92, scale: 1.0, motion: 'static' },
    ];
}

/** Curated postcard composition for 「瑞士琉森 · 阿尔卑斯翡翠雪湖」. */

export function buildAlpsPlacements(): ScenePropPlacement[] {
    return [
        // Dramatic Matterhorn-inspired pyramidal snow peak rising over emerald glacier water
        {
            asset: 'matterhorn_peak.glb',
            position: [94.0, -0.40, -13.0],
            rotationY: Math.PI / 2 - 0.12,
            scale: 1.22,
            motion: 'static',
        },
        // Charming honey-timber Swiss chalet boathouse on the left turquoise bank
        {
            asset: 'swiss_boathouse.glb',
            position: [23.6, 0, -12.6],
            rotationY: -0.68,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [0, 2.3, 2.4],
            lanternColor: '#ffc474',
        },
        // Light-timber Swiss lake pier with red-white mooring post
        {
            asset: 'swiss_lake_pier.glb',
            position: [13.2, 0, -14.2],
            rotationY: -1.16,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [5.2, 1.10, 0.5],
        },
        // Classic Swiss lake wooden sailboat gently rocking in the right midground
        {
            asset: 'alpine_sailboat.glb',
            position: [26.8, 0, 9.4],
            rotationY: 2.52,
            scale: 1.04,
            motion: 'boat',
        },
        // Golden-green Alpine larches framing the rocky shorelines
        { asset: 'alpine_larch_tree.glb', position: [-1.5, 0, -8.0], rotationY: 0.3, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        { asset: 'alpine_larch_tree.glb', position: [17.4, 0.25, -15.6], rotationY: 1.2, scale: 1.08, motion: 'willow' },
        { asset: 'alpine_larch_tree.glb', position: [28.6, 0.25, -16.8], rotationY: -0.8, scale: 1.04, motion: 'willow' },
        { asset: 'alpine_larch_tree.glb', position: [-1.8, 0, 9.6], rotationY: -0.5, scale: 0.94, motion: 'willow', snapToShore: -0.06 },
        // Glacial slate shoreline rocks
        { asset: 'alpine_slate_rock.glb', position: [10.4, 0, -7.2], rotationY: 0.6, scale: 0.96, motion: 'static' },
        { asset: 'alpine_slate_rock.glb', position: [14.6, 0, 7.2], rotationY: -1.0, scale: 1.04, motion: 'static' },
        { asset: 'alpine_slate_rock.glb', position: [30.4, 0, 11.4], rotationY: 1.8, scale: 1.15, motion: 'static' },
        // === MIDGROUND LUCERNE ENSEMBLE (left chalet village, right connected Kapellbrücke -> far village & paddle steamer) ===
        {
            asset: 'alps_chalet_village_mid.glb',
            position: [46.5, 0.06, -20.5],
            rotationY: -0.22,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [8.031, 2.007, 3.770],
            lanternColor: '#ffc878',
        },
        // Iconic Kapellbrücke & octagonal Water Tower (Wasserturm) with far landing docked flush into the right chalet quay
        {
            asset: 'alps_kapell_bridge_mid.glb',
            position: [49.5, 0.06, 18.2],
            rotationY: -2.84,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [10.073, 7.759, 3.653],
            lanternColor: '#ffc676',
        },
        {
            asset: 'alps_chalet_village_mid.glb',
            position: [75.8, 0.06, 12.2],
            rotationY: -2.84,
            scale: 1.0,
            motion: 'static',
            lanternLightOffset: [8.031, 2.007, 3.770],
            lanternColor: '#ffc878',
        },
        {
            asset: 'alps_steam_paddleboat_mid.glb',
            position: [56.0, 0, 8.4],
            rotationY: -2.74,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [6.150, 1.308, 0.324],
            lanternColor: '#ffca7a',
        },
    ];
}

/** Curated postcard composition for 「尼罗夕照 · 埃及阿斯旺」. */
